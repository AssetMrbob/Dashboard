# Meeting AI background worker activation

Production state (14 Dec 2026): PR #123 is deployed, both additive migrations are applied, `ai_settings('meeting_ai')` is enabled with a $5 monthly application budget, and Supabase Cron job `meeting-ai-worker` runs every minute. Vault holds the canonical Vercel worker URL and a distinct worker token. Cron received HTTP 200 `idle` after activation, and one safe synthetic OpenAI analysis job completed in production. The checklist below records the activation procedure for recovery and future environments; do not repeat migrations or redeploy the same SHA.

UX follow-up on `codex/meeting-ai-ux` (local preview only): after a transcription job completes, the worker checks for a nonempty transcript and absent analysis, then enqueues one analysis job for the same authorized user. The active-job index and pre-insert check prevent duplicate concurrent jobs; provider usage remains subject to the shared budget reservation. A failed enqueue retries from the transcription checkpoint. Manual retry remains available in the report. This change has not been deployed to production yet.

The queue is in `meeting_ai_jobs`; authenticated callers enqueue via `meeting_ai_enqueue_job`, and the server-only `/api/meeting-ai/jobs/worker` endpoint claims one leased job per invocation. A provider result is checkpointed before it is applied to `meetings`. A retry reads that checkpoint and avoids a repeated provider request. Failed leases recover after two minutes, with at most three claims. Each provider attempt has one shared `ai_usage_events` row. Deep Insight and Meeting AI share the AI core while keeping separate feature budgets.

The existing Supabase project has `pg_cron`, `pg_net`, and Vault installed. The owner approved a direct production release on 14 Dec 2026. Activate the schedule only after final checks, environment configuration, additive migration, and production deployment succeed:

1. Owner explicitly waived waiting for backup confirmation on 14 Dec 2026. Preserve the previous Vercel deployment ID and keep `MEETING_AI_ENABLED=0` during rollout. No destructive migration is permitted.
2. Set server-only `SUPABASE_SERVICE_ROLE_KEY`, existing `OPENAI_INTERNAL_API_KEY`, `MEETING_AI_MONTHLY_BUDGET_USD=5`, and a distinct `MEETING_AI_WORKER_SECRET` in Vercel Production. Never put values in chat, Git, or logs. Keep `MEETING_AI_AUDIO_RETENTION_DAYS` unset.
3. Apply both Meeting migrations, verify RLS, private Storage, disabled `ai_settings('meeting_ai')`, and DB budget. Deploy PR #123 through main after CI.
4. Store the production worker URL and token in Supabase Vault under `meeting_ai_worker_url` and `meeting_ai_worker_secret`, using a secure channel. The worker token is separate from the OpenAI key. Schedule one worker invocation per minute:

```sql
select cron.schedule('meeting-ai-worker', '* * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='meeting_ai_worker_url'),
    headers := jsonb_build_object('Content-Type','application/json',
      'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='meeting_ai_worker_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 65000
  );
$$);
```

5. Deploy with `MEETING_AI_BACKGROUND_ENABLED=1` and `MEETING_AI_ENABLED=1` while the database feature remains disabled; API and worker check that database switch before processing. Once schedule works, enable `ai_settings('meeting_ai')`. Run a short authorized QA job and verify transcript, summary, usage ledger, budget, conversions, and existing Deep Insight.
6. On failure, set `MEETING_AI_ENABLED=0`, disable `ai_settings('meeting_ai')`, unschedule `meeting-ai-worker`, and roll back the Vercel deployment. Keep additive tables/data for diagnosis; never drop production meeting data as a routine rollback.

The worker handles one provider attempt per Vercel request with a 45-second OpenAI timeout and 60-second function limit; durable job retries occur in later invocations. Browser audio above 25 MB or 10 minutes is decoded and resampled into independent mono WAV parts of at most 10 minutes, then uploaded with TUS. Each worker invocation transcribes one part and checkpoints it in `meeting_ai_jobs.result`; a subsequent claim continues from the next part. Transcripts above the text provider input limit are analyzed in 20,000-character units and synthesized in a final worker invocation. Usage and budget estimates are updated at every checkpoint. Speaker labels are prefixed by part because the provider does not identify the same person across independent requests. Timestamp offsets are applied when the transcript is assembled. Imported audio is limited to four hours by browser memory and the 24-part manifest limit; verify on target devices during owner QC.

`MEETING_AI_AUDIO_RETENTION_DAYS` is disabled by default. If the owner later configures 1–3650 days, idle worker invocations delete one old completed meeting's private audio parts and clear its recording metadata after that many days without updates. Transcript, analysis, actions, and usage remain. This setting must be reviewed during release because deletion is irreversible.
