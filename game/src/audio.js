// Senja Speedway — synthetic sound, no audio files. A WebAudio engine
// hum whose pitch follows the player's speed, countdown beeps, a lap
// chime and a finish fanfare. Created lazily on the first user gesture
// (browsers block audio before one) and silenced with M.
import { MUTE_KEY } from './config.js';

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let engineFilter = null;
  let muted = false;
  try {
    muted = window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    muted = false;
  }

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineFilter = filter;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      engineOsc2.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, seconds, when = 0) {
    if (!ensure() || muted) return;
    try {
      const t = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.22, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.05);
    } catch {
      // Sound is garnish; a failure never stops the race.
    }
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      try {
        window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch {
        // Private windows: the mute lasts this visit only.
      }
      if (engineGain) engineGain.gain.value = muted ? 0 : 0.05;
      return muted;
    },
    engine(speed, maxSpeed, racing, offTrack) {
      if (!ensure() || muted || !racing) {
        if (engineGain) engineGain.gain.value = 0;
        return;
      }
      const ratio = Math.min(Math.abs(speed) / maxSpeed, 1);
      const freq = 58 + ratio * 165;
      engineOsc.frequency.value = freq;
      engineOsc2.frequency.value = freq * 1.5 + 3;
      engineGain.gain.value = 0.035 + ratio * 0.035;
      // Off the asphalt the engine sounds muffled, like it is chewing
      // sand — the filter, not just the volume, tells the driver.
      if (engineFilter) engineFilter.frequency.value = offTrack ? 320 : 900;
    },
    countdownTick(final) {
      beep(final ? 880 : 440, final ? 0.5 : 0.16);
    },
    lap() {
      beep(660, 0.12);
      beep(990, 0.2, 0.12);
    },
    finish() {
      beep(523, 0.16);
      beep(659, 0.16, 0.16);
      beep(784, 0.16, 0.32);
      beep(1046, 0.4, 0.48);
    },
  };
}
