export function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function words(value: string): string[] {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
}

export function pascal(value: string): string {
  const out = words(value)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  return /^[0-9]/.test(out) ? `N${out}` : out || "Item";
}

export function camel(value: string): string {
  const p = pascal(value);
  return p.charAt(0).toLowerCase() + p.slice(1);
}

export function snake(value: string): string {
  return words(value)
    .map((w) => w.toLowerCase())
    .join("_") || "item";
}

export function kebab(value: string): string {
  return words(value)
    .map((w) => w.toLowerCase())
    .join("-") || "item";
}

const RESERVED = new Set([
  "break", "case", "catch", "class", "const", "continue", "debugger", "default",
  "delete", "do", "else", "export", "extends", "finally", "for", "function",
  "if", "import", "in", "instanceof", "new", "return", "super", "switch",
  "this", "throw", "try", "typeof", "var", "void", "while", "with", "yield",
  "let", "static", "enum", "await", "implements", "package", "protected",
  "interface", "private", "public", "type", "from", "of", "async", "get", "set",
]);

export function ident(value: string): string {
  const name = camel(value);
  return RESERVED.has(name) ? `${name}_` : name;
}

export function pyIdent(value: string): string {
  const name = snake(value);
  const reserved = new Set([
    "class", "def", "return", "import", "from", "global", "lambda", "pass",
    "raise", "try", "except", "finally", "with", "as", "assert", "async",
    "await", "break", "continue", "del", "elif", "else", "for", "if", "in",
    "is", "not", "or", "and", "while", "yield",
  ]);
  return reserved.has(name) ? `${name}_` : name;
}

export function plural(value: string): string {
  if (/s$/i.test(value)) return value;
  if (/[^aeiou]y$/i.test(value)) return `${value.slice(0, -1)}ies`;
  return `${value}s`;
}

export function truncate(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function countLines(text: string): number {
  return text === "" ? 0 : text.split("\n").length;
}
