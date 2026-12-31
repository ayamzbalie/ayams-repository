// Package core adalah mesin pemeriksaan tipe inkremental Rambat.
//
// Bahasa mininya sengaja kecil: setiap modul berisi deklarasi fungsi
// "fn nama(a: int, b: text) -> bool { return panggilan(a) }".
// Yang diuji bukan bahasanya, melainkan perilaku cache-nya: modul hanya
// diperiksa ulang bila isinya berubah atau tanda tangan modul yang ia
// panggil berubah.
package core

// ModuleInput adalah satu modul yang dikirim antarmuka.
type ModuleInput struct {
	Name   string `json:"name"`
	Source string `json:"source"`
}

// Diagnostic adalah satu temuan pemeriksaan pada satu modul.
type Diagnostic struct {
	Module  string `json:"module"`
	Line    int    `json:"line"`
	Message string `json:"message"`
}

// ModuleResult merangkum nasib satu modul pada satu putaran pemeriksaan.
type ModuleResult struct {
	Name        string       `json:"name"`
	Rechecked   bool         `json:"rechecked"`
	Reason      string       `json:"reason"`
	Fingerprint string       `json:"fingerprint"`
	DependsOn   []string     `json:"dependsOn"`
	Diagnostics []Diagnostic `json:"diagnostics"`
	Functions   []string     `json:"functions"`
}

// Edge adalah satu rel dependensi dari pemanggil ke pemilik fungsi.
type Edge struct {
	From string `json:"from"`
	To   string `json:"to"`
	Via  string `json:"via"`
}

// Report adalah hasil satu putaran pemeriksaan seluruh codebase.
type Report struct {
	Modules     []ModuleResult `json:"modules"`
	Edges       []Edge         `json:"edges"`
	Order       []string       `json:"order"`
	Rechecked   int            `json:"rechecked"`
	Cached      int            `json:"cached"`
	Total       int            `json:"total"`
	Errors      int            `json:"errors"`
	Wave        []string       `json:"wave"`
	FullCheckMs float64        `json:"fullCheckMs"`
	SavedPct    int            `json:"savedPct"`
}

// param adalah satu parameter fungsi.
type param struct {
	name string
	typ  string
}

// decl adalah satu deklarasi fungsi hasil parse.
type decl struct {
	name   string
	params []param
	ret    string
	body   expr
	line   int
	module string
}

// expr adalah isi return: panggilan, variabel, atau literal.
type expr struct {
	kind string // "call", "var", "int", "text", "bool"
	name string
	args []expr
	line int
}

// parsedModule adalah hasil parse satu modul beserta diagnostik parse-nya.
type parsedModule struct {
	name    string
	source  string
	decls   []decl
	diags   []Diagnostic
	calls   []string // nama fungsi yang dipanggil, urut kemunculan
	hash    string // sidik jari isi penuh
	sigHash string // sidik jari tanda tangan saja
}
