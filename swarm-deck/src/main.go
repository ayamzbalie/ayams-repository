//go:build js && wasm

package main

import (
	"encoding/json"
	"syscall/js"
)

// swarmSimulate menerima konfigurasi JSON dari antarmuka dan
// mengembalikan hasil simulasi sebagai JSON.
func swarmSimulate(_ js.Value, args []js.Value) any {
	if len(args) < 1 {
		return `{"error":"input kosong"}`
	}
	var in Input
	if err := json.Unmarshal([]byte(args[0].String()), &in); err != nil {
		return `{"error":"input tidak valid"}`
	}
	out, err := json.Marshal(Simulate(in))
	if err != nil {
		return `{"error":"gagal menyusun hasil"}`
	}
	return string(out)
}

func main() {
	js.Global().Set("swarmSimulate", js.FuncOf(swarmSimulate))
	js.Global().Set("swarmReady", true)
	select {}
}
