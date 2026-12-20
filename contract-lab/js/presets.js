// Built-in contract presets. One is intentionally buggy to find.
window.ContractPresets = [
  {
    id: "sort", name: "Sortir naik", generator: "intArray",
    fnBody: "return [...input].sort((a, b) => a - b);",
    requires: "true",
    ensures: "output.length === input.length && output.every((v, i) => i === 0 || output[i - 1] <= v) && [...output].sort((a,b)=>a-b).join() === [...input].sort((a,b)=>a-b).join()",
    note: "Hasil harus terurut dan berisi elemen yang sama.",
  },
  {
    id: "clamp", name: "Clamp 0..100", generator: "int",
    fnBody: "return Math.max(0, Math.min(100, input));",
    requires: "true",
    ensures: "output >= 0 && output <= 100 && (input < 0 ? output === 0 : input > 100 ? output === 100 : output === input)",
    note: "Nilai dijepit ke rentang 0 sampai 100.",
  },
  {
    id: "dedupe-bug", name: "Dedupe (ada bug)", generator: "intArray",
    fnBody: "const seen = new Set(); const out = [];\nfor (const v of input) { if (!seen.has(v)) { seen.add(v); if (v !== 0) out.push(v); } }\nreturn out;",
    requires: "true",
    ensures: "new Set(output).size === output.length && [...new Set(input)].every(v => output.includes(v))",
    note: "Sengaja dibuat bug: angka 0 hilang. Temukan counterexample-nya.",
  },
  {
    id: "reverse", name: "Balik string", generator: "string",
    fnBody: "return [...input].reverse().join('');",
    requires: "true",
    ensures: "output.length === input.length && [...output].reverse().join('') === input",
    note: "Membalik dua kali harus kembali seperti semula.",
  },
  {
    id: "max", name: "Nilai maksimum", generator: "intArray",
    fnBody: "return input.length ? Math.max(...input) : null;",
    requires: "input.length > 0",
    ensures: "input.includes(output) && input.every(v => v <= output)",
    note: "requires menyaring array kosong sebelum diuji.",
  },
  {
    id: "abs-diff", name: "Selisih mutlak", generator: "pair",
    fnBody: "return Math.abs(input[0] - input[1]);",
    requires: "true",
    ensures: "output >= 0 && output === Math.abs(input[1] - input[0])",
    note: "Selisih mutlak tidak pernah negatif dan simetris.",
  },
];
