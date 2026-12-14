# Meeting AI background worker activation

The queue is in `meeting_ai_jobs`; authenticated callers enqueue via `meeting_ai_enqueue_job`, and the server-only `/api/meeting-ai/jobs/worker` endpoint claims one leased job per invocation. A provider result is checkpointed before it is applied to `meetings`. A retry reads that checkpoint and avoids a repeated provider request. Failed leases recover after two minutes, with at most three claims. Usage is keyed by job ID and the shared monthly reservation guard applies to Deep Insight and Meeting AI.

The existing Supabase project has `pg_cron`, `pg_net`, and Vault installed. **No schedule is installed on production.** Activate this only after a separate staging database and Preview deployment are confirmed to point to each other:

1. Apply the Meeting AI migration to isolated staging and verify its RLS, private Storage, and conversion tests.
2. Set `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_INTERNAL_API_KEY`, `MEETING_AI_MONTHLY_BUDGET_USD=5`, and a distinct `MEETING_AI_WORKER_SECRET` in the Preview branch server environment. Never expose the values in chat, Git, or logs. `MEETING_AI_WORKER_SECRET` is an internal worker authentication token, not another OpenAI API key.
3. Store the Preview worker URL and the same worker token in **staging** Supabase Vault under `meeting_ai_worker_url` and `meeting_ai_worker_secret`, using a secure configuration channel. Do not store the Supabase service role key in the HTTP schedule. Supabase warns that `pg_net` temporarily stores request headers in its queue; the dedicated worker token limits impact.
4. In staging only, schedule the following SQL after both Vault entries exist:

```sql
select cron.schedule('meeting-ai-worker', '* * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='meeting_ai_worker_url'),
    headers := jsonb_build_object(
      'Content-Type','application/json',
      'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='meeting_ai_worker_secret')
    ),
    body := '{}'::jsonb
  );
$$);
```

5. Trigger one short test job and verify the worker, saved transcript or analysis, one usage row, and the budget reservation release. Then set `MEETING_AI_BACKGROUND_ENABLED=1` on the Preview branch. This flag prevents jobs from being queued before the worker is operational.
6. For a later production release, repeat the configuration against production **only after owner final visual QC and ACC**. Do not copy staging database URLs or worker tokens into production.

The worker handles one provider attempt per Vercel request with a 45-second OpenAI timeout and 60-second function limit; durable job retries occur in later invocations. Browser audio above 25 MB or 10 minutes is decoded and resampled into independent mono WAV parts of at most 10 minutes, then uploaded with TUS. Each worker invocation transcribes one part and checkpoints it in `meeting_ai_jobs.result`; a subsequent claim continues from the next part. Transcripts above the text provider input limit are analyzed in 20,000-character units and synthesized in a final worker invocation. Usage and budget estimates are updated at every checkpoint. Speaker labels are prefixed by part because the provider does not identify the same person across independent requests. Timestamp offsets are applied when the transcript is assembled. Imported audio is limited to four hours by browser memory and the 24-part manifest limit; verify on target devices during owner QC.

`MEETING_AI_AUDIO_RETENTION_DAYS` is disabled by default. If the owner later configures 1–3650 days, idle worker invocations delete one old completed meeting's private audio parts and clear its recording metadata after that many days without updates. Transcript, analysis, actions, and usage remain. This setting must be reviewed during release because deletion is irreversible.
