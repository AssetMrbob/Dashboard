export type ProcessingJob = { operation: "transcribe" | "analyze"; status: string; progress_completed: number; progress_total: number; error: string | null };
export type ProcessingMeeting = { process_status: string; process_error: string | null; recording_path: string | null; recording_parts: unknown[]; transcript: string; notes: string; analysis: unknown };

export function meetingProcessingProgress(meeting: ProcessingMeeting, jobs: ProcessingJob[], uploadPercent?: number) {
  const hasAudio = !!meeting.recording_path || uploadPercent !== undefined;
  const transcribe = jobs.find(job => job.operation === "transcribe");
  const analyze = jobs.find(job => job.operation === "analyze");
  const chunks = Math.max(1, transcribe?.progress_total || meeting.recording_parts?.length || 1);
  const transcribed = Math.min(chunks, transcribe?.progress_completed || 0);
  const completed = meeting.process_status === "completed" && !!meeting.analysis;
  const failed = meeting.process_status === "failed";
  const uploading = uploadPercent !== undefined;
  let percent = 0;
  let current = "Menyiapkan meeting";
  let next = hasAudio ? "Menyimpan audio" : "Menganalisis catatan";
  if (uploading) { percent = Math.min(29, Math.round(uploadPercent * 0.29)); current = "Mengunggah audio"; next = "Transkripsi"; }
  else if (completed) { percent = 100; current = "Laporan siap dibaca"; next = ""; }
  else if (meeting.process_status === "analyzing" || analyze?.status === "running" || analyze?.status === "queued" && !!meeting.transcript) {
    const total = Math.max(1, analyze?.progress_total || 1);
    const done = Math.min(total, analyze?.progress_completed || 0);
    percent = (hasAudio ? 70 : 15) + Math.round((hasAudio ? 25 : 80) * done / total);
    current = "Menganalisis pembahasan"; next = "Menyimpan laporan";
  } else if (meeting.process_status === "transcribed" || !!meeting.transcript) { percent = 70; current = "Transkripsi selesai"; next = "Analisis"; }
  else if (hasAudio && ["uploaded", "queued", "transcribing", "failed"].includes(meeting.process_status)) {
    percent = 30 + Math.round(35 * transcribed / chunks);
    current = transcribe?.status === "running" || meeting.process_status === "transcribing" ? `Mentranskripsi audio (${transcribed}/${chunks} potongan selesai)` : "Menunggu transkripsi";
    next = "Analisis";
  } else if (!hasAudio && ["queued", "failed"].includes(meeting.process_status)) { percent = 15; current = "Menunggu analisis"; next = "Laporan"; }
  if (analyze?.progress_total && analyze.progress_completed >= analyze.progress_total && !completed && meeting.process_status === "analyzing") { percent = 95; current = "Menyimpan laporan"; next = "Laporan siap dibaca"; }
  const transcriptReady = !!meeting.transcript && ["transcribed", "analyzing", "completed"].includes(meeting.process_status);
  const done = hasAudio ? ["Audio tersimpan", ...(transcriptReady ? ["Transkripsi selesai"] : []), ...(completed ? ["Analisis selesai"] : [])]
    : [...(!!meeting.notes ? ["Catatan tersimpan"] : []), ...(completed ? ["Analisis selesai"] : [])];
  return { percent, current: failed ? "Proses gagal" : current, next: failed ? "Coba lagi" : next, done, failed, error: failed ? meeting.process_error || analyze?.error || transcribe?.error : null };
}
