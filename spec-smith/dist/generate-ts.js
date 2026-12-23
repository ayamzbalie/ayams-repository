import { camel, ident, pascal } from "./format.js";
import { exampleFromSchema } from "./mock.js";
import { requestSchema, successSchema } from "./parse.js";
import { tsType } from "./schema.js";
function interfaceFor(spec, name) {
    const schema = spec.schemas[name];
    if (!schema)
        return "";
    const typeName = pascal(name);
    if (schema.enum)
        return `export type ${typeName} = ${tsType(spec, schema)};`;
    if (!schema.properties && !schema.allOf) {
        return `export type ${typeName} = ${tsType(spec, schema)};`;
    }
    const lines = [];
    if (schema.description)
        lines.push(`/** ${schema.description} */`);
    const extendsClause = (schema.allOf ?? [])
        .filter((part) => part.$ref)
        .map((part) => tsType(spec, part));
    lines.push(`export interface ${typeName}${extendsClause.length ? ` extends ${extendsClause.join(", ")}` : ""} {`);
    const required = new Set(schema.required ?? []);
    for (const [field, prop] of Object.entries(schema.properties ?? {})) {
        if (prop.description)
            lines.push(`  /** ${prop.description} */`);
        const optional = required.has(field) ? "" : "?";
        const key = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(field) ? field : JSON.stringify(field);
        lines.push(`  ${key}${optional}: ${tsType(spec, prop)};`);
    }
    for (const part of schema.allOf ?? []) {
        if (part.$ref || !part.properties)
            continue;
        const partRequired = new Set(part.required ?? []);
        for (const [field, prop] of Object.entries(part.properties)) {
            const optional = partRequired.has(field) ? "" : "?";
            lines.push(`  ${field}${optional}: ${tsType(spec, prop)};`);
        }
    }
    lines.push("}");
    return lines.join("\n");
}
function paramsInterface(spec, op) {
    const params = op.parameters.filter((p) => p.in !== "cookie");
    if (params.length === 0)
        return "";
    const lines = [`export interface ${pascal(op.id)}Params {`];
    for (const param of params) {
        if (param.description)
            lines.push(`  /** ${param.description} */`);
        const key = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(param.name)
            ? param.name
            : JSON.stringify(param.name);
        lines.push(`  ${key}${param.required ? "" : "?"}: ${tsType(spec, param.schema)};`);
    }
    lines.push("}");
    return lines.join("\n");
}
function methodFor(spec, op) {
    const name = ident(op.id);
    const params = op.parameters.filter((p) => p.in !== "cookie");
    const body = requestSchema(op);
    const result = successSchema(op);
    const args = [];
    if (params.length > 0) {
        const allOptional = params.every((p) => !p.required);
        args.push(`params: ${pascal(op.id)}Params${allOptional ? " = {}" : ""}`);
    }
    if (body)
        args.push(`body: ${tsType(spec, body)}`);
    const returnType = result ? tsType(spec, result) : "void";
    const lines = [];
    if (op.summary || op.description) {
        lines.push(`  /** ${op.summary || op.description} — ${op.method} ${op.path} */`);
    }
    lines.push(`  async ${name}(${args.join(", ")}): Promise<${returnType}> {`);
    const pathParams = params.filter((p) => p.in === "path");
    let pathExpr = JSON.stringify(op.path);
    for (const param of pathParams) {
        const access = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(param.name)
            ? `params.${param.name}`
            : `params[${JSON.stringify(param.name)}]`;
        pathExpr = pathExpr.replace(`{${param.name}}`, `\${encodeURIComponent(String(${access}))}`);
    }
    if (pathParams.length > 0)
        pathExpr = `\`${pathExpr.slice(1, -1)}\``;
    lines.push(`    const path = ${pathExpr};`);
    const query = params.filter((p) => p.in === "query");
    if (query.length > 0) {
        lines.push("    const query = new URLSearchParams();");
        for (const param of query) {
            const access = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(param.name)
                ? `params.${param.name}`
                : `params[${JSON.stringify(param.name)}]`;
            lines.push(`    if (${access} !== undefined) query.set(${JSON.stringify(param.name)}, String(${access}));`);
        }
        lines.push("    const suffix = query.toString() ? `?${query.toString()}` : \"\";");
    }
    else {
        lines.push("    const suffix = \"\";");
    }
    const headers = params.filter((p) => p.in === "header");
    lines.push("    const headers: Record<string, string> = { ...this.defaultHeaders };");
    for (const param of headers) {
        const access = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(param.name)
            ? `params.${param.name}`
            : `params[${JSON.stringify(param.name)}]`;
        lines.push(`    if (${access} !== undefined) headers[${JSON.stringify(param.name)}] = String(${access});`);
    }
    if (body)
        lines.push("    headers[\"Content-Type\"] = \"application/json\";");
    lines.push("    const response = await this.fetchFn(`${this.baseUrl}${path}${suffix}`, {");
    lines.push(`      method: ${JSON.stringify(op.method)},`);
    lines.push("      headers,");
    if (body)
        lines.push("      body: JSON.stringify(body),");
    lines.push("    });");
    lines.push("    if (!response.ok) throw await ApiError.fromResponse(response);");
    if (result) {
        lines.push(`    return (await response.json()) as ${returnType};`);
    }
    else {
        lines.push("    return undefined as void;");
    }
    lines.push("  }");
    return lines.join("\n");
}
export function generateTypeScript(spec) {
    const className = `${pascal(spec.title.replace(/^API\s+/i, ""))}Client`;
    const baseUrl = spec.servers[0] ?? "https://api.contoh.id";
    const sections = [
        [
            `/**`,
            ` * Klien ${spec.title} v${spec.version}`,
            ` * Dihasilkan dari dokumen OpenAPI ${spec.openapi}. Jangan edit manual;`,
            ` * hasilkan ulang setiap dokumen berubah.`,
            ` */`,
            "",
            "export class ApiError extends Error {",
            "  constructor(",
            "    readonly status: number,",
            "    readonly body: unknown,",
            "  ) {",
            "    super(`Permintaan gagal dengan status ${status}`);",
            "    this.name = \"ApiError\";",
            "  }",
            "",
            "  static async fromResponse(response: Response): Promise<ApiError> {",
            "    const text = await response.text();",
            "    let body: unknown = text;",
            "    try { body = JSON.parse(text); } catch { /* badan bukan JSON */ }",
            "    return new ApiError(response.status, body);",
            "  }",
            "}",
        ].join("\n"),
    ];
    for (const name of Object.keys(spec.schemas))
        sections.push(interfaceFor(spec, name));
    for (const op of spec.operations) {
        const params = paramsInterface(spec, op);
        if (params)
            sections.push(params);
    }
    const client = [
        "export interface ClientOptions {",
        "  baseUrl?: string;",
        "  /** Token bearer atau API key, dikirim sesuai skema keamanan server. */",
        "  token?: string;",
        "  headers?: Record<string, string>;",
        "  fetchFn?: typeof fetch;",
        "}",
        "",
        `export class ${className} {`,
        "  private readonly baseUrl: string;",
        "  private readonly defaultHeaders: Record<string, string>;",
        "  private readonly fetchFn: typeof fetch;",
        "",
        "  constructor(options: ClientOptions = {}) {",
        `    this.baseUrl = (options.baseUrl ?? ${JSON.stringify(baseUrl)}).replace(/\\/$/, "");`,
        "    this.defaultHeaders = { ...(options.headers ?? {}) };",
        "    if (options.token) this.defaultHeaders.Authorization = `Bearer ${options.token}`;",
        "    this.fetchFn = options.fetchFn ?? fetch;",
        "  }",
        "",
        spec.operations.map((op) => methodFor(spec, op)).join("\n\n"),
        "}",
    ].join("\n");
    sections.push(client);
    const first = spec.operations.find((op) => op.method === "GET") ?? spec.operations[0];
    if (first) {
        const exampleArgs = [];
        const params = first.parameters.filter((p) => p.in !== "cookie" && p.required);
        if (first.parameters.some((p) => p.in !== "cookie")) {
            const entries = params.map((p) => `${JSON.stringify(p.name)}: ${JSON.stringify(exampleFromSchema(spec, p.schema, p.name))}`);
            exampleArgs.push(`{ ${entries.join(", ")} }`);
        }
        const body = requestSchema(first);
        if (body)
            exampleArgs.push(JSON.stringify(exampleFromSchema(spec, body, "body"), null, 2));
        sections.push([
            "// Contoh pemakaian:",
            `// const client = new ${className}({ token: process.env.API_TOKEN });`,
            `// const hasil = await client.${camel(first.id)}(${exampleArgs.join(", ")});`,
        ].join("\n"));
    }
    return `${sections.filter(Boolean).join("\n\n")}\n`;
}
