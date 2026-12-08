package cache

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestHitMissAndTTL(t *testing.T) {
	now := time.Unix(1000, 0)
	c := New[int](30*time.Second, time.Minute, 10)
	c.now = func() time.Time { return now }
	var loads int
	load := func(context.Context) (int, error) { loads++; return loads, nil }

	for i := 0; i < 3; i++ {
		if v, _ := c.Get(context.Background(), "a", load); v != 1 {
			t.Fatalf("esperaba 1 (cacheado), obtuvo %d", v)
		}
	}
	now = now.Add(31 * time.Second)
	if v, _ := c.Get(context.Background(), "a", load); v != 2 || loads != 2 {
		t.Fatalf("tras el TTL debía recargar: v=%d loads=%d", v, loads)
	}
}

func TestServesStaleWhenUpstreamFails(t *testing.T) {
	now := time.Unix(1000, 0)
	c := New[string](10*time.Second, time.Minute, 10)
	c.now = func() time.Time { return now }
	_, _ = c.Get(context.Background(), "k", func(context.Context) (string, error) { return "bueno", nil })
	fail := func(context.Context) (string, error) { return "", errors.New("caído") }

	now = now.Add(30 * time.Second) // caducado pero dentro de staleFor
	if v, err := c.Get(context.Background(), "k", fail); err != nil || v != "bueno" {
		t.Fatalf("debía servir lo caducado: %q %v", v, err)
	}
	now = now.Add(10 * time.Minute) // demasiado viejo
	if _, err := c.Get(context.Background(), "k", fail); err == nil {
		t.Fatal("pasado staleFor debía devolver el error")
	}
	if _, err := c.Get(context.Background(), "nuevo", fail); err == nil {
		t.Fatal("sin valor previo debía devolver el error")
	}
}

func TestConcurrentLoadsCollapse(t *testing.T) {
	c := New[int](time.Minute, time.Minute, 10)
	var loads atomic.Int32
	release := make(chan struct{})
	load := func(context.Context) (int, error) { loads.Add(1); <-release; return 7, nil }
	var wg sync.WaitGroup
	for i := 0; i < 50; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if v, err := c.Get(context.Background(), "k", load); err != nil || v != 7 {
				t.Errorf("v=%d err=%v", v, err)
			}
		}()
	}
	time.Sleep(50 * time.Millisecond)
	close(release)
	wg.Wait()
	if n := loads.Load(); n != 1 {
		t.Fatalf("50 peticiones simultáneas debían hacer 1 carga, hicieron %d", n)
	}
}

func TestMaxEntriesEvictsOldest(t *testing.T) {
	now := time.Unix(1000, 0)
	c := New[int](time.Hour, time.Hour, 3)
	c.now = func() time.Time { now = now.Add(time.Second); return now }
	for _, k := range []string{"a", "b", "c", "d"} {
		_, _ = c.Get(context.Background(), k, func(context.Context) (int, error) { return 1, nil })
	}
	if c.Len() != 3 {
		t.Fatalf("esperaba 3 entradas, hay %d", c.Len())
	}
	if _, ok := c.items["a"]; ok {
		t.Fatal("debía expulsar la más antigua (a)")
	}
}
