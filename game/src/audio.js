// Synthesised sound effects (WebAudio, no audio files): chop, pickup, craft, hurt,
// wolf growl, eat, win and lose stingers. Silent when muted or when audio is off.
export function createAudio() {
  let context = null;
  let muted = false;
  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }
  function tone(frequency, duration, type = 'sine', volume = 0.12, slideTo = null) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo !== null) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);
  }
  function noise(duration, volume = 0.08, lowpass = 1200) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }
  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    chop() {
      noise(0.09, 0.14, 900);
      tone(180, 0.08, 'triangle', 0.08, 90);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.1, 990);
    },
    craft() {
      tone(392, 0.12, 'triangle', 0.1);
      setTimeout(() => tone(523, 0.14, 'triangle', 0.1), 90);
    },
    hurt() {
      tone(220, 0.18, 'sawtooth', 0.1, 110);
    },
    wolf() {
      tone(90, 0.5, 'sawtooth', 0.07, 60);
    },
    eat() {
      tone(520, 0.07, 'sine', 0.09);
      setTimeout(() => tone(700, 0.08, 'sine', 0.09), 70);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.1), i * 130));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.09), i * 150));
    },
  };
}
