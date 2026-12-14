/** OpenAI transcription containers and the MIME types allowed by meeting-audio Storage. */
export const providerAudioMimeByExtension: Record<string, string> = {
  flac: 'audio/flac', mp3: 'audio/mpeg', mp4: 'audio/mp4',
  mpeg: 'audio/mpeg', mpga: 'audio/mpeg', m4a: 'audio/mp4',
  ogg: 'audio/ogg', wav: 'audio/wav', webm: 'audio/webm',
};

export const meetingAudioAccept = 'audio/*,.m4a,.mp3,.mp4,.mpeg,.mpga,.flac,.ogg,.wav,.webm,.aac,.aif,.aiff,.caf,.3gp,.wma';

const audioObjectPath = new RegExp(`^[-\\w/]+\\.(${Object.keys(providerAudioMimeByExtension).join('|')})$`, 'i');

export function isMeetingAudioObjectPath(path: string, meetingId: string) {
  return path.startsWith(`${meetingId}/`) && audioObjectPath.test(path);
}
