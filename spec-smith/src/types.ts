export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export interface Schema {
  $ref?: string;
  type?: string | string[];
  format?: string;
  title?: string;
  description?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  enum?: Json[];
  const?: Json;
  default?: Json;
  example?: Json;
  examples?: Json[];
  nullable?: boolean;
  allOf?: Schema[];
  anyOf?: Schema[];
  oneOf?: Schema[];
  additionalProperties?: boolean | Schema;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  readOnly?: boolean;
  writeOnly?: boolean;
  deprecated?: boolean;
  [key: string]: unknown;
}

export interface Parameter {
  name: string;
  in: "path" | "query" | "header" | "cookie";
  required: boolean;
  description?: string;
  schema: Schema;
  example?: Json;
}

export interface MediaType {
  schema?: Schema;
  example?: Json;
}

export interface Operation {
  id: string;
  method: string;
  path: string;
  summary: string;
  description: string;
  tags: string[];
  parameters: Parameter[];
  requestBody?: { required: boolean; description: string; media: Record<string, MediaType> };
  responses: Record<string, { description: string; media: Record<string, MediaType> }>;
  security: string[];
  deprecated: boolean;
  hasOperationId: boolean;
}

export interface ParsedSpec {
  raw: Record<string, unknown>;
  title: string;
  version: string;
  description: string;
  openapi: string;
  servers: string[];
  operations: Operation[];
  schemas: Record<string, Schema>;
  securitySchemes: string[];
  tags: string[];
}

export interface ParseResult {
  spec?: ParsedSpec;
  errors: string[];
  warnings: string[];
}

export interface LintIssue {
  level: "error" | "warn" | "info";
  rule: string;
  message: string;
  where: string;
}

export interface LintReport {
  score: number;
  grade: string;
  issues: LintIssue[];
  checks: { label: string; passed: number; total: number }[];
}

export interface SpecStats {
  operations: number;
  paths: number;
  schemas: number;
  parameters: number;
  tags: number;
  methods: Record<string, number>;
  documentedOps: number;
  securedOps: number;
}
