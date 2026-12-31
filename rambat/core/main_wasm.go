//go:build js && wasm

package core

import (
	"encoding/json"
	"syscall/js"
)

// Register memasang dua fungsi global untuk antarmuka:
// rambatCheck(jsonModul) -> jsonLaporan, dan rambatReset().
func Register() {
	engine := NewEngine()
	js.Global().Set("rambatCheck", js.FuncOf(func(this js.Value, args []js.Value) any {
		if len(args) < 1 {
			return `{"error":"argumen modul kosong"}`
		}
		var inputs []ModuleInput
		if err := json.Unmarshal([]byte(args[0].String()), &inputs); err != nil {
			return `{"error":"JSON modul tidak valid"}`
		}
		out, err := json.Marshal(engine.Check(inputs))
		if err != nil {
			return `{"error":"gagal menyusun laporan"}`
		}
		return string(out)
	}))
	js.Global().Set("rambatReset", js.FuncOf(func(this js.Value, args []js.Value) any {
		engine.Reset()
		return nil
	}))
}
