/** Preserve only successful provider data and expose its age/failure separately. */
type Failure = { ok:false; reason:"not_configured"|"unauthorized"|"rate_limit"|"unavailable" };
type ProviderResult = { ok:true; fetchedAt:string } | Failure;
export const USAGE_REFRESH_MS = 15*60*1000;
export function retainSuccessful<T extends ProviderResult>(fresh:T, previous:T|undefined):T {
  if (!fresh.ok && (fresh.reason==="rate_limit"||fresh.reason==="unavailable") && previous?.ok) return previous;
  return fresh;
}
export function isUsageStale(fetchedAt:string, now=Date.now()):boolean {
  const timestamp=Date.parse(fetchedAt);
  return !Number.isFinite(timestamp)||now-timestamp>USAGE_REFRESH_MS;
}
export function usageRefreshDue(attemptedAt:string, now=Date.now()):boolean {
  const timestamp=Date.parse(attemptedAt);
  return !Number.isFinite(timestamp)||now-timestamp>=USAGE_REFRESH_MS;
}
