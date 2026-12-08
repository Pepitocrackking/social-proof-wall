package api

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log"
	"math"
	"net/http"
	"regexp"
	"strconv"
	"strings"
)

// SpaceLoader obtiene (con caché) los testimonios aprobados de un space.
type SpaceLoader interface {
	Load(ctx context.Context, slug string) (Space, error)
}

var (
	slugRE = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{1,38}$`)
	tagRE  = regexp.MustCompile(`^[^\x00-\x1f]{1,30}$`)
)

const (
	DefaultLimit = 50
	MaxLimit     = 100
)

type Handler struct {
	Loader  SpaceLoader
	Origins []string // orígenes permitidos para CORS; ["*"] = cualquiera
	MaxAge  int      // segundos de Cache-Control para navegadores/CDN
}

// Routes registra las rutas del servicio.
func (h *Handler) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /v1/widgets/{slug}", h.widget)
	mux.HandleFunc("OPTIONS /v1/widgets/{slug}", func(w http.ResponseWriter, r *http.Request) {
		h.cors(w, r)
		w.WriteHeader(http.StatusNoContent)
	})
	return h.recoverer(mux)
}

func (h *Handler) widget(w http.ResponseWriter, r *http.Request) {
	h.cors(w, r)
	slug := r.PathValue("slug")
	if !slugRE.MatchString(slug) {
		writeErr(w, http.StatusNotFound, "not_found")
		return
	}
	q := r.URL.Query()
	tag := strings.ToLower(strings.TrimSpace(q.Get("tag")))
	if tag != "" && !tagRE.MatchString(tag) {
		writeErr(w, http.StatusBadRequest, "invalid_tag")
		return
	}
	limit := DefaultLimit
	if v := q.Get("limit"); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil || n < 1 || n > MaxLimit {
			writeErr(w, http.StatusBadRequest, "invalid_limit")
			return
		}
		limit = n
	}
	onlyFeatured := false
	if v := q.Get("featured"); v != "" {
		b, err := strconv.ParseBool(v)
		if err != nil {
			writeErr(w, http.StatusBadRequest, "invalid_featured")
			return
		}
		onlyFeatured = b
	}

	sp, err := h.Loader.Load(r.Context(), slug)
	if err != nil {
		if errors.Is(err, context.Canceled) {
			return
		}
		log.Printf("error cargando %q: %v", slug, err)
		writeErr(w, http.StatusBadGateway, "upstream_unavailable")
		return
	}
	body, err := json.Marshal(Build(sp, tag, limit, onlyFeatured))
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "internal")
		return
	}
	sum := sha256.Sum256(body)
	etag := `"` + hex.EncodeToString(sum[:8]) + `"`
	w.Header().Set("ETag", etag)
	w.Header().Set("Cache-Control", "public, max-age="+strconv.Itoa(h.MaxAge)+", stale-while-revalidate=300")
	w.Header().Set("Vary", "Origin")
	if match := r.Header.Get("If-None-Match"); match != "" && etagMatches(match, etag) {
		w.WriteHeader(http.StatusNotModified)
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	_, _ = w.Write(body)
}

// Build aplica filtros (tag, destacadas) y límite sobre los testimonios del space.
// Las estadísticas se calculan sobre todas las aprobadas, sin filtros.
func Build(sp Space, tag string, limit int, onlyFeatured bool) Response {
	var sum int
	for _, t := range sp.Testimonials {
		sum += t.Rating
	}
	avg := 0.0
	if n := len(sp.Testimonials); n > 0 {
		avg = math.Round(float64(sum)/float64(n)*10) / 10
	}
	out := make([]Testimonial, 0, min(limit, len(sp.Testimonials)))
	for _, t := range sp.Testimonials {
		if len(out) == limit {
			break
		}
		if onlyFeatured && !t.IsFeatured {
			continue
		}
		if tag != "" && !hasTag(t.Tags, tag) {
			continue
		}
		out = append(out, t)
	}
	return Response{
		Space:        SpaceInfo{Slug: sp.Slug, BrandColor: sp.BrandColor},
		Stats:        Stats{Total: len(sp.Testimonials), AverageRating: avg, Count: len(out)},
		Testimonials: out,
	}
}

func hasTag(tags []string, tag string) bool {
	for _, t := range tags {
		if t == tag {
			return true
		}
	}
	return false
}

func etagMatches(header, etag string) bool {
	for _, p := range strings.Split(header, ",") {
		p = strings.TrimPrefix(strings.TrimSpace(p), "W/")
		if p == etag || p == "*" {
			return true
		}
	}
	return false
}

func (h *Handler) cors(w http.ResponseWriter, r *http.Request) {
	origin := r.Header.Get("Origin")
	allow := ""
	for _, o := range h.Origins {
		if o == "*" {
			allow = "*"
			break
		}
		if origin != "" && o == origin {
			allow = origin
		}
	}
	if allow == "" {
		return
	}
	w.Header().Set("Access-Control-Allow-Origin", allow)
	w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "If-None-Match, Content-Type")
	w.Header().Set("Access-Control-Expose-Headers", "ETag")
	w.Header().Set("Access-Control-Max-Age", "86400")
}

func (h *Handler) recoverer(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if rec := recover(); rec != nil {
				log.Printf("panic: %v", rec)
				writeErr(w, http.StatusInternalServerError, "internal")
			}
		}()
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, status int, code string) {
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, status, map[string]string{"error": code})
}
