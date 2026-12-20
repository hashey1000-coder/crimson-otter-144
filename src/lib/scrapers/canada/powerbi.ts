import { UA } from "./common";

/**
 * Minimal reader for Power BI "Publish to web" reports, which several Ontario
 * hospitals use as their only public ED wait display.
 *
 * It makes the same anonymous requests the public embed (app.powerbi.com/view)
 * makes in a browser: resolve the tenant's cluster, load the report's model
 * ids, then POST a small semantic query to /public/reports/querydata for the
 * few values the dashboard shows. No login, cookies or challenge solving.
 */

export interface PbiReport {
  /** The `r=` value from the public embed URL (base64 JSON {k, t}). */
  r: string;
}

interface Ctx {
  api: string;
  key: string;
  modelId: number;
  datasetId: string;
  reportId: string;
}

/** Column, measure or aggregated column, by table ("entity") and field name. */
export type PbiField =
  | { measure: string; entity: string }
  | { column: string; entity: string }
  | { column: string; entity: string; agg: "sum" | "min" | "max" };

export type PbiValue = string | number | null;

const AGG = { sum: 0, min: 3, max: 4 } as const;

function headers(key: string): Record<string, string> {
  return {
    "User-Agent": UA,
    Accept: "application/json",
    "Content-Type": "application/json",
    "X-PowerBI-ResourceKey": key,
  };
}

/** "https://wabi-canada-central-c-primary-redirect.analysis.windows.net/" → API host (Power BI's own getAPIMUrl). */
function apiHost(clusterUri: string): string {
  const u = new URL(clusterUri);
  const parts = u.hostname.split(".");
  parts[0] = parts[0].replace("-redirect", "").replace("global-", "") + "-api";
  return `${u.protocol}//${parts.join(".")}`;
}

const ctxCache = new Map<string, Promise<Ctx>>();

async function context(report: PbiReport): Promise<Ctx> {
  const cached = ctxCache.get(report.r);
  if (cached) return cached;
  const p = (async () => {
    const { k: key, t: tenant } = JSON.parse(Buffer.from(report.r, "base64").toString("utf8")) as { k: string; t: string };
    // The public view page embeds a first guess at the tenant's cluster...
    const view = await fetch(`https://app.powerbi.com/view?r=${report.r}`, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(25000),
    }).then((r) => r.text());
    const guess = view.match(/resolvedClusterUri = '([^']+)'/)?.[1] ?? "https://wabi-canada-central-redirect.analysis.windows.net/";
    // ...which the routing service, asked on that cluster, confirms or corrects.
    const route = (await fetch(`${apiHost(guess)}/public/routing/cluster/${tenant}`, {
      headers: headers(key),
      signal: AbortSignal.timeout(25000),
    }).then((r) => {
      if (!r.ok) throw new Error(`Power BI routing HTTP ${r.status}`);
      return r.json();
    })) as { FixedClusterUri: string };
    const api = apiHost(route.FixedClusterUri);
    const m = (await fetch(`${api}/public/reports/${key}/modelsAndExploration?preferReadOnlySession=true`, {
      headers: headers(key),
      signal: AbortSignal.timeout(30000),
    }).then((r) => {
      if (!r.ok) throw new Error(`Power BI model HTTP ${r.status}`);
      return r.json();
    })) as { models: { id: number; dbName: string }[]; exploration: { report: { objectId: string } } };
    return { api, key, modelId: m.models[0].id, datasetId: m.models[0].dbName, reportId: m.exploration.report.objectId };
  })();
  ctxCache.set(report.r, p);
  p.catch(() => ctxCache.delete(report.r));
  return p;
}

interface DsrRow {
  C?: PbiValue[];
  R?: number;
  ["Ø"]?: number;
  S?: { N: string; DN?: string }[];
  [k: string]: unknown;
}

/**
 * Decode Power BI's compressed result rows: `R` marks columns repeated from the
 * previous row, `Ø` marks nulls, and `DN` columns hold indexes into ValueDicts.
 */
function decode(rows: DsrRow[], dicts: Record<string, PbiValue[]>, width: number): PbiValue[][] {
  let schema: { N: string; DN?: string }[] = [];
  let prev: PbiValue[] = new Array(width).fill(null);
  const out: PbiValue[][] = [];
  for (const row of rows) {
    if (row.S) schema = row.S;
    const cur: PbiValue[] = new Array(width).fill(null);
    if (!row.C) {
      // Single-row results sometimes put values under their names (M0, M1…).
      schema.forEach((s, i) => (cur[i] = (row[s.N] as PbiValue) ?? null));
    } else {
      const c = [...row.C];
      for (let i = 0; i < width; i++) {
        if (row.R && row.R & (1 << i)) cur[i] = prev[i];
        else if (row["Ø"] && row["Ø"] & (1 << i)) cur[i] = null;
        else cur[i] = c.shift() ?? null;
      }
    }
    schema.forEach((s, i) => {
      if (s.DN && typeof cur[i] === "number" && dicts[s.DN]) cur[i] = dicts[s.DN][cur[i] as number] ?? null;
    });
    out.push(cur);
    prev = cur;
  }
  return out;
}

/** Run one query; returns rows of values in the order of `fields`. */
export async function pbiQuery(report: PbiReport, fields: PbiField[]): Promise<PbiValue[][]> {
  const ctx = await context(report);
  const entities: string[] = [];
  const select = fields.map((f, i) => {
    if (!entities.includes(f.entity)) entities.push(f.entity);
    const src = { SourceRef: { Source: `e${entities.indexOf(f.entity)}` } };
    if ("measure" in f) return { Measure: { Expression: src, Property: f.measure }, Name: `f${i}` };
    if ("agg" in f)
      return { Aggregation: { Expression: { Column: { Expression: src, Property: f.column } }, Function: AGG[f.agg] }, Name: `f${i}` };
    return { Column: { Expression: src, Property: f.column }, Name: `f${i}` };
  });
  const body = {
    version: "1.0.0",
    queries: [
      {
        Query: {
          Commands: [
            {
              SemanticQueryDataShapeCommand: {
                Query: { Version: 2, From: entities.map((e, i) => ({ Name: `e${i}`, Entity: e, Type: 0 })), Select: select },
                Binding: {
                  Primary: { Groupings: [{ Projections: select.map((_, i) => i) }] },
                  DataReduction: { DataVolume: 3, Primary: { Window: { Count: 100 } } },
                  Version: 1,
                },
              },
            },
          ],
        },
        QueryId: "",
        ApplicationContext: { DatasetId: ctx.datasetId, Sources: [{ ReportId: ctx.reportId, VisualId: "" }] },
      },
    ],
    cancelQueries: [],
    modelId: ctx.modelId,
  };
  const res = await fetch(`${ctx.api}/public/reports/querydata?synchronous=true`, {
    method: "POST",
    headers: headers(ctx.key),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Power BI query HTTP ${res.status}`);
  const json = (await res.json()) as {
    results: { result: { data?: { dsr?: { DS?: { PH?: { DM0?: DsrRow[] }[]; ValueDicts?: Record<string, PbiValue[]> }[] } }; error?: unknown } }[];
  };
  const ds = json.results?.[0]?.result?.data?.dsr?.DS?.[0];
  if (!ds) throw new Error(`Power BI query returned no data: ${JSON.stringify(json).slice(0, 300)}`);
  return decode(ds.PH?.[0]?.DM0 ?? [], ds.ValueDicts ?? {}, fields.length);
}

/**
 * Power BI stores local wall-clock datetimes as if they were UTC. Convert an
 * epoch-ms value read that way (Eastern local time) into a real Date.
 * Uses -5h (EST); during EDT the result is 1h early, which only makes the
 * freshness check slightly stricter.
 */
export function easternWallClock(ms: number | null | undefined): Date | null {
  if (typeof ms !== "number" || !Number.isFinite(ms)) return null;
  return new Date(ms + 5 * 3600_000);
}
