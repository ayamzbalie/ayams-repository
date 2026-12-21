import { normalizeWhitespace } from './ansi.js';
import { chunkLines, severityOf } from './chunker.js';
import { dedupeLines, dropNoise } from './dedupe.js';
import { buildIndex, searchIndex } from './bm25.js';
import { redactSecrets } from './redactor.js';
import { summarize, verdict } from './stats.js';
import { PRESETS } from './presets.js';
import { parseQuery, filterResults, highlight } from './query.js';
import { buildPack, downloadText, copyText } from './pack.js';
import { loadPrefs, savePrefs, pushHistory } from './storage.js';
import { validateInput, readFileAsText } from './validate.js';
import { formatNumber } from './tokenizer.js';

const { createApp, ref, computed, reactive, onMounted } = Vue;
createApp({
  setup() {
    const prefs = loadPrefs();
    const raw = ref(''); const query = ref(''); const error = ref('');
    const results = ref([]); const selected = ref(new Set());
    const searched = ref(false); const copied = ref(false);
    const activePreset = ref(''); const title = ref('output tool');
    const history = ref(prefs.history || []);
    const opt = reactive({ dedupe: true, noise: true, redact: true, errorsOnly: false, ...(prefs.opt || {}) });
    const queryBox = ref(null);
    let cleanedCache = ''; let metaCache = { deduped: 0, noise: 0, secrets: 0, chunks: 0, vocab: 0 };

    function process() {
      const v = validateInput(raw.value);
      error.value = v.ok ? '' : v.message;
      if (!v.ok) { results.value = []; return null; }
      let text = normalizeWhitespace(raw.value);
      let secrets = 0;
      if (opt.redact) { const r = redactSecrets(text); text = r.text; secrets = r.count; }
      let lines = text.split('\n'); let deduped = 0, noise = 0;
      if (opt.noise) { const r = dropNoise(lines); lines = r.lines; noise = r.removed; }
      if (opt.dedupe) { const r = dedupeLines(lines); lines = r.lines; deduped = r.removed; }
      cleanedCache = lines.join('\n');
      const chunks = chunkLines(lines);
      const index = buildIndex(chunks);
      metaCache = { deduped, noise, secrets, chunks: chunks.length, vocab: index.vocab };
      return index;
    }
    function runSearch() {
      const index = process(); searched.value = true;
      if (!index) return;
      const parsed = parseQuery(query.value || 'error failed');
      let found = filterResults(searchIndex(index, parsed.plain, 24), parsed);
      if (opt.errorsOnly) found.sort((a, b) => (severityOf(b.text) === 'error') - (severityOf(a.text) === 'error') || b.score - a.score);
      results.value = found.slice(0, 10);
      selected.value = new Set(results.value.slice(0, 5).map(r => r.id));
      history.value = pushHistory(history.value, query.value);
      savePrefs({ history: history.value, opt: { ...opt } });
    }
    function loadPreset(p) {
      activePreset.value = p.id; title.value = p.label;
      raw.value = p.make(); query.value = p.query; runSearch();
    }
    async function onFile(ev) {
      const file = ev.target.files[0]; if (!file) return;
      try { raw.value = await readFileAsText(file); title.value = file.name; activePreset.value = ''; runSearch(); }
      catch (e) { error.value = e.message; }
    }
    function toggle(id) {
      const next = new Set(selected.value);
      next.has(id) ? next.delete(id) : next.add(id); selected.value = next;
    }
    const chosen = computed(() => results.value.filter(r => selected.value.has(r.id)));
    const stats = computed(() => {
      if (!raw.value.trim()) return null;
      return summarize({ rawText: raw.value, cleanedText: cleanedCache, packText: packText.value, ...metaCache });
    });
    const packText = computed(() => {
      if (!chosen.value.length) return '';
      const s = stats.value;
      return buildPack({ title: title.value, query: query.value, results: chosen.value,
        statsLine: s ? `Token mentah ±${formatNumber(s.rawTokens)} → pack ini saja yang masuk konteks.` : '' });
    });
    const verdictText = computed(() => stats.value ? verdict(stats.value.savedPct) : '');
    async function copyPack() { copied.value = await copyText(packText.value); setTimeout(() => copied.value = false, 1600); }
    function downloadPack() { downloadText('context-pack.md', packText.value); }
    onMounted(() => {
      loadPreset(PRESETS[0]);
      addEventListener('keydown', e => {
        if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) { e.preventDefault(); queryBox.value?.focus(); }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); queryBox.value?.focus(); }
      });
    });
    return { raw, query, error, results, selected, searched, copied, activePreset, history, opt, queryBox,
      presets: PRESETS, stats, packText, verdictText, runSearch, loadPreset, onFile, toggle,
      copyPack, downloadPack, highlight, severity: severityOf, fmt: formatNumber };
  }
}).mount('#app');
