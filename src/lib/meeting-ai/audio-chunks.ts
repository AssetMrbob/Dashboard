/** The provider accepts these containers; Storage accepts their canonical MIME types. */
const providerFormats: Record<string, string> = {
  flac: 'audio/flac', mp3: 'audio/mpeg', mp4: 'audio/mp4',
  mpeg: 'audio/mpeg', mpga: 'audio/mpeg', m4a: 'audio/mp4',
  ogg: 'audio/ogg', wav: 'audio/wav', webm: 'audio/webm',
};

const mimeFormats: Record<string, string> = {
  'audio/flac': 'flac', 'audio/x-flac': 'flac',
  'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/x-mp3': 'mp3',
  'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/m4a': 'm4a',
  'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/x-wav': 'wav',
  'audio/wave': 'wav', 'audio/webm': 'webm',
};

export const meetingAudioAccept = 'audio/*,.m4a,.mp3,.mp4,.mpeg,.mpga,.flac,.ogg,.wav,.webm,.aac,.aif,.aiff,.caf,.3gp,.wma';

/** Normalize browser-specific MIME labels without changing the audio bytes. */
export function normalizeProviderAudio(file: File): File | null {
  const extension = file.name.split('.').at(-1)?.toLowerCase();
  const mime = file.type.toLowerCase().split(';')[0].trim();
  const format = extension && providerFormats[extension] ? extension : !file.name.includes('.') ? mimeFormats[mime] : undefined;
  if (!format) return null;
  const name = file.name.includes('.') ? file.name : `${file.name}.${format}`;
  return new File([file], name, { type: providerFormats[format], lastModified: file.lastModified });
}

/** Other audio containers are converted locally when the browser can decode them. */
export async function prepareAudioUpload(file: File, durationSeconds: number) {
  const direct = normalizeProviderAudio(file);
  const extension = file.name.split('.').at(-1)?.toLowerCase();
  const knownAudio = /^(audio\/|video\/mp4)/i.test(file.type) || !!extension && /^(aac|aif|aiff|caf|3gp|wma|amr|opus)$/.test(extension);
  if (!direct && !knownAudio) throw new Error('Pilih file audio yang valid.');
  if (direct && file.size <= 25_000_000 && durationSeconds <= 600)
    return [{ file: direct, offsetSeconds: 0, durationSeconds }];
  try { return await splitAudioFile(file); }
  catch { throw new Error('Audio ini tidak dapat dibaca browser. Coba ekspor ke M4A, MP3, atau WAV lalu unggah lagi.'); }
}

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
