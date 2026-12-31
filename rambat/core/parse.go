package core

import (
	"fmt"
	"strings"
)

// validTypes adalah tipe yang dikenal bahasa mini Rambat.
var validTypes = map[string]bool{"int": true, "text": true, "bool": true}

// token adalah potongan leksikal terkecil dari sumber modul.
type token struct {
	text string
	line int
}

// tokenize memecah sumber menjadi token; komentar diawali // dibuang.
func tokenize(src string) []token {
	var toks []token
	line := 1
	i := 0
	for i < len(src) {
		c := src[i]
		switch {
		case c == '\n':
			line++
			i++
		case c == ' ' || c == '\t' || c == '\r':
			i++
		case c == '/' && i+1 < len(src) && src[i+1] == '/':
			for i < len(src) && src[i] != '\n' {
				i++
			}
		case c == '"' || c == '\'':
			j := i + 1
			for j < len(src) && src[j] != c && src[j] != '\n' {
				j++
			}
			end := j
			if end < len(src) {
				end++
			}
			toks = append(toks, token{src[i:end], line})
			i = end
		case isIdentStart(c):
			j := i
			for j < len(src) && isIdentPart(src[j]) {
				j++
			}
			toks = append(toks, token{src[i:j], line})
			i = j
		case c >= '0' && c <= '9':
			j := i
			for j < len(src) && src[j] >= '0' && src[j] <= '9' {
				j++
			}
			toks = append(toks, token{src[i:j], line})
			i = j
		case c == '-' && i+1 < len(src) && src[i+1] == '>':
			toks = append(toks, token{"->", line})
			i += 2
		default:
			toks = append(toks, token{string(c), line})
			i++
		}
	}
	return toks
}

func isIdentStart(c byte) bool {
	return c == '_' || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')
}

func isIdentPart(c byte) bool {
	return isIdentStart(c) || (c >= '0' && c <= '9')
}

// parser menelusuri token satu modul.
type parser struct {
	toks []token
	pos  int
	mod  string
	diag []Diagnostic
}

func (p *parser) peek() token {
	if p.pos >= len(p.toks) {
		line := 1
		if len(p.toks) > 0 {
			line = p.toks[len(p.toks)-1].line
		}
		return token{"", line}
	}
	return p.toks[p.pos]
}

func (p *parser) next() token {
	t := p.peek()
	if p.pos < len(p.toks) {
		p.pos++
	}
	return t
}

func (p *parser) expect(want string) bool {
	got := p.next()
	if got.text != want {
		p.diag = append(p.diag, Diagnostic{p.mod, got.line,
			fmt.Sprintf("diharapkan %q, ketemu %q", want, got.text)})
		return false
	}
	return true
}

// parseModule membaca seluruh deklarasi fungsi dalam satu modul.
func parseModule(name, source string) parsedModule {
	pm := parsedModule{name: name, source: source}
	p := &parser{toks: tokenize(source), mod: name}
	for p.pos < len(p.toks) {
		if p.peek().text != "fn" {
			t := p.next()
			p.diag = append(p.diag, Diagnostic{name, t.line,
				fmt.Sprintf("token %q di luar deklarasi fungsi", t.text)})
			continue
		}
		if d, ok := p.parseDecl(); ok {
			d.module = name
			pm.decls = append(pm.decls, d)
			collectCalls(d.body, &pm.calls)
		}
	}
	pm.diags = p.diag
	pm.hash = fingerprint(source)
	pm.sigHash = fingerprint(signatureText(pm.decls))
	return pm
}

// parseDecl membaca satu deklarasi: fn nama(a: int) -> bool { return ... }
func (p *parser) parseDecl() (decl, bool) {
	start := p.next() // "fn"
	d := decl{line: start.line}
	nameTok := p.next()
	if nameTok.text == "" || !isIdentStart(nameTok.text[0]) {
		p.diag = append(p.diag, Diagnostic{p.mod, nameTok.line, "nama fungsi tidak valid"})
		return d, false
	}
	d.name = nameTok.text
	if !p.expect("(") {
		return d, false
	}
	for p.peek().text != ")" && p.peek().text != "" {
		pn := p.next()
		if !p.expect(":") {
			return d, false
		}
		pt := p.next()
		if !validTypes[pt.text] {
			p.diag = append(p.diag, Diagnostic{p.mod, pt.line,
				fmt.Sprintf("tipe %q tidak dikenal (int, text, bool)", pt.text)})
		}
		d.params = append(d.params, param{pn.text, pt.text})
		if p.peek().text == "," {
			p.next()
		}
	}
	if !p.expect(")") || !p.expect("->") {
		return d, false
	}
	ret := p.next()
	if !validTypes[ret.text] {
		p.diag = append(p.diag, Diagnostic{p.mod, ret.line,
			fmt.Sprintf("tipe kembali %q tidak dikenal (int, text, bool)", ret.text)})
	}
	d.ret = ret.text
	if !p.expect("{") || !p.expect("return") {
		return d, false
	}
	body, ok := p.parseExpr()
	if !ok {
		return d, false
	}
	d.body = body
	if !p.expect("}") {
		return d, false
	}
	return d, true
}

// parseExpr membaca panggilan, variabel, atau literal.
func (p *parser) parseExpr() (expr, bool) {
	t := p.next()
	switch {
	case t.text == "":
		p.diag = append(p.diag, Diagnostic{p.mod, t.line, "return kosong"})
		return expr{}, false
	case t.text[0] == '"' || t.text[0] == '\'':
		return expr{kind: "text", line: t.line}, true
	case t.text[0] >= '0' && t.text[0] <= '9':
		return expr{kind: "int", line: t.line}, true
	case t.text == "true" || t.text == "false":
		return expr{kind: "bool", line: t.line}, true
	case isIdentStart(t.text[0]):
		if p.peek().text != "(" {
			return expr{kind: "var", name: t.text, line: t.line}, true
		}
		p.next() // "("
		e := expr{kind: "call", name: t.text, line: t.line}
		for p.peek().text != ")" && p.peek().text != "" {
			arg, ok := p.parseExpr()
			if !ok {
				return e, false
			}
			e.args = append(e.args, arg)
			if p.peek().text == "," {
				p.next()
			}
		}
		if !p.expect(")") {
			return e, false
		}
		return e, true
	default:
		p.diag = append(p.diag, Diagnostic{p.mod, t.line,
			fmt.Sprintf("ekspresi %q tidak dikenal", t.text)})
		return expr{}, false
	}
}

// collectCalls mencatat nama fungsi yang dipanggil, tanpa duplikat berurutan.
func collectCalls(e expr, out *[]string) {
	if e.kind != "call" {
		return
	}
	seen := false
	for _, n := range *out {
		if n == e.name {
			seen = true
		}
	}
	if !seen {
		*out = append(*out, e.name)
	}
	for _, a := range e.args {
		collectCalls(a, out)
	}
}

// signatureText merangkai tanda tangan semua fungsi dalam modul.
// Isi badan fungsi tidak ikut: mengubah badan saja tidak menginvalidasi
// modul lain, dan itulah inti pemeriksaan inkremental.
func signatureText(decls []decl) string {
	var b strings.Builder
	for _, d := range decls {
		b.WriteString(d.name)
		b.WriteString("(")
		for i, prm := range d.params {
			if i > 0 {
				b.WriteString(",")
			}
			b.WriteString(prm.typ)
		}
		b.WriteString(")->")
		b.WriteString(d.ret)
		b.WriteString(";")
	}
	return b.String()
}
