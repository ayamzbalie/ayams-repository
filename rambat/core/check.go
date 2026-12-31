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

