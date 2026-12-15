# Marketing Calendar — draft implementation
Base production READY: 4733124 (PR #151). Feature branch only, no production change.
- Monthly four-card summary, two adjacent plan lists (stack on mobile), plus/edit/delete dialogs.
- SPV and marketing leader write (operational flag + server actions + RLS); marketing staff read. No duplicate tasks created.
- Project link: actual output count only if project target quantity and unit match; otherwise show project progress and unknown output count.
- Meta snapshot: latest snapshot starting on selected month's first day, ending no later than today/month-end. No overlap summation, no invented time series. Campaign linked by exact existing name (CSV has no ad ID); impressions show observed delivery, not exact publish date. No Google/TikTok totals in this first pass. CTR >1% labelled as such, not Winning Baru (which requires existing age context). Top ads by reported leads.
- Before release: use Supabase CLI `supabase migration new marketing_calendar_plans`, copy SQL candidate, validate in isolated preview DB, ensure qa_only cannot access via RLS (existing QA guard needs checking), run typecheck, tests, RLS and preview runtime/visual QC, then apply migration through normal release. No production SQL applied. Check linked project unit values and snapshot period conventions; no inferred dates/metrics. 
