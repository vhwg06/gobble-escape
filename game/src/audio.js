// Gobble Escape — every sound is synthesized with WebAudio, no audio files.
// A little synth box: short oscillator blips and filtered noise bursts, so the
// game ships no assets and plays offline. Created lazily on the first user
// gesture (browsers block audio before one) and silenced with M.
export function createSoundBank() {
  let context = null;
  let muted = false;
  let heartbeatTimer = null;

  function ensureContext() {
    if (context) return context;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    return context;
  }

  function tone({ frequency, endFrequency, duration, type, volume, delay }) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const startAt = ctx.currentTime + (delay || 0);
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type || 'sine';
    oscillator.frequency.setValueAtTime(frequency, startAt);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), startAt + duration);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(volume || 0.18, startAt + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.05);
  }

  function noise({ duration, volume, lowpass, delay }) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const startAt = ctx.currentTime + (delay || 0);
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume || 0.2, startAt);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(startAt);
  }

  return {
    /** Call from any user gesture so the browser lets audio start. */
    unlock() {
      const ctx = ensureContext();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    toggleMuted() {
      muted = !muted;
      if (muted) this.stopHeartbeat();
      return muted;
    },
    isMuted() {
      return muted;
    },
    gobble() {
      // Two quick descending clucks, the turkey's hello.
      tone({ frequency: 320, endFrequency: 170, duration: 0.09, type: 'square', volume: 0.1 });
      tone({ frequency: 300, endFrequency: 150, duration: 0.11, type: 'square', volume: 0.1, delay: 0.1 });
      tone({ frequency: 260, endFrequency: 130, duration: 0.13, type: 'square', volume: 0.08, delay: 0.21 });
    },
    jump() {
      tone({ frequency: 280, endFrequency: 620, duration: 0.16, type: 'sine', volume: 0.16 });
    },
    slide() {
      noise({ duration: 0.18, volume: 0.12, lowpass: 900 });
    },
    dash() {
      noise({ duration: 0.3, volume: 0.16, lowpass: 2400 });
      tone({ frequency: 500, endFrequency: 900, duration: 0.22, type: 'sawtooth', volume: 0.05 });
    },
    pickup(combo) {
      const base = 620 + (combo || 1) * 90;
      tone({ frequency: base, duration: 0.08, type: 'sine', volume: 0.16 });
      tone({ frequency: base * 1.5, duration: 0.12, type: 'sine', volume: 0.14, delay: 0.07 });
    },
    feather() {
      tone({ frequency: 880, duration: 0.1, type: 'triangle', volume: 0.16 });
      tone({ frequency: 1174, duration: 0.14, type: 'triangle', volume: 0.14, delay: 0.09 });
      tone({ frequency: 1568, duration: 0.2, type: 'triangle', volume: 0.12, delay: 0.18 });
    },
    hide() {
      noise({ duration: 0.25, volume: 0.1, lowpass: 500 });
      tone({ frequency: 500, endFrequency: 760, duration: 0.14, type: 'sine', volume: 0.1, delay: 0.1 });
    },
    smash() {
      noise({ duration: 0.16, volume: 0.22, lowpass: 700 });
      tone({ frequency: 180, endFrequency: 60, duration: 0.18, type: 'square', volume: 0.14 });
    },
    thud() {
      noise({ duration: 0.22, volume: 0.24, lowpass: 500 });
      tone({ frequency: 140, endFrequency: 55, duration: 0.25, type: 'sawtooth', volume: 0.16 });
    },
    knife() {
      tone({ frequency: 1400, endFrequency: 500, duration: 0.3, type: 'sawtooth', volume: 0.06 });
      noise({ duration: 0.08, volume: 0.1, lowpass: 4000, delay: 0.28 });
    },
    spotted() {
      tone({ frequency: 220, endFrequency: 440, duration: 0.18, type: 'square', volume: 0.12 });
      tone({ frequency: 220, endFrequency: 440, duration: 0.18, type: 'square', volume: 0.12, delay: 0.22 });
    },
    zone() {
      tone({ frequency: 392, duration: 0.12, type: 'triangle', volume: 0.14 });
      tone({ frequency: 523, duration: 0.12, type: 'triangle', volume: 0.14, delay: 0.11 });
      tone({ frequency: 659, duration: 0.2, type: 'triangle', volume: 0.14, delay: 0.22 });
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((frequency, index) => {
        tone({ frequency, duration: 0.22, type: 'triangle', volume: 0.16, delay: index * 0.14 });
      });
      tone({ frequency: 1319, duration: 0.5, type: 'triangle', volume: 0.14, delay: 0.6 });
    },
    caught() {
      tone({ frequency: 392, endFrequency: 370, duration: 0.25, type: 'sawtooth', volume: 0.12 });
      tone({ frequency: 370, endFrequency: 349, duration: 0.25, type: 'sawtooth', volume: 0.12, delay: 0.24 });
      tone({ frequency: 349, endFrequency: 220, duration: 0.5, type: 'sawtooth', volume: 0.12, delay: 0.48 });
    },
    startHeartbeat() {
      if (heartbeatTimer || muted) return;
      heartbeatTimer = window.setInterval(() => {
        tone({ frequency: 70, duration: 0.1, type: 'sine', volume: 0.22 });
        tone({ frequency: 60, duration: 0.1, type: 'sine', volume: 0.18, delay: 0.16 });
      }, 620);
    },
    stopHeartbeat() {
      if (heartbeatTimer) {
        window.clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
    },
  };
}
