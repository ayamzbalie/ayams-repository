package core

import (
	"fmt"
	"hash/fnv"
	"time"
)

// fingerprint adalah sidik jari pendek FNV-1a untuk isi atau tanda tangan.
func fingerprint(s string) string {
	h := fnv.New64a()
	_, _ = h.Write([]byte(s))
	return fmt.Sprintf("%08x", uint32(h.Sum64()))
}

// cacheEntry menyimpan hasil pemeriksaan terakhir satu modul.
type cacheEntry struct {
	hash    string
	sigHash string
	diags   []Diagnostic
}

// Engine menyimpan cache antar putaran pemeriksaan.
// Satu Engine dipakai selama halaman terbuka; Reset mengosongkannya.
type Engine struct {
	cache map[string]cacheEntry
}

// NewEngine membuat mesin dengan cache kosong.
func NewEngine() *Engine {
	return &Engine{cache: map[string]cacheEntry{}}
}

// Reset mengosongkan cache, seolah proses pemeriksaan baru dimulai.
func (e *Engine) Reset() {
	e.cache = map[string]cacheEntry{}
}

