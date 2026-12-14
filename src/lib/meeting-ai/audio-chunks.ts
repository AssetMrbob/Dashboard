/** Decode an imported recording and produce independently playable 10-minute WAV files.
 * Resampling to mono 16 kHz keeps each provider upload below 25 MB. */
export async function splitAudioFile(file: File): Promise<Array<{file: File; offsetSeconds: number; durationSeconds: number}>> {
  const context = new AudioContext();
  try {
    const source = await context.decodeAudioData(await file.arrayBuffer());
    const maxSeconds=Math.min(4*3600,Math.max(60,Number(process.env.NEXT_PUBLIC_MEETING_AI_MAX_AUDIO_SECONDS)||4*3600));
    if (!Number.isFinite(source.duration) || source.duration <= 0 || source.duration > maxSeconds)
      throw new Error(`Durasi audio harus antara 1 detik dan ${Math.round(maxSeconds/60)} menit.`);
    const secondsPerPart = 600;
    const result: Array<{file: File; offsetSeconds: number; durationSeconds: number}> = [];
    for (let offset = 0; offset < source.duration; offset += secondsPerPart) {
      const duration = Math.min(secondsPerPart, source.duration - offset);
      const frames = Math.ceil(duration * 16_000);
      const offline = new OfflineAudioContext(1, frames, 16_000);
      const node = offline.createBufferSource();
      node.buffer = source;
      node.connect(offline.destination);
      node.start(0, offset, duration);
      const rendered = await offline.startRendering();
      const pcm = rendered.getChannelData(0);
      const buffer = new ArrayBuffer(44 + pcm.length * 2);
      const view = new DataView(buffer);
      const write = (at: number, value: string) => { for (let i = 0; i < value.length; i++) view.setUint8(at + i, value.charCodeAt(i)); };
      write(0, 'RIFF'); view.setUint32(4, buffer.byteLength - 8, true); write(8, 'WAVE');
      write(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
      view.setUint16(22, 1, true); view.setUint32(24, 16_000, true); view.setUint32(28, 32_000, true);
      view.setUint16(32, 2, true); view.setUint16(34, 16, true); write(36, 'data');
      view.setUint32(40, pcm.length * 2, true);
      for (let i = 0; i < pcm.length; i++) view.setInt16(44 + i * 2, Math.max(-32768, Math.min(32767, Math.round(pcm[i] * 32767))), true);
      result.push({ file: new File([buffer], `${file.name.replace(/\.[^.]+$/, '')}-part-${result.length + 1}.wav`, { type: 'audio/wav' }), offsetSeconds: offset, durationSeconds: duration });
    }
    return result;
  } finally { await context.close(); }
}
