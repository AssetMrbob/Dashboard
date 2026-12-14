# Meeting AI — implementation checkpoint

Status: production release preparation on `codex/meeting-ai`, PR #123. Owner approved bypassing cloud staging and production release on 14 Dec 2026. Production now includes Deep Insight AI core (#124/#126); Meeting AI integrates with that core. UI remains scoped to Meeting AI and follows Production First authority.

## Scope and architecture

- Authenticated workspace at `/preview-dashboard/meeting-ai`; role navigation resolves `/meeting-ai` to it. Meeting history, search/filter, detail, agenda, participants, manual transcript/notes, AI analysis, action editor, follow-up, export text/Markdown and browser Print-to-PDF, Ask AI, and pre-meeting brief are implemented against real Supabase tables. Briefing retrieves recent accessible meetings, unfinished actions, relevant project tasks, overdue team tasks/To-dos, and recent accessible reports. Q&A source quotes are checked against the supplied context before display. No fixture results are shown in production.
- Direct recording uses MediaRecorder, pause/resume/stop, microphone selection, an elapsed timer, local IndexedDB chunks for recovery after interruption, audio level indicator, audio preview, and private Storage upload. Audio above 25 MB or 10 minutes is decoded in the browser and split into independent mono WAV files up to 10 minutes each. Every file uses Supabase TUS with byte progress, retries, and resume. Recording consent is required before recording/uploading.
- Server route `/api/meeting-ai/[id]` uses existing internal OpenAI key selection; client never receives the key. File transcription defaults to current `gpt-transcribe`; optional `MEETING_AI_DIARIZE_MODEL` uses a verified provider model for speaker labels and second timestamps. Preview branch selects the available but deprecated `gpt-4o-transcribe-diarize`. Text uses the Deep Insight model `gpt-5.4-mini-2026-03-17`, both configurable. Labels are anonymous until a user explicitly renames or maps them to an actual meeting participant; timestamp buttons seek the saved audio. Response JSON Schema plus Zod validates analysis. Transcript/notes are treated as untrusted data. Source references not found verbatim in transcript are discarded.
- Analysis writes to `meetings.analysis`; long transcripts use checkpointed partial analyses and final synthesis across worker invocations. Action rows are independent so reanalysis does not overwrite manually reviewed action rows. Regenerating the executive summary changes only that section with an optimistic version check.
- Duplicate normalized titles are checked in the UI and transactionally in RPC; workload suggestions count visible open project tasks and To-dos, prioritize meeting participants, and show each candidate's real job title. The user chooses the PIC and saves it. AI project title/description suggestion is schema validated and remains editable before conversion. Conversion to existing or new `projects` + `project_tasks`, or `todos`, occurs in one Postgres RPC transaction after explicit user confirmation. Each linked action reads status and deadline from its actual project task or to-do; parent task and revision state produce attention warnings. Existing project assignment guards and notifications are reused.
- RLS protects meetings, participants, actions, shared AI usage, and private audio. Confidential meetings remain limited to owner and explicit participants. Server-only service role records Meeting usage in the shared `ai_usage_events` ledger and reserves its feature budget atomically. Both additive migrations are applied in production with the feature disabled (14 Dec 2026).

## Database and API contracts

Migration `20261214011807_meeting_ai.sql` adds meetings, participants, actions, leased jobs, private Storage, RLS, conversion and search RPCs. Additive migration `20261214011814_meeting_ai_shared_ledger.sql` adds Meeting metadata to the existing `ai_usage_events`, a disabled `ai_settings` feature with $5/month, and service-role-only reservation/finish RPCs. No duplicate Meeting ledger is created.

`POST /api/meeting-ai/:id` with `{operation:'transcribe'|'analyze'|'regenerate_section'|'ask'|'brief', question?, section?}`. It requires an authenticated user and meeting access. Transcribe/analyze/regeneration require edit access. Transcription and analysis enqueue a leased database job when `MEETING_AI_BACKGROUND_ENABLED=1`; a dedicated worker checkpoints one audio part or one analysis result per invocation and retries up to three times. The worker schedule is activated on production only after migration, server environment, deployment, and rollback checks pass, under the owner's 14 Dec production ACC. See `WORKER.md`.

## Configuration

- `OPENAI_INTERNAL_API_KEY` (or legacy internal `OPENAI_API_KEY`), never `OPENAI_PUBLIC_API_KEY`. `src/lib/ai/openai.ts` resolves the existing internal credential and performs bounded provider calls without automatic paid retry; `src/lib/ai-service.ts` adapts Meeting calls to the shared AI ledger and service-role client. `src/lib/meeting-ai/provider.ts` defines separate transcription, text analysis, structured generation, question answering, and optional embedding capabilities. Only OpenAI is registered; an alternate `MEETING_AI_PROVIDER` fails closed. Deep Insight already runs on Vercel through the AI core without a service-role key; Meeting background jobs require that key server-side.
- `SUPABASE_SERVICE_ROLE_KEY` server only, required for usage and atomic budget reservations.
- Optional `MEETING_AI_ENABLED=0`, `MEETING_AI_TRANSCRIBE_MODEL`, `MEETING_AI_TEXT_MODEL`, `MEETING_AI_MAX_BYTES` (upper bound 25,000,000), `NEXT_PUBLIC_MEETING_AI_MAX_AUDIO_SECONDS` (default/upper bound 14,400), `MEETING_AI_MAX_TRANSCRIPT_CHARS` (upper bound 120,000), `MEETING_AI_MONTHLY_BUDGET_USD` (required positive value in production), and `MEETING_AI_AUDIO_RETENTION_DAYS` (disabled by default). Price estimates are separately configurable via `MEETING_AI_ESTIMATED_AUDIO_USD_PER_MINUTE`, `MEETING_AI_ESTIMATED_TEXT_USD_PER_REQUEST`, `MEETING_AI_UNKNOWN_AUDIO_RESERVE_USD`, and `DEEP_INSIGHT_ESTIMATED_USD_PER_REQUEST`; defaults are $0.01/minute, $0.10/text unit, $3/unknown-duration audio, and $0.05/Deep Insight request. Audio parts reserve at least $0.05 each. The database enforces a Meeting-specific $5 monthly budget and limits each user to 60 hourly and 200 daily provider attempts across instances.
- No external Calendar or Docs integration is active. No alternate paid provider is enabled.

## Pricing and operational limits

OpenAI documentation checked 13 Dec 2026: [file transcription guide](https://developers.openai.com/api/docs/guides/speech-to-text) lists a 25 MB limit; the accessible diarization model is deprecated and scheduled to shut down 26 Feb 2027. Model pricing and the estimate formula must be rechecked before release. Usage shown in UI is **estimated**, not provider billing. The $5 Preview application guard is approved; it is not a purchase or provider billing cap.

The usage panel shows per-meeting requests and the signed-in user's estimated month-to-date requests/cost. Failed attempts and provider/model are retained in shared `ai_usage_events`; job claim attempts are retained in `meeting_ai_jobs`. The budget guard serializes concurrent Meeting reservations and retains conservative estimates for failures/timeouts.

## Verification and remaining work

- Branch-specific Vercel Preview environment now has existing `OPENAI_INTERNAL_API_KEY` (sensitive), approved `MEETING_AI_MONTHLY_BUDGET_USD=5` (encrypted), and optional `MEETING_AI_DIARIZE_MODEL` (encrypted), verified by metadata only. Vercel CLI account did not have this project; the connected Vercel service configured it without displaying a value. Production environment was not changed.
- Local credential produced HTTP 200 from a short synthesized audio transcription with real speaker/start/end segments, and from the existing Deep Insight text model. A real Meeting AI Structured Outputs response passed the exact Zod analysis schema. `gpt-5-mini` appeared in model inventory but a real Responses request returned 404, so Meeting AI default was changed to the verified working model. The credential value was never displayed.
- Supabase `creative-dashboard` has only default `main`; no isolated staging cloud exists. Local PostgreSQL RLS suite passed, including normalized duplicate project task and To-do rejection, plus a meeting-free Deep Insight budget reservation and over-limit rejection. Isolated local Supabase via Colima passed authenticated meeting insert, private Storage upload/download and anonymous denial, real TUS upload progress/private download, two-part OpenAI transcription, recovery from an expired worker lease using the saved first-part checkpoint, checkpointed multi-invocation analysis, usage, and actual To-do/project conversion. Browser Chrome split a 12-minute audio file into two provider-safe WAV files and recovered IndexedDB recording chunks across reload, including selective cleanup. Preview points to production Supabase. The owner explicitly approved skipping cloud staging and backup confirmation. Production migrations were applied with Meeting AI disabled.
- Typecheck, targeted lint, `git diff --check`, and the local RLS suite passed after the shared AI service, diarization, TUS upload, duplicate guard, and workload changes. Owner browser visual QC has not occurred.
- Remaining release gates: final CI for migration filename alignment, PR integration, deployment, worker setup, controlled activation, and safe production smoke tests. Owner production ACC is recorded.

## Acceptance audit against original 24-section request

| Sections | Status at this checkpoint | Open acceptance gap |
|---|---|---|
| 1–3 Audit, visual authority, workspace | Coded | Owner visual QC and live staging workspace |
| 4 Recorder/input | Partial | 12-minute browser split and reload recovery passed; target-device memory test remains |
| 5–6 OpenAI/transcription | Local E2E pass | Two-part chunk merge passed locally; hosted worker path untested |
| 7–8 Intelligence/editor | Coded | Authenticated live analysis/edit/retry test |
| 9 Project integration | Local E2E pass | Hosted transaction, notification, and cross-role test |
| 10 Assignment/workload | Partial | Participant-first suggestion uses visible workload and real job title; deeper competence/project fit and hosted access review remain |
| 11–12 Ask AI/memory | Coded | Authenticated live Q&A and history test |
| 13 Brief | Partial | Authorized reports and overdue tasks added; KPI context and hosted verification remain |
| 14 Follow-up | Partial | Live status, overdue, revision and parent-dependency counts added; notification deduplication validation remains |
| 15 Export/sharing | Partial | PDF visual QC and sharing permission test; external integrations intentionally inactive |
| 16 Reliability | Partial | Two-part checkpoint and expired-lease recovery passed locally; hosted schedule activation remains |
| 17 Multi-provider architecture | Coded | Capability interfaces and OpenAI-only selection added; no alternate provider authorized |
| 18 Usage/cost | Partial | Shared reservation, month-to-date UI, rate guard, configurable estimates coded; hosted budget/rate failure test and bill reconciliation remain |
| 19 Database/security | Local RLS and Storage pass | Optional audio retention is disabled; production migration and hosted session tests remain |
| 20–21 Execution/memory | Checkpointed | Keep current until final delivery |
| 22–24 QA/DoD/delivery | Partial | final release tests, controlled activation, and delivery |

## AI prompt and output contract

The server gives a higher-priority instruction to treat transcript, notes, and related records as untrusted data. The model may output only `executive_summary`, `detailed_summary`, `discussions`, `decisions`, `pending_decisions`, `actions`, `risks`, `open_issues`, `ideas`, `recommendations`, `next_agenda`, and `follow_up`. Each action requires `title`, `description`, nullable `pic` and `deadline`, `priority`, and nullable `source_reference`. A missing PIC or deadline remains null; the UI requires the user to choose a database member ID before a To-do conversion. The exact JSON Schema and Zod validation are in `src/lib/meeting-ai/schema.ts`; section prompts and model calls are in `src/lib/meeting-ai/openai.ts`. No provider conversation history is used for memory.
