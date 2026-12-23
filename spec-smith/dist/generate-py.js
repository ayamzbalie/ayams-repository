import { pascal, pyIdent } from "./format.js";
import { requestSchema, successSchema } from "./parse.js";
import { pyType } from "./schema.js";
function typedDictFor(spec, name) {
    const schema = spec.schemas[name];
    if (!schema)
        return "";
    const typeName = pascal(name);
    if (schema.enum || !schema.properties) {
        return `${typeName} = ${pyType(spec, schema)}`;
    }
    const required = new Set(schema.required ?? []);
    const lines = [`class ${typeName}(TypedDict, total=False):`];
    if (schema.description)
        lines.push(`    """${schema.description}"""`);
    let anyField = false;
    const emit = (props, req) => {
        for (const [field, prop] of Object.entries(props)) {
            anyField = true;
            const inner = pyType(spec, prop);
            const annotation = req.has(field) ? `Required[${inner}]` : inner;
            if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(field)) {
                lines.push(`    ${pyIdent(field)}: ${annotation}`);
            }
            else {
                lines.push(`    # field ${JSON.stringify(field)}: ${annotation} (akses lewat dict)`);
            }
        }
    };
    emit(schema.properties ?? {}, required);
    for (const part of schema.allOf ?? []) {
        if (part.properties)
            emit(part.properties, new Set(part.required ?? []));
    }
    if (!anyField)
        lines.push("    pass");
    return lines.join("\n");
}
function methodFor(spec, op) {
    const name = pyIdent(op.id);
    const params = op.parameters.filter((p) => p.in !== "cookie");
    const required = params.filter((p) => p.required);
    const optional = params.filter((p) => !p.required);
    const body = requestSchema(op);
    const result = successSchema(op);
    const args = ["self"];
    for (const param of required)
        args.push(`${pyIdent(param.name)}: ${pyType(spec, param.schema)}`);
    if (body)
        args.push(`body: ${pyType(spec, body)}`);
    for (const param of optional) {
        args.push(`${pyIdent(param.name)}: Optional[${pyType(spec, param.schema)}] = None`);
    }
    const returnType = result ? pyType(spec, result) : "None";
    const lines = [];
    lines.push(`    def ${name}(${args.join(", ")}) -> ${returnType}:`);
    lines.push(`        """${op.summary || `${op.method} ${op.path}`}"""`);
    let pathExpr = JSON.stringify(op.path);
    for (const param of params.filter((p) => p.in === "path")) {
        pathExpr = pathExpr.replace(`{${param.name}}`, `{quote(str(${pyIdent(param.name)}), safe='')}`);
    }
    const isFString = pathExpr.includes("{quote");
    lines.push(`        path = ${isFString ? `f${pathExpr}` : pathExpr}`);
    const query = params.filter((p) => p.in === "query");
    if (query.length > 0) {
        lines.push("        query = {");
        for (const param of query) {
            lines.push(`            ${JSON.stringify(param.name)}: ${pyIdent(param.name)},`);
        }
        lines.push("        }");
        lines.push("        query = {k: v for k, v in query.items() if v is not None}");
    }
    else {
        lines.push("        query = {}");
    }
    const headers = params.filter((p) => p.in === "header");
    lines.push("        headers = dict(self._headers)");
    for (const param of headers) {
        lines.push(`        if ${pyIdent(param.name)} is not None: headers[${JSON.stringify(param.name)}] = str(${pyIdent(param.name)})`);
    }
    lines.push(`        return self._request(${JSON.stringify(op.method)}, path, query=query, headers=headers${body ? ", body=body" : ""})`);
    return lines.join("\n");
}
export function generatePython(spec) {
    const className = `${pascal(spec.title.replace(/^API\s+/i, ""))}Client`;
    const baseUrl = spec.servers[0] ?? "https://api.contoh.id";
    const sections = [
        [
            `"""Klien ${spec.title} v${spec.version}.`,
            "",
            `Dihasilkan dari dokumen OpenAPI ${spec.openapi}. Hanya memakai pustaka`,
            "standar Python 3.10+, tanpa dependensi tambahan.",
            '"""',
            "",
            "from __future__ import annotations",
            "",
            "import json",
            "import urllib.error",
            "import urllib.parse",
            "import urllib.request",
            "from typing import Any, Literal, Optional, TypedDict, Union",
            "",
            "try:",
            "    from typing import Required",
            "except ImportError:  # Python < 3.11",
            "    from typing_extensions import Required  # type: ignore",
            "",
            "",
            "class ApiError(Exception):",
            '    """Galat HTTP dari server, membawa status dan badan respons."""',
            "",
            "    def __init__(self, status: int, body: Any) -> None:",
            "        super().__init__(f\"Permintaan gagal dengan status {status}\")",
            "        self.status = status",
            "        self.body = body",
        ].join("\n"),
    ];
    for (const name of Object.keys(spec.schemas))
        sections.push(typedDictFor(spec, name));
    const client = [
        `class ${className}:`,
        `    """Klien sinkron untuk ${spec.title}."""`,
        "",
        "    def __init__(",
        "        self,",
        `        base_url: str = ${JSON.stringify(baseUrl)},`,
        "        token: Optional[str] = None,",
        "        headers: Optional[dict[str, str]] = None,",
        "        timeout: float = 30.0,",
        "    ) -> None:",
        "        self.base_url = base_url.rstrip(\"/\")",
        "        self._headers = dict(headers or {})",
        "        if token:",
        "            self._headers[\"Authorization\"] = f\"Bearer {token}\"",
        "        self.timeout = timeout",
        "",
        "    def _request(self, method, path, query=None, headers=None, body=None):",
        "        url = self.base_url + path",
        "        if query:",
        "            url += \"?\" + urllib.parse.urlencode(query)",
        "        data = None",
        "        final_headers = dict(headers or {})",
        "        if body is not None:",
        "            data = json.dumps(body).encode(\"utf-8\")",
        "            final_headers[\"Content-Type\"] = \"application/json\"",
        "        request = urllib.request.Request(url, data=data, headers=final_headers, method=method)",
        "        try:",
        "            with urllib.request.urlopen(request, timeout=self.timeout) as response:",
        "                raw = response.read()",
        "                return json.loads(raw) if raw else None",
        "        except urllib.error.HTTPError as error:",
        "            raw = error.read()",
        "            try:",
        "                parsed = json.loads(raw) if raw else None",
        "            except json.JSONDecodeError:",
        "                parsed = raw.decode(\"utf-8\", \"replace\")",
        "            raise ApiError(error.code, parsed) from error",
        "",
        spec.operations.map((op) => methodFor(spec, op)).join("\n\n"),
    ].join("\n");
    sections.push(client);
    return `${sections.filter(Boolean).join("\n\n\n")}\n`;
}
