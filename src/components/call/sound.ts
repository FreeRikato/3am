import type { Sound } from "@/game/shapes";
import { PACE } from "./pace";

export type Tap = "key" | "space" | "enter" | "click";

export type Speaker = {
  play(sound: Sound, onStart?: () => void): Promise<void>;
  isPlaying(): boolean;
  tap(kind: Tap, touch: number): void;
  ring(): () => void;
  loudness(): number;
  stop(): void;
};

const TAPS: Record<Tap, { readonly hertz: number; readonly seconds: number; readonly volume: number }> = {
  key: { hertz: 1900, seconds: 0.03, volume: 0.8 },
  space: { hertz: 1100, seconds: 0.045, volume: 0.9 },
  enter: { hertz: 800, seconds: 0.06, volume: 1.2 },
  click: { hertz: 2700, seconds: 0.014, volume: 0.7 },
};
const NOISE_SECONDS = 0.1;
const LOUDEST = 4;

function noiseFor(audio: AudioContext): AudioBuffer {
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * NOISE_SECONDS), audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let at = 0; at < samples.length; at += 1) samples[at] = Math.random() * 2 - 1;
  return buffer;
}

export function createSpeaker(audio: AudioContext): Speaker {
  const noise = noiseFor(audio);
  const voice = audio.createAnalyser();
  voice.fftSize = 512;
  voice.connect(audio.destination);
  const wave = new Float32Array(voice.fftSize);
  const taps = new Set<AudioBufferSourceNode>();
  let playing: { readonly source: AudioBufferSourceNode; readonly finish: () => void } | null = null;
  let asked = 0;

  function stop() {
    asked += 1;
    playing?.source.stop();
    playing?.finish();
    playing = null;
    for (const tap of taps) tap.stop();
    taps.clear();
  }

  function burst(at: number) {
    const volume = audio.createGain();
    volume.connect(audio.destination);
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(0.3, at + 0.02);
    volume.gain.setValueAtTime(0.3, at + 0.38);
    volume.gain.linearRampToValueAtTime(0, at + 0.4);
    const tone = audio.createOscillator();
    tone.type = "triangle";
    for (let step = 0; step < 10; step += 1) tone.frequency.setValueAtTime(step % 2 ? 1175 : 940, at + step * 0.04);
    tone.connect(volume);
    tone.start(at);
    tone.stop(at + 0.4);
    return volume;
  }

  return {
    stop,
    isPlaying: () => playing !== null,
    loudness() {
      voice.getFloatTimeDomainData(wave);
      return Math.min(1, Math.sqrt(wave.reduce((sum, level) => sum + level * level, 0) / wave.length) * LOUDEST);
    },
    tap(kind, touch) {
      const { hertz, seconds, volume } = TAPS[kind];
      const now = audio.currentTime;
      const source = audio.createBufferSource();
      source.buffer = noise;
      const tone = audio.createBiquadFilter();
      tone.type = "bandpass";
      tone.frequency.value = hertz * (0.85 + touch * 0.3);
      tone.Q.value = 0.9;
      const level = audio.createGain();
      level.gain.setValueAtTime(PACE.keyVolume * volume * (0.7 + touch * 0.6), now);
      level.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
      source.connect(tone).connect(level).connect(audio.destination);
      source.onended = () => taps.delete(source);
      taps.add(source);
      source.start(now, touch * (NOISE_SECONDS - seconds), seconds);
    },
    async play({ audio: base64, mimeType }, onStart) {
      stop();
      const mine = asked;
      const bytes = await (await fetch(`data:${mimeType};base64,${base64}`)).arrayBuffer();
      const buffer = await audio.decodeAudioData(bytes);
      if (mine !== asked) return;
      await new Promise<void>((finish) => {
        const source = audio.createBufferSource();
        source.buffer = buffer;
        source.connect(voice);
        source.onended = () => {
          if (playing?.source === source) playing = null;
          finish();
        };
        playing = { source, finish };
        source.start();
        onStart?.();
      });
    },
    ring() {
      let bursts: GainNode[] = [];
      const ringTwice = () => {
        bursts = [burst(audio.currentTime + 0.02), burst(audio.currentTime + 0.62)];
      };
      ringTwice();
      const timer = setInterval(ringTwice, 2600);
      return () => {
        clearInterval(timer);
        for (const volume of bursts) volume.disconnect();
      };
    },
  };
}
