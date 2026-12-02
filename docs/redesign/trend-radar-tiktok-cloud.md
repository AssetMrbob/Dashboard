# Trend Radar — TikTok-first integration gate

## Current state
TikTok app MRBOB Trend Radar has been submitted and is pending verification. No token/advertiser ID has been received or tested. Web Search worker retired (including scheduled entrypoint). Existing OpenAI internal Deep Insight remains unchanged. No Gemini, Apify, web search or music discovery requests.

## Test after approval
1. Check authorized Discovery scope and actual advertiser authorization flow in TikTok portal. Do not paste secrets into chat, GitHub or screenshots. OAuth redirect/callback not implemented yet.
2. With approved access token and advertiser ID returned by authorization, set server-only variables in .env.local: MRBOB_TIKTOK_PROBE=1, TIKTOK_DISCOVERY_ACCESS_TOKEN, TIKTOK_DISCOVERY_ADVERTISER_ID. Do not reuse unrelated ad credentials.
3. Run node --test scripts/tiktok-discovery-probe.test.mjs (no network), then node scripts/tiktok-discovery-probe.mjs --probe. Probe makes at most two GET requests (no AI). The exact v1.3 endpoint names are based on published Discovery docs; the portal lists different aliases, so actual endpoint/scope/response compatibility is an explicit gate. No speculative fallback or broad scraping.
4. Check /preview-dashboard/trend-radar. Compare sample to Creative Center and open referenced videos. No fabricated captions, views, post times, growth or trend classifications. API popularity timeframe is not publication date. A video appearing under multiple hashtags is not multiple independent creators.
5. Inspect whether permitted data includes content descriptions/metrics sufficient for classification and whether external AI processing/storage is permitted by TikTok terms. If not, keep human review or authorized enrichment; do not scrape/bypass platform restrictions.

## Provider docs
- Hashtag list: https://business-api.tiktok.com/portal/docs?id=1825119032526849
- Related video list: https://business-api.tiktok.com/portal/docs?id=1825119056527362
- Official SDK: https://github.com/tiktok/tiktok-business-api-sdk
- Supabase scheduling: https://supabase.com/docs/guides/functions/schedule-functions
- Service auth: https://supabase.com/docs/guides/functions/auth

## Cloud design (inactive)
Once real sample and permitted data shape are accepted, use a dedicated staging Supabase project/branch. Generate migration from reviewed SQL draft, enable RLS, verify service-only access and negative anon/authenticated access. Reuse existing SPV authorization on dashboard reads with a narrowly scoped server-side interface, not a frontend service key. Confirm retention and access before opening to other roles.

Proposed Supabase Cron job: daily 0 0 * * * UTC (= 07:00 WIB); verify cron timezone first. Invoke dedicated Edge Function through pg_net with a dedicated secret stored in Vault, verify service-to-service authentication and reject public/unauthorized requests before touching DB/API. Worker must require explicit enable flag; insert date reservation atomically before provider requests; failed/duplicate invocation cannot call provider again. Store only permitted normalized public content metadata, date, status and verified references. No tokens or internal data in reports/logs. Keep Cron disabled until staging acceptance and owner approval; verify job history and error status. Never schedule from a shared migration automatically. If disabling, unschedule job and revoke/rotate worker secret.

AI analysis is a separate gate. Use separate public-only OpenAI key, no tools, no web search, fixed prompt and strict output schema. Only send permitted public data and no advertiser/account IDs or internal data. Do not treat generic hashtags as actual phenomena. Allow zero trends, link original videos, label missing evidence and avoid SARA. Need actual content metadata/authorized enrichment to infer repeated concepts. Do not claim video understanding based on links alone.

## Stop legacy local scheduler
After pulling new branch, run node scripts/trend-radar-daily.mjs --uninstall on Mac. New legacy scheduled entrypoint exits immediately with no provider call regardless of env. Keep MRBOB_TREND_AI_LOCAL=0. No production migration, Edge Function, Cron job or provider calls applied by this change.
