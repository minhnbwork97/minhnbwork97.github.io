/* Small synthesised sound effects, so there are no audio files to load */
export function createSound() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return {play() {}, mute() {}, dispose() {}};
  const context = new Context();
  const out = context.createGain();
  out.gain.value = 0.5;
  out.connect(context.destination);
  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const envelope = (volume, length, delay = 0) => {
    const gain = context.createGain();
    const t = context.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    gain.connect(out);
    return gain;
  };
  const tone = (type, from, to, length, volume, delay = 0) => {
    const osc = context.createOscillator();
    const t = context.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length);
    osc.connect(envelope(volume, length, delay));
    osc.start(t);
    osc.stop(t + length);
  };
  const hiss = (from, to, length, volume) => {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const t = context.currentTime;
    source.buffer = noise;
    source.loop = true;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + length);
    source.connect(filter);
    filter.connect(envelope(volume, length));
    source.start(t, Math.random() * 0.5);
    source.stop(t + length);
  };
  const effects = {
    swing: () => hiss(5200, 700, 0.13, 0.16),
    dash: () => hiss(900, 4200, 0.2, 0.16),
    impact: () => {
      hiss(2400, 160, 0.16, 0.4);
      tone("sine", 190, 42, 0.17, 0.5);
    },
    bolt: () => hiss(2600, 300, 0.2, 0.12),
    hit: () => {
      hiss(1900, 220, 0.09, 0.26);
      tone("triangle", 230, 70, 0.09, 0.22);
    },
    squash: () => {
      hiss(1500, 120, 0.22, 0.26);
      tone("triangle", 160, 45, 0.2, 0.2);
    },
    nova: () => {
      hiss(3400, 90, 0.75, 0.5);
      tone("sine", 120, 32, 0.7, 0.5);
    },
    // Hammer on anvil, stone on steel, fire
    clang: () => {
      [1240, 1870, 2790, 3710].forEach((f, i) =>
        tone("sine", f, f * 0.995, 0.9 - i * 0.16, 0.13 / (i + 1))
      );
      hiss(5200, 500, 0.07, 0.3);
    },
    grind: () => hiss(6800, 4200, 0.22, 0.1),
    fire: () => hiss(700, 1900, 0.7, 0.3),
    hurt: () => tone("sawtooth", 150, 60, 0.18, 0.16),
    orb: () => tone("sine", 520, 880, 0.14, 0.1),
    gem: () =>
      [523, 659, 784, 1047].forEach((f, i) =>
        tone("sine", f, f, 0.55, 0.12, i * 0.075)
      ),
    level: () =>
      [196, 294, 392, 588].forEach((f, i) =>
        tone("triangle", f, f, 1, 0.16, i * 0.09)
      ),
    boss: () => {
      tone("sawtooth", 62, 38, 1.6, 0.4);
      hiss(400, 60, 1.6, 0.4);
    },
    fuse: () => {
      for (let i = 0; i < 13; i++) {
        tone(
          "sine",
          262 * Math.pow(2, i / 6),
          270 * Math.pow(2, i / 6),
          0.5,
          0.09,
          i * 0.15
        );
      }
      tone("sawtooth", 50, 420, 2.3, 0.1);
    },
    rift: () => {
      hiss(5000, 50, 2.6, 0.7);
      tone("sine", 90, 24, 2.4, 0.6);
      [262, 392, 523, 784].forEach((f, i) =>
        tone("sine", f, f, 2.4, 0.09, 0.9 + i * 0.16)
      );
    },
    death: () => tone("sawtooth", 180, 30, 1.4, 0.3)
  };
  const last = {};
  return {
    play(name) {
      // The same sound twice within a moment only gets louder, not better
      if (context.currentTime - (last[name] || -1) < 0.045) return;
      last[name] = context.currentTime;
      effects[name]();
    },
    mute(on) {
      out.gain.value = on ? 0 : 0.5;
    },
    dispose() {
      context.close();
    }
  };
}
