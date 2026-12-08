// widget-api: microservicio de lectura rápida de testimonios aprobados.
// GET /v1/widgets/{space_slug}?tag=&limit=&featured=  ·  GET /healthz
package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/Pepitocrackking/social-proof-wall/apps/widget-api/internal/api"
	"github.com/Pepitocrackking/social-proof-wall/apps/widget-api/internal/cache"
	"github.com/Pepitocrackking/social-proof-wall/apps/widget-api/internal/postgrest"
)

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

// cachedLoader une la caché con el cliente PostgREST.
type cachedLoader struct {
	c   *cache.Cache[api.Space]
	src *postgrest.Client
}

func (l cachedLoader) Load(ctx context.Context, slug string) (api.Space, error) {
	return l.c.Get(ctx, slug, func(ctx context.Context) (api.Space, error) { return l.src.Space(ctx, slug) })
}

// healthcheck permite `widget-api -healthcheck` en la imagen distroless (sin curl).
func healthcheck() {
	c := http.Client{Timeout: 2 * time.Second}
	res, err := c.Get("http://127.0.0.1:" + env("PORT", "8080") + "/healthz")
	if err != nil || res.StatusCode != http.StatusOK {
		os.Exit(1)
	}
	os.Exit(0)
}

func main() {
	if len(os.Args) > 1 && os.Args[1] == "-healthcheck" {
		healthcheck()
	}
	anon := os.Getenv("SUPABASE_ANON_KEY")
	if anon == "" {
		log.Fatal("falta SUPABASE_ANON_KEY")
	}
	ttl, err := time.ParseDuration(env("CACHE_TTL", "30s"))
	if err != nil {
		log.Fatalf("CACHE_TTL inválido: %v", err)
	}
	maxAge, _ := strconv.Atoi(env("HTTP_MAX_AGE", "60"))

	h := &api.Handler{
		Loader: cachedLoader{
			c:   cache.New[api.Space](ttl, 10*time.Minute, 1000),
			src: postgrest.New(env("SUPABASE_URL", "http://127.0.0.1:54421"), anon),
		},
		Origins: strings.Split(env("CORS_ORIGINS", "*"), ","),
		MaxAge:  maxAge,
	}
	srv := &http.Server{
		Addr:              ":" + env("PORT", "8080"),
		Handler:           h.Routes(),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	stop, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	go func() {
		log.Printf("widget-api escuchando en %s (cache %s)", srv.Addr, ttl)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatal(err)
		}
	}()
	<-stop.Done()
	shutdown, done := context.WithTimeout(context.Background(), 10*time.Second)
	defer done()
	_ = srv.Shutdown(shutdown)
}
