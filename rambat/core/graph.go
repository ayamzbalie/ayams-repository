package core

import "sort"

// buildEdges mengubah panggilan fungsi menjadi rel antar modul.
// Panggilan ke fungsi sendiri tidak membuat rel.
func buildEdges(mods []parsedModule, st symbolTable) ([]Edge, map[string][]string) {
	var edges []Edge
	deps := map[string][]string{}
	seen := map[string]bool{}
	for _, m := range mods {
		for _, call := range m.calls {
			owner, ok := st.owner[call]
			if !ok || owner == m.name {
				continue
			}
			key := m.name + "->" + owner + ":" + call
			if seen[key] {
				continue
			}
			seen[key] = true
			edges = append(edges, Edge{From: m.name, To: owner, Via: call})
			if !contains(deps[m.name], owner) {
				deps[m.name] = append(deps[m.name], owner)
			}
		}
	}
	for k := range deps {
		sort.Strings(deps[k])
	}
	sort.Slice(edges, func(i, j int) bool {
		if edges[i].From != edges[j].From {
			return edges[i].From < edges[j].From
		}
		return edges[i].Via < edges[j].Via
	})
	return edges, deps
}

func contains(list []string, s string) bool {
	for _, v := range list {
		if v == s {
			return true
		}
	}
	return false
}

// topoOrder mengurutkan modul dari yang tidak bergantung pada siapa pun
// ke yang paling bergantung; urutan ini juga urutan gelombang cek ulang.
// Siklus dependensi tidak menggantungkan proses: sisa modul ditambahkan
// apa adanya di akhir.
func topoOrder(names []string, deps map[string][]string) []string {
	done := map[string]bool{}
	var order []string
	for len(order) < len(names) {
		progress := false
		for _, n := range names {
			if done[n] {
				continue
			}
			ready := true
			for _, d := range deps[n] {
				if !done[d] {
					ready = false
				}
			}
			if ready {
				done[n] = true
				order = append(order, n)
				progress = true
			}
		}
		if !progress {
			for _, n := range names {
				if !done[n] {
					done[n] = true
					order = append(order, n)
				}
			}
		}
	}
	return order
}

// dependentsOf membalik peta dependensi: siapa saja yang memanggil modul ini.
func dependentsOf(names []string, deps map[string][]string) map[string][]string {
	rev := map[string][]string{}
	for _, n := range names {
		for _, d := range deps[n] {
			rev[d] = append(rev[d], n)
		}
	}
	return rev
}
