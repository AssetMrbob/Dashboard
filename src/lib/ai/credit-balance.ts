/** A manually confirmed Billing balance, adjusted by newly reported provider costs.
 * Not a provider balance: credit expiry, adjustments and reporting lag may differ.
 */
export type CreditSnapshot = { balance_usd:number; baseline_cost_usd:number|null; anchor_start:number; confirmed_at:string; costs_fetched_at:string|null };
export function estimateCredit(snapshot:CreditSnapshot, current:{total:number;start:number;fetchedAt:string}|null):number|null {
  if (snapshot.baseline_cost_usd===null || snapshot.costs_fetched_at===null || !current || current.start!==snapshot.anchor_start || Date.parse(current.fetchedAt)<Date.parse(snapshot.costs_fetched_at)) return null;
  const balance=Number(snapshot.balance_usd),baseline=Number(snapshot.baseline_cost_usd);
  if (![balance,baseline,current.total].every(Number.isFinite)||balance<0||current.total<baseline-0.000001) return null;
  return Math.max(0,balance-Math.max(0,current.total-baseline));
}
