# Marketing Calendar — draft implementation
- Base production READY: 4733124 (PR #151). Feature branch only, no production change.
- Monthly four-card summary, two adjacent plan lists, plus/edit/delete; SPV and Marketing leader write via server actions and RLS, staff read; QA excluded.
- Project actual quantity only when existing project target and unit match; otherwise progress is displayed separately. No duplicate task.
- Meta uses latest snapshot beginning at month start, ending on/before today/month end. Google/TikTok reuse cached server-only API and existing Marketing scope/labels; dates start at month beginning and end yesterday WIB or month end. No secret returned. Missing/error sources are explicit. All Platforms sums counts only when available sources cover identical dates, with partial status if any unavailable. No leads/conversion mixing: Meta reported leads; Google/TikTok reported conversions and clicks. CTR threshold follows existing >1%, not Winning Baru.
- Publishing requires platform and optionally links exact campaign name within that platform. Sources expose campaign names, not stable campaign IDs; same names may be grouped within platform. Impression delivery is evidence of activity, not publish timestamp. No automatic ad creation or upload.
- PR #153 was merged by owner before migration. On explicit owner instruction, production migration 20261215031751_marketing_calendar_plans was applied via Supabase MCP; exact recorded SQL is mirrored in supabase/migrations. No isolated preview DB was available. Post-apply role-scoped SQL smoke tested six role/team combinations with transaction rollback; no smoke records persisted. Runtime API, UI and CI verification remain separate. Do not reapply migration.

- All Platforms displays a compact source breakdown; click a platform to inspect campaign and top-ad details. No long duplicated panels.

- Production schema smoke: table exists; RLS enabled; five policies, three triggers; anon SELECT denied; authenticated grants present; no calendar-specific security advisory reported.
