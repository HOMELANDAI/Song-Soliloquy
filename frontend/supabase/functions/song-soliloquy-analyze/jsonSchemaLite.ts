/**
 * Dependency-free JSON Schema (draft 2020-12) validator for exactly the keywords
 * used by song-soliloquy-lyric-diagnostics.schema.json, plus a converter to the
 * keyword subset accepted by OpenAI strict structured outputs. The full schema is
 * always enforced server-side; the converted copy only shapes generation.
 */
// deno-lint-ignore no-explicit-any
type Schema = Record<string, any>;
export type SchemaIssue = { path: string; message: string };

function typeOf(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

function matchesType(value: unknown, type: string): boolean {
  const actual = typeOf(value);
  return actual === type || (type === "number" && actual === "integer");
}

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function resolveRef(ref: string, root: Schema): Schema {
  if (!ref.startsWith("#/")) throw new Error(`Unsupported $ref: ${ref}`);
  const target = ref
    .slice(2)
    .split("/")
    .reduce<Schema | undefined>((node, key) => node?.[key.replace(/~1/g, "/").replace(/~0/g, "~")], root);
  if (!target) throw new Error(`Unresolvable $ref: ${ref}`);
  return target;
}

function isUri(value: string): boolean {
  try {
    return Boolean(new URL(value).protocol);
  } catch {
    return false;
  }
}

function walk(value: unknown, schema: Schema, path: string, root: Schema, issues: SchemaIssue[]): void {
  if (schema.$ref) return walk(value, resolveRef(schema.$ref, root), path, root, issues);

  if (Array.isArray(schema.anyOf)) {
    const branches = schema.anyOf.map((branch: Schema) => {
      const found: SchemaIssue[] = [];
      walk(value, branch, path, root, found);
      return found;
    });
    if (!branches.some((found: SchemaIssue[]) => found.length === 0)) {
      // Report the branch that got furthest (fewest issues) so messages stay specific.
      const best = branches.reduce((a: SchemaIssue[], b: SchemaIssue[]) => (b.length < a.length ? b : a));
      issues.push(...best);
    }
    return;
  }

  if ("const" in schema && !deepEqual(value, schema.const)) {
    issues.push({ path, message: `must equal ${JSON.stringify(schema.const)}` });
  }
  if (Array.isArray(schema.enum) && !schema.enum.some((option: unknown) => deepEqual(option, value))) {
    issues.push({ path, message: `must be one of ${schema.enum.map((o: unknown) => JSON.stringify(o)).join(", ")}` });
  }
  if (schema.type) {
    const types: string[] = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((t) => matchesType(value, t))) {
      issues.push({ path, message: `expected ${types.join(" | ")}, got ${typeOf(value)}` });
      return;
    }
  }

  const kind = typeOf(value);
  if (kind === "string") {
    const text = value as string;
    const length = Array.from(text).length;
    if (typeof schema.minLength === "number" && length < schema.minLength) {
      issues.push({ path, message: `must be at least ${schema.minLength} character(s)` });
    }
    if (typeof schema.maxLength === "number" && length > schema.maxLength) {
      issues.push({ path, message: `must be at most ${schema.maxLength} character(s)` });
    }
    if (typeof schema.pattern === "string" && !new RegExp(schema.pattern, "u").test(text)) {
      issues.push({ path, message: `must match /${schema.pattern}/` });
    }
    if (schema.format === "uri" && !isUri(text)) issues.push({ path, message: "must be an absolute URI" });
  } else if (kind === "integer" || kind === "number") {
    const n = value as number;
    if (typeof schema.minimum === "number" && n < schema.minimum) issues.push({ path, message: `must be ≥ ${schema.minimum}` });
    if (typeof schema.maximum === "number" && n > schema.maximum) issues.push({ path, message: `must be ≤ ${schema.maximum}` });
  } else if (kind === "array") {
    const items = value as unknown[];
    if (typeof schema.minItems === "number" && items.length < schema.minItems) {
      issues.push({ path, message: `must have at least ${schema.minItems} item(s)` });
    }
    if (typeof schema.maxItems === "number" && items.length > schema.maxItems) {
      issues.push({ path, message: `must have at most ${schema.maxItems} item(s)` });
    }
    if (schema.uniqueItems === true) {
      const seen = new Set<string>();
      items.forEach((item, i) => {
        const key = JSON.stringify(item);
        if (seen.has(key)) issues.push({ path: `${path}/${i}`, message: "duplicates an earlier item" });
        seen.add(key);
      });
    }
    if (schema.items) items.forEach((item, i) => walk(item, schema.items, `${path}/${i}`, root, issues));
  } else if (kind === "object") {
    const obj = value as Record<string, unknown>;
    for (const key of schema.required ?? []) {
      if (!(key in obj)) issues.push({ path: `${path}/${key}`, message: "is required" });
    }
    const props: Schema = schema.properties ?? {};
    for (const [key, child] of Object.entries(obj)) {
      if (key in props) walk(child, props[key], `${path}/${key}`, root, issues);
      else if (schema.additionalProperties === false) issues.push({ path: `${path}/${key}`, message: "is not allowed" });
    }
  }
}

/** Validate `value` against `schema`; returns every issue found (empty when valid). */
export function validateAgainstSchema(value: unknown, schema: Schema): SchemaIssue[] {
  const issues: SchemaIssue[] = [];
  walk(value, schema, "", schema, issues);
  return issues;
}

// Keywords OpenAI strict structured outputs does not accept (or that only document the schema).
const MODEL_DROPPED_KEYWORDS = new Set([
  "$schema", "$id", "title", "description", "minLength", "maxLength", "uniqueItems", "format", "pattern",
]);

/**
 * Copy of `schema` limited to the strict structured-output subset: drops unsupported
 * keywords and rewrites `const` as a single-value `enum`. Property names (e.g. a
 * property called "title") are preserved — only keyword positions are filtered.
 */
export function toStrictModelSchema(schema: Schema): Schema {
  const convert = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(convert);
    if (!node || typeof node !== "object") return node;
    const out: Schema = {};
    for (const [key, child] of Object.entries(node as Schema)) {
      if (MODEL_DROPPED_KEYWORDS.has(key)) continue;
      if (key === "const") {
        out.enum = [child];
        if (!("type" in (node as Schema))) out.type = typeOf(child) === "integer" ? "integer" : typeOf(child);
      } else if (key === "properties" || key === "$defs") {
        out[key] = Object.fromEntries(Object.entries(child as Schema).map(([name, sub]) => [name, convert(sub)]));
      } else {
        out[key] = convert(child);
      }
    }
    return out;
  };
  return convert(schema) as Schema;
}
