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
  audioEl.src = SITE_CONFIG.audio.src;
  audioEl.loop = true;
  audioEl.preload = 'auto';
  audioEl.playsInline = true;
  audioEl.volume = SITE_CONFIG.audio.defaultVolume;

  const PAUSE_KEY = 'b2b_landing_audio_user_paused';
  const TIME_KEY = 'b2b_landing_audio_time';
  const VOL_KEY = 'b2b_landing_audio_vol';

  let currentLang = SITE_CONFIG.defaultLang;
  let isPlaying = false;
  let autoplayPending = false;
  let scrollHintShown = false;
  let userPaused = false;
  let useSynthFallback = false;

  // Restore user preferences and timestamp across page navigations
  try {
    userPaused = window.sessionStorage.getItem(PAUSE_KEY) === '1';
    const savedVol = Number(window.sessionStorage.getItem(VOL_KEY));
    if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
      audioEl.volume = savedVol;
      synth.setVolume(savedVol);
    }
    const savedTime = Number(window.sessionStorage.getItem(TIME_KEY));
    if (Number.isFinite(savedTime) && savedTime > 0) {
      audioEl.addEventListener(
        'loadedmetadata',
        () => {
          if (audioEl.duration && savedTime < audioEl.duration - 1) {
            try {
              audioEl.currentTime = savedTime;
            } catch {
              // Ignore seek errors before ready
            }
          }
        },
        { once: true },
      );
    }
  } catch {
    userPaused = false;
  }

  if (volumeInput) {
    volumeInput.value = String(Math.round(audioEl.volume * 100));
  }

  // Only fall back to synth if the real MP3 file fails to load
  audioEl.addEventListener('error', () => {
    useSynthFallback = true;
  });

  // Periodically save playback timestamp so navigating between pages feels seamless
  let lastSavedSec = -1;
  audioEl.addEventListener('timeupdate', () => {
    if (!isPlaying) return;
    const sec = Math.floor(audioEl.currentTime);
    if (sec !== lastSavedSec) {
      lastSavedSec = sec;
      try {
        window.sessionStorage.setItem(TIME_KEY, String(audioEl.currentTime.toFixed(1)));
      } catch {
        // Ignore storage errors
      }
    }
  });

  window.addEventListener('pagehide', () => {
    if (isPlaying && !useSynthFallback) {
      try {
        window.sessionStorage.setItem(TIME_KEY, String(audioEl.currentTime.toFixed(1)));
      } catch {
        // Ignore storage errors
      }
    }
  });

  function updateUI() {
    const t = TRANSLATIONS[currentLang]?.audio || TRANSLATIONS.fa.audio;
    playerEl?.classList.toggle('is-playing', isPlaying);
    playerEl?.classList.toggle('is-autoplay-pending', autoplayPending && !isPlaying);
    playerEl?.classList.toggle('is-scroll-hint', scrollHintShown && autoplayPending && !isPlaying);
    toggleBtn?.setAttribute('aria-pressed', String(isPlaying));
    toggleBtn?.setAttribute('aria-label', isPlaying ? t.pause : t.play);
    volumeInput?.setAttribute('aria-label', t.volume);
    if (titleEl) titleEl.textContent = t.title;
    if (statusEl) {
      if (isPlaying) {
        statusEl.textContent = useSynthFallback ? t.playingSynth : t.playingFile;
      } else if (autoplayPending) {
        statusEl.textContent = t.tapToStart || t.paused;
      } else {
        statusEl.textContent = t.paused;
      }
    }
  }

  function removeUnlockListeners() {
    window.removeEventListener('touchstart', handleUnlockGesture, true);
    window.removeEventListener('touchend', handleUnlockGesture, true);
    window.removeEventListener('pointerdown', handleUnlockGesture, true);
    window.removeEventListener('pointerup', handleUnlockGesture, true);
    window.removeEventListener('click', handleUnlockGesture, true);
    window.removeEventListener('keydown', handleUnlockGesture, true);
    window.removeEventListener('wheel', handleScrollOrWheel, true);
    window.removeEventListener('scroll', handleScrollOrWheel, true);
  }

  function addUnlockListeners() {
    window.addEventListener('touchstart', handleUnlockGesture, { capture: true, passive: true });
    window.addEventListener('touchend', handleUnlockGesture, { capture: true, passive: true });
    window.addEventListener('pointerdown', handleUnlockGesture, { capture: true, passive: true });
    window.addEventListener('pointerup', handleUnlockGesture, { capture: true, passive: true });
    window.addEventListener('click', handleUnlockGesture, { capture: true, passive: true });
    window.addEventListener('keydown', handleUnlockGesture, { capture: true });
    window.addEventListener('wheel', handleScrollOrWheel, { capture: true, passive: true });
    window.addEventListener('scroll', handleScrollOrWheel, { capture: true, passive: true });
  }

  function onPlaybackSuccess() {
    isPlaying = true;
    autoplayPending = false;
    scrollHintShown = false;
    removeUnlockListeners();
    updateUI();
  }

  /**
   * CRITICAL: Calls audioEl.play() SYNCHRONOUSLY on the very first line (zero awaits)
   * so mobile first-scroll (touchstart/touchend) and clicks retain browser user-activation!
   */
  function tryPlaySync({ fromScroll = false, fromAutoplay = false } = {}) {
    if (isPlaying) return;
    const vol = (Number(volumeInput?.value) || Math.round(SITE_CONFIG.audio.defaultVolume * 100)) / 100;
    audioEl.volume = vol;
    synth.setVolume(vol);

    if (!useSynthFallback) {
      let playPromise;
      try {
        playPromise = audioEl.play();
      } catch {
        playPromise = null;
      }

      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            onPlaybackSuccess();
          })
          .catch((err) => {
            if (err && err.name === 'NotAllowedError') {
              autoplayPending = true;
              if (fromScroll) scrollHintShown = true;
              updateUI();
              if (fromAutoplay) addUnlockListeners();
            } else {
              // File decode/network error -> try Web Audio synth fallback
              useSynthFallback = true;
              if (!fromAutoplay) tryPlaySynth({ fromAutoplay: false });
            }
          });
        return;
      }

      // Legacy synchronous play() success
      if (!audioEl.paused) {
        onPlaybackSuccess();
      }
      return;
    }

    tryPlaySynth({ fromAutoplay });
  }

  async function tryPlaySynth({ fromAutoplay = false } = {}) {
    try {
      synth.initContext();
      if (synth.ctx.state === 'suspended') {
        await Promise.race([
          synth.ctx.resume().catch(() => {}),
          new Promise((resolve) => window.setTimeout(resolve, fromAutoplay ? 200 : 500)),
        ]);
      }
      if (fromAutoplay && synth.ctx.state !== 'running') {
        autoplayPending = true;
        updateUI();
        addUnlockListeners();
        return;
      }
      await Promise.race([
        synth.play(),
        new Promise((resolve) => window.setTimeout(resolve, 500)),
      ]);
      onPlaybackSuccess();
    } catch {
      autoplayPending = true;
      updateUI();
      if (fromAutoplay) addUnlockListeners();
    }
  }

  function stopPlayback() {
    audioEl.pause();
    synth.pause();
    isPlaying = false;
    autoplayPending = false;
    scrollHintShown = false;
    updateUI();
  }

  function handleUnlockGesture(event) {
    if (userPaused || isPlaying) {
      removeUnlockListeners();
      return;
    }
    if (toggleBtn && event?.target instanceof Node && toggleBtn.contains(event.target)) {
      return;
    }
    tryPlaySync({ fromScroll: false, fromAutoplay: false });
  }

  let lastScrollAttempt = 0;
  function handleScrollOrWheel() {
    if (userPaused || isPlaying) {
      removeUnlockListeners();
      return;
    }
    const now = Date.now();
    if (now - lastScrollAttempt < 280) return;
    lastScrollAttempt = now;
    tryPlaySync({ fromScroll: true, fromAutoplay: false });
  }

  toggleBtn?.addEventListener('click', () => {
    if (isPlaying) {
      userPaused = true;
      try {
        window.sessionStorage.setItem(PAUSE_KEY, '1');
      } catch {
        // Ignore storage restrictions
      }
      removeUnlockListeners();
      stopPlayback();
    } else {
      userPaused = false;
      try {
        window.sessionStorage.removeItem(PAUSE_KEY);
      } catch {
        // Ignore storage restrictions
      }
      removeUnlockListeners();
      tryPlaySync({ fromScroll: false, fromAutoplay: false });
    }
  });

  volumeInput?.addEventListener('input', () => {
    const vol = Number(volumeInput.value) / 100;
    audioEl.volume = vol;
    synth.setVolume(vol);
    try {
      window.sessionStorage.setItem(VOL_KEY, String(vol));
    } catch {
      // Ignore storage restrictions
    }
  });

  updateUI();
  if (!userPaused) {
    tryPlaySync({ fromAutoplay: true });
    // Ensure unlock listeners are armed right away in case play() promise resolves slowly
    addUnlockListeners();
  }

  return {
    setLanguage(lang) {
      currentLang = lang;
      updateUI();
    },
  };
}
