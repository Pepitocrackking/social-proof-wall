package postgrest

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestSpaceQueryAndDecode(t *testing.T) {
	var gotQuery, gotKey, gotAuth string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotQuery, gotKey, gotAuth = r.URL.RawQuery, r.Header.Get("apikey"), r.Header.Get("Authorization")
		if r.URL.Path != "/rest/v1/widget_testimonials" {
			t.Errorf("ruta inesperada %s", r.URL.Path)
		}
		_, _ = w.Write([]byte(`[{"id":"1","space_slug":"aurora","brand_color":"#6d28d9","author_name":"Ana","author_role":null,
		 "author_company":null,"author_avatar_url":null,"rating":5,"content":"Genial","tags":null,"is_featured":true,
		 "verified":true,"created_at":"2026-01-02T03:04:05Z","media":null}]`))
	}))
	defer srv.Close()

	sp, err := New(srv.URL+"/", "ANON").Space(context.Background(), "aurora")
	if err != nil {
		t.Fatal(err)
	}
	if gotKey != "ANON" || gotAuth != "Bearer ANON" {
		t.Fatalf("cabeceras: %q %q", gotKey, gotAuth)
	}
	for _, want := range []string{"space_slug=eq.aurora", "limit=200", "order=is_featured.desc%2Ccreated_at.desc"} {
		if !strings.Contains(gotQuery, want) {
			t.Fatalf("query %q no contiene %q", gotQuery, want)
		}
	}
	if sp.BrandColor != "#6d28d9" || len(sp.Testimonials) != 1 {
		t.Fatalf("space: %+v", sp)
	}
	tt := sp.Testimonials[0]
	if tt.Tags == nil || tt.Media == nil || !tt.IsFeatured || tt.AuthorName != "Ana" {
		t.Fatalf("testimonio mal decodificado (tags/media deben ser [] no null): %+v", tt)
	}
}

func TestSpaceErrors(t *testing.T) {
	for name, h := range map[string]http.HandlerFunc{
		"500":       func(w http.ResponseWriter, _ *http.Request) { http.Error(w, "boom", 500) },
		"json malo": func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write([]byte("{")) },
	} {
		srv := httptest.NewServer(h)
		if _, err := New(srv.URL, "k").Space(context.Background(), "x"); err == nil {
			t.Errorf("%s: esperaba error", name)
		}
		srv.Close()
	}
}

func TestEmptySpace(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write([]byte("[]")) }))
	defer srv.Close()
	sp, err := New(srv.URL, "k").Space(context.Background(), "vacio")
	if err != nil || len(sp.Testimonials) != 0 || sp.Slug != "vacio" {
		t.Fatalf("%+v %v", sp, err)
	}
}
