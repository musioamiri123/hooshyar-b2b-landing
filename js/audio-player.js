import { SITE_CONFIG } from './config.js';
import { TRANSLATIONS } from './i18n.js';

/**
 * Minimal floating Lo-Fi audio player.
 * - Starts paused by default (browser autoplay compliant).
 * - Attempts to stream ./assets/lofi-background.mp3 first.
 * - Seamlessly falls back to a warm, bass-forward instrumental Web Audio Lo-Fi synthesizer
 *   if the MP3 file is not yet placed in public/assets/.
 */
class WebAudioLofiEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.filterNode = null;
    this.noiseSource = null;
    this.schedulerId = null;
    this.step = 0;
    this.isPlaying = false;
    this.volume = SITE_CONFIG.audio.defaultVolume;
  }

  initContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0001;

    // Warm global lowpass so the groove stays smooth and non-intrusive
    this.filterNode = this.ctx.createBiquadFilter();
    this.filterNode.type = 'lowpass';
    this.filterNode.frequency.value = 1450;
    this.filterNode.Q.value = 0.7;

    this.filterNode.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
  }

  startVinylBed() {
    if (!this.ctx || this.noiseSource) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      // Soft pink-ish dust with occasional delicate crackle
      const white = Math.random() * 2 - 1;
      const crackle = Math.random() > 0.9994 ? (Math.random() * 2 - 1) * 0.25 : 0;
      data[i] = white * 0.012 + crackle;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.22;

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start();
    this.noiseSource = src;
  }

  stopVinylBed() {
    if (this.noiseSource) {
      try {
        this.noiseSource.stop();
        this.noiseSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.noiseSource = null;
    }
  }

  playBassNote(freq, time, duration) {
    const oscSub = this.ctx.createOscillator();
    const oscWarm = this.ctx.createOscillator();
    const lowpass = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(freq, time);

    oscWarm.type = 'triangle';
    oscWarm.frequency.setValueAtTime(freq * 2, time);

    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(220, time);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.42, time + 0.03);
    env.gain.exponentialRampToValueAtTime(0.24, time + duration * 0.55);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    const warmGain = this.ctx.createGain();
    warmGain.gain.value = 0.16;

    oscSub.connect(env);
    oscWarm.connect(warmGain);
    warmGain.connect(lowpass);
    lowpass.connect(env);
    env.connect(this.masterGain);

    oscSub.start(time);
    oscWarm.start(time);
    oscSub.stop(time + duration + 0.05);
    oscWarm.stop(time + duration + 0.05);
  }

  playRhodesChord(freqs, time, duration) {
    freqs.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();

      osc.type = 'triangle';
      // Slight natural lo-fi pitch drift
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 4.5, time);

      const peak = 0.075;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(peak, time + 0.08 + idx * 0.015);
      env.gain.exponentialRampToValueAtTime(peak * 0.45, time + duration * 0.65);
      env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(env);
      env.connect(this.filterNode);
      osc.start(time);
      osc.stop(time + duration + 0.06);
    });
  }

  playKick(time) {
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

    env.gain.setValueAtTime(0.36, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  playSoftRim(time) {
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.045);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 1.4;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.08, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);

    noise.connect(filter);
    filter.connect(env);
    env.connect(this.filterNode);
    noise.start(time);
  }

  scheduleStep() {
    if (!this.isPlaying || !this.ctx) return;

    // 76 BPM eighth-note step (~394ms)
    const now = this.ctx.currentTime + 0.04;
    const stepInLoop = this.step % 32; // 4 bars of 8 eighth-notes

    // Warm mellow progression: Dm9 -> G13 -> Cmaj9 -> A7sus4
    const chords = [
      [146.83, 220.0, 261.63, 329.63, 349.23],
      [196.0, 246.94, 329.63, 349.23, 440.0],
      [130.81, 196.0, 246.94, 293.66, 329.63],
      [110.0, 164.81, 220.0, 293.66, 329.63],
    ];
    const bassRoots = [73.42, 98.0, 65.41, 55.0];
    const barIndex = Math.floor(stepInLoop / 8);
    const stepInBar = stepInLoop % 8;

    if (stepInBar === 0) {
      this.playRhodesChord(chords[barIndex], now, 3.05);
      this.playBassNote(bassRoots[barIndex], now, 1.45);
      this.playKick(now);
    }
    if (stepInBar === 2) {
      this.playSoftRim(now);
    }
    if (stepInBar === 3) {
      this.playBassNote(bassRoots[barIndex] * 1.5, now, 0.7);
    }
    if (stepInBar === 5) {
      this.playKick(now);
      this.playBassNote(bassRoots[barIndex], now, 1.1);
    }
    if (stepInBar === 6) {
      this.playSoftRim(now);
    }

    this.step += 1;
  }

  async play() {
    this.initContext();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.isPlaying = true;
    this.startVinylBed();
    this.setVolume(this.volume);
    this.scheduleStep();
    this.schedulerId = window.setInterval(() => this.scheduleStep(), 394);
  }

  pause() {
    this.isPlaying = false;
    if (this.schedulerId) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.18);
    }
    this.stopVinylBed();
  }

  setVolume(val) {
    this.volume = Math.min(Math.max(val, 0), 1);
    if (this.ctx && this.masterGain && this.isPlaying) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.linearRampToValueAtTime(
        Math.max(this.volume * 0.85, 0.0001),
        now + 0.08,
      );
    }
  }
}

export function createAudioPlayer() {
  const playerEl = document.getElementById('lofi-player');
  const toggleBtn = document.getElementById('lofi-toggle-btn');
  const volumeInput = document.getElementById('lofi-volume');
  const statusEl = document.getElementById('lofi-status');
  const titleEl = document.getElementById('lofi-title');

  const synth = new WebAudioLofiEngine();
  const audioEl = new Audio();
  audioEl.loop = true;
  audioEl.preload = 'none';
  audioEl.volume = SITE_CONFIG.audio.defaultVolume;

  let currentLang = SITE_CONFIG.defaultLang;
  let isPlaying = false;
  let mode = 'undecided'; // 'file' | 'synth' | 'undecided'

  if (volumeInput) {
    volumeInput.value = String(Math.round(SITE_CONFIG.audio.defaultVolume * 100));
  }

  function updateUI() {
    const t = TRANSLATIONS[currentLang].audio;
    playerEl?.classList.toggle('is-playing', isPlaying);
    toggleBtn?.setAttribute('aria-pressed', String(isPlaying));
    toggleBtn?.setAttribute('aria-label', isPlaying ? t.pause : t.play);
    volumeInput?.setAttribute('aria-label', t.volume);
    if (titleEl) titleEl.textContent = t.title;
    if (statusEl) {
      if (!isPlaying) {
        statusEl.textContent = t.paused;
      } else {
        statusEl.textContent = mode === 'file' ? t.playingFile : t.playingSynth;
      }
    }
  }

  async function checkFileAvailability() {
    try {
      const resp = await fetch(SITE_CONFIG.audio.src, { method: 'HEAD' });
      const contentType = resp.headers.get('content-type') || '';
      return resp.ok && !contentType.includes('text/html');
    } catch {
      return false;
    }
  }

  async function startPlayback() {
    const vol = (Number(volumeInput?.value) || 36) / 100;
    audioEl.volume = vol;
    synth.setVolume(vol);

    if (mode === 'undecided') {
      const hasFile = await checkFileAvailability();
      mode = hasFile ? 'file' : 'synth';
    }

    if (mode === 'file') {
      try {
        if (!audioEl.src) {
          audioEl.src = SITE_CONFIG.audio.src;
        }
        await audioEl.play();
        isPlaying = true;
        updateUI();
        return;
      } catch {
        // Fallback seamlessly to synthesized lo-fi if MP3 cannot decode
        mode = 'synth';
      }
    }

    await synth.play();
    isPlaying = true;
    updateUI();
  }

  function stopPlayback() {
    if (mode === 'file') {
      audioEl.pause();
    } else {
      synth.pause();
    }
    isPlaying = false;
    updateUI();
  }

  toggleBtn?.addEventListener('click', () => {
    if (isPlaying) {
      stopPlayback();
    } else {
      startPlayback();
    }
  });

  volumeInput?.addEventListener('input', () => {
    const vol = Number(volumeInput.value) / 100;
    audioEl.volume = vol;
    synth.setVolume(vol);
  });

  updateUI();

  return {
    setLanguage(lang) {
      currentLang = lang;
      updateUI();
    },
  };
}
