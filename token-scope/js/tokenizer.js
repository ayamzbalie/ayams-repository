// Heuristic token estimator. Real BPE tokenizers split frequent substrings;
// this approximates that behaviour per content type so totals land close
// enough for budgeting. It is not a provider tokenizer.
const CODE_EXT = new Set(['js','mjs','ts','tsx','jsx','py','java','c','h','cpp','cs','go','rs','rb','php','swift','kt','css','html','json','yml','yaml','toml','sh','sql','lua']);
export function extOf(name=''){const m=String(name).toLowerCase().match(/\.([a-z0-9]+)$/);return m?m[1]:''}
export function kindOf(name=''){const e=extOf(name);if(CODE_EXT.has(e))return 'kode';if(['md','txt','log','csv'].includes(e))return 'teks';return 'teks'}
export function estimateTokens(text='',name=''){
  if(!text) return 0;
  const kind=kindOf(name);
  // Word-ish runs cost roughly 1 token per ~4 chars in prose, less in code
  // where identifiers and punctuation split more aggressively.
  let tokens=0;
  const parts=text.match(/[A-Za-z0-9_]+|[^\sA-Za-z0-9_]/g)||[];
  for(const p of parts){
    if(/^[A-Za-z0-9_]+$/.test(p)){
      const per = kind==='kode' ? 3.4 : 4.1;
      tokens += Math.max(1, Math.ceil(p.length/per));
      if(/[0-9]/.test(p)&&/[A-Za-z]/.test(p)) tokens+=0.5;
    } else {
      tokens += kind==='kode' ? 0.72 : 0.55;
    }
  }
  const newlines=(text.match(/\n/g)||[]).length;
  tokens += newlines*0.12;
  // Non-ASCII (e.g. Indonesian diacritics, CJK) tokenizes denser.
  const nonAscii=(text.match(/[^\x00-\x7F]/g)||[]).length;
  tokens += nonAscii*0.55;
  return Math.max(1,Math.round(tokens));
}
export function analyzeText(text='',name=''){
  const chars=text.length;
  const lines=text?text.split('\n').length:0;
  const words=(text.match(/\S+/g)||[]).length;
  const tokens=estimateTokens(text,name);
  return {tokens,chars,lines,words,kind:kindOf(name),
    charsPerToken:tokens?+(chars/tokens).toFixed(2):0};
}
export function formatNumber(n){return new Intl.NumberFormat('id-ID').format(Math.round(n))}
export function formatCompact(n){
  if(n>=1e6)return (n/1e6).toFixed(n>=1e7?0:1).replace('.',',')+' jt';
  if(n>=1e3)return (n/1e3).toFixed(n>=1e5?0:1).replace('.',',')+' rb';
  return String(Math.round(n));
}
