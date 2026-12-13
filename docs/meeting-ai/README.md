# Meeting AI — implementation checkpoint

Status: implementation on `codex/meeting-ai`; not deployed, migration not applied. Production baseline at audit: Vercel `creative-dashboard` READY, commit `8ba4793` on `main` (13 Dec 2026). UI profile: **MINIMAL**, because this is a dense operational workspace; components and tokens come from that production source. The design authority is `AGENTS.md` (Production First).

## Scope and architecture

- Authenticated workspace at `/preview-dashboard/meeting-ai`; role navigation resolves `/meeting-ai` to it. Meeting history, search/filter, detail, agenda, participants, manual transcript/notes, AI analysis, action editor, follow-up, export text/Markdown and browser Print-to-PDF, Ask AI, and pre-meeting brief are implemented against real Supabase tables. No fixture results are shown in production.
- Direct recording uses MediaRecorder, pause/resume/stop, microphone selection, an elapsed timer, local IndexedDB chunks for recovery after interruption, audio level indicator, audio preview, and private Storage upload. Upload accepts supported audio MIME and at most 25 MB. Recording consent is required before recording/uploading.
- Server route `/api/meeting-ai/[id]` uses existing internal OpenAI key selection; client never receives the key. File transcription uses `gpt-transcribe`; text uses `gpt-5-mini`, both configurable. Response JSON Schema plus Zod validates analysis. Transcript/notes are treated as untrusted data. Source references not found verbatim in transcript are discarded.
- Analysis writes to `meetings.analysis`; action rows are independent so reanalysis does not overwrite manually reviewed action rows. Regenerating the executive summary changes only that section with an optimistic version check.
- Conversion to existing or new `projects` + `project_tasks`, or `todos`, occurs in one Postgres RPC transaction after explicit user confirmation. Each linked action reads status from its actual project task or to-do. Existing project assignment guards and notifications are reused.
- RLS protects meetings, participants, actions, usage, and private audio. Confidential meetings remain limited to owner and explicit participants. Server-only service role records usage and reserves budget atomically. No migration applied to production in this checkpoint.

## Database and API contracts

Migration `supabase/migrations/20261213073526_meeting_ai.sql` adds `meetings`, `meeting_participants`, `meeting_actions`, `meeting_ai_usage`, `meeting_ai_reservations`, private Storage bucket `meeting-audio`, RLS policies, and RPCs `meeting_convert_actions`, `meeting_convert_todos`, `meeting_search`, `meeting_ai_reserve`.

`POST /api/meeting-ai/:id` with `{operation:'transcribe'|'analyze'|'regenerate_section'|'ask'|'brief', question?, section?}`. It requires an authenticated user and meeting access. Transcribe/analyze/regeneration require edit access. The route persists processing state and usage; failed AI operations keep the transcript and can be manually retried. AI requests are capped by the Vercel function duration of 60 seconds. In-flight status older than 10 minutes can be retried.

## Configuration

- `OPENAI_INTERNAL_API_KEY` (or legacy internal `OPENAI_API_KEY`), never `OPENAI_PUBLIC_API_KEY`.
- `SUPABASE_SERVICE_ROLE_KEY` server only, required for usage and atomic budget reservations.
- Optional `MEETING_AI_ENABLED=0`, `MEETING_AI_TRANSCRIBE_MODEL`, `MEETING_AI_TEXT_MODEL`, `MEETING_AI_MAX_BYTES` (upper bound 25,000,000), `MEETING_AI_MAX_TRANSCRIPT_CHARS` (upper bound 120,000), `MEETING_AI_MONTHLY_BUDGET_USD` (required positive value in production). Reservations use a conservative $3 allowance for audio and $0.10 for text per in-flight request.
- No external Calendar or Docs integration is active. No alternate paid provider is enabled.

## Pricing and operational limits

OpenAI documentation checked 13 Dec 2026: [`gpt-transcribe`](https://developers.openai.com/api/docs/models/gpt-transcribe) is $0.0045 per audio minute; [`gpt-5-mini`](https://developers.openai.com/api/docs/models/gpt-5-mini) lists $0.25/M input tokens and $2.00/M output tokens. Usage shown in UI is **estimated**, not provider billing. Example 60-minute audio: ~$0.27 transcription plus text token cost. Refresh these rates before production budgeting. [File transcription guide](https://developers.openai.com/api/docs/guides/speech-to-text) lists 25 MB file limit and notes older diarization/timestamp models are deprecated.

## Verification and remaining work

- Typecheck passed; targeted analysis schema tests passed (2); SQL parsed (62 statements); `git diff --check` passed. Production Supabase migration history was read; Meeting AI migration is absent. Local RLS suite passed with Meeting AI access, storage, search, conversion and QA-only checks; production migration is not applied. No live AI request, browser visual QC, or preview deployment yet. Production build passed.
- Audio chunking beyond 25 MB, speaker diarization/timestamps, upload byte progress/retry, a dedicated PDF file generator, workload recommendations, duplicate-title preflight, and background jobs need additional implementation. AI route requires a request to finish within 60 seconds; multi-stage checkpoint allows resume after an analysis failure but not a guaranteed background completion.
- Before release: apply migration to a nonproduction database, run RLS and conversion integration tests, verify environment keys without logging them, test recording and upload on desktop/mobile, perform owner visual QC against production, run final regression/build, and create preview deployment. Do not merge or release production without owner approval.

## Implementation checklist and test plan

- [x] Production source and role/schema audit; isolated branch and Dynamic Design Authority checkpoint.
- [x] Authenticated meeting history, templates, create/edit, private recording, manual input, AI analysis, editing, Ask AI, related history, project/to-do conversion, follow-up, usage display, copy/export.
- [x] Local schema/RLS checks: meeting access, private audio metadata, QA-only account exclusion, atomic conversion and duplicate submission. OpenAI response schema unit tests, typecheck, targeted lint, and production build passed.
- [ ] Deploy migration to an isolated staging database and run real Storage upload, signed download, RLS, and RPC integration tests with user sessions. Production database was inspected read-only; migration not applied there.
- [ ] Configure server secrets and a positive monthly budget. Vercel `creative-dashboard` environment key inventory on 13 Dec 2026 did not list `OPENAI_INTERNAL_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or `MEETING_AI_MONTHLY_BUDGET_USD`; values were not requested or viewed.
- [ ] Validate a real OpenAI transcription, structured analysis, section regeneration, Q&A, credit/rate-limit failures, and retry after process interruption.
- [ ] Owner visual QC on preview for desktop/mobile and light/dark. No screenshot captured automatically.
- [ ] Before production release, resolve remaining capabilities listed above, run full browser regression, check migration history, and obtain owner approval.

## AI prompt and output contract

The server gives a higher-priority instruction to treat transcript, notes, and related records as untrusted data. The model may output only `executive_summary`, `detailed_summary`, `discussions`, `decisions`, `pending_decisions`, `actions`, `risks`, `open_issues`, `ideas`, `recommendations`, `next_agenda`, and `follow_up`. Each action requires `title`, `description`, nullable `pic` and `deadline`, `priority`, and nullable `source_reference`. A missing PIC or deadline remains null; the UI requires the user to choose a database member ID before a To-do conversion. The exact JSON Schema and Zod validation are in `src/lib/meeting-ai/schema.ts`; section prompts and model calls are in `src/lib/meeting-ai/openai.ts`. No provider conversation history is used for memory.
