//go:build js && wasm

package main

import "rambat/core"

func main() {
	core.Register()
	select {}
}
