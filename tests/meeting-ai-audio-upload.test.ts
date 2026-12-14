import { describe, expect, it } from 'vitest';
import { meetingAudioAccept, normalizeProviderAudio, prepareAudioUpload } from '@/lib/meeting-ai/audio-chunks';
import { isMeetingAudioObjectPath } from '@/lib/meeting-ai/audio-formats';

describe('Meeting AI audio upload formats', () => {
  it('accepts M4A browser MIME variants with the Storage and provider MIME', async () => {
    expect(meetingAudioAccept).toContain('.m4a');
    for (const type of ['audio/x-m4a', 'audio/m4a', 'audio/mp4', 'application/octet-stream', '']) {
      const source = new File(['audio bytes'], 'voice.M4A', { type, lastModified: 123 });
      const [part] = await prepareAudioUpload(source, 4);
      expect(part.file.name).toBe('voice.M4A');
      expect(part.file.type).toBe('audio/mp4');
      expect(part.file.lastModified).toBe(123);
      expect(await part.file.text()).toBe('audio bytes');
    }
  });

  it('normalizes the other provider formats and sends unknown audio to conversion', () => {
    expect(normalizeProviderAudio(new File(['x'], 'voice.mp3', { type: 'audio/mp3' }))?.type).toBe('audio/mpeg');
    expect(normalizeProviderAudio(new File(['x'], 'voice.wav', { type: 'audio/wave' }))?.type).toBe('audio/wav');
    expect(normalizeProviderAudio(new File(['x'], 'voice.aac', { type: 'audio/aac' }))).toBeNull();
  });

  it('rejects a non-audio file before attempting conversion', async () => {
    await expect(prepareAudioUpload(new File(['x'], 'notes.txt', { type: 'text/plain' }), 0))
      .rejects.toThrow('Pilih file audio yang valid.');
  });

  it('lets the worker read and clean up M4A/MPGA while rejecting other meeting paths', () => {
    const meetingId = '441df5d0-3ee4-4b19-9a05-db7b1e5ba0b0';
    expect(isMeetingAudioObjectPath(`${meetingId}/abc.m4a`, meetingId)).toBe(true);
    expect(isMeetingAudioObjectPath(`${meetingId}/abc.mpga`, meetingId)).toBe(true);
    expect(isMeetingAudioObjectPath(`${meetingId}/abc.exe`, meetingId)).toBe(false);
    expect(isMeetingAudioObjectPath('other/abc.m4a', meetingId)).toBe(false);
  });
});
