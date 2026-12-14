import "server-only";
import { answerQuestion, meetingAiConfig, structuredAnalysis, suggestProject, transcribe } from "./openai";

export interface MeetingAiProvider {
  id: string;
  transcription: { transcribe: typeof transcribe; diarization: boolean };
  textAnalysis: { analyze: typeof structuredAnalysis };
  structuredGeneration: { suggestProject: typeof suggestProject };
  questionAnswering: { answer: typeof answerQuestion };
  embeddings?: { embed(texts:string[]):Promise<number[][]> };
}

const openAiProvider: MeetingAiProvider = {
  id:"openai",
  transcription:{transcribe,diarization:!!meetingAiConfig.diarizeModel},
  textAnalysis:{analyze:structuredAnalysis},
  structuredGeneration:{suggestProject},
  questionAnswering:{answer:answerQuestion},
};

export function selectedMeetingAiProvider():MeetingAiProvider {
  const provider=(process.env.MEETING_AI_PROVIDER||"openai").trim().toLowerCase();
  if(provider!=="openai")throw new Error("Provider Meeting AI belum diotorisasi atau tidak tersedia.");
  return openAiProvider;
}
