import { lintSpec } from "./lint.js";
import { specStats } from "./parse.js";
import { schemaLabel } from "./schema.js";
export function generateReport(spec) {
    const stats = specStats(spec);
    const lint = lintSpec(spec);
    const lines = [
        `# Laporan SpecSmith — ${spec.title}`,
        "",
        `- Versi API: ${spec.version}`,
        `- OpenAPI: ${spec.openapi}`,
        `- Server: ${spec.servers.join(", ") || "(belum diisi)"}`,
        `- Operasi: ${stats.operations} pada ${stats.paths} path`,
        `- Schema: ${stats.schemas} · Parameter: ${stats.parameters} · Tag: ${stats.tags}`,
        `- Skor kualitas: ${lint.score}/100 (${lint.grade})`,
        "",
        "## Operasi",
        "",
        "| Method | Path | Ringkasan | Method SDK |",
        "|---|---|---|---|",
    ];
    for (const op of spec.operations) {
        lines.push(`| ${op.method} | \`${op.path}\` | ${op.summary || "—"} | \`${op.id}()\` |`);
    }
    lines.push("", "## Schema", "");
    const names = Object.keys(spec.schemas);
    if (names.length === 0)
        lines.push("Tidak ada schema komponen.");
    for (const name of names) {
        const schema = spec.schemas[name];
        if (!schema)
            continue;
        lines.push(`### ${name}`, "");
        const required = new Set(schema.required ?? []);
        const props = Object.entries(schema.properties ?? {});
        if (props.length === 0) {
            lines.push(`Tipe: ${schemaLabel(schema)}`, "");
            continue;
        }
        lines.push("| Field | Tipe | Wajib | Deskripsi |", "|---|---|---|---|");
        for (const [field, prop] of props) {
            lines.push(`| \`${field}\` | ${schemaLabel(prop)} | ${required.has(field) ? "ya" : "tidak"} | ${prop.description ?? "—"} |`);
        }
        lines.push("");
    }
    lines.push("## Pemeriksaan kualitas", "");
    for (const check of lint.checks) {
        lines.push(`- ${check.label}: ${check.passed}/${check.total}`);
    }
    lines.push("", "## Temuan", "");
    if (lint.issues.length === 0)
        lines.push("Tidak ada temuan. Dokumen sudah rapi.");
    for (const issue of lint.issues) {
        lines.push(`- [${issue.level}] ${issue.where}: ${issue.message}`);
    }
    lines.push("");
    return lines.join("\n");
}
