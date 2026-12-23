import { camel, pascal } from "./format.js";
import type {
  Json, MediaType, Operation, Parameter, ParseResult, ParsedSpec, Schema, SpecStats,
} from "./types.js";

export const METHODS = ["get", "post", "put", "patch", "delete", "head", "options", "trace"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function refName(ref: string): string {
  const parts = ref.split("/");
  return decodeURIComponent(parts[parts.length - 1] ?? ref).replace(/~1/g, "/").replace(/~0/g, "~");
}

export function resolvePointer(raw: Record<string, unknown>, ref: string): unknown {
  if (!ref.startsWith("#/")) return undefined;
  let node: unknown = raw;
  for (const part of ref.slice(2).split("/")) {
    const key = decodeURIComponent(part).replace(/~1/g, "/").replace(/~0/g, "~");
    if (!isRecord(node) && !Array.isArray(node)) return undefined;
    node = (node as Record<string, unknown>)[key];
  }
  return node;
}

export function deref<T>(raw: Record<string, unknown>, node: T, seen = new Set<string>()): T {
  if (!isRecord(node)) return node;
  const ref = node["$ref"];
  if (typeof ref !== "string" || seen.has(ref)) return node;
  const target = resolvePointer(raw, ref);
  if (target === undefined) return node;
  seen.add(ref);
  const merged: Record<string, unknown> = { ...(target as Record<string, unknown>) };
  for (const [key, value] of Object.entries(node)) {
    if (key !== "$ref") merged[key] = value;
  }
  return deref(raw, merged, seen) as T;
}

function parseMedia(raw: Record<string, unknown>, content: unknown): Record<string, MediaType> {
  const media: Record<string, MediaType> = {};
  if (!isRecord(content)) return media;
  for (const [type, value] of Object.entries(content)) {
    const entry = deref(raw, value);
    if (!isRecord(entry)) continue;
    media[type] = {
      ...(isRecord(entry["schema"]) ? { schema: entry["schema"] as Schema } : {}),
      ...(entry["example"] !== undefined ? { example: entry["example"] as Json } : {}),
    };
  }
  return media;
}

function parseParameters(
  raw: Record<string, unknown>,
  list: unknown,
  warnings: string[],
  where: string,
): Parameter[] {
  if (!Array.isArray(list)) return [];
  const params: Parameter[] = [];
  for (const item of list) {
    const entry = deref(raw, item);
    if (!isRecord(entry) || typeof entry["name"] !== "string") {
      warnings.push(`Parameter tanpa nama di ${where} dilewati.`);
      continue;
    }
    const whereIn = str(entry["in"], "query");
    const schema = isRecord(entry["schema"]) ? (entry["schema"] as Schema) : { type: "string" };
    params.push({
      name: entry["name"],
      in: (["path", "query", "header", "cookie"].includes(whereIn)
        ? whereIn
        : "query") as Parameter["in"],
      required: entry["required"] === true || whereIn === "path",
      ...(typeof entry["description"] === "string" ? { description: entry["description"] } : {}),
      schema,
      ...(entry["example"] !== undefined ? { example: entry["example"] as Json } : {}),
    });
  }
  return params;
}

export function fallbackOperationId(method: string, path: string): string {
  const segments = path.split("/").filter(Boolean);
  const parts: string[] = [method.toLowerCase()];
  for (const segment of segments) {
    if (segment.startsWith("{") && segment.endsWith("}")) {
      parts.push(`By${pascal(segment.slice(1, -1))}`);
    } else {
      parts.push(pascal(segment));
    }
  }
  return camel(parts.join(" "));
}

export function parseSpec(text: string): ParseResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { errors: [`JSON tidak valid: ${detail}`], warnings };
  }
  if (!isRecord(data)) return { errors: ["Dokumen harus berupa objek JSON."], warnings };

  const openapi = str(data["openapi"] ?? data["swagger"]);
  if (!openapi) errors.push("Field openapi tidak ditemukan. Dokumen ini mungkin bukan OpenAPI.");
  else if (!openapi.startsWith("3.")) {
    warnings.push(`Versi OpenAPI ${openapi} terdeteksi; dukungan penuh untuk 3.x.`);
  }
  const info = isRecord(data["info"]) ? data["info"] : {};
  const paths = isRecord(data["paths"]) ? data["paths"] : {};
  if (Object.keys(paths).length === 0) errors.push("Tidak ada paths di dokumen.");
  if (errors.length > 0 && Object.keys(paths).length === 0) return { errors, warnings };

  const components = isRecord(data["components"]) ? data["components"] : {};
  const schemas: Record<string, Schema> = {};
  if (isRecord(components["schemas"])) {
    for (const [name, schema] of Object.entries(components["schemas"])) {
      if (isRecord(schema)) schemas[name] = schema as Schema;
    }
  }
  const securitySchemes = isRecord(components["securitySchemes"])
    ? Object.keys(components["securitySchemes"])
    : [];
  const servers = Array.isArray(data["servers"])
    ? data["servers"]
        .map((s) => (isRecord(s) ? str(s["url"]) : ""))
        .filter(Boolean)
    : [];

  const operations: Operation[] = [];
  const tagSet = new Set<string>();
  for (const [path, pathItemRaw] of Object.entries(paths)) {
    const pathItem = deref(data, pathItemRaw);
    if (!isRecord(pathItem)) continue;
    const shared = parseParameters(data, pathItem["parameters"], warnings, path);
    for (const method of METHODS) {
      const opRaw = pathItem[method];
      if (!isRecord(opRaw)) continue;
      const own = parseParameters(data, opRaw["parameters"], warnings, `${method} ${path}`);
      const merged = new Map<string, Parameter>();
      for (const param of [...shared, ...own]) merged.set(`${param.in}:${param.name}`, param);

      let requestBody: Operation["requestBody"];
      if (isRecord(opRaw["requestBody"]) || typeof (opRaw["requestBody"] as Record<string, unknown> | undefined)?.["$ref"] === "string") {
        const body = deref(data, opRaw["requestBody"]);
        if (isRecord(body)) {
          requestBody = {
            required: body["required"] === true,
            description: str(body["description"]),
            media: parseMedia(data, body["content"]),
          };
        }
      }
      const responses: Operation["responses"] = {};
      if (isRecord(opRaw["responses"])) {
        for (const [code, value] of Object.entries(opRaw["responses"])) {
          const entry = deref(data, value);
          responses[code] = {
            description: isRecord(entry) ? str(entry["description"]) : "",
            media: isRecord(entry) ? parseMedia(data, entry["content"]) : {},
          };
        }
      }
      const tags = Array.isArray(opRaw["tags"])
        ? opRaw["tags"].filter((t): t is string => typeof t === "string")
        : [];
      for (const tag of tags) tagSet.add(tag);
      const security = Array.isArray(opRaw["security"])
        ? opRaw["security"].flatMap((s) => (isRecord(s) ? Object.keys(s) : []))
        : [];
      const operationId = str(opRaw["operationId"]);
      operations.push({
        id: operationId ? camel(operationId) : fallbackOperationId(method, path),
        method: method.toUpperCase(),
        path,
        summary: str(opRaw["summary"]),
        description: str(opRaw["description"]),
        tags,
        parameters: [...merged.values()],
        ...(requestBody ? { requestBody } : {}),
        responses,
        security,
        deprecated: opRaw["deprecated"] === true,
        hasOperationId: operationId.length > 0,
      });
    }
  }
  if (operations.length === 0) errors.push("Tidak ada operasi HTTP yang bisa dibaca dari paths.");

  const spec: ParsedSpec = {
    raw: data,
    title: str(info["title"], "API Tanpa Judul"),
    version: str(info["version"], "0.0.0"),
    description: str(info["description"]),
    openapi: openapi || "?",
    servers,
    operations,
    schemas,
    securitySchemes,
    tags: [...tagSet].sort(),
  };
  return { spec, errors, warnings };
}

export function specStats(spec: ParsedSpec): SpecStats {
  const methods: Record<string, number> = {};
  let parameters = 0;
  let documentedOps = 0;
  let securedOps = 0;
  const pathSet = new Set<string>();
  for (const op of spec.operations) {
    methods[op.method] = (methods[op.method] ?? 0) + 1;
    parameters += op.parameters.length;
    pathSet.add(op.path);
    if (op.summary || op.description) documentedOps += 1;
    if (op.security.length > 0) securedOps += 1;
  }
  return {
    operations: spec.operations.length,
    paths: pathSet.size,
    schemas: Object.keys(spec.schemas).length,
    parameters,
    tags: spec.tags.length,
    methods,
    documentedOps,
    securedOps,
  };
}

export function successSchema(op: Operation): Schema | undefined {
  const codes = Object.keys(op.responses).sort();
  for (const code of codes) {
    if (!code.startsWith("2") && code !== "default") continue;
    const media = op.responses[code]?.media ?? {};
    const json = media["application/json"] ?? Object.values(media)[0];
    if (json?.schema) return json.schema;
  }
  return undefined;
}

export function requestSchema(op: Operation): Schema | undefined {
  if (!op.requestBody) return undefined;
  const media = op.requestBody.media;
  const json = media["application/json"] ?? Object.values(media)[0];
  return json?.schema;
}
