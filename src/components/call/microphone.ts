import { SAMPLE_RATE, writeWav } from "@/game/voice/wav";

export type Microphone = {
  start(): void;
  stop(): { readonly wav: Uint8Array<ArrayBuffer>; readonly seconds: number };
  close(): void;
};

const LISTENER = `registerProcessor("listener", class extends AudioWorkletProcessor {
  process([[channel]]) { if (channel) this.port.postMessage(channel.slice()); return true; }
});`;

function resample(chunks: readonly Float32Array[], from: number): Float32Array {
  const all = new Float32Array(chunks.reduce((length, chunk) => length + chunk.length, 0));
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.length;
  }
  const ratio = from / SAMPLE_RATE;
  return Float32Array.from({ length: Math.floor(all.length / ratio) }, (_, index) => {
    const start = Math.floor(index * ratio);
    const end = Math.max(start + 1, Math.floor((index + 1) * ratio));
    let sum = 0;
    for (let sample = start; sample < end; sample += 1) sum += all[sample] ?? 0;
    return sum / (end - start);
  });
}

export async function openMicrophone(audio: AudioContext): Promise<Microphone> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const address = URL.createObjectURL(new Blob([LISTENER], { type: "text/javascript" }));
  await audio.audioWorklet.addModule(address).catch((error: unknown) => {
    for (const track of stream.getTracks()) track.stop();
    throw error;
  });
  URL.revokeObjectURL(address);
  const source = audio.createMediaStreamSource(stream);
  const listener = new AudioWorkletNode(audio, "listener", { numberOfOutputs: 0 });
  let chunks: Float32Array[] | null = null;
  listener.port.onmessage = ({ data }: MessageEvent<Float32Array>) => chunks?.push(data);
  source.connect(listener);
  return {
    start() {
      chunks = [];
    },
    stop() {
      const samples = resample(chunks ?? [], audio.sampleRate);
      chunks = null;
      return { wav: writeWav(samples), seconds: samples.length / SAMPLE_RATE };
    },
    close() {
      chunks = null;
      source.disconnect();
      for (const track of stream.getTracks()) track.stop();
    },
  };
}
