-- Preserve provider output as the immutable source; user corrections live separately.
alter table public.meetings
  add column if not exists transcript_normalized text;

comment on column public.meetings.transcript_normalized is
  'Optional user-reviewed transcript text. The original provider output remains in transcript.';

alter table public.meeting_ai_jobs
  add column if not exists progress_completed integer not null default 0,
  add column if not exists progress_total integer not null default 0;

comment on column public.meeting_ai_jobs.progress_completed is
  'Persisted count of completed provider checkpoints; never a timer-based estimate.';
comment on column public.meeting_ai_jobs.progress_total is
  'Expected provider checkpoints for the current job.';
