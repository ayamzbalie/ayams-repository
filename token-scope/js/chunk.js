import {estimateTokens} from './tokenizer.js';
// Greedy bin-packing: whole files first (largest first), oversized files
// split by lines so no chunk exceeds the effective budget.
export function planChunks(files,budget){
  const cap=Math.max(200,budget);
  const sorted=[...files].sort((a,b)=>b.tokens-a.tokens);
  const chunks=[];const open=()=>{const c={files:[],tokens:0};chunks.push(c);return c};
  for(const f of sorted){
    if(f.tokens>cap){
      const pieces=splitByLines(f,cap);
      for(const p of pieces){const c=open();c.files.push(p.name);c.tokens=p.tokens}
      continue;
    }
    let target=chunks.find(c=>c.tokens+f.tokens<=cap);
    if(!target)target=open();
    target.files.push(f.name);target.tokens+=f.tokens;
  }
  return chunks.filter(c=>c.files.length);
}
export function splitByLines(file,cap){
  const lines=file.text.split('\n');const pieces=[];let buf=[],bufTokens=0,part=1;
  const flush=()=>{if(buf.length){pieces.push({name:`${file.name} (bagian ${part++})`,tokens:bufTokens});buf=[];bufTokens=0}};
  for(const line of lines){
    const t=estimateTokens(line+'\n',file.name);
    if(bufTokens+t>cap&&buf.length)flush();
    buf.push(line);bufTokens+=t;
  }
  flush();
  return pieces.length?pieces:[{name:file.name,tokens:file.tokens}];
}
export function savingTips(files,total,budget){
  const tips=[];
  if(!files.length)return['Tambahkan konten untuk melihat saran penghematan.'];
  const biggest=[...files].sort((a,b)=>b.tokens-a.tokens)[0];
  if(biggest&&total&&biggest.tokens/total>0.4)
    tips.push(`"${biggest.name}" menyumbang ${Math.round(biggest.tokens/total*100)}% token. Kirim bagian relevannya saja, bukan seluruh file.`);
  const logs=files.filter(f=>/\.(log|lock)$|lock\.|min\./i.test(f.name));
  if(logs.length)tips.push(`Ada ${logs.length} file log/lock/minified. File seperti ini jarang berguna untuk agent dan boros token.`);
  if(!budget.fits)tips.push('Konten melewati budget efektif. Pakai rencana chunk di atas, atau naikkan model dengan window lebih besar.');
  else if(budget.usedPct>70)tips.push('Budget sudah di atas 70%. Sisakan ruang untuk riwayat percakapan dan hasil tool agar agent tidak kehabisan konteks di tengah jalan.');
  else tips.push('Budget masih longgar. Kamu bisa menambahkan file pendukung seperti README atau test terkait.');
  tips.push('Untuk tugas berulang, cache prompt sistem dan file yang tidak berubah; banyak provider memberi diskon besar untuk token cache.');
  return tips;
}
