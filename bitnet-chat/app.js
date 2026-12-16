"use strict";
const $ = (s) => document.querySelector(s);
const chatListEl = $("#chatList"), messagesEl = $("#messages"), welcomeEl = $("#welcome");
const inputEl = $("#input"), sendBtn = $("#sendBtn"), badgeEl = $("#modelBadge"), dotEl = $("#statusDot");

let chats = JSON.parse(localStorage.getItem("ayambit_chats") || "[]");
let activeId = localStorage.getItem("ayambit_active") || null;
let busy = false;

function save() {
  localStorage.setItem("ayambit_chats", JSON.stringify(chats));
  localStorage.setItem("ayambit_active", activeId || "");
}
function activeChat() { return chats.find(c => c.id === activeId) || null; }
function newChat() {
  const c = { id: Date.now().toString(36), title: "Chat baru", messages: [] };
  chats.unshift(c); activeId = c.id; save(); render();
  inputEl.focus();
}
function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
// Markdown sederhana: blok kode, inline code, bold, heading, list, paragraf
function md(text) {
  const blocks = [];
  text = text.replace(/```(\w*)\n?([\s\S]*?)(```|$)/g, (m, lang, code) => {
    blocks.push("<pre><code>" + esc(code.replace(/\n$/, "")) + "</code></pre>");
    return "\u0000" + (blocks.length - 1) + "\u0000";
  });
  const lines = esc(text).split("\n");
  let html = "", inUl = false, inOl = false;
  const inline = (s) => s
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|\W)\*([^*]+)\*/g, "$1<em>$2</em>");
  for (const line of lines) {
    const ph = line.trim().match(/^\u0000(\d+)\u0000$/);
    if (ph) { if (inUl) { html += "</ul>"; inUl = false; } if (inOl) { html += "</ol>"; inOl = false; } html += blocks[+ph[1]]; continue; }
    const h = line.match(/^(#{1,3})\s+(.*)/);
    const ul = line.match(/^\s*[-*]\s+(.*)/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)/);
    if (h) { if (inUl) { html += "</ul>"; inUl = false; } if (inOl) { html += "</ol>"; inOl = false; } html += "<p><strong>" + inline(h[2]) + "</strong></p>"; }
    else if (ul) { if (inOl) { html += "</ol>"; inOl = false; } if (!inUl) { html += "<ul>"; inUl = true; } html += "<li>" + inline(ul[1]) + "</li>"; }
    else if (ol) { if (inUl) { html += "</ul>"; inUl = false; } if (!inOl) { html += "<ol>"; inOl = true; } html += "<li>" + inline(ol[1]) + "</li>"; }
    else {
      if (inUl) { html += "</ul>"; inUl = false; }
      if (inOl) { html += "</ol>"; inOl = false; }
      if (line.trim()) html += "<p>" + inline(line) + "</p>";
    }
  }
  if (inUl) html += "</ul>";
  if (inOl) html += "</ol>";
  return html;
}
function renderList() {
  chatListEl.innerHTML = "";
  for (const c of chats) {
    const d = document.createElement("div");
    d.className = "chat-item" + (c.id === activeId ? " active" : "");
    d.innerHTML = '<span class="t"></span><button class="del" title="Hapus chat">✕</button>';
    d.querySelector(".t").textContent = c.title;
    d.onclick = () => { activeId = c.id; save(); render(); closeSidebar(); };
    d.querySelector(".del").onclick = (e) => {
      e.stopPropagation();
      chats = chats.filter(x => x.id !== c.id);
      if (activeId === c.id) activeId = chats.length ? chats[0].id : null;
      save(); render();
    };
    chatListEl.appendChild(d);
  }
}
function bubble(role, html) {
  const d = document.createElement("div");
  d.className = "msg " + role;
  d.innerHTML = '<div class="avatar">' + (role === "user" ? "🧑" : "🐥") + '</div><div class="bubble"></div>';
  d.querySelector(".bubble").innerHTML = html;
  messagesEl.appendChild(d);
  scrollDown();
  return d.querySelector(".bubble");
}
function scrollDown() { const a = $("#chatArea"); a.scrollTop = a.scrollHeight; }
function render() {
  renderList();
  const c = activeChat();
  messagesEl.innerHTML = "";
  const has = c && c.messages.length;
  welcomeEl.style.display = has ? "none" : "block";
  if (has) for (const m of c.messages) bubble(m.role, m.role === "user" ? "<p>" + esc(m.content).replace(/\n/g, "<br>") + "</p>" : md(m.content));
}
async function checkStatus() {
  try {
    const r = await fetch("/api/status");
    const s = await r.json();
    if (s.ready) {
      badgeEl.textContent = "● Model siap — lokal";
      badgeEl.className = "badge ok";
      dotEl.className = "dot dot-ok";
    } else {
      badgeEl.textContent = "● Model belum siap";
      badgeEl.className = "badge err";
      dotEl.className = "dot dot-err";
      badgeEl.title = s.detail || "";
    }
  } catch (e) {
    badgeEl.textContent = "● Server tidak terhubung";
    badgeEl.className = "badge err";
    dotEl.className = "dot dot-err";
  }
}
async function send(text) {
  text = (text || "").trim();
  if (!text || busy) return;
  if (!activeChat()) newChat();
  const c = activeChat();
  c.messages.push({ role: "user", content: text });
  if (c.messages.length === 1) c.title = text.slice(0, 42);
  save(); render();
  inputEl.value = ""; autoGrow();
  busy = true; sendBtn.disabled = true;
  const bub = bubble("assistant", '<span class="typing"><i></i><i></i><i></i></span>');
  let full = "";
  try {
    const r = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: c.messages })
    });
    if (!r.ok || !r.body) throw new Error("Server error " + r.status);
    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf("\n\n")) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 2);
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") continue;
        try {
          const j = JSON.parse(data);
          if (j.error) throw new Error(j.error);
          if (j.delta) {
            full += j.delta;
            bub.innerHTML = md(full) + '<span class="cursor"></span>';
            scrollDown();
          }
        } catch (e) { if (e.message && !e.message.startsWith("Unexpected")) throw e; }
      }
    }
    if (!full) full = "(model tidak menghasilkan jawaban, coba lagi ya)";
    bub.innerHTML = md(full);
  } catch (e) {
    full = "⚠️ " + e.message;
    bub.innerHTML = md(full);
  }
  c.messages.push({ role: "assistant", content: full });
  save(); renderList();
  busy = false; sendBtn.disabled = false;
  inputEl.focus();
}
function autoGrow() {
  inputEl.style.height = "auto";
  inputEl.style.height = Math.min(inputEl.scrollHeight, 180) + "px";
}
sendBtn.onclick = () => send(inputEl.value);
inputEl.addEventListener("input", autoGrow);
inputEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(inputEl.value); }
});
$("#newChatBtn").onclick = () => { newChat(); closeSidebar(); };
document.querySelectorAll(".sugg").forEach(b => b.onclick = () => send(b.textContent));
const sidebar = $("#sidebar"), overlay = $("#overlay");
function closeSidebar() { sidebar.classList.remove("open"); overlay.classList.remove("show"); }
$("#menuBtn").onclick = () => { sidebar.classList.add("open"); overlay.classList.add("show"); };
overlay.onclick = closeSidebar;
if (!chats.length) newChat(); else render();
checkStatus();
setInterval(checkStatus, 15000);
