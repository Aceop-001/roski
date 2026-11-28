/** Turn the API's own /openapi.json into a flat endpoint list for /docs, so the docs cannot drift from the API. */
export type Endpoint = {
  method: string; path: string; summary: string;
  params: { name: string; in: string; required: boolean; type: string }[];
  returns: string | null; statuses: string[];
};

type Schema = { $ref?: string; type?: string; enum?: unknown[]; items?: Schema; properties?: Record<string, Schema> };
const refName = (s?: Schema): string | null => {
  if (!s) return null;
  if (s.$ref) return s.$ref.split("/").pop() ?? null;
  if (s.type === "array" && s.items) { const n = refName(s.items); return n ? `${n}[]` : null; }
  if (s.properties?.data) return refName(s.properties.data);   // envelope → its data
  return null;
};
const typeOf = (s?: Schema) => (s?.enum ? s.enum.join(" | ") : s?.type ?? "string");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function endpointsOf(doc: any): Endpoint[] {
  const out: Endpoint[] = [];
  for (const path of Object.keys(doc?.paths ?? {}).sort()) {
    for (const [method, op] of Object.entries<any>(doc.paths[path])) {   // eslint-disable-line @typescript-eslint/no-explicit-any
      const ok = op.responses?.["200"]?.content;
      const schema = ok?.["application/json"]?.schema as Schema | undefined;
      out.push({
        method: method.toUpperCase(), path, summary: op.summary ?? "",
        params: (op.parameters ?? []).map((p: any) => ({ name: p.name, in: p.in, required: !!p.required, type: typeOf(p.schema) })), // eslint-disable-line @typescript-eslint/no-explicit-any
        returns: refName(schema) ?? (ok?.["image/svg+xml"] ? "SVG" : null),
        statuses: Object.keys(op.responses ?? {}),
      });
    }
  }
  return out;
}
