export const SAMPLE_RATE = 16_000;
const HEADER_BYTES = 44;
const WINDOW = SAMPLE_RATE / 50;

export function writeWav(samples: Float32Array): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(HEADER_BYTES + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const word = (at: number, text: string) => new TextEncoder().encodeInto(text, bytes.subarray(at));
  word(0, "RIFF");
  view.setUint32(4, bytes.length - 8, true);
  word(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  word(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, at) => view.setInt16(HEADER_BYTES + at * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true));
  return bytes;
}

export type Wav = { readonly seconds: number; readonly loudness: number };

export function readWav(bytes: Uint8Array): Wav | null {
  if (bytes.length <= HEADER_BYTES) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const word = (at: number) => new TextDecoder().decode(bytes.subarray(at, at + 4));
  const expected = word(0) === "RIFF" && word(8) === "WAVE" && word(36) === "data";
  const shape = view.getUint16(20, true) === 1 && view.getUint16(22, true) === 1 && view.getUint16(34, true) === 16;
  if (!expected || !shape || view.getUint32(24, true) !== SAMPLE_RATE) return null;
  const count = Math.floor((bytes.length - HEADER_BYTES) / 2);
  let loudness = 0;
  for (let from = 0; from + WINDOW <= count; from += WINDOW) {
    let sum = 0;
    for (let at = from; at < from + WINDOW; at += 1) sum += (view.getInt16(HEADER_BYTES + at * 2, true) / 0x8000) ** 2;
    loudness = Math.max(loudness, Math.sqrt(sum / WINDOW));
  }
  return { seconds: count / SAMPLE_RATE, loudness };
}
