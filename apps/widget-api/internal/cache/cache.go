// Package cache implementa una caché en memoria con TTL, límite de entradas,
// colapso de cargas concurrentes y servicio de datos caducados si el origen falla.
package cache

import (
	"context"
	"sync"
	"time"
)

type entry[V any] struct {
	val     V
	expires time.Time
	stored  time.Time
}

type call[V any] struct {
	done chan struct{}
	val  V
	err  error
}

// Cache es segura para uso concurrente.
type Cache[V any] struct {
	ttl, staleFor time.Duration
	max           int
	now           func() time.Time

	mu       sync.Mutex
	items    map[string]entry[V]
	inflight map[string]*call[V]
}

// New crea una caché. Pasado el TTL se recarga; si la recarga falla se sirve el
// valor caducado mientras no tenga más de staleFor de antigüedad extra.
func New[V any](ttl, staleFor time.Duration, max int) *Cache[V] {
	return &Cache[V]{ttl: ttl, staleFor: staleFor, max: max, now: time.Now,
		items: map[string]entry[V]{}, inflight: map[string]*call[V]{}}
}

// Get devuelve el valor de key, cargándolo con load si no está o caducó.
// Las cargas concurrentes de la misma clave se colapsan en una sola.
func (c *Cache[V]) Get(ctx context.Context, key string, load func(context.Context) (V, error)) (V, error) {
	c.mu.Lock()
	if e, ok := c.items[key]; ok && c.now().Before(e.expires) {
		c.mu.Unlock()
		return e.val, nil
	}
	if cl, ok := c.inflight[key]; ok {
		c.mu.Unlock()
		select {
		case <-cl.done:
			return cl.val, cl.err
		case <-ctx.Done():
			var zero V
			return zero, ctx.Err()
		}
	}
	cl := &call[V]{done: make(chan struct{})}
	c.inflight[key] = cl
	c.mu.Unlock()

	// La carga no depende del contexto de quien la inició: otros esperan su resultado.
	loadCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 8*time.Second)
	defer cancel()
	val, err := load(loadCtx)

	c.mu.Lock()
	old, hadOld := c.items[key]
	if err == nil {
		c.store(key, val)
	} else if hadOld && c.now().Before(old.expires.Add(c.staleFor)) {
		val, err = old.val, nil // origen caído: sirve lo último bueno
	}
	cl.val, cl.err = val, err
	delete(c.inflight, key)
	c.mu.Unlock()
	close(cl.done)
	return val, err
}

func (c *Cache[V]) store(key string, v V) {
	now := c.now()
	if _, exists := c.items[key]; !exists && len(c.items) >= c.max {
		var oldest string
		var oldestAt time.Time
		for k, e := range c.items { // expulsa la entrada más antigua
			if oldest == "" || e.stored.Before(oldestAt) {
				oldest, oldestAt = k, e.stored
			}
		}
		delete(c.items, oldest)
	}
	c.items[key] = entry[V]{val: v, expires: now.Add(c.ttl), stored: now}
}

// Len devuelve el número de entradas (para tests/métricas).
func (c *Cache[V]) Len() int { c.mu.Lock(); defer c.mu.Unlock(); return len(c.items) }
