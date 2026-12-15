import "server-only";
import { z } from "zod";

const num = z.number().finite();
const nonnegative = num.nonnegative();
const model = z.string().nullable().optional();
const costRow = z.object({ amount: z.object({ value: num, currency: z.string().transform(v => v.toLowerCase()).pipe(z.literal("usd")) }), line_item: z.string().nullable().optional() });
const textRow = z.object({ model, num_model_requests: nonnegative, input_tokens: nonnegative, output_tokens: nonnegative });
const audioRow = z.object({ model, num_model_requests: nonnegative, seconds: nonnegative });
type Result<T> = { ok: true; data: T; fetchedAt: string } | { ok: false; reason: "not_configured" | "unauthorized" | "rate_limit" | "unavailable" };
type Bucket<T> = { start_time: number; end_time: number; results: T[] };
type Endpoint = "costs" | "usage/completions" | "usage/audio_transcriptions";

async function fetchBuckets<S extends z.ZodType>(key: string | undefined, endpoint: Endpoint, group: string, row: S, start: number, end: number): Promise<Result<Bucket<z.output<S>>[]>> {
  if (!key) return { ok: false, reason: "not_configured" };
  const schema = z.object({ data: z.array(z.object({ start_time: num, end_time: num, results: z.array(row) })), has_more: z.boolean(), next_page: z.string().nullable().optional() });
  const buckets: Bucket<z.output<S>>[] = [];
  const seen = new Set<string>();
  const signal = AbortSignal.timeout(12000);
  let cursor: string | undefined;
  try {
    for (let i = 0; i < 10; i++) {
      const url = new URL("https://api.openai.com/v1/organization/" + endpoint);
      url.searchParams.set("start_time", String(start));
      url.searchParams.set("end_time", String(end));
      url.searchParams.set("bucket_width", "1d");
      url.searchParams.set("limit", "31");
      url.searchParams.append("group_by", group);
      if (cursor) url.searchParams.set("page", cursor);
      const response = await fetch(url, { headers: { Authorization: "Bearer " + key, Accept: "application/json" }, cache: "no-store", signal, redirect: "error" });
      if (!response.ok) return { ok: false, reason: response.status === 401 || response.status === 403 ? "unauthorized" : response.status === 429 ? "rate_limit" : "unavailable" };
      const parsed = schema.parse(await response.json());
      buckets.push(...parsed.data);
      if (!parsed.has_more) return { ok: true, data: buckets, fetchedAt: new Date().toISOString() };
      if (!parsed.next_page || seen.has(parsed.next_page)) break;
      cursor = parsed.next_page;
      seen.add(cursor);
    }
  } catch { /* Never expose provider payload, credentials or raw errors. */ }
  return { ok: false, reason: "unavailable" };
}

function mapResult<T, U>(result: Result<T>, fn: (data: T) => U): Result<U> {
  return result.ok ? { ok: true, data: fn(result.data), fetchedAt: result.fetchedAt } : result;
}

export async function getOpenAiActualUsage(now = new Date()) {
  const key = process.env.OPENAI_ADMIN_KEY?.trim();
  // Provider daily buckets are UTC; keep this distinct from the app's WIB ledger.
  const start = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) / 1000);
  const end = Math.floor(now.getTime() / 1000);
  const [costs, text, audio] = await Promise.all([
    fetchBuckets(key, "costs", "line_item", costRow, start, end),
    fetchBuckets(key, "usage/completions", "model", textRow, start, end),
    fetchBuckets(key, "usage/audio_transcriptions", "model", audioRow, start, end),
  ]);
  return {
    start, end,
    costs: mapResult(costs, buckets => {
      const daily = new Map<number, number>();
      const items = new Map<string, number>();
      let total = 0;
      for (const bucket of buckets) {
        let sum = 0;
        for (const row of bucket.results) {
          const name = row.line_item || "Tidak dikategorikan";
          items.set(name, (items.get(name) || 0) + row.amount.value);
          sum += row.amount.value;
        }
        daily.set(bucket.start_time, (daily.get(bucket.start_time) || 0) + sum);
        total += sum;
      }
      return { total, daily: [...daily].map(([day, value]) => ({ day, value })).sort((a,b) => a.day - b.day), items: [...items].map(([name,value]) => ({name,value})).sort((a,b) => b.value-a.value) };
    }),
    text: mapResult(text, buckets => {
      const byModel = new Map<string, { name:string; requests:number; input:number; output:number }>();
      let requests = 0, input = 0, output = 0;
      for (const bucket of buckets) for (const row of bucket.results) {
        const name = row.model || "Model tidak dilaporkan";
        const item = byModel.get(name) || { name, requests:0,input:0,output:0 };
        item.requests += row.num_model_requests; item.input += row.input_tokens; item.output += row.output_tokens;
        requests += row.num_model_requests; input += row.input_tokens; output += row.output_tokens;
        byModel.set(name,item);
      }
      return { requests, input, output, models:[...byModel.values()].sort((a,b)=>b.requests-a.requests) };
    }),
    audio: mapResult(audio, buckets => {
      let requests = 0, seconds = 0;
      const byModel = new Map<string,{name:string;requests:number;seconds:number}>();
      for (const bucket of buckets) for (const row of bucket.results) {
        const name = row.model || "Model tidak dilaporkan";
        const item = byModel.get(name) || {name,requests:0,seconds:0};
        item.requests += row.num_model_requests; item.seconds += row.seconds;
        requests += row.num_model_requests; seconds += row.seconds;
        byModel.set(name,item);
      }
      return { requests, seconds, models:[...byModel.values()].sort((a,b)=>b.requests-a.requests) };
    }),
  };
}


/** Read actual costs over the snapshot's UTC anchor period, including month changes. */
export async function getOpenAiCostSince(start:number, now=new Date()) {
  const key=process.env.OPENAI_ADMIN_KEY?.trim();
  const end=Math.floor(now.getTime()/1000);
  if (!Number.isSafeInteger(start)||start>=end||end-start>300*86400) return {ok:false as const,reason:"unavailable" as const};
  const result=await fetchBuckets(key,"costs","line_item",costRow,start,end);
  return mapResult(result,buckets=>({start,total:buckets.reduce((sum,bucket)=>sum+bucket.results.reduce((n,row)=>n+row.amount.value,0),0)}));
}
