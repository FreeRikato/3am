import type { Sound } from "@/game/shapes";

export type Speaker = {
  play(sound: Sound, onStart?: () => void): Promise<void>;
  ring(): () => void;
  stop(): void;
};

export function createSpeaker(audio: AudioContext): Speaker {
  let playing: { readonly source: AudioBufferSourceNode; readonly finish: () => void } | null = null;
  let asked = 0;

  function stop() {
    asked += 1;
    playing?.source.stop();
    playing?.finish();
    playing = null;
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
    async play({ audio: base64, mimeType }, onStart) {
      stop();
      const mine = asked;
      const bytes = await (await fetch(`data:${mimeType};base64,${base64}`)).arrayBuffer();
      const buffer = await audio.decodeAudioData(bytes);
      if (mine !== asked) return;
      await new Promise<void>((finish) => {
        const source = audio.createBufferSource();
        source.buffer = buffer;
        source.connect(audio.destination);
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
