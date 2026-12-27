import type { Voice } from "./index";

export const fakeVoice: Voice = {
  hear: async ({ recording }) => new TextDecoder().decode(recording.audio),
  speak: async ({ text }) => ({ audio: new TextEncoder().encode(text), mimeType: "text/plain" }),
};
