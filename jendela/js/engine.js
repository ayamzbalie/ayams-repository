/* Jembatan ke inti C: tulis HTML ke memori wasm, baca laporan JSON. */
window.JendelaEngine = (() => {
  let ex = null;
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  async function load() {
    const res = await fetch("jendela.wasm");
    if (!res.ok) throw new Error("jendela.wasm tidak termuat (" + res.status + ")");
    const { instance } = await WebAssembly.instantiate(await res.arrayBuffer(), {});
    ex = instance.exports;
    return true;
  }

  function writeInput(text) {
    const data = enc.encode(text);
    const cap = ex.in_cap();
    const slice = data.length > cap - 1 ? data.slice(0, cap - 1) : data;
    new Uint8Array(ex.memory.buffer).set(slice, ex.in_ptr());
    return slice.length;
  }

  function readOutput(len) {
    const mem = new Uint8Array(ex.memory.buffer);
    return JSON.parse(dec.decode(mem.slice(ex.out_ptr(), ex.out_ptr() + len)));
  }

  return {
    load,
    render(html, viewport) {
      const n = writeInput(html);
      return readOutput(ex.render(n, viewport));
    },
    relayout(viewport) {
      return readOutput(ex.relayout(viewport));
    },
    query(selector) {
      const n = writeInput(selector);
      return readOutput(ex.query(n));
    }
  };
})();
