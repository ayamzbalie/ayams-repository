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

// Check memeriksa codebase secara inkremental.
//
// Aturan invalidasi:
//   - modul yang isinya berubah diperiksa ulang;
//   - bila tanda tangan modul itu ikut berubah, semua modul yang
//     bergantung padanya (langsung atau berantai) ikut diperiksa ulang;
//   - mengubah badan fungsi saja tidak menginvalidasi modul lain;
//   - modul yang tidak tersentuh memakai diagnostik dari cache.
func (e *Engine) Check(inputs []ModuleInput) Report {
	start := time.Now()
	mods := make([]parsedModule, 0, len(inputs))
	names := make([]string, 0, len(inputs))
	for _, in := range inputs {
		mods = append(mods, parseModule(in.Name, in.Source))
		names = append(names, in.Name)
	}
	st := buildSymbols(mods)
	edges, deps := buildEdges(mods, st)
	order := topoOrder(names, deps)
	rev := dependentsOf(names, deps)

	// Tentukan modul yang berubah dan yang tanda tangannya berubah.
	reason := map[string]string{}
	sigChanged := map[string]bool{}
	for _, m := range mods {
		prev, known := e.cache[m.name]
		switch {
		case !known:
			reason[m.name] = "belum pernah diperiksa"
			sigChanged[m.name] = true
		case prev.hash != m.hash:
			if prev.sigHash != m.sigHash {
				reason[m.name] = "tanda tangan berubah"
				sigChanged[m.name] = true
			} else {
				reason[m.name] = "isi berubah, tanda tangan sama"
			}
		}
	}

	// Rambatkan invalidasi dari modul bertanda tangan berubah ke
	// semua yang bergantung padanya, berantai mengikuti rel terbalik.
	queue := make([]string, 0)
	for n := range sigChanged {
		queue = append(queue, n)
	}
	for len(queue) > 0 {
		cur := queue[0]
		queue = queue[1:]
		for _, dependent := range rev[cur] {
			if _, already := reason[dependent]; !already {
				reason[dependent] = "bergantung pada " + cur
				queue = append(queue, dependent)
			}
		}
	}

	byName := map[string]parsedModule{}
	for _, m := range mods {
		byName[m.name] = m
	}
	dupDiags := map[string][]Diagnostic{}
	for _, d := range st.diags {
		dupDiags[d.Module] = append(dupDiags[d.Module], d)
	}

	report := Report{Edges: edges, Order: order, Total: len(mods)}
	for _, name := range order {
		m := byName[name]
		_, recheck := reason[name]
		var diags []Diagnostic
		if recheck {
			diags = append(checkModule(m, st), dupDiags[name]...)
			e.cache[name] = cacheEntry{hash: m.hash, sigHash: m.sigHash, diags: diags}
			report.Rechecked++
			report.Wave = append(report.Wave, name)
		} else {
			diags = e.cache[name].diags
			report.Cached++
		}
		fns := make([]string, 0, len(m.decls))
		for _, d := range m.decls {
			fns = append(fns, d.name)
		}
		r := reason[name]
		if !recheck {
			r = "dari cache"
		}
		report.Modules = append(report.Modules, ModuleResult{
			Name:        name,
			Rechecked:   recheck,
			Reason:      r,
			Fingerprint: m.sigHash,
			DependsOn:   deps[name],
			Diagnostics: diags,
			Functions:   fns,
		})
		report.Errors += len(diags)
	}
	if report.Total > 0 {
		report.SavedPct = report.Cached * 100 / report.Total
	}
	// Perkiraan biaya pemeriksaan penuh: ukur parse+cek semua modul
	// sekali, supaya angka pembandingnya berasal dari kerja nyata.
	report.FullCheckMs = measureFullCheck(mods, st, start)
	return report
}

// measureFullCheck menjalankan pemeriksaan penuh sebagai pembanding waktu.
func measureFullCheck(mods []parsedModule, st symbolTable, since time.Time) float64 {
	for _, m := range mods {
		_ = checkModule(m, st)
	}
	return float64(time.Since(since).Microseconds()) / 1000.0
}
