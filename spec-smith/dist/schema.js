import { pascal } from "./format.js";
import { deref, refName } from "./parse.js";
function literal(value) {
    return JSON.stringify(value);
}
export function tsType(spec, schema, depth = 0) {
    if (!schema || depth > 8)
        return "unknown";
    if (schema.$ref)
        return pascal(refName(schema.$ref));
    if (schema.const !== undefined)
        return literal(schema.const);
    if (schema.enum && schema.enum.length > 0) {
        return schema.enum.map((v) => literal(v)).join(" | ");
    }
    if (schema.allOf && schema.allOf.length > 0) {
        return schema.allOf.map((s) => tsType(spec, s, depth + 1)).join(" & ");
    }
    const union = schema.oneOf ?? schema.anyOf;
    if (union && union.length > 0) {
        return union.map((s) => tsType(spec, s, depth + 1)).join(" | ");
    }
    const types = Array.isArray(schema.type) ? schema.type : schema.type ? [schema.type] : [];
    const nullable = schema.nullable === true || types.includes("null");
    const base = types.find((t) => t !== "null");
    let out;
    switch (base) {
        case "string":
            out = "string";
            break;
        case "integer":
        case "number":
            out = "number";
            break;
        case "boolean":
            out = "boolean";
            break;
        case "array": {
            const inner = tsType(spec, schema.items, depth + 1);
            out = inner.includes(" | ") || inner.includes(" & ") ? `(${inner})[]` : `${inner}[]`;
            break;
        }
        case "object": {
            if (schema.properties && Object.keys(schema.properties).length > 0) {
                const required = new Set(schema.required ?? []);
                const fields = Object.entries(schema.properties).map(([name, prop]) => {
                    const optional = required.has(name) ? "" : "?";
                    return `${JSON.stringify(name)}${optional}: ${tsType(spec, prop, depth + 1)}`;
                });
                out = `{ ${fields.join("; ")} }`;
            }
            else if (schema.additionalProperties && typeof schema.additionalProperties === "object") {
                out = `Record<string, ${tsType(spec, schema.additionalProperties, depth + 1)}>`;
            }
            else {
                out = "Record<string, unknown>";
            }
            break;
        }
        default:
            out = schema.properties ? tsType(spec, { ...schema, type: "object" }, depth + 1) : "unknown";
    }
    return nullable ? `${out} | null` : out;
}
export function pyType(spec, schema, depth = 0) {
    if (!schema || depth > 8)
        return "Any";
    if (schema.$ref)
        return pascal(refName(schema.$ref));
    if (schema.enum && schema.enum.length > 0) {
        return `Literal[${schema.enum.map((v) => JSON.stringify(v)).join(", ")}]`;
    }
    if (schema.allOf && schema.allOf.length > 0) {
        return pyType(spec, schema.allOf[0], depth + 1);
    }
    const union = schema.oneOf ?? schema.anyOf;
    if (union && union.length > 0) {
        return `Union[${union.map((s) => pyType(spec, s, depth + 1)).join(", ")}]`;
    }
    const types = Array.isArray(schema.type) ? schema.type : schema.type ? [schema.type] : [];
    const nullable = schema.nullable === true || types.includes("null");
    const base = types.find((t) => t !== "null");
    let out;
    switch (base) {
        case "string":
            out = "str";
            break;
        case "integer":
            out = "int";
            break;
        case "number":
            out = "float";
            break;
        case "boolean":
            out = "bool";
            break;
        case "array":
            out = `list[${pyType(spec, schema.items, depth + 1)}]`;
            break;
        case "object":
            out =
                schema.additionalProperties && typeof schema.additionalProperties === "object"
                    ? `dict[str, ${pyType(spec, schema.additionalProperties, depth + 1)}]`
                    : "dict[str, Any]";
            break;
        default:
            out = "Any";
    }
    return nullable ? `Optional[${out}]` : out;
}
export function schemaLabel(schema) {
    if (!schema)
        return "—";
    if (schema.$ref)
        return refName(schema.$ref);
    if (schema.enum)
        return `enum(${schema.enum.length})`;
    const types = Array.isArray(schema.type) ? schema.type.join(" | ") : schema.type;
    if (types === "array")
        return `${schemaLabel(schema.items)}[]`;
    if (schema.format)
        return `${types ?? "string"}<${schema.format}>`;
    if (schema.oneOf)
        return schema.oneOf.map(schemaLabel).join(" | ");
    if (schema.anyOf)
        return schema.anyOf.map(schemaLabel).join(" | ");
    if (schema.allOf)
        return schema.allOf.map(schemaLabel).join(" & ");
    return types ?? "object";
}
export function flattenFields(spec, schema, depth = 0, seen = new Set()) {
    if (!schema || depth > 3)
        return [];
    const resolved = deref(spec.raw, schema);
    const fields = [];
    const collect = (node, level) => {
        const target = deref(spec.raw, node);
        for (const part of target.allOf ?? [])
            collect(part, level);
        const required = new Set(target.required ?? []);
        for (const [name, prop] of Object.entries(target.properties ?? {})) {
            fields.push({
                name,
                label: schemaLabel(prop),
                required: required.has(name),
                description: prop.description ?? "",
                depth: level,
            });
            const child = deref(spec.raw, prop);
            const ref = prop.$ref ?? "";
            if (child.properties && !seen.has(ref)) {
                seen.add(ref);
                collect(child, level + 1);
                seen.delete(ref);
            }
            else if (child.type === "array" && child.items) {
                const item = deref(spec.raw, child.items);
                if (item.properties)
                    collect(item, level + 1);
            }
        }
    };
    if (resolved.type === "array" && resolved.items) {
        fields.push({
            name: "[]",
            label: schemaLabel(resolved.items),
            required: true,
            description: "Setiap elemen array",
            depth,
        });
        collect(resolved.items, depth + 1);
    }
    else {
        collect(resolved, depth);
    }
    return fields;
}
export function referencedSchemas(schema, into = new Set()) {
    if (!schema)
        return into;
    if (schema.$ref)
        into.add(refName(schema.$ref));
    for (const prop of Object.values(schema.properties ?? {}))
        referencedSchemas(prop, into);
    if (schema.items)
        referencedSchemas(schema.items, into);
    for (const part of [...(schema.allOf ?? []), ...(schema.anyOf ?? []), ...(schema.oneOf ?? [])]) {
        referencedSchemas(part, into);
    }
    if (schema.additionalProperties && typeof schema.additionalProperties === "object") {
        referencedSchemas(schema.additionalProperties, into);
    }
    return into;
}
