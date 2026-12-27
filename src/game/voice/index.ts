import "server-only";
import { notBuilt } from "@/game/not-built";

type VoiceInput = { readonly key: string; readonly language: string };

export type Recording = { readonly audio: Uint8Array; readonly mimeType: string };

export interface Voice {
  hear(input: VoiceInput & { readonly recording: Recording }): Promise<string>;
  speak(input: VoiceInput & { readonly text: string; readonly voiceId: string }): Promise<Recording>;
}

export const sarvamVoice: Voice = {
  hear: async ({ language }) => notBuilt(`voice, asked to hear ${language}`),
  speak: async ({ language }) => notBuilt(`voice, asked to speak ${language}`),
};
