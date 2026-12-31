package core

import "fmt"

// symbolTable memetakan nama fungsi ke deklarasinya di seluruh codebase.
type symbolTable struct {
	byName map[string]decl
	owner  map[string]string
	diags  []Diagnostic
}

// buildSymbols mengumpulkan semua deklarasi dan menandai nama ganda.
func buildSymbols(mods []parsedModule) symbolTable {
	st := symbolTable{byName: map[string]decl{}, owner: map[string]string{}}
	for _, m := range mods {
		for _, d := range m.decls {
			if prev, dup := st.owner[d.name]; dup {
				st.diags = append(st.diags, Diagnostic{m.name, d.line,
					fmt.Sprintf("fungsi %s sudah dideklarasikan di modul %s", d.name, prev)})
				continue
			}
			st.byName[d.name] = d
			st.owner[d.name] = m.name
		}
	}
	return st
}

// checkModule memeriksa tipe satu modul terhadap tabel simbol global.
func checkModule(m parsedModule, st symbolTable) []Diagnostic {
	diags := append([]Diagnostic{}, m.diags...)
	for _, d := range m.decls {
		vars := map[string]string{}
		for _, prm := range d.params {
			vars[prm.name] = prm.typ
		}
		got := typeOf(d.body, vars, st, m.name, &diags)
		if got != "" && got != d.ret {
			diags = append(diags, Diagnostic{m.name, d.body.line,
				fmt.Sprintf("%s mengembalikan %s, tanda tangannya menjanjikan %s", d.name, got, d.ret)})
		}
	}
	return diags
}

// typeOf menentukan tipe ekspresi; string kosong berarti tidak diketahui
// karena sudah ada diagnostik yang menjelaskannya.
func typeOf(e expr, vars map[string]string, st symbolTable, mod string, diags *[]Diagnostic) string {
	switch e.kind {
	case "int", "text", "bool":
		return e.kind
	case "var":
		t, ok := vars[e.name]
		if !ok {
			*diags = append(*diags, Diagnostic{mod, e.line,
				fmt.Sprintf("variabel %s tidak ada di parameter", e.name)})
			return ""
		}
		return t
	case "call":
		callee, ok := st.byName[e.name]
		if !ok {
			*diags = append(*diags, Diagnostic{mod, e.line,
				fmt.Sprintf("fungsi %s tidak ditemukan di modul mana pun", e.name)})
			return ""
		}
		if len(e.args) != len(callee.params) {
			*diags = append(*diags, Diagnostic{mod, e.line,
				fmt.Sprintf("%s menerima %d argumen, dipanggil dengan %d",
					e.name, len(callee.params), len(e.args))})
			return callee.ret
		}
		for i, arg := range e.args {
			got := typeOf(arg, vars, st, mod, diags)
			want := callee.params[i].typ
			if got != "" && got != want {
				*diags = append(*diags, Diagnostic{mod, arg.line,
					fmt.Sprintf("argumen %d %s bertipe %s, diharapkan %s",
						i+1, callee.params[i].name, got, want)})
			}
		}
		return callee.ret
	}
	return ""
}
