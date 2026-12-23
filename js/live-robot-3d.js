import { SITE_CONFIG } from './config.js';

/**
 * Interactive 3D Talking Robot Head ("HooshAva 3D Live")
 * - Pure lightweight Canvas 3D-projected porcelain/mint holographic face (zero external WebGL CDN failures)
 * - Real-time Web Audio AnalyserNode lip-sync & energy aura synced to Gemini 3.8 Flash TTS female voice
 * - Live microphone capture (MediaRecorder -> Worker /api/live-voice) + text input fallback
 * - Instant welcome voice greeting inviting visitors to try live speech or join @hoshyar_helpbot
 */
export function initLiveRobotDemo() {
  const canvas = document.getElementById('robot-3d-canvas');
  if (!canvas) return null;

  const ctx = canvas.getContext('2d');
  const startBtn = document.getElementById('live-start-btn');
  const micBtn = document.getElementById('live-mic-btn');
  const micLabel = document.getElementById('live-mic-label');
  const statusPill = document.getElementById('live-status-pill');
  const transcriptBox = document.getElementById('live-chat-log');
  const textForm = document.getElementById('live-text-form');
  const textInput = document.getElementById('live-text-input');
  const quickChipsEl = document.getElementById('live-quick-chips');
  const quotaNoteEl = document.getElementById('live-quota-note');

  const workerBase = (SITE_CONFIG.telegram?.webhookUrl || '').replace(/\/api\/consultation$/, '');
  let currentLang = document.documentElement.lang === 'en' ? 'en' : 'fa';

  // State machine: 'idle' | 'loading' | 'listening' | 'thinking' | 'speaking'
  let botState = 'idle';
  let hasGreeted = false;
  let history = [];
  let mediaRecorder = null;
  let audioChunks = [];
  let activeStream = null;
  let audioCtx = null;
  let analyser = null;
  let activeAudioEl = null;
  let freqData = null;

  // 3D Head orientation & animation state
  let targetYaw = 0;
  let targetPitch = 0;
  let yaw = 0;
  let pitch = 0;
  let blinkAmount = 0;
  let nextBlinkAt = performance.now() + 2600;
  let voiceEnergy = 0;
  let smoothEnergy = 0;

  const COPY = {
    fa: {
      idle: 'آماده گفت‌وگوی زنده · دکمه شروع را بزنید',
      loading: 'در حال بیدار کردن هوش‌آوا...',
      listening: 'در حال گوش دادن... صحبت کنید و دوباره بزنید',
      thinking: 'هوش‌آوا در حال فکر کردن و آماده‌سازی صدا...',
      speaking: 'هوش‌آوا در حال صحبت است...',
      micIdle: 'بزن و صحبت کن 🎙️',
      micStop: 'پایان و ارسال ⏹️',
      quotaPrefix: 'سهمیه تست رایگان امروز شما:',
      quotaUnit: 'نوبت باقی‌مانده',
      quotaDone: 'سهمیه صوتی تست رایگان امروز تمام شد؛ می‌تونید داخل ربات تلگرام ادامه بدید یا متنی بپرسید ✨',
      micDenied: 'دسترسی میکروفون داده نشد؛ می‌تونید سوالتون رو پایین بنویسید تا هوش‌آوا با صدا جواب بده!',
      chips: [
        'پکیج ۱۸ میلیونی تلگرام چیه؟',
        'چطور هزینه‌های کسب‌وکارم کم می‌شه؟',
        'چه کمکی به فروش ما می‌کنید؟',
      ],
    },
    en: {
      idle: 'Ready for live voice · Tap Start',
      loading: 'Waking up HooshAva...',
      listening: 'Listening... speak now, then tap to send',
      thinking: 'HooshAva is thinking & preparing voice...',
      speaking: 'HooshAva is speaking...',
      micIdle: 'Tap & Speak 🎙️',
      micStop: 'Stop & Send ⏹️',
      quotaPrefix: 'Free test turns left today:',
      quotaUnit: 'remaining',
      quotaDone: 'Today’s free web voice test limit reached—continue anytime on our Telegram bot or via text!',
      micDenied: 'Microphone permission was not granted—type below and HooshAva will still reply with voice!',
      chips: [
        'What is the Telegram automation package?',
        'How do you reduce repetitive business costs?',
        'How can AI help our sales team?',
      ],
    },
  };

  function setStatus(stateKey) {
    botState = stateKey;
    const c = COPY[currentLang] || COPY.fa;
    if (statusPill) {
      statusPill.textContent = c[stateKey] || c.idle;
      statusPill.dataset.state = stateKey;
    }
    if (micBtn) {
      micBtn.classList.toggle('is-recording', stateKey === 'listening');
      micBtn.disabled = stateKey === 'loading' || stateKey === 'thinking';
    }
    if (micLabel) {
      micLabel.textContent = stateKey === 'listening' ? c.micStop : c.micIdle;
    }
  }

  function appendChatMessage(role, text) {
    if (!transcriptBox || !text) return;
    const item = document.createElement('div');
    item.className = `live-msg live-msg-${role}`;
    item.textContent = text;
    transcriptBox.appendChild(item);
    transcriptBox.scrollTop = transcriptBox.scrollHeight;
  }

  function pauseBackgroundMusic() {
    const lofiPlayer = document.getElementById('lofi-player');
    const lofiBtn = document.getElementById('lofi-toggle-btn');
    if (lofiPlayer?.classList.contains('is-playing') && lofiBtn) {
      lofiBtn.click();
    }
  }

  function ensureAudioContext() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.72;
      freqData = new Uint8Array(analyser.frequencyBinCount);
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  async function playBase64AudioWithLipSync(base64, mimeType = 'audio/wav') {
    if (!base64) {
      setStatus('idle');
      return;
    }
    pauseBackgroundMusic();
    ensureAudioContext();

    if (activeAudioEl) {
      try {
        activeAudioEl.pause();
      } catch {}
    }

    const binStr = atob(base64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i += 1) bytes[i] = binStr.charCodeAt(i);
    const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
    const objectUrl = URL.createObjectURL(blob);

    const audio = new Audio(objectUrl);
    audio.crossOrigin = 'anonymous';
    activeAudioEl = audio;

    try {
      const source = audioCtx.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(audioCtx.destination);
    } catch {
      // Fallback if media source cannot attach
    }

    setStatus('speaking');

    return new Promise((resolve) => {
      const finish = () => {
        URL.revokeObjectURL(objectUrl);
        voiceEnergy = 0;
        if (botState === 'speaking') setStatus('idle');
        resolve();
      };
      audio.addEventListener('ended', finish, { once: true });
      audio.addEventListener('error', finish, { once: true });
      audio.play().catch(finish);
    });
  }

  async function triggerWelcomeGreeting() {
    if (botState === 'loading' || botState === 'thinking') return;
    pauseBackgroundMusic();
    ensureAudioContext();
    setStatus('loading');
    hasGreeted = true;
    if (startBtn) startBtn.hidden = true;
    if (micBtn) micBtn.hidden = false;

    try {
      const res = await fetch(`${workerBase}/api/live-greeting?lang=${currentLang}`);
      const data = await res.json();
      if (data?.text) {
        appendChatMessage('assistant', data.text);
        history.push({ role: 'assistant', content: data.text });
      }
      if (data?.audioBase64) {
        await playBase64AudioWithLipSync(data.audioBase64, data.mimeType);
      } else {
        setStatus('idle');
      }
    } catch {
      const fallback =
        currentLang === 'en'
          ? 'Hi! I am HooshAva. Tap the mic or type below to talk with me live!'
          : 'سلام! من هوش‌آوام. دکمه میکروفون رو بزن و لایو باهام حرف بزن یا پیامت رو پایین بنویس!';
      appendChatMessage('assistant', fallback);
      setStatus('idle');
    }
  }

  async function sendTurnToWorker({ audioBase64 = '', mimeType = '', text = '' }) {
    setStatus('thinking');
    try {
      const res = await fetch(`${workerBase}/api/live-voice`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang: currentLang,
          audioBase64,
          mimeType,
          text,
          history: history.slice(-6),
        }),
      });
      const data = await res.json();
      if (data?.transcript && !text) {
        appendChatMessage('user', data.transcript);
        history.push({ role: 'user', content: data.transcript });
      }
      if (data?.reply) {
        appendChatMessage('assistant', data.reply);
        history.push({ role: 'assistant', content: data.reply });
      }
      if (quotaNoteEl && typeof data?.remainingTurns === 'number') {
        const c = COPY[currentLang] || COPY.fa;
        quotaNoteEl.textContent = data.limitReached
          ? c.quotaDone
          : `${c.quotaPrefix} ${data.remainingTurns} ${c.quotaUnit}`;
      }
      if (data?.audioBase64) {
        await playBase64AudioWithLipSync(data.audioBase64, data.mimeType);
      } else {
        setStatus('idle');
      }
    } catch {
      appendChatMessage(
        'assistant',
        currentLang === 'en'
          ? 'Connection hiccup—please try again or jump directly into @hoshyar_helpbot on Telegram.'
          : 'الان ارتباط یه لحظه قطع شد 🙏 لطفاً دوباره امتحان کن یا مستقیم بیا داخل ربات تلگراممون.',
      );
      setStatus('idle');
    }
  }

  async function toggleMicRecording() {
    if (botState === 'listening' && mediaRecorder) {
      mediaRecorder.stop();
      return;
    }
    if (!hasGreeted) {
      hasGreeted = true;
      if (startBtn) startBtn.hidden = true;
    }
    pauseBackgroundMusic();
    ensureAudioContext();

    if (!navigator.mediaDevices?.getUserMedia) {
      appendChatMessage('assistant', COPY[currentLang].micDenied);
      return;
    }

    try {
      activeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      mediaRecorder = preferredMime
        ? new MediaRecorder(activeStream, { mimeType: preferredMime })
        : new MediaRecorder(activeStream);
      audioChunks = [];

      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunks.push(ev.data);
      };

      mediaRecorder.onstop = async () => {
        activeStream?.getTracks().forEach((t) => t.stop());
        activeStream = null;
        const mime = mediaRecorder?.mimeType || 'audio/webm';
        const blob = new Blob(audioChunks, { type: mime });
        if (blob.size < 400) {
          setStatus('idle');
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          sendTurnToWorker({ audioBase64: b64, mimeType: mime });
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorder.start();
      setStatus('listening');

      // Safety auto-stop after 18s so payload stays fast and crisp
      window.setTimeout(() => {
        if (botState === 'listening' && mediaRecorder?.state === 'recording') {
          mediaRecorder.stop();
        }
      }, 18000);
    } catch {
      appendChatMessage('assistant', COPY[currentLang].micDenied);
      setStatus('idle');
    }
  }

  function renderQuickChips() {
    if (!quickChipsEl) return;
    const chips = COPY[currentLang]?.chips || COPY.fa.chips;
    quickChipsEl.innerHTML = chips
      .map((q) => `<button type="button" class="live-chip">${q}</button>`)
      .join('');
    quickChipsEl.querySelectorAll('.live-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (botState === 'thinking' || botState === 'loading') return;
        const q = btn.textContent.trim();
        if (!q) return;
        hasGreeted = true;
        if (startBtn) startBtn.hidden = true;
        if (micBtn) micBtn.hidden = false;
        appendChatMessage('user', q);
        history.push({ role: 'user', content: q });
        sendTurnToWorker({ text: q });
      });
    });
  }

  startBtn?.addEventListener('click', triggerWelcomeGreeting);
  micBtn?.addEventListener('click', toggleMicRecording);

  textForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = (textInput?.value || '').trim();
    if (!val || botState === 'thinking' || botState === 'loading') return;
    textInput.value = '';
    hasGreeted = true;
    if (startBtn) startBtn.hidden = true;
    if (micBtn) micBtn.hidden = false;
    appendChatMessage('user', val);
    history.push({ role: 'user', content: val });
    sendTurnToWorker({ text: val });
  });

  // Pointer tracking for subtle 3D head look-at
  window.addEventListener(
    'pointermove',
    (e) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - (rect.left + rect.width / 2)) / (window.innerWidth * 0.5));
      const ny = ((e.clientY - (rect.top + rect.height / 2)) / (window.innerHeight * 0.5));
      targetYaw = Math.max(-1, Math.min(1, nx)) * 0.34;
      targetPitch = Math.max(-1, Math.min(1, ny)) * 0.24;
    },
    { passive: true },
  );

  // =========================================================
  // Silky 60fps 3D Procedural Holographic Robot Face Renderer
  // =========================================================
  const particles = Array.from({ length: 24 }, (_, i) => ({
    angle: (i / 24) * Math.PI * 2,
    radius: 118 + (i % 4) * 14,
    speed: 0.004 + (i % 5) * 0.0014,
    size: 1.8 + (i % 3) * 0.9,
    zPhase: i * 0.7,
  }));

  function drawFrame(now) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width));
    const h = Math.max(260, Math.round(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // Sample live voice energy from AnalyserNode
    if (botState === 'speaking' && analyser && freqData) {
      analyser.getByteFrequencyData(freqData);
      let sum = 0;
      for (let i = 1; i < 24; i += 1) sum += freqData[i];
      voiceEnergy = Math.min(1, sum / (23 * 125));
      // Gentle synthetic micro-motion fallback if browser blocks analyser values
      if (voiceEnergy < 0.05) {
        voiceEnergy = 0.28 + Math.abs(Math.sin(now * 0.014)) * 0.42;
      }
    } else if (botState === 'listening') {
      voiceEnergy = 0.25 + Math.abs(Math.sin(now * 0.01)) * 0.3;
    } else if (botState === 'thinking' || botState === 'loading') {
      voiceEnergy = 0.14 + Math.abs(Math.sin(now * 0.006)) * 0.12;
    } else {
      voiceEnergy = 0;
    }
    smoothEnergy += (voiceEnergy - smoothEnergy) * 0.22;

    // Smooth 3D head tilt + floating bob
    yaw += (targetYaw - yaw) * 0.07;
    pitch += (targetPitch - pitch) * 0.07;
    const t = now * 0.001;
    const bobY = Math.sin(t * 2.1) * 7;
    const cx = w * 0.5;
    const cy = h * 0.5 + bobY;
    const scale = Math.min(w, h) / 340;

    // Natural eye blink
    if (now > nextBlinkAt) {
      blinkAmount = 1;
      if (now > nextBlinkAt + 140) {
        blinkAmount = 0;
        nextBlinkAt = now + 2400 + Math.random() * 2800;
      }
    }

    // 1. Deep holographic glow aura behind 3D head
    const auraRadius = (128 + smoothEnergy * 34) * scale;
    const isListen = botState === 'listening';
    const auraColor = isListen ? '255, 118, 142' : '56, 242, 200';
    const auraGrad = ctx.createRadialGradient(cx, cy, 24 * scale, cx, cy, auraRadius);
    auraGrad.addColorStop(0, `rgba(${auraColor}, ${0.32 + smoothEnergy * 0.26})`);
    auraGrad.addColorStop(0.6, `rgba(92, 230, 255, ${0.14 + smoothEnergy * 0.12})`);
    auraGrad.addColorStop(1, 'rgba(56, 242, 200, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, auraRadius, 0, Math.PI * 2);
    ctx.fill();

    // 2. Orbiting 3D Halo Rings (tilted ellipses)
    ctx.save();
    ctx.translate(cx, cy);
    for (let r = 0; r < 2; r += 1) {
      ctx.save();
      ctx.rotate((r === 0 ? 0.22 : -0.34) + Math.sin(t * 0.7 + r) * 0.08 + yaw * 0.25);
      ctx.strokeStyle =
        r === 0
          ? `rgba(${auraColor}, ${0.42 + smoothEnergy * 0.4})`
          : `rgba(92, 230, 255, ${0.28 + smoothEnergy * 0.3})`;
      ctx.lineWidth = (r === 0 ? 2 : 1.4) * scale;
      ctx.beginPath();
      ctx.ellipse(0, 0, (124 + r * 14 + smoothEnergy * 10) * scale, (36 + r * 8) * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Floating 3D orbit particles
    particles.forEach((p) => {
      p.angle += p.speed * (1 + smoothEnergy * 2.2);
      const px = Math.cos(p.angle) * p.radius * scale;
      const py = Math.sin(p.angle) * (p.radius * 0.36) * scale + Math.sin(t * 1.4 + p.zPhase) * 14 * scale;
      const depthAlpha = 0.25 + (Math.sin(p.angle) + 1) * 0.35;
      ctx.fillStyle = `rgba(${auraColor}, ${depthAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, p.size * scale, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    // 3. 3D Sculpted Porcelain-Mint Robot Head
    const shiftX = yaw * 26 * scale;
    const shiftY = pitch * 18 * scale;

    ctx.save();
    ctx.translate(cx, cy);

    // Side Ear Pods (3D parallax opposite shift)
    const earOffsetX = 92 * scale;
    const earW = 18 * scale;
    const earH = 48 * scale;
    [-1, 1].forEach((side) => {
      const ex = side * earOffsetX - shiftX * 0.32;
      const ey = -earH * 0.45 - shiftY * 0.25;
      const earGrad = ctx.createLinearGradient(ex - earW / 2, ey, ex + earW / 2, ey + earH);
      earGrad.addColorStop(0, '#c7f5e5');
      earGrad.addColorStop(1, '#1e6f6b');
      ctx.fillStyle = earGrad;
      ctx.beginPath();
      ctx.roundRect(ex - earW / 2, ey, earW, earH, 9 * scale);
      ctx.fill();
    });

    // Top Glowing Antenna
    const antX = shiftX * 0.35;
    const antTopY = -112 * scale + shiftY * 0.2;
    ctx.strokeStyle = '#1e6f6b';
    ctx.lineWidth = 4 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(antX * 0.5, -82 * scale);
    ctx.lineTo(antX, antTopY);
    ctx.stroke();

    ctx.fillStyle = isListen ? '#ff6b8b' : '#38f2c8';
    ctx.shadowColor = isListen ? '#ff6b8b' : '#38f2c8';
    ctx.shadowBlur = (14 + smoothEnergy * 16) * scale;
    ctx.beginPath();
    ctx.arc(antX, antTopY, (8 + smoothEnergy * 3.5) * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Main 3D Rounded Head Shell
    const headW = 178 * scale;
    const headH = 152 * scale;
    const shellGrad = ctx.createRadialGradient(
      -34 * scale + shiftX * 0.4,
      -42 * scale + shiftY * 0.4,
      16 * scale,
      0,
      0,
      125 * scale,
    );
    shellGrad.addColorStop(0, '#ffffff');
    shellGrad.addColorStop(0.52, '#e4f7f0');
    shellGrad.addColorStop(0.86, '#a9e2cf');
    shellGrad.addColorStop(1, '#4f9c92');

    ctx.fillStyle = shellGrad;
    ctx.strokeStyle = 'rgba(30, 111, 107, 0.55)';
    ctx.lineWidth = 2.4 * scale;
    ctx.beginPath();
    ctx.roundRect(-headW / 2, -headH / 2, headW, headH, 68 * scale);
    ctx.fill();
    ctx.stroke();

    // Specular 3D Top Gloss Highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-22 * scale + shiftX * 0.3, -52 * scale + shiftY * 0.2, 46 * scale, 13 * scale, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // 4. Curved Dark Glass Visor (follows 3D yaw/pitch parallax!)
    const visorW = 136 * scale;
    const visorH = 88 * scale;
    const vx = -visorW / 2 + shiftX * 0.72;
    const vy = -visorH / 2 + 4 * scale + shiftY * 0.72;

    const visorGrad = ctx.createLinearGradient(vx, vy, vx + visorW, vy + visorH);
    visorGrad.addColorStop(0, '#071c1e');
    visorGrad.addColorStop(0.55, '#0f3033');
    visorGrad.addColorStop(1, '#174849');

    ctx.fillStyle = visorGrad;
    ctx.strokeStyle = `rgba(${auraColor}, 0.65)`;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.roundRect(vx, vy, visorW, visorH, 38 * scale);
    ctx.fill();
    ctx.stroke();

    // 5. Expressive Glowing 3D Eyes inside Visor
    const eyeY = vy + visorH * 0.42;
    const eyeSpread = 30 * scale;
    const eyeScaleY = Math.max(0.12, 1 - blinkAmount * 0.88);
    const eyeColor = isListen ? '#ff8aa3' : '#38f2c8';

    [-1, 1].forEach((side) => {
      const ex = shiftX * 0.88 + side * eyeSpread;
      ctx.save();
      ctx.translate(ex, eyeY);
      ctx.scale(1, eyeScaleY);
      ctx.fillStyle = eyeColor;
      ctx.shadowColor = eyeColor;
      ctx.shadowBlur = (14 + smoothEnergy * 10) * scale;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11.5 * scale, (14 + smoothEnergy * 2) * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Specular sparkle inside eye
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-3.2 * scale, -4.2 * scale, 3.4 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 6. Real-Time Audio-Reactive Lip / Voice Waveform Mouth
    const mouthCx = shiftX * 0.88;
    const mouthCy = vy + visorH * 0.74;
    if (smoothEnergy > 0.04) {
      const bars = 9;
      const barSpacing = 6.2 * scale;
      const totalW = (bars - 1) * barSpacing;
      ctx.fillStyle = isListen ? '#ff8aa3' : '#5ce6ff';
      ctx.shadowColor = isListen ? '#ff8aa3' : '#38f2c8';
      ctx.shadowBlur = 10 * scale;
      for (let i = 0; i < bars; i += 1) {
        const distFromMid = 1 - Math.abs(i - (bars - 1) / 2) / ((bars - 1) / 2);
        const wave = Math.abs(Math.sin(now * 0.018 + i * 0.85));
        const bh = (3.5 + smoothEnergy * (18 * distFromMid + 8 * wave)) * scale;
        const bx = mouthCx - totalW / 2 + i * barSpacing;
        ctx.beginPath();
        ctx.roundRect(bx - 2 * scale, mouthCy - bh / 2, 4 * scale, bh, 2 * scale);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    } else {
      // Friendly calm glowing smile
      ctx.strokeStyle = '#5ce6ff';
      ctx.lineWidth = 3 * scale;
      ctx.lineCap = 'round';
      ctx.shadowColor = '#38f2c8';
      ctx.shadowBlur = 8 * scale;
      ctx.beginPath();
      ctx.arc(mouthCx, mouthCy - 6 * scale, 14 * scale, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
    ctx.restore();

    window.requestAnimationFrame(drawFrame);
  }

  renderQuickChips();
  setStatus('idle');
  window.requestAnimationFrame(drawFrame);

  return {
    setLanguage(lang) {
      currentLang = lang === 'en' ? 'en' : 'fa';
      renderQuickChips();
      setStatus(botState);
    },
  };
}
