import { EXAMPLES, exampleText } from "./examples.js";
import { countLines, esc, formatBytes, kebab } from "./format.js";
import { buildRequestUrl, generateCurl, generateFetch } from "./generate-curl.js";
import { generatePython } from "./generate-py.js";
import { generateTypeScript } from "./generate-ts.js";
import { lintSpec } from "./lint.js";
import { exampleFromSchema, mockResponse } from "./mock.js";
import { parseSpec, requestSchema, specStats, successSchema } from "./parse.js";
import { generateReport } from "./report.js";
import { flattenFields, schemaLabel } from "./schema.js";
const $ = (selector) => {
    const el = document.querySelector(selector);
    if (!el)
        throw new Error(`Elemen ${selector} tidak ditemukan`);
    return el;
};
const state = {
    errors: [],
    warnings: [],
    selectedId: "",
    methodFilter: "SEMUA",
    query: "",
    lang: "ts",
    detailTab: "ringkas",
    exampleId: "toko",
};
let toastTimer = 0;
function toast(message) {
    const el = $("#toast");
    el.textContent = message;
    el.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove("show"), 2600);
}
async function copyText(text, label) {
    try {
        await navigator.clipboard.writeText(text);
        toast(`${label} tersalin.`);
    }
    catch {
        toast("Gagal menyalin; salin manual dari kotak kode.");
    }
}
function download(filename, text, type = "text/plain") {
    const blob = new Blob([text], { type: `${type};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    toast(`${filename} diunduh (${formatBytes(blob.size)}).`);
}
export function highlight(code) {
    const escaped = esc(code);
    return escaped.replace(/(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|"""[\s\S]*?""")|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(export|import|from|class|interface|async|await|return|const|let|new|if|else|throw|try|catch|def|self|None|True|False|type|extends|readonly|private|public|static|function|for|in|of|not|and|or|raise|with|as)\b|\b(\d+(?:\.\d+)?)\b/g, (match, comment, str, keyword, num) => {
        if (comment)
            return `<span class="tok-c">${comment}</span>`;
        if (str)
            return `<span class="tok-s">${str}</span>`;
        if (keyword)
            return `<span class="tok-k">${keyword}</span>`;
        if (num)
            return `<span class="tok-n">${num}</span>`;
        return match;
    });
}
function selectedOp() {
    return state.spec?.operations.find((op) => `${op.method} ${op.path}` === state.selectedId)
        ?? state.spec?.operations[0];
}
function baseUrl() {
    return $("#baseUrl").value.trim();
}
function renderHero() {
    const panel = $("#heroStats");
    if (!state.spec) {
        panel.innerHTML = `<p class="spec-title">Belum ada spec valid</p>
      <p class="spec-meta">Perbaiki dokumen di editor untuk melihat ringkasan.</p>`;
        return;
    }
    const spec = state.spec;
    const stats = specStats(spec);
    const lint = lintSpec(spec);
    panel.innerHTML = `
    <p class="spec-title">${esc(spec.title)}</p>
    <p class="spec-meta">v${esc(spec.version)} · OpenAPI ${esc(spec.openapi)} · ${esc(spec.servers[0] ?? "tanpa server")}</p>
    <div class="stat-grid">
      <div class="stat"><b>${stats.operations}</b><span>operasi</span></div>
      <div class="stat"><b>${stats.schemas}</b><span>schema model</span></div>
      <div class="stat"><b class="amber">${lint.score}</b><span>skor kualitas</span></div>
      <div class="stat"><b>${stats.paths}</b><span>path</span></div>
      <div class="stat"><b>${stats.parameters}</b><span>parameter</span></div>
      <div class="stat"><b class="teal">${stats.documentedOps}/${stats.operations}</b><span>terdokumentasi</span></div>
    </div>`;
}
function renderMessages() {
    const box = $("#parseMessages");
    const status = $("#parseStatus");
    if (state.errors.length > 0) {
        status.textContent = "tidak valid";
        status.classList.add("bad");
        box.innerHTML = state.errors.map((e) => `<div class="msg error">${esc(e)}</div>`).join("");
        return;
    }
    status.classList.remove("bad");
    status.textContent = state.spec ? `valid · ${state.spec.operations.length} operasi` : "memuat…";
    const parts = [];
    if (state.spec) {
        parts.push(`<div class="msg ok">${esc(state.spec.title)} v${esc(state.spec.version)} terbaca. SDK dan lint di bawah sudah mengikuti dokumen ini.</div>`);
    }
    for (const warning of state.warnings)
        parts.push(`<div class="msg warn">${esc(warning)}</div>`);
    box.innerHTML = parts.join("");
}
function visibleOps() {
    if (!state.spec)
        return [];
    const query = state.query.trim().toLowerCase();
    return state.spec.operations.filter((op) => {
        if (state.methodFilter !== "SEMUA" && op.method !== state.methodFilter)
            return false;
        if (!query)
            return true;
        return `${op.method} ${op.path} ${op.summary} ${op.id} ${op.tags.join(" ")}`
            .toLowerCase()
            .includes(query);
    });
}
function renderMethodFilters() {
    const methods = ["SEMUA", ...new Set(state.spec?.operations.map((op) => op.method) ?? [])];
    $("#methodRow").innerHTML = methods
        .map((method) => `<button type="button" class="method-filter${state.methodFilter === method ? " active" : ""}" data-method="${method}">${method}</button>`)
        .join("");
    for (const btn of document.querySelectorAll(".method-filter")) {
        btn.addEventListener("click", () => {
            state.methodFilter = btn.dataset["method"] ?? "SEMUA";
            renderMethodFilters();
            renderList();
        });
    }
}
function renderList() {
    const list = $("#endpointList");
    const ops = visibleOps();
    $("#opCount").textContent = `${ops.length} dari ${state.spec?.operations.length ?? 0} operasi`;
    if (ops.length === 0) {
        list.innerHTML = `<p class="empty">Tidak ada endpoint yang cocok. Longgarkan pencarian atau saringan method.</p>`;
        return;
    }
    const groups = new Map();
    for (const op of ops) {
        const tag = op.tags[0] ?? "Tanpa tag";
        const bucket = groups.get(tag) ?? [];
        bucket.push(op);
        groups.set(tag, bucket);
    }
    const current = selectedOp();
    list.innerHTML = [...groups.entries()]
        .map(([tag, group]) => `
      <p class="tag-head">${esc(tag)}</p>
      ${group
        .map((op) => `
        <button type="button" class="op-btn${current === op ? " active" : ""}" data-op="${esc(`${op.method} ${op.path}`)}">
          <span class="method ${op.method}">${op.method}</span>
          <span class="op-main">
            <span class="op-path">${esc(op.path)}</span>
            <span class="op-sum">${esc(op.summary || op.id)}</span>
          </span>
        </button>`)
        .join("")}`)
        .join("");
    for (const btn of list.querySelectorAll(".op-btn")) {
        btn.addEventListener("click", () => {
            state.selectedId = btn.dataset["op"] ?? "";
            renderList();
            renderDetail();
        });
    }
}
function fieldTable(spec, schema) {
    const fields = flattenFields(spec, schema);
    if (fields.length === 0)
        return `<p class="hint">Tidak ada field terstruktur pada schema ini.</p>`;
    return `<table class="data"><thead><tr><th>Field</th><th>Tipe</th><th>Wajib</th><th>Deskripsi</th></tr></thead>
    <tbody>${fields
        .map((field) => `<tr>
          <td style="padding-left:${10 + field.depth * 18}px"><code>${esc(field.name)}</code></td>
          <td><code>${esc(field.label)}</code></td>
          <td>${field.required ? '<span class="req">wajib</span>' : '<span class="opt">opsional</span>'}</td>
          <td>${esc(field.description || "—")}</td>
        </tr>`)
        .join("")}</tbody></table>`;
}
function renderDetail() {
    const card = $("#detailCard");
    const spec = state.spec;
    const op = selectedOp();
    if (!spec || !op) {
        card.innerHTML = `<p class="empty">Pilih endpoint untuk melihat parameter, schema, dan contoh panggilannya.</p>`;
        return;
    }
    const chips = [];
    chips.push(`<span class="chip">SDK: <code>${esc(op.id)}()</code></span>`);
    for (const tag of op.tags)
        chips.push(`<span class="chip">${esc(tag)}</span>`);
    if (op.security.length > 0)
        chips.push(`<span class="chip lock">auth: ${esc(op.security.join(", "))}</span>`);
    if (op.deprecated)
        chips.push(`<span class="chip warn">deprecated</span>`);
    if (!op.hasOperationId)
        chips.push(`<span class="chip warn">operationId ditebak</span>`);
    const tabs = [
        ["ringkas", "Ringkasan"],
        ["curl", "cURL"],
        ["fetch", "Fetch"],
        ["mock", "Mock respons"],
    ]
        .map(([id, label]) => `<button type="button" class="tab${state.detailTab === id ? " active" : ""}" data-tab="${id}" role="tab" aria-selected="${state.detailTab === id}">${label}</button>`)
        .join("");
    let body = "";
    if (state.detailTab === "ringkas") {
        const paramRows = op.parameters.length
            ? `<table class="data"><thead><tr><th>Parameter</th><th>Di</th><th>Tipe</th><th>Wajib</th><th>Deskripsi</th></tr></thead>
         <tbody>${op.parameters
                .map((param) => `<tr><td><code>${esc(param.name)}</code></td><td>${param.in}</td>
               <td><code>${esc(schemaLabel(param.schema))}</code></td>
               <td>${param.required ? '<span class="req">wajib</span>' : '<span class="opt">opsional</span>'}</td>
               <td>${esc(param.description ?? "—")}</td></tr>`)
                .join("")}</tbody></table>`
            : `<p class="hint">Operasi ini tidak punya parameter.</p>`;
        const reqSchema = requestSchema(op);
        const resSchema = successSchema(op);
        const responseRows = Object.entries(op.responses)
            .map(([code, response]) => {
            const media = response.media["application/json"] ?? Object.values(response.media)[0];
            return `<tr><td><code>${esc(code)}</code></td><td>${esc(response.description || "—")}</td>
          <td><code>${esc(schemaLabel(media?.schema))}</code></td></tr>`;
        })
            .join("");
        body = `
      <div class="detail-section"><h3>Parameter</h3>${paramRows}</div>
      ${reqSchema ? `<div class="detail-section"><h3>Badan permintaan · <code>${esc(schemaLabel(reqSchema))}</code></h3>${fieldTable(spec, reqSchema)}</div>` : ""}
      <div class="detail-section"><h3>Respons</h3>
        <table class="data"><thead><tr><th>Status</th><th>Deskripsi</th><th>Schema</th></tr></thead>
        <tbody>${responseRows || '<tr><td colspan="3">Tidak ada respons terdokumentasi.</td></tr>'}</tbody></table>
      </div>
      ${resSchema ? `<div class="detail-section"><h3>Field respons sukses · <code>${esc(schemaLabel(resSchema))}</code></h3>${fieldTable(spec, resSchema)}</div>` : ""}`;
    }
    else if (state.detailTab === "curl") {
        body = `<div class="detail-section"><pre class="code-block">${highlight(generateCurl(spec, op, baseUrl() || undefined))}</pre></div>`;
    }
    else if (state.detailTab === "fetch") {
        body = `<div class="detail-section"><pre class="code-block">${highlight(generateFetch(spec, op, baseUrl() || undefined))}</pre></div>`;
    }
    else {
        body = `<div class="detail-section">
      <p class="hint">Contoh respons sukses yang disusun dari schema. Nilai contoh, enum pertama, dan format khusus (uuid, tanggal, email) dihormati.</p>
      <pre class="code-block">${highlight(mockResponse(spec, successSchema(op)))}</pre></div>`;
    }
    card.innerHTML = `
    <div class="detail-head">
      <span class="method ${op.method}">${op.method}</span>
      <div>
        <div class="detail-path">${esc(op.path)}</div>
        <p class="detail-sum">${esc(op.summary || op.description || "Tanpa ringkasan.")}</p>
        <div style="margin-top:8px">${chips.join("")}</div>
      </div>
    </div>
    <div class="detail-actions">
      <div class="tabs" role="tablist" aria-label="Tampilan detail">${tabs}</div>
      <button type="button" class="btn small ghost" id="copyDetailBtn">Salin tab ini</button>
      <button type="button" class="btn small primary" id="tryBtn">Uji kirim</button>
    </div>
    ${body}
    <div class="try-result" id="tryResult"></div>`;
    for (const btn of card.querySelectorAll("[data-tab]")) {
        btn.addEventListener("click", () => {
            state.detailTab = btn.dataset["tab"] ?? "ringkas";
            renderDetail();
        });
    }
    $("#copyDetailBtn").addEventListener("click", () => {
        const text = state.detailTab === "curl"
            ? generateCurl(spec, op, baseUrl() || undefined)
            : state.detailTab === "fetch"
                ? generateFetch(spec, op, baseUrl() || undefined)
                : state.detailTab === "mock"
                    ? mockResponse(spec, successSchema(op))
                    : `${op.method} ${op.path}\n${op.summary}`;
        void copyText(text, "Isi tab");
    });
    $("#tryBtn").addEventListener("click", () => {
        void tryRequest(spec, op);
    });
}
async function tryRequest(spec, op) {
    const result = $("#tryResult");
    const url = buildRequestUrl(spec, op, baseUrl() || undefined);
    const token = $("#tokenInput").value.trim();
    const headers = {};
    if (token)
        headers["Authorization"] = `Bearer ${token}`;
    const bodySchema = requestSchema(op);
    const init = { method: op.method, headers };
    if (bodySchema) {
        headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(exampleFromSchema(spec, bodySchema, "body"));
    }
    result.innerHTML = `<p class="hint">Mengirim ${op.method} ke ${esc(url)} …</p>`;
    const started = performance.now();
    try {
        const response = await fetch(url, init);
        const text = await response.text();
        const ms = Math.round(performance.now() - started);
        let shown = text;
        try {
            shown = JSON.stringify(JSON.parse(text), null, 2);
        }
        catch {
            /* badan bukan JSON, tampilkan apa adanya */
        }
        result.innerHTML = `
      <p class="hint">Status <b>${response.status}</b> · ${ms} ms · ${formatBytes(new Blob([text]).size)}</p>
      <pre class="code-block">${highlight(shown.slice(0, 8000) || "(badan kosong)")}</pre>`;
    }
    catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        result.innerHTML = `<div class="msg warn">Permintaan tidak sampai: ${esc(detail)}.
      Penyebab paling umum adalah CORS, server contoh yang tidak nyata, atau jaringan.
      Salinan cURL di tab sebelah tetap bisa dijalankan dari terminal.</div>`;
    }
}
function sdkText() {
    if (!state.spec)
        return "// Perbaiki dokumen OpenAPI untuk menghasilkan SDK.";
    return state.lang === "ts" ? generateTypeScript(state.spec) : generatePython(state.spec);
}
function renderSdk() {
    const code = sdkText();
    $("#sdkCode").innerHTML = highlight(code);
    for (const btn of document.querySelectorAll("[data-lang]")) {
        const active = btn.dataset["lang"] === state.lang;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-selected", String(active));
    }
    if (state.spec) {
        $("#sdkSub").textContent =
            `${state.spec.title} v${state.spec.version} · ${countLines(code)} baris · ${formatBytes(new Blob([code]).size)} · ` +
                (state.lang === "ts" ? "fetch bawaan, tanpa dependensi" : "pustaka standar Python 3.10+");
    }
}
function renderLint() {
    const badge = $("#scoreBadge");
    const body = $("#lintBody");
    if (!state.spec) {
        badge.innerHTML = "";
        body.innerHTML = `<p class="empty">Lint muncul setelah dokumen valid.</p>`;
        return;
    }
    const lint = lintSpec(state.spec);
    badge.innerHTML = `
    <div class="score-ring" style="--p:${lint.score}"><span>${lint.score}</span></div>
    <div class="score-text"><b>Nilai ${lint.grade}</b><span>${lint.issues.length} temuan dari ${state.spec.operations.length} operasi</span></div>`;
    const checks = lint.checks
        .map((check) => {
        const pct = Math.round((check.passed / check.total) * 100);
        return `<div class="check-row"><span>${esc(check.label)}</span>
        <span class="bar"><i style="width:${pct}%"></i></span>
        <span>${check.passed}/${check.total}</span></div>`;
    })
        .join("");
    const issues = lint.issues.length
        ? `<ul class="issue-list">${lint.issues
            .map((issue) => `<li><button type="button" class="issue" data-where="${esc(issue.where)}">
            <span class="lvl ${issue.level}">${issue.level}</span>
            <span><span class="where">${esc(issue.where)}</span><br>${esc(issue.message)}</span>
          </button></li>`)
            .join("")}</ul>`
        : `<p class="msg ok" style="margin-top:14px">Tidak ada temuan. Dokumen ini sudah rapi untuk dijadikan SDK.</p>`;
    body.innerHTML = `${checks}${issues}`;
    for (const btn of body.querySelectorAll(".issue")) {
        btn.addEventListener("click", () => {
            const where = btn.dataset["where"] ?? "";
            const op = state.spec?.operations.find((o) => `${o.method} ${o.path}` === where);
            if (op) {
                state.selectedId = where;
                state.methodFilter = "SEMUA";
                state.query = "";
                $("#searchInput").value = "";
                renderMethodFilters();
                renderList();
                renderDetail();
                $("#detailCard").scrollIntoView({ behavior: "smooth", block: "start" });
            }
        });
    }
}
function renderModels() {
    const grid = $("#modelGrid");
    const names = state.spec ? Object.keys(state.spec.schemas) : [];
    $("#modelCount").textContent = `${names.length} schema`;
    if (!state.spec || names.length === 0) {
        grid.innerHTML = `<p class="empty">Dokumen ini tidak punya schema komponen; tipe inline tetap dihasilkan di SDK.</p>`;
        return;
    }
    const spec = state.spec;
    grid.innerHTML = names
        .map((name) => {
        const schema = spec.schemas[name];
        if (!schema)
            return "";
        const required = new Set(schema.required ?? []);
        const props = Object.entries(schema.properties ?? {});
        const rows = props.length
            ? props
                .map(([field, prop]) => `<li><code>${esc(field)}${required.has(field) ? '<span class="req">*</span>' : ""}</code><span class="ftype">${esc(schemaLabel(prop))}</span></li>`)
                .join("")
            : `<li><span class="opt">tipe</span><span class="ftype">${esc(schemaLabel(schema))}</span></li>`;
        return `<article class="model-card">
        <h3>${esc(name)}</h3>
        <p class="model-desc">${esc(schema.description ?? `${props.length} field · ${required.size} wajib`)}</p>
        <ul>${rows}</ul>
      </article>`;
    })
        .join("");
}
function renderAll() {
    renderHero();
    renderMessages();
    renderMethodFilters();
    renderList();
    renderDetail();
    renderSdk();
    renderLint();
    renderModels();
    for (const btn of document.querySelectorAll(".example-btn")) {
        btn.classList.toggle("active", btn.dataset["example"] === state.exampleId);
    }
}
function applySpecText(text, save = true) {
    const result = parseSpec(text);
    state.spec = result.spec;
    state.errors = result.errors;
    state.warnings = result.warnings;
    if (state.spec && !state.spec.operations.some((op) => `${op.method} ${op.path}` === state.selectedId)) {
        const first = state.spec.operations[0];
        state.selectedId = first ? `${first.method} ${first.path}` : "";
    }
    const baseInput = $("#baseUrl");
    if (state.spec?.servers[0] && !baseInput.dataset["touched"]) {
        baseInput.value = state.spec.servers[0];
    }
    if (save) {
        try {
            localStorage.setItem("specsmith:spec", text);
            localStorage.setItem("specsmith:example", state.exampleId);
        }
        catch {
            /* penyimpanan lokal tidak tersedia */
        }
    }
    renderAll();
}
function init() {
    $("#exampleRow").innerHTML = EXAMPLES.map((example) => `<button type="button" class="example-btn" data-example="${example.id}"><b>${esc(example.label)}</b><span>${esc(example.hint)}</span></button>`).join("");
    for (const btn of document.querySelectorAll(".example-btn")) {
        btn.addEventListener("click", () => {
            state.exampleId = btn.dataset["example"] ?? "toko";
            const text = exampleText(state.exampleId);
            $("#specInput").value = text;
            $("#baseUrl").dataset["touched"] = "";
            applySpecText(text);
            toast("Contoh dokumen dimuat.");
        });
    }
    const input = $("#specInput");
    let saved = "";
    try {
        saved = localStorage.getItem("specsmith:spec") ?? "";
        state.exampleId = localStorage.getItem("specsmith:example") ?? "toko";
    }
    catch {
        saved = "";
    }
    input.value = saved || exampleText(state.exampleId);
    let debounce = 0;
    input.addEventListener("input", () => {
        state.exampleId = "";
        window.clearTimeout(debounce);
        debounce = window.setTimeout(() => applySpecText(input.value), 350);
    });
    $("#fileInput").addEventListener("change", () => {
        const file = $("#fileInput").files?.[0];
        if (!file)
            return;
        void file.text().then((text) => {
            state.exampleId = "";
            input.value = text;
            applySpecText(text);
            toast(`${file.name} dimuat (${formatBytes(file.size)}).`);
        });
    });
    $("#formatBtn").addEventListener("click", () => {
        try {
            input.value = JSON.stringify(JSON.parse(input.value), null, 2);
            applySpecText(input.value);
            toast("JSON dirapikan.");
        }
        catch {
            toast("JSON belum valid, tidak bisa dirapikan.");
        }
    });
    $("#copySpecBtn").addEventListener("click", () => void copyText(input.value, "Spec"));
    $("#baseUrl").addEventListener("input", (event) => {
        event.target.dataset["touched"] = "1";
        renderDetail();
    });
    $("#searchInput").addEventListener("input", (event) => {
        state.query = event.target.value;
        renderList();
    });
    for (const btn of document.querySelectorAll("[data-lang]")) {
        btn.addEventListener("click", () => {
            state.lang = btn.dataset["lang"] === "py" ? "py" : "ts";
            renderSdk();
        });
    }
    $("#copySdkBtn").addEventListener("click", () => void copyText(sdkText(), state.lang === "ts" ? "SDK TypeScript" : "SDK Python"));
    $("#downloadSdkBtn").addEventListener("click", () => {
        if (!state.spec)
            return;
        const name = kebab(state.spec.title.replace(/^API\s+/i, ""));
        download(state.lang === "ts" ? `${name}-client.ts` : `${name.replaceAll("-", "_")}_client.py`, sdkText());
    });
    $("#downloadReportBtn").addEventListener("click", () => {
        if (!state.spec)
            return;
        download(`${kebab(state.spec.title)}-laporan.md`, generateReport(state.spec), "text/markdown");
    });
    applySpecText(input.value, false);
}
init();
