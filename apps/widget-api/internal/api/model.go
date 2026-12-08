// Package api contiene el modelo público del widget y el handler HTTP.
package api

import "time"

// Testimonial es un testimonio aprobado tal como lo expone la vista `widget_testimonials`.
type Testimonial struct {
	ID              string    `json:"id"`
	AuthorName      string    `json:"author_name"`
	AuthorRole      *string   `json:"author_role"`
	AuthorCompany   *string   `json:"author_company"`
	AuthorAvatarURL *string   `json:"author_avatar_url"`
	Rating          int       `json:"rating"`
	Content         string    `json:"content"`
	Tags            []string  `json:"tags"`
	IsFeatured      bool      `json:"is_featured"`
	Verified        bool      `json:"verified"`
	CreatedAt       time.Time `json:"created_at"`
	Media           []Media   `json:"media"`
}

// Media es una imagen de evidencia adjunta.
type Media struct {
	Kind string `json:"kind"`
	URL  string `json:"url"`
}

// Space agrupa los testimonios aprobados de un space (lo que se cachea).
type Space struct {
	Slug         string
	BrandColor   string
	Testimonials []Testimonial // ya ordenados: destacadas primero, luego más recientes
}

// Response es el JSON de GET /v1/widgets/{slug}.
type Response struct {
	Space        SpaceInfo     `json:"space"`
	Stats        Stats         `json:"stats"`
	Testimonials []Testimonial `json:"testimonials"`
}

type SpaceInfo struct {
	Slug       string `json:"slug"`
	BrandColor string `json:"brand_color"`
}

type Stats struct {
	Total         int     `json:"total"`          // aprobadas del space (sin filtros)
	AverageRating float64 `json:"average_rating"` // media del space, 1 decimal
	Count         int     `json:"count"`          // devueltas tras filtros/límite
}
