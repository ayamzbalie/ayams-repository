import { deref } from "./parse.js";
function hashSeed(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}
function rng(seed) {
    let state = seed || 1;
    return () => {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        return ((state >>> 0) % 100000) / 100000;
    };
}
const WORDS = {
    nama: "Kopi Gayo 200g",
    name: "Contoh Nama",
    kota: "Semarang",
    city: "Semarang",
    jalan: "Jl. Merdeka No. 10",
    email: "halo@contoh.id",
    telepon: "081234567890",
    phone: "081234567890",
    kode: "OK",
    pesan: "Berhasil",
    message: "Berhasil",
    judul: "Contoh Judul",
    title: "Contoh Judul",
    deskripsi: "Deskripsi contoh yang cukup jelas.",
    description: "Deskripsi contoh yang cukup jelas.",
    referensi: "REF-2026-001",
    status: "aktif",
};
function stringExample(schema, field, rand) {
    if (schema.format === "uuid")
        return "9b2f4c1a-7d3e-4a5b-8c6d-1e2f3a4b5c6d";
    if (schema.format === "date-time")
        return "2026-12-23T10:06:00+07:00";
    if (schema.format === "date")
        return "2026-12-23";
    if (schema.format === "email")
        return "halo@contoh.id";
    if (schema.format === "uri" || schema.format === "url")
        return "https://contoh.id/foto.jpg";
    if (schema.pattern?.includes("[0-9]{5}"))
        return "50275";
    const lower = field.toLowerCase();
    for (const [key, value] of Object.entries(WORDS)) {
        if (lower.includes(key))
            return value;
    }
    if (lower.endsWith("id"))
        return `id-${Math.floor(rand() * 9000 + 1000)}`;
    return "contoh";
}
export function exampleFromSchema(spec, schema, field = "nilai", depth = 0, seen = new Set()) {
    if (!schema || depth > 6)
        return null;
    if (schema.example !== undefined)
        return schema.example;
    if (schema.default !== undefined)
        return schema.default;
    if (schema.const !== undefined)
        return schema.const;
    if (schema.enum && schema.enum.length > 0)
        return schema.enum[0] ?? null;
    const rand = rng(hashSeed(`${field}:${depth}`));
    const resolved = deref(spec.raw, schema);
    if (resolved !== schema && schema.$ref) {
        if (seen.has(schema.$ref))
            return null;
        seen.add(schema.$ref);
        const out = exampleFromSchema(spec, resolved, field, depth, seen);
        seen.delete(schema.$ref);
        return out;
    }
    if (resolved.allOf && resolved.allOf.length > 0) {
        const merged = {};
        for (const part of resolved.allOf) {
            const value = exampleFromSchema(spec, part, field, depth + 1, seen);
            if (value && typeof value === "object" && !Array.isArray(value))
                Object.assign(merged, value);
        }
        return merged;
    }
    const union = resolved.oneOf ?? resolved.anyOf;
    if (union && union.length > 0) {
        return exampleFromSchema(spec, union[0], field, depth + 1, seen);
    }
    const types = Array.isArray(resolved.type) ? resolved.type : resolved.type ? [resolved.type] : [];
    const base = types.find((t) => t !== "null") ?? (resolved.properties ? "object" : "string");
    switch (base) {
        case "string":
            return stringExample(resolved, field, rand);
        case "integer": {
            const min = resolved.minimum ?? 1;
            const max = resolved.maximum ?? min + 100;
            const hint = /harga|jumlah|total|amount|price/i.test(field) ? 85000 : 0;
            return hint > 0 && hint >= min && hint <= Math.max(max, hint)
                ? hint
                : Math.round(min + rand() * Math.max(1, Math.min(max, min + 100) - min));
        }
        case "number": {
            const min = resolved.minimum ?? 0;
            const max = resolved.maximum ?? min + 10;
            const value = min + rand() * (max - min);
            return Math.round(value * 100) / 100;
        }
        case "boolean":
            return true;
        case "array":
            return [
                exampleFromSchema(spec, resolved.items, field, depth + 1, seen),
                exampleFromSchema(spec, resolved.items, field, depth + 1, seen),
            ];
        case "object": {
            const out = {};
            for (const [name, prop] of Object.entries(resolved.properties ?? {})) {
                out[name] = exampleFromSchema(spec, prop, name, depth + 1, seen);
            }
            if (Object.keys(out).length === 0)
                return { contoh: true };
            return out;
        }
        default:
            return null;
    }
}
export function mockResponse(spec, schema) {
    return JSON.stringify(exampleFromSchema(spec, schema, "respons"), null, 2);
}
