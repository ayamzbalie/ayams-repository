import { requestSchema, successSchema } from "./parse.js";
import { referencedSchemas } from "./schema.js";
export function lintSpec(spec) {
    const issues = [];
    const add = (level, rule, message, where) => {
        issues.push({ level, rule, message, where });
    };
    if (!spec.description)
        add("warn", "info-description", "info.description kosong; pembaca SDK tidak tahu konteks API.", "info");
    if (spec.servers.length === 0)
        add("warn", "servers", "Tidak ada servers; base URL harus diisi manual oleh pemakai.", "servers");
    if (spec.securitySchemes.length === 0) {
        add("info", "security-schemes", "Tidak ada securitySchemes; pastikan API memang publik.", "components");
    }
    const ids = new Map();
    for (const op of spec.operations)
        ids.set(op.id, (ids.get(op.id) ?? 0) + 1);
    let withId = 0;
    let withSummary = 0;
    let withError = 0;
    let withSuccessSchema = 0;
    let withTags = 0;
    for (const op of spec.operations) {
        const where = `${op.method} ${op.path}`;
        if (op.hasOperationId)
            withId += 1;
        else
            add("warn", "operation-id", "operationId kosong; nama method SDK ditebak dari path.", where);
        if ((ids.get(op.id) ?? 0) > 1)
            add("error", "operation-id-duplikat", `operationId "${op.id}" dipakai lebih dari sekali.`, where);
        if (op.summary || op.description)
            withSummary += 1;
        else
            add("warn", "summary", "Tidak ada summary/description.", where);
        if (op.tags.length > 0)
            withTags += 1;
        else
            add("info", "tags", "Operasi belum punya tag pengelompokan.", where);
        const codes = Object.keys(op.responses);
        if (codes.some((c) => c.startsWith("4") || c.startsWith("5")))
            withError += 1;
        else
            add("warn", "error-response", "Tidak ada respons galat 4xx/5xx yang didokumentasikan.", where);
        if (successSchema(op) || op.method === "DELETE")
            withSuccessSchema += 1;
        else
            add("warn", "success-schema", "Respons sukses tanpa schema; tipe balikan jadi unknown.", where);
        if (["POST", "PUT", "PATCH"].includes(op.method) && !op.requestBody) {
            add("info", "request-body", `${op.method} tanpa requestBody; pastikan memang tidak butuh payload.`, where);
        }
        if (op.requestBody && !requestSchema(op)) {
            add("warn", "request-schema", "requestBody tanpa schema JSON.", where);
        }
        for (const param of op.parameters) {
            if (param.in === "path" && !op.path.includes(`{${param.name}}`)) {
                add("error", "path-param", `Parameter path "${param.name}" tidak ada di template path.`, where);
            }
            if (!param.description && param.in === "query") {
                add("info", "param-description", `Parameter query "${param.name}" tanpa deskripsi.`, where);
            }
        }
        const templateParams = [...op.path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
        for (const name of templateParams) {
            if (!op.parameters.some((p) => p.in === "path" && p.name === name)) {
                add("error", "path-param-hilang", `Template {${name}} belum dideklarasikan sebagai parameter.`, where);
            }
        }
        if (op.deprecated)
            add("info", "deprecated", "Operasi ditandai deprecated.", where);
    }
    const used = new Set();
    for (const op of spec.operations) {
        referencedSchemas(successSchema(op), used);
        referencedSchemas(requestSchema(op), used);
        for (const param of op.parameters)
            referencedSchemas(param.schema, used);
    }
    for (const name of Object.keys(spec.schemas)) {
        const schema = spec.schemas[name];
        if (schema)
            referencedSchemas(schema, used);
    }
    let describedSchemas = 0;
    const schemaNames = Object.keys(spec.schemas);
    for (const name of schemaNames) {
        const schema = spec.schemas[name];
        if (!schema)
            continue;
        const props = Object.keys(schema.properties ?? {});
        const described = props.filter((p) => schema.properties?.[p]?.description).length;
        if (props.length === 0 || described / props.length >= 0.5)
            describedSchemas += 1;
        else
            add("info", "schema-description", `Schema ${name}: baru ${described}/${props.length} field berdeskripsi.`, name);
        if (!used.has(name) && schemaNames.length > 1) {
            add("info", "schema-yatim", `Schema ${name} tidak dirujuk operasi atau schema lain.`, name);
        }
    }
    const total = Math.max(1, spec.operations.length);
    const checks = [
        { label: "operationId eksplisit", passed: withId, total },
        { label: "summary/description", passed: withSummary, total },
        { label: "respons galat terdokumentasi", passed: withError, total },
        { label: "schema respons sukses", passed: withSuccessSchema, total },
        { label: "tag pengelompokan", passed: withTags, total },
        { label: "deskripsi API (info)", passed: spec.description ? 1 : 0, total: 1 },
        { label: "server terdaftar", passed: spec.servers.length > 0 ? 1 : 0, total: 1 },
        { label: "skema keamanan", passed: spec.securitySchemes.length > 0 ? 1 : 0, total: 1 },
        ...(schemaNames.length > 0
            ? [{ label: "deskripsi field schema", passed: describedSchemas, total: schemaNames.length }]
            : []),
    ];
    const ratio = checks.reduce((sum, c) => sum + c.passed / c.total, 0) / checks.length;
    const penalty = issues.filter((i) => i.level === "error").length * 6;
    const score = Math.max(0, Math.min(100, Math.round(ratio * 100 - penalty)));
    const grade = score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 55 ? "D" : "E";
    const order = { error: 0, warn: 1, info: 2 };
    issues.sort((a, b) => order[a.level] - order[b.level]);
    return { score, grade, issues, checks };
}
