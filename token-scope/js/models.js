// Context windows and public input prices (USD per 1M input tokens).
// Prices change often; values are planning estimates, checked 2026-12.
export const MODELS=[
  {id:'claude-sonnet',name:'Claude Sonnet (200 rb)',window:200000,inputPerM:3},
  {id:'claude-opus',name:'Claude Opus (200 rb)',window:200000,inputPerM:15},
  {id:'gpt-flagship',name:'GPT flagship (400 rb)',window:400000,inputPerM:2.5},
  {id:'gpt-mini',name:'GPT mini (400 rb)',window:400000,inputPerM:0.25},
  {id:'gemini-flash',name:'Gemini Flash (1 jt)',window:1000000,inputPerM:0.3},
  {id:'gemini-pro',name:'Gemini Pro (1 jt)',window:1000000,inputPerM:1.25},
  {id:'deepseek',name:'DeepSeek (128 rb)',window:128000,inputPerM:0.27},
  {id:'llama-local',name:'Model lokal 32 rb (gratis)',window:32000,inputPerM:0},
];
export function budgetFor(model,totalTokens,reservePct=20){
  const reserve=Math.round(model.window*reservePct/100);
  const effective=model.window-reserve;
  const usedPct=model.window?totalTokens/model.window*100:0;
  const cost=totalTokens/1e6*model.inputPerM;
  return {reserve,effective,usedPct,left:model.window-totalTokens,
    effectiveLeft:effective-totalTokens,cost,
    fits:totalTokens<=effective,overWindow:totalTokens>model.window};
}
