// ContractLab core: seeded RNG, generators, shrinker, contract runner.
// Pure logic, no DOM. Works in browser (window.ContractCore) and Node.
(function (global) {
  "use strict";

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function intIn(rng, lo, hi) {
    return lo + Math.floor(rng() * (hi - lo + 1));
  }

  const generators = {
    intArray(rng) {
      const n = intIn(rng, 0, 12);
      return Array.from({ length: n }, () => intIn(rng, -50, 50));
    },
    sortedArray(rng) {
      return generators.intArray(rng).sort((a, b) => a - b);
    },
    int(rng) { return intIn(rng, -100, 100); },
    pair(rng) { return [intIn(rng, -50, 50), intIn(rng, -50, 50)]; },
    string(rng) {
      const chars = "abcXYZ 019";
      const n = intIn(rng, 0, 14);
      return Array.from({ length: n }, () => chars[intIn(rng, 0, chars.length - 1)]).join("");
    },
  };

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  // Try to shrink a failing input: shorter arrays, values toward zero.
  function shrinkCandidates(input) {
    const out = [];
    if (Array.isArray(input)) {
      for (let i = 0; i < input.length; i++) {
        const c = clone(input); c.splice(i, 1); out.push(c);
      }
      input.forEach((v, i) => {
        if (typeof v === "number" && v !== 0) {
          const c = clone(input); c[i] = Math.trunc(v / 2); out.push(c);
          const z = clone(input); z[i] = 0; out.push(z);
        }
      });
    } else if (typeof input === "number" && input !== 0) {
      out.push(Math.trunc(input / 2), 0);
    } else if (typeof input === "string" && input.length) {
      out.push(input.slice(0, Math.floor(input.length / 2)), input.slice(1), "");
    }
    return out;
  }

  function compile(expr, params) {
    // Expressions are the user's own code, evaluated locally in their browser.
    return new Function(...params, '"use strict"; return (' + expr + ");");
  }

  function compileFn(body) {
    return new Function("input", '"use strict";\n' + body);
  }

  // spec: {fnBody, requires, ensures, generator, runs, seed}
  // requires(input), ensures(input, output)
  function runContract(spec) {
    const fn = compileFn(spec.fnBody);
    const req = spec.requires.trim() ? compile(spec.requires, ["input"]) : () => true;
    const ens = compile(spec.ensures, ["input", "output"]);
    const gen = generators[spec.generator] || generators.intArray;
    const rng = mulberry32(spec.seed || 42);
    const runs = Math.min(Math.max(spec.runs || 200, 1), 5000);
    let tested = 0, skipped = 0;
    const started = Date.now();

    function check(input) {
      if (!req(clone(input))) return "skip";
      let output;
      try { output = fn(clone(input)); }
      catch (e) { return { error: String(e && e.message || e), output: undefined }; }
      let ok;
      try { ok = !!ens(clone(input), clone(output)); }
      catch (e) { return { error: "ensures: " + String(e && e.message || e), output }; }
      return ok ? "pass" : { output };
    }

    for (let i = 0; i < runs; i++) {
      const input = gen(rng);
      const r = check(input);
      if (r === "skip") { skipped++; continue; }
      tested++;
      if (r !== "pass") {
        // shrink to a minimal counterexample
        let best = input, bestOut = r.output, bestErr = r.error;
        let improved = true, guard = 0;
        while (improved && guard++ < 60) {
          improved = false;
          for (const cand of shrinkCandidates(best)) {
            const cr = check(cand);
            if (cr !== "pass" && cr !== "skip") {
              best = cand; bestOut = cr.output; bestErr = cr.error;
              improved = true; break;
            }
          }
        }
        return {
          ok: false, tested, skipped, runs,
          counterexample: best, output: bestOut, error: bestErr || null,
          originalInput: input, ms: Date.now() - started,
        };
      }
    }
    return { ok: true, tested, skipped, runs, ms: Date.now() - started };
  }

  const api = { mulberry32, intIn, generators, shrinkCandidates, runContract, clone };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.ContractCore = api;
})(typeof window !== "undefined" ? window : globalThis);
