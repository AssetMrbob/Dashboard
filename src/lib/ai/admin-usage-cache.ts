import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { getOpenAiActualUsage, getOpenAiCostSince } from "./admin-usage";

export const AI_USAGE_CACHE_TAG = "openai-admin-usage-v1";

/** Cache only the provider's returned aggregates, not user sessions or secrets. */
export function getCachedOpenAiUsage() {
  const key = process.env.OPENAI_ADMIN_KEY?.trim();
  const now = new Date();
  if (!key) return getOpenAiActualUsage(now);
  const month = now.toISOString().slice(0, 7);
  const fingerprint = createHash("sha256").update(key).digest("hex");
  return unstable_cache(
    async () => getOpenAiActualUsage(),
    [AI_USAGE_CACHE_TAG, month, fingerprint],
    { revalidate: 900, tags: [AI_USAGE_CACHE_TAG] },
  )();
}


/** A key change deliberately requires confirmation of the balance again. */
export function openAiCreditScope() {
  const key=process.env.OPENAI_ADMIN_KEY?.trim();
  return key?createHash("sha256").update(key).digest("hex"):null;
}

export function getCachedOpenAiCostSince(start:number) {
  const scope=openAiCreditScope();
  if (!scope) return getOpenAiCostSince(start);
  return unstable_cache(()=>getOpenAiCostSince(start),[AI_USAGE_CACHE_TAG,"credit-cost",String(start),scope],{revalidate:900,tags:[AI_USAGE_CACHE_TAG]})();
}
