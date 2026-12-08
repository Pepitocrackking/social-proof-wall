// Package postgrest lee la vista pública `widget_testimonials` de Supabase vía REST
// usando la anon key (no hay credenciales de base de datos en este servicio).
package postgrest

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/Pepitocrackking/social-proof-wall/apps/widget-api/internal/api"
)

// MaxRows es el máximo de testimonios que se traen por space.
const MaxRows = 200

type Client struct {
	BaseURL string // p. ej. http://127.0.0.1:54421
	AnonKey string
	HTTP    *http.Client
}

func New(baseURL, anonKey string) *Client {
	return &Client{
		BaseURL: strings.TrimRight(baseURL, "/"),
		AnonKey: anonKey,
		HTTP:    &http.Client{Timeout: 6 * time.Second},
	}
}

type row struct {
	api.Testimonial
	SpaceSlug  string `json:"space_slug"`
	BrandColor string `json:"brand_color"`
}

// Space devuelve los testimonios aprobados del space (destacadas primero).
// Un space inexistente o sin reseñas aprobadas devuelve Testimonials vacío.
func (c *Client) Space(ctx context.Context, slug string) (api.Space, error) {
	q := url.Values{}
	q.Set("space_slug", "eq."+slug)
	q.Set("select", "*")
	q.Set("order", "is_featured.desc,created_at.desc")
	q.Set("limit", fmt.Sprint(MaxRows))
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.BaseURL+"/rest/v1/widget_testimonials?"+q.Encode(), nil)
	if err != nil {
		return api.Space{}, err
	}
	req.Header.Set("apikey", c.AnonKey)
	req.Header.Set("Authorization", "Bearer "+c.AnonKey)
	req.Header.Set("Accept", "application/json")

	res, err := c.HTTP.Do(req)
	if err != nil {
		return api.Space{}, fmt.Errorf("postgrest: %w", err)
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		b, _ := io.ReadAll(io.LimitReader(res.Body, 512))
		return api.Space{}, fmt.Errorf("postgrest: estado %d: %s", res.StatusCode, b)
	}
	var rows []row
	if err := json.NewDecoder(res.Body).Decode(&rows); err != nil {
		return api.Space{}, fmt.Errorf("postgrest: JSON inválido: %w", err)
	}
	sp := api.Space{Slug: slug, Testimonials: make([]api.Testimonial, 0, len(rows))}
	for _, r := range rows {
		sp.BrandColor = r.BrandColor
		t := r.Testimonial
		if t.Tags == nil {
			t.Tags = []string{}
		}
		if t.Media == nil {
			t.Media = []api.Media{}
		}
		sp.Testimonials = append(sp.Testimonials, t)
	}
	return sp, nil
}
