export const SAMPLES=[
{name:'src/agent.ts',text:`import { readFile } from "node:fs/promises";
// Agent loop: read context, plan, call tools, repeat until done.
export async function runAgent(task, tools) {
  const history = [{ role: "user", content: task }];
  for (let step = 0; step < 24; step++) {
    const reply = await model.chat(history, tools.schemas);
    history.push(reply.message);
    if (!reply.toolCalls.length) return reply.message.content;
    for (const call of reply.toolCalls) {
      const result = await tools.run(call.name, call.args);
      history.push({ role: "tool", content: String(result).slice(0, 8000) });
    }
  }
  throw new Error("step budget exhausted");
}
`},
{name:'README.md',text:`# Proyek Contoh

Dokumentasi singkat untuk memberi konteks pada coding agent.
Jelaskan arsitektur, cara menjalankan test, dan konvensi commit di sini
agar agent tidak perlu menebak-nebak dari seluruh isi repositori.
`},
{name:'data/log.txt',text:Array.from({length:60},(_,i)=>`2026-12-20T13:${String(i).padStart(2,'0')}:00 INFO request selesai dalam ${120+i*7} ms status=200`).join('\n')},
];
