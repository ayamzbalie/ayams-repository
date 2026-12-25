package main

import (
	"strconv"
	"strings"
)

// sprintf adalah formatter kecil untuk pesan log (%s dan %.0f saja),
// supaya binary WebAssembly tidak perlu membawa paket fmt yang besar.
func sprintf(format string, args ...any) string {
	var b strings.Builder
	ai := 0
	for i := 0; i < len(format); i++ {
		if format[i] == '%' && ai < len(args) {
			if strings.HasPrefix(format[i:], "%.0f") {
				if v, ok := args[ai].(float64); ok {
					b.WriteString(strconv.FormatFloat(v, 'f', 0, 64))
				}
				i += 3
				ai++
				continue
			}
			if format[i+1] == 's' {
				if v, ok := args[ai].(string); ok {
					b.WriteString(v)
				}
				i++
				ai++
				continue
			}
		}
		b.WriteByte(format[i])
	}
	return b.String()
}
