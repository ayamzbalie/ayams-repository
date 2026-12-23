import { exampleFromSchema } from "./mock.js";
import { requestSchema } from "./parse.js";
import type { Operation, ParsedSpec } from "./types.js";

export function buildRequestUrl(spec: ParsedSpec, op: Operation, baseUrl?: string): string {
  const base = (baseUrl ?? spec.servers[0] ?? "https://api.contoh.id").replace(/\/$/, "");
  let path = op.path;
  for (const param of op.parameters.filter((p) => p.in === "path")) {
    const value = param.example ?? exampleFromSchema(spec, param.schema, param.name);
    path = path.replace(`{${param.name}}`, encodeURIComponent(String(value)));
  }
  const query = new URLSearchParams();
  for (const param of op.parameters.filter((p) => p.in === "query" && p.required)) {
    const value = param.example ?? exampleFromSchema(spec, param.schema, param.name);
    query.set(param.name, String(value));
  }
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return `${base}${path}${suffix}`;
}

export function generateCurl(spec: ParsedSpec, op: Operation, baseUrl?: string): string {
  const lines = [`curl -X ${op.method} '${buildRequestUrl(spec, op, baseUrl)}' \\`];
  if (op.security.length > 0) lines.push("  -H 'Authorization: Bearer $API_TOKEN' \\");
  for (const param of op.parameters.filter((p) => p.in === "header")) {
    const value = param.example ?? exampleFromSchema(spec, param.schema, param.name);
    lines.push(`  -H '${param.name}: ${String(value)}' \\`);
  }
  const body = requestSchema(op);
  if (body) {
    lines.push("  -H 'Content-Type: application/json' \\");
    const payload = JSON.stringify(exampleFromSchema(spec, body, "body"), null, 2)
      .split("\n")
      .join("\n  ");
    lines.push(`  -d '${payload}'`);
  } else {
    const last = lines[lines.length - 1] ?? "";
    lines[lines.length - 1] = last.replace(/ \\$/, "");
  }
  return lines.join("\n");
}

export function generateFetch(spec: ParsedSpec, op: Operation, baseUrl?: string): string {
  const headers: Record<string, string> = {};
  if (op.security.length > 0) headers["Authorization"] = "Bearer <token>";
  for (const param of op.parameters.filter((p) => p.in === "header")) {
    headers[param.name] = String(
      param.example ?? exampleFromSchema(spec, param.schema, param.name),
    );
  }
  const body = requestSchema(op);
  if (body) headers["Content-Type"] = "application/json";
  const lines = [
    `const response = await fetch(${JSON.stringify(buildRequestUrl(spec, op, baseUrl))}, {`,
    `  method: ${JSON.stringify(op.method)},`,
  ];
  if (Object.keys(headers).length > 0) {
    lines.push(`  headers: ${JSON.stringify(headers, null, 2).split("\n").join("\n  ")},`);
  }
  if (body) {
    const payload = JSON.stringify(exampleFromSchema(spec, body, "body"), null, 2)
      .split("\n")
      .join("\n  ");
    lines.push(`  body: JSON.stringify(${payload}),`);
  }
  lines.push("});", "if (!response.ok) throw new Error(`HTTP ${response.status}`);");
  if (op.method !== "DELETE") lines.push("const data = await response.json();");
  return lines.join("\n");
}
