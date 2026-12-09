export type AuditRow = { endpoint: string; path: string; params: string; scope: string; permission: string; status: string; detail: string };
export type AuditResult = { version: string; generated_at: string; rows: AuditRow[] };
export function scrub(text: string, secrets: (string | undefined)[]): string;
export function runAudit(env: Record<string, string | undefined>, opts?: { discovery?: string; hashtag?: string }, fetchImpl?: (u: URL, init?: RequestInit) => Promise<Response>): Promise<AuditResult>;
export function toMarkdown(r: AuditResult): string;
