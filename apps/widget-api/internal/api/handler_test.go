package api

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

type fakeLoader struct {
	sp    Space
	err   error
	calls int
}

func (f *fakeLoader) Load(_ context.Context, slug string) (Space, error) {
	f.calls++
	if f.err != nil {
		return Space{}, f.err
	}
	sp := f.sp
	sp.Slug = slug
	return sp, nil
}

func sample() Space {
	mk := func(id string, rating int, featured bool, tags ...string) Testimonial {
		return Testimonial{ID: id, AuthorName: "A" + id, Rating: rating, Content: "c" + id, Tags: append([]string{}, tags...),
			IsFeatured: featured, Verified: true, CreatedAt: time.Unix(1700000000, 0).UTC(), Media: []Media{}}
	}
	return Space{BrandColor: "#112233", Testimonials: []Testimonial{
		mk("1", 5, true, "envío"), mk("2", 4, false, "calidad", "envío"), mk("3", 5, false), mk("4", 2, true, "calidad"),
	}}
}

func do(h http.Handler, method, target string, hdr map[string]string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, target, nil)
	for k, v := range hdr {
		r.Header.Set(k, v)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func newHandler(l SpaceLoader) http.Handler {
	return (&Handler{Loader: l, Origins: []string{"*"}, MaxAge: 60}).Routes()
}

func decode(t *testing.T, w *httptest.ResponseRecorder) Response {
	t.Helper()
	var r Response
	if err := json.Unmarshal(w.Body.Bytes(), &r); err != nil {
		t.Fatalf("JSON: %v: %s", err, w.Body)
	}
	return r
}

func TestWidgetOK(t *testing.T) {
	w := do(newHandler(&fakeLoader{sp: sample()}), "GET", "/v1/widgets/aurora", nil)
	if w.Code != 200 {
		t.Fatalf("estado %d", w.Code)
	}
	r := decode(t, w)
	if r.Space.Slug != "aurora" || r.Space.BrandColor != "#112233" || r.Stats.Total != 4 || r.Stats.Count != 4 || r.Stats.AverageRating != 4 {
		t.Fatalf("respuesta: %+v", r)
	}
	for k, want := range map[string]string{"Access-Control-Allow-Origin": "*", "Content-Type": "application/json; charset=utf-8",
		"Cache-Control": "public, max-age=60, stale-while-revalidate=300"} {
		if got := w.Header().Get(k); got != want {
			t.Errorf("%s = %q, esperaba %q", k, got, want)
		}
	}
	if w.Header().Get("ETag") == "" {
		t.Error("falta ETag")
	}
}

func TestFilters(t *testing.T) {
	h := newHandler(&fakeLoader{sp: sample()})
	cases := []struct {
		q     string
		count int
		first string
	}{
		{"tag=envío", 2, "1"}, {"tag=ENVÍO", 2, "1"}, {"tag=calidad", 2, "2"}, {"tag=nada", 0, ""},
		{"featured=true", 2, "1"}, {"featured=true&tag=calidad", 1, "4"}, {"limit=1", 1, "1"}, {"featured=false", 4, "1"},
	}
	for _, c := range cases {
		w := do(h, "GET", "/v1/widgets/aurora?"+c.q, nil)
		if w.Code != 200 {
			t.Fatalf("%s: estado %d", c.q, w.Code)
		}
		r := decode(t, w)
		if r.Stats.Count != c.count || len(r.Testimonials) != c.count || r.Stats.Total != 4 {
			t.Errorf("%s: count=%d (esperaba %d) total=%d", c.q, r.Stats.Count, c.count, r.Stats.Total)
		}
		if c.first != "" && r.Testimonials[0].ID != c.first {
			t.Errorf("%s: primero=%s, esperaba %s", c.q, r.Testimonials[0].ID, c.first)
		}
	}
}

func TestValidation(t *testing.T) {
	h := newHandler(&fakeLoader{sp: sample()})
	for target, want := range map[string]int{
		"/v1/widgets/BAD_SLUG": 404, "/v1/widgets/a": 404, "/v1/widgets/aurora?limit=0": 400, "/v1/widgets/aurora?limit=101": 400,
		"/v1/widgets/aurora?limit=x": 400, "/v1/widgets/aurora?featured=quizá": 400, "/v1/widgets/aurora?tag=%00": 400, "/nada": 404,
	} {
		if w := do(h, "GET", target, nil); w.Code != want {
			t.Errorf("%s → %d, esperaba %d", target, w.Code, want)
		}
	}
	if w := do(h, "POST", "/v1/widgets/aurora", nil); w.Code != 405 {
		t.Errorf("POST → %d, esperaba 405", w.Code)
	}
}

func TestEmptySpaceIs200(t *testing.T) {
	r := decode(t, do(newHandler(&fakeLoader{}), "GET", "/v1/widgets/vacio", nil))
	if r.Stats.Total != 0 || r.Stats.AverageRating != 0 || r.Testimonials == nil || len(r.Testimonials) != 0 {
		t.Fatalf("%+v", r)
	}
}

func TestETag304(t *testing.T) {
	h := newHandler(&fakeLoader{sp: sample()})
	etag := do(h, "GET", "/v1/widgets/aurora", nil).Header().Get("ETag")
	for _, in := range []string{etag, "W/" + etag, `"otro", ` + etag, "*"} {
		w := do(h, "GET", "/v1/widgets/aurora", map[string]string{"If-None-Match": in})
		if w.Code != 304 || w.Body.Len() != 0 {
			t.Errorf("If-None-Match %q → %d con %d bytes", in, w.Code, w.Body.Len())
		}
	}
	if w := do(h, "GET", "/v1/widgets/aurora", map[string]string{"If-None-Match": `"viejo"`}); w.Code != 200 {
		t.Errorf("ETag distinto debía dar 200, dio %d", w.Code)
	}
	// distintos filtros → distinto ETag
	if e2 := do(h, "GET", "/v1/widgets/aurora?limit=1", nil).Header().Get("ETag"); e2 == etag {
		t.Error("el ETag debe cambiar con el contenido")
	}
}

func TestCORS(t *testing.T) {
	h := (&Handler{Loader: &fakeLoader{sp: sample()}, Origins: []string{"https://a.com", "https://b.com"}, MaxAge: 60}).Routes()
	if w := do(h, "GET", "/v1/widgets/aurora", map[string]string{"Origin": "https://b.com"}); w.Header().Get("Access-Control-Allow-Origin") != "https://b.com" {
		t.Error("debía permitir b.com")
	}
	if w := do(h, "GET", "/v1/widgets/aurora", map[string]string{"Origin": "https://evil.com"}); w.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Error("no debía permitir evil.com")
	}
	w := do(newHandler(&fakeLoader{}), "OPTIONS", "/v1/widgets/aurora", map[string]string{"Origin": "https://x.com"})
	if w.Code != 204 || w.Header().Get("Access-Control-Allow-Methods") == "" || w.Header().Get("Access-Control-Allow-Origin") != "*" {
		t.Errorf("preflight: %d %v", w.Code, w.Header())
	}
}

func TestUpstreamError502(t *testing.T) {
	w := do(newHandler(&fakeLoader{err: errors.New("caído")}), "GET", "/v1/widgets/aurora", nil)
	if w.Code != 502 || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("%d %v", w.Code, w.Header())
	}
}

func TestHealthz(t *testing.T) {
	if w := do(newHandler(&fakeLoader{}), "GET", "/healthz", nil); w.Code != 200 {
		t.Fatal(w.Code)
	}
}

// Benchmark: construir y serializar la respuesta de un space con 200 testimonios (sin red).
func BenchmarkWidgetHandler(b *testing.B) {
	sp := Space{BrandColor: "#000000"}
	for i := 0; i < 200; i++ {
		sp.Testimonials = append(sp.Testimonials, Testimonial{ID: fmt.Sprint(i), AuthorName: "Autor", Rating: 5,
			Content: "Un testimonio de longitud realista para medir la serialización del widget.", Tags: []string{"a"}, Media: []Media{}})
	}
	h := newHandler(&fakeLoader{sp: sp})
	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", "/v1/widgets/aurora?limit=100", nil))
	}
}
