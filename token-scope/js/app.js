import {analyzeText,formatNumber,formatCompact} from './tokenizer.js';
import {MODELS,budgetFor} from './models.js';
import {planChunks,savingTips} from './chunk.js';
import {SAMPLES} from './samples.js';

const $=id=>document.getElementById(id);
const state={files:[],seq:0};
const MAX_BYTES=2*1024*1024;

function addFile(name,text){
  const a=analyzeText(text,name);
  state.files.push({id:++state.seq,name,text,...a});
}
function notice(msg){$('notice').textContent=msg}
function currentModel(){return MODELS.find(m=>m.id===$('model-select').value)||MODELS[0]}
function totals(){
  return state.files.reduce((t,f)=>({tokens:t.tokens+f.tokens,chars:t.chars+f.chars,lines:t.lines+f.lines}),{tokens:0,chars:0,lines:0});
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

function render(){
  const t=totals();const model=currentModel();
  const reserve=Number($('reserve-range').value);
  const b=budgetFor(model,t.tokens,reserve);
  $('stat-tokens').textContent=formatNumber(t.tokens);
  $('stat-files').textContent=`${state.files.length} file`;
  $('stat-chars').textContent=formatNumber(t.chars);
  $('stat-lines').textContent=`${formatNumber(t.lines)} baris`;
  $('stat-budget').textContent=b.usedPct.toFixed(1).replace('.',',')+'%';
  $('stat-model').textContent=model.name;
  $('stat-cost').textContent='$'+b.cost.toFixed(4);
  $('reserve-val').textContent=reserve+'%';
  $('kv-window').textContent=formatCompact(model.window)+' token';
  $('kv-used').textContent=formatNumber(t.tokens)+' token';
  $('kv-left').textContent=(b.left<0?'−':'')+formatNumber(Math.abs(b.left))+' token';
  $('kv-price').textContent=model.inputPerM?'$'+model.inputPerM+' / 1 jt':'Gratis';
  const fill=$('budget-fill');
  fill.style.width=Math.min(100,b.usedPct)+'%';
  fill.classList.toggle('over',!b.fits);
  $('budget-verdict').textContent=!state.files.length
    ? 'Tambahkan konten untuk melihat apakah muat di model ini.'
    : b.overWindow
      ? `Melewati context window sebesar ${formatNumber(-b.left)} token. Wajib dipecah jadi chunk atau ganti model.`
      : !b.fits
        ? `Muat di window, tapi memakan cadangan ${reserve}% untuk jawaban dan tool. Kurangi ${formatNumber(-b.effectiveLeft)} token agar aman.`
        : `Aman. Sisa budget efektif ${formatNumber(b.effectiveLeft)} token setelah cadangan ${reserve}%.`;

  const sorted=[...state.files].sort((a,b2)=>b2.tokens-a.tokens);
  const max=sorted[0]?.tokens||1;
  $('chart').innerHTML=sorted.slice(0,8).map(f=>`
    <div class="bar-row"><span class="bar-name" title="${esc(f.name)}">${esc(f.name)}</span>
    <span class="bar-track"><span class="bar-fill" style="display:block;width:${Math.max(2,f.tokens/max*100)}%"></span></span>
    <span class="bar-val">${formatCompact(f.tokens)}</span></div>`).join('');
  $('file-list').innerHTML=sorted.map(f=>`
    <li><div class="file-meta"><div class="file-name">${esc(f.name)}</div>
    <div class="file-sub">${formatNumber(f.tokens)} token · ${formatNumber(f.lines)} baris · ${f.kind} · ${f.charsPerToken} char/token</div></div>
    <button type="button" class="icon-btn" data-remove="${f.id}" aria-label="Hapus ${esc(f.name)}">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 5l14 14M19 5L5 19"/></svg></button></li>`).join('');
  $('files-empty').hidden=state.files.length>0;
  $('files-hint').textContent=state.files.length?`${state.files.length} file, terbesar di atas`:'Terbesar di atas';

  const chunks=planChunks(state.files,b.effective);
  $('chunk-list').innerHTML=chunks.length?chunks.map((c,i)=>`
    <div class="chunk"><div class="chunk-head"><span>Chunk ${i+1}</span><span>${formatNumber(c.tokens)} token</span></div>
    <div class="chunk-files">${c.files.map(esc).join('<br>')}</div></div>`).join('')
    :'<p class="empty">Rencana chunk muncul setelah ada konten.</p>';
  $('tips').innerHTML=savingTips(state.files,t.tokens,b).map(tip=>`<li>${esc(tip)}</li>`).join('');
  return {t,model,b,chunks};
}

async function handleFiles(list){
  let added=0,skipped=[];
  for(const file of list){
    if(file.size>MAX_BYTES){skipped.push(`${file.name} (di atas 2 MB)`);continue}
    const text=await file.text();
    if(text.includes('\u0000')){skipped.push(`${file.name} (biner)`);continue}
    addFile(file.name,text);added++;
  }
  render();
  notice(added?`${added} file ditambahkan.${skipped.length?' Dilewati: '+skipped.join(', '):''}`
    :skipped.length?'Dilewati: '+skipped.join(', '):'Tidak ada file yang ditambahkan.');
}
function download(name,content,type){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type}));
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),800);
}
function report(){
  const {t,model,b,chunks}=render();
  return {t,model,b,chunks,files:[...state.files].sort((a,c)=>c.tokens-a.tokens)};
}

function init(){
  $('model-select').innerHTML=MODELS.map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join('');
  $('model-select').addEventListener('change',render);
  $('reserve-range').addEventListener('input',render);
  $('btn-add-paste').addEventListener('click',()=>{
    const text=$('paste-area').value;
    if(!text.trim()){notice('Tempelannya masih kosong.');return}
    addFile($('paste-name').value.trim()||'tempelan.txt',text);
    $('paste-area').value='';render();notice('Tempelan ditambahkan.');
  });
  $('paste-area').addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter')$('btn-add-paste').click()});
  $('btn-sample').addEventListener('click',()=>{
    for(const s of SAMPLES)addFile(s.name,s.text);
    render();notice('Data contoh ditambahkan.');
  });
  $('btn-clear').addEventListener('click',()=>{state.files=[];render();notice('Semua konten dibersihkan.')});
  $('file-list').addEventListener('click',e=>{
    const btn=e.target.closest('[data-remove]');if(!btn)return;
    state.files=state.files.filter(f=>f.id!==Number(btn.dataset.remove));render();
  });
  const dz=$('dropzone'),input=$('file-input');
  dz.addEventListener('click',()=>input.click());
  dz.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();input.click()}});
  input.addEventListener('change',()=>{handleFiles(input.files);input.value=''});
  for(const ev of ['dragenter','dragover'])dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.add('drag')});
  for(const ev of ['dragleave','drop'])dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.remove('drag')});
  dz.addEventListener('drop',e=>handleFiles(e.dataTransfer.files));
  $('btn-export-md').addEventListener('click',()=>{
    const r=report();
    const md=['# Laporan TokenScope','',
      `Model: ${r.model.name}`,`Total: ${formatNumber(r.t.tokens)} token (${r.files.length} file)`,
      `Budget terpakai: ${r.b.usedPct.toFixed(1)}% · Estimasi biaya input: $${r.b.cost.toFixed(4)}`,'',
      '## File','| File | Token | Baris |','| --- | ---: | ---: |',
      ...r.files.map(f=>`| ${f.name} | ${f.tokens} | ${f.lines} |`),'','## Chunk',
      ...r.chunks.map((c,i)=>`${i+1}. ${formatNumber(c.tokens)} token — ${c.files.join(', ')}`),''].join('\n');
    download('tokenscope-report.md',md,'text/markdown');notice('Laporan Markdown diunduh.');
  });
  $('btn-export-json').addEventListener('click',()=>{
    const r=report();
    download('tokenscope-report.json',JSON.stringify({
      generatedAt:new Date().toISOString(),model:r.model.name,totalTokens:r.t.tokens,
      budgetUsedPct:+r.b.usedPct.toFixed(2),estimatedInputCostUsd:+r.b.cost.toFixed(6),
      files:r.files.map(({name,tokens,chars,lines,kind})=>({name,tokens,chars,lines,kind})),
      chunks:r.chunks},null,2),'application/json');
    notice('Laporan JSON diunduh.');
  });
  $('btn-copy-chunks').addEventListener('click',async()=>{
    const r=report();
    const text=r.chunks.map((c,i)=>`Chunk ${i+1}: ${formatNumber(c.tokens)} token — ${c.files.join(', ')}`).join('\n');
    try{await navigator.clipboard.writeText(text||'Belum ada chunk.');notice('Ringkasan chunk disalin.')}
    catch{notice('Browser menolak akses clipboard.')}
  });
  render();
}
init();
