export function listenToPage() {
  const RECORDER = `registerProcessor("recorder", class extends AudioWorkletProcessor {
    process([channels]) {
      const mixed = new Float32Array(128);
      for (const channel of channels) for (let at = 0; at < mixed.length; at += 1) mixed[at] += channel[at] / channels.length;
      this.port.postMessage({ at: currentTime, samples: mixed });
      return true;
    }
  });`;
  type Tape = { readonly audio: AudioContext; readonly input: GainNode; readonly chunks: Float32Array[]; readonly clock: [contextSeconds: number, epochSeconds: number][]; startsAt: number | null };
  const tapes = new Map<BaseAudioContext, Tape>();
  const connect = AudioNode.prototype.connect;
  const join = (from: AudioNode, to: AudioNode) => void Reflect.apply(connect, from, [to]);

  function tapeFor(audio: AudioContext): Tape {
    const known = tapes.get(audio);
    if (known) return known;
    const tape: Tape = { audio, input: audio.createGain(), chunks: [], clock: [], startsAt: null };
    tapes.set(audio, tape);
    const address = URL.createObjectURL(new Blob([RECORDER], { type: "text/javascript" }));
    void audio.audioWorklet.addModule(address).then(() => {
      const recorder = new AudioWorkletNode(audio, "recorder", { numberOfOutputs: 1 });
      recorder.port.onmessage = ({ data }: MessageEvent<{ at: number; samples: Float32Array }>) => {
        tape.startsAt ??= data.at;
        tape.chunks.push(data.samples);
      };
      join(tape.input, recorder);
      join(recorder, audio.destination);
    });
    setInterval(() => {
      const { contextTime, performanceTime } = audio.getOutputTimestamp();
      if (contextTime && performanceTime) tape.clock.push([contextTime, (performance.timeOrigin + performanceTime) / 1000]);
    }, 250);
    return tape;
  }

  AudioNode.prototype.connect = function (this: AudioNode, ...to: unknown[]) {
    const [target] = to;
    if (target instanceof AudioDestinationNode && target.context instanceof AudioContext) join(this, tapeFor(target.context).input);
    return Reflect.apply(connect, this, to);
  } as typeof connect;

  const audio = new AudioContext();
  let microphone = audio.createMediaStreamDestination();
  const player = tapeFor(audio);
  navigator.mediaDevices.getUserMedia = async () => {
    microphone = audio.createMediaStreamDestination();
    return microphone.stream;
  };

  function base64(samples: Float32Array[]): string {
    const all = new Int16Array(samples.reduce((length, chunk) => length + chunk.length, 0));
    let at = 0;
    for (const chunk of samples) for (const sample of chunk) all[at++] = Math.max(-1, Math.min(1, sample)) * 32767;
    const bytes = new Uint8Array(all.buffer);
    let text = "";
    for (let from = 0; from < bytes.length; from += 32768) text += String.fromCharCode(...bytes.subarray(from, from + 32768));
    return btoa(text);
  }

  Object.assign(window, {
    takeTapes: () => [...tapes.values()].map(({ audio: { sampleRate }, chunks, clock, startsAt }) => ({ sampleRate, startsAt: startsAt ?? 0, clock, pcm: base64(chunks) })),
    async speakClip(address: string) {
      const buffer = await audio.decodeAudioData(await (await fetch(address)).arrayBuffer());
      const clip = audio.createBufferSource();
      clip.buffer = buffer;
      join(clip, microphone);
      join(clip, player.input);
      await new Promise((done) => {
        clip.onended = done;
        clip.start();
      });
    },
  });
}
