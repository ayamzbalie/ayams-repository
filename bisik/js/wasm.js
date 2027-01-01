// Jembatan tipis ke mesin Rust. JavaScript hanya mengantar sampel dan
// membaca JSON; semua perhitungan DSP terjadi di WebAssembly.

export class BisikEngine {
  constructor(instance) {
    this.exports = instance.exports;
    this.memory = instance.exports.memory;
  }

  static async load(url = "assets/bisik.wasm") {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`gagal memuat mesin (${response.status})`);
    const bytes = await response.arrayBuffer();
    const { instance } = await WebAssembly.instantiate(bytes, {});
    return new BisikEngine(instance);
  }

  #inputView() {
    const ptr = this.exports.bisik_input_ptr();
    const cap = this.exports.bisik_input_cap();
    return new Float32Array(this.memory.buffer, ptr, cap);
  }

  #readJson(length) {
    const ptr = this.exports.bisik_output_ptr();
    const bytes = new Uint8Array(this.memory.buffer, ptr, length);
    return JSON.parse(new TextDecoder().decode(bytes.slice()));
  }

  /** Kata contoh sintetis dari Rust; mengembalikan salinan sampelnya. */
  synth(kind, seed) {
    const len = this.exports.bisik_synth(kind, seed);
    return this.#inputView().slice(0, len);
  }

  /** Menganalisis sampel mono 16 kHz pada lebar kuantisasi tertentu. */
  analyze(samples, bits) {
    const view = this.#inputView();
    const len = Math.min(samples.length, view.length);
    view.set(samples.subarray(0, len));
    const outLen = this.exports.bisik_analyze(len, bits);
    return this.#readJson(outLen);
  }

  enroll(slot) {
    return this.exports.bisik_enroll(slot);
  }

  templateFrames(slot) {
    return this.exports.bisik_template_frames(slot);
  }

  match() {
    return this.#readJson(this.exports.bisik_match());
  }
}
