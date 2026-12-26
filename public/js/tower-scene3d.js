import * as THREE from '../vendor/three.module.js';

const FLOOR_SPACING = 10.6;
const FLOOR_SCENES = [
  { file: './assets/scenes/fl00-hq.webp', accent: 0x00f0ff, secondary: 0x8b5cf6 },
  { file: './assets/scenes/fl01-agents.webp', accent: 0x00f0ff, secondary: 0x6366f1 },
  { file: './assets/scenes/fl02-robotics.webp', accent: 0x38bdf8, secondary: 0xa855f7 },
  { file: './assets/scenes/fl03-voice.webp', accent: 0x00f0ff, secondary: 0xc084fc },
  { file: './assets/scenes/fl04-studio.webp', accent: 0x60a5fa, secondary: 0xa855f7 },
  { file: './assets/scenes/fl05-core.webp', accent: 0x00f0ff, secondary: 0x8b5cf6 },
];

/**
 * Generates a soft additive radial glow texture on an offscreen canvas
 * so lights, orbs, and particles have lush volumetric bloom without heavy postprocessing.
 */
function createRadialGlowTexture(innerHex, midHex) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, innerHex);
  g.addColorStop(0.32, midHex);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a sleek 16:9 curved panoramic viewport geometry (IMAX-style concave wrap)
 * with exact non-mirrored UVs for true 3D depth parallax as the elevator moves.
 */
function createCurvedChamberGeometry(width, height, curveDepth = 1.55) {
  const geo = new THREE.PlaneGeometry(width, height, 40, 2);
  const pos = geo.attributes.position;
  const halfW = width * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const normX = x / halfW; // -1..1
    const zCurve = normX * normX * curveDepth;
    pos.setZ(i, zCurve);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * HooshYar AI — Ultra-Futuristic 6-Floor Cybernetic Tower 3D WebGL Engine
 * Smooth obsidian-cyan-violet glass elevator descent through 6 panoramic 3D architectural floors
 * layered with real-time animated foreground holographic rings, patrolling drones, and quantum particles.
 */
export function createHooshYar3DScene(canvas, callbacks = {}) {
  const { onSelectFloor = () => {}, onTelemetry = () => {} } = callbacks;

  const isMobile = window.matchMedia('(max-width: 820px)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobile,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    console.warn('WebGL unavailable; static obsidian backdrop active.', err);
    return {
      setScrollProgress: () => {},
      focusFloor: () => {},
      setSoundEnabled: () => {},
      dispose: () => {},
    };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const voidColor = new THREE.Color(0x03050c);
  scene.background = voidColor;
  scene.fog = new THREE.FogExp2(0x03050c, 0.022);

  const camera = new THREE.PerspectiveCamera(
    isMobile ? 56 : 44,
    window.innerWidth / window.innerHeight,
    0.1,
    120
  );
  camera.position.set(0, 0, isMobile ? 5.6 : 4.65);

  // =========================================================
  // Lighting & Reusable Futuristic Materials
  // =========================================================
  const ambient = new THREE.AmbientLight(0x9ec5ff, 0.75);
  scene.add(ambient);

  const cyanLight = new THREE.PointLight(0x00f0ff, 22, 24, 1.5);
  cyanLight.position.set(-3.2, 0.8, 3.2);
  scene.add(cyanLight);

  const violetLight = new THREE.PointLight(0x8b5cf6, 20, 24, 1.5);
  violetLight.position.set(3.2, -0.6, 3.2);
  scene.add(violetLight);

  const matObsidian = new THREE.MeshStandardMaterial({
    color: 0x070b15,
    roughness: 0.25,
    metalness: 0.85,
  });
  const matChrome = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.14,
    metalness: 0.94,
  });
  const matCyanNeon = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
  });
  const matVioletNeon = new THREE.MeshBasicMaterial({
    color: 0x9b5cff,
  });

  const glowTexCyan = createRadialGlowTexture('rgba(210,255,255,0.95)', 'rgba(0,240,255,0.34)');
  const glowTexViolet = createRadialGlowTexture('rgba(238,220,255,0.95)', 'rgba(139,92,246,0.34)');
  const particleTex = createRadialGlowTexture('rgba(255,255,255,1)', 'rgba(96,210,255,0.45)');

  // =========================================================
  // 6 Panoramic Curved 3D Architectural Floors + Dividers
  // =========================================================
  const textureLoader = new THREE.TextureLoader();
  const chamberGeo = createCurvedChamberGeometry(16.8, 9.45, 1.65);
  const floorHitGeo = new THREE.PlaneGeometry(14.5, 8.2);
  const invisibleHitMat = new THREE.MeshBasicMaterial({ visible: false });

  const floorObjects = [];
  const clickableMeshes = [];

  FLOOR_SCENES.forEach((cfg, idx) => {
    const y = -idx * FLOOR_SPACING;
    const group = new THREE.Group();
    group.position.set(0, y, 0);
    scene.add(group);

    // High-resolution curved 3D architectural backdrop
    const tex = textureLoader.load(cfg.file);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const chamberMat = new THREE.MeshBasicMaterial({
      map: tex,
      color: new THREE.Color(0xdceeff),
    });
    const chamberMesh = new THREE.Mesh(chamberGeo, chamberMat);
    chamberMesh.position.set(0, 0, -5.75);
    group.add(chamberMesh);

    // Subtle dark atmospheric frame edges on top & bottom so floor transitions are cinematic
    const topVignette = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 1.6),
      new THREE.MeshBasicMaterial({ color: 0x03050c, transparent: true, opacity: 0.55 })
    );
    topVignette.position.set(0, 4.45, -4.1);
    group.add(topVignette);

    // Volumetric glow sprite accent drifting subtly per floor
    const glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: idx % 2 === 0 ? glowTexCyan : glowTexViolet,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glowSprite.scale.set(5.2, 5.2, 1);
    glowSprite.position.set(isMobile ? 0 : -1.5, 0.1, -2.5);
    group.add(glowSprite);

    // Foreground interactive 3D holographic telemetry rig per floor
    const holoRig = new THREE.Group();
    holoRig.position.set(isMobile ? 0 : -1.35, 0.05, -1.65);
    group.add(holoRig);

    let customAnim = () => {};

    if (idx === 0) {
      // Floor 00 HQ: Sleek floating executive hologram ring + orbital node
      const outerRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.55, 0.012, 12, 72),
        new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.55 })
      );
      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.18, 0.008, 10, 64),
        new THREE.MeshBasicMaterial({ color: 0x9b5cff, transparent: true, opacity: 0.5 })
      );
      innerRing.rotation.x = Math.PI * 0.35;
      holoRig.add(outerRing, innerRing);

      customAnim = (t) => {
        outerRing.rotation.z = t * 0.22;
        outerRing.rotation.x = Math.sin(t * 0.4) * 0.18;
        innerRing.rotation.y = -t * 0.38;
        innerRing.rotation.z = t * 0.18;
      };
    } else if (idx >= 1 && idx <= 4) {
      // Floors -01..-04: Delicate razor-thin holographic spatial reticle + translucent glowing energy probe
      const ringColor = cfg.accent;
      const ringMat = new THREE.MeshBasicMaterial({
        color: ringColor,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
      });
      const mainRing = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.006, 12, 96), ringMat);
      const secRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.15, 0.004, 10, 96),
        new THREE.MeshBasicMaterial({
          color: cfg.secondary,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
        })
      );
      holoRig.add(mainRing, secRing);

      // Translucent holographic geodesic AI probe orbiting gracefully in foreground 3D depth
      const dronePivot = new THREE.Group();
      const probeGeo = new THREE.IcosahedronGeometry(0.11, 1);
      const droneWire = new THREE.LineSegments(
        new THREE.EdgesGeometry(probeGeo),
        new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.65 })
      );
      const droneGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexCyan,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      droneGlow.scale.set(0.58, 0.58, 1);
      const droneHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.005, 8, 36),
        new THREE.MeshBasicMaterial({ color: 0x9b5cff, transparent: true, opacity: 0.55 })
      );
      droneHalo.rotation.x = Math.PI * 0.5;
      const droneGroup = new THREE.Group();
      droneGroup.add(droneWire, droneGlow, droneHalo);
      droneGroup.position.set(1.75, 0.22, 0.35);
      dronePivot.add(droneGroup);
      holoRig.add(dronePivot);

      // Extra floor-specific foreground holographic geometry
      let extraMesh = null;
      if (idx === 2) {
        // Ultra-crisp translucent cyan laser scan beam gliding smoothly across Robotics Assembly bay
        extraMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(6.2, 0.014),
          new THREE.MeshBasicMaterial({
            color: 0x00f0ff,
            transparent: true,
            opacity: 0.45,
            blending: THREE.AdditiveBlending,
          })
        );
        extraMesh.position.z = 0.1;
        holoRig.add(extraMesh);
      } else if (idx === 3) {
        // Pulsing acoustic voice ripple ring around HooshAva holographic face
        extraMesh = new THREE.Mesh(
          new THREE.TorusGeometry(2.38, 0.006, 10, 96),
          new THREE.MeshBasicMaterial({
            color: 0x00f0ff,
            transparent: true,
            opacity: 0.35,
            blending: THREE.AdditiveBlending,
          })
        );
        holoRig.add(extraMesh);
      }

      // Clickable raycast zone for Floors -01..-04
      const hitMesh = new THREE.Mesh(floorHitGeo, invisibleHitMat);
      hitMesh.position.set(0, 0, -2.1);
      hitMesh.userData.floorIndex = idx;
      group.add(hitMesh);
      clickableMeshes.push(hitMesh);

      customAnim = (t, boost) => {
        mainRing.rotation.z = t * (0.24 + boost * 0.38);
        mainRing.rotation.x = Math.sin(t * 0.5 + idx) * 0.22;
        secRing.rotation.y = -t * 0.3;
        secRing.rotation.x = Math.cos(t * 0.4 + idx) * 0.24;
        ringMat.opacity = 0.26 + boost * 0.28;
        const s = 1 + boost * 0.06;
        holoRig.scale.setScalar(s);

        dronePivot.rotation.y = t * 0.55 + idx * 1.1;
        droneWire.rotation.y = -t * 1.1;
        droneGroup.position.y = Math.sin(t * 2.0 + idx) * 0.24;

        if (idx === 2 && extraMesh) {
          extraMesh.position.y = Math.sin(t * 1.25) * 1.65;
        } else if (idx === 3 && extraMesh) {
          const wave = 1 + Math.sin(t * 3.2) * 0.08;
          extraMesh.scale.setScalar(wave);
          extraMesh.rotation.z = -t * 0.28;
        }
      };
    } else if (idx === 5) {
      // Floor -05 Quantum Core: Concentric chrome + neon gyroscope rings in 3D foreground
      const g1 = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.04, 14, 72), matChrome);
      const g2 = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.018, 12, 72), matCyanNeon);
      const g3 = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.014, 12, 72), matVioletNeon);
      holoRig.position.set(0, 0, -1.5);
      holoRig.add(g1, g2, g3);

      customAnim = (t, _boost, energy) => {
        const spd = 1 + energy * 1.2;
        g1.rotation.x = t * 0.36 * spd;
        g1.rotation.y = t * 0.28 * spd;
        g2.rotation.y = -t * 0.48 * spd;
        g2.rotation.z = t * 0.22 * spd;
        g3.rotation.x = -t * 0.3 * spd;
        g3.rotation.z = -t * 0.42 * spd;
      };
    }

    // Obsidian & Neon Architectural Elevator Floor Divider Slab below each floor (except bottom)
    if (idx < FLOOR_SCENES.length - 1) {
      const dividerY = -FLOOR_SPACING * 0.5;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(19, 1.38, 2.2), matObsidian);
      slab.position.set(0, dividerY, -3.55);
      group.add(slab);

      // Luminous razor-thin electric cyan upper bevel + quantum violet lower bevel
      const topStrip = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.045, 0.08), matCyanNeon);
      topStrip.position.set(0, dividerY + 0.69, -2.42);
      const botStrip = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.045, 0.08), matVioletNeon);
      botStrip.position.set(0, dividerY - 0.69, -2.42);
      group.add(topStrip, botStrip);
    }

    floorObjects.push({
      index: idx,
      y,
      group,
      holoRig,
      glowSprite,
      boost: 0,
      customAnim,
    });
  });

  // =========================================================
  // Continuous Vertical Glass Elevator Rails Spanning All 6 Floors
  // =========================================================
  const totalHeight = FLOOR_SPACING * (FLOOR_SCENES.length + 0.5);
  const shaftCenterY = -FLOOR_SPACING * ((FLOOR_SCENES.length - 1) * 0.5);
  const railX = isMobile ? 2.85 : 5.65;

  [-railX, railX].forEach((rx, i) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, totalHeight, 0.24), matObsidian);
    pillar.position.set(rx, shaftCenterY, -2.2);
    scene.add(pillar);

    const neonCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, totalHeight, 0.04),
      i === 0 ? matCyanNeon : matVioletNeon
    );
    neonCore.position.set(rx + (i === 0 ? 0.08 : -0.08), shaftCenterY, -2.06);
    scene.add(neonCore);
  });

  // =========================================================
  // Rising Quantum Data Particles (Soft Glowing Orbs!)
  // =========================================================
  const pCount = isMobile ? 550 : 1350;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  const pCol = new Float32Array(pCount * 3);
  const pSpd = new Float32Array(pCount);

  const cCyan = new THREE.Color(0x00f0ff);
  const cViolet = new THREE.Color(0xa855f7);
  const cWhite = new THREE.Color(0xe0f2fe);

  const minY = -FLOOR_SPACING * (FLOOR_SCENES.length - 0.3);
  const maxY = 6.5;

  for (let i = 0; i < pCount; i++) {
    const i3 = i * 3;
    pPos[i3] = (Math.random() - 0.5) * (isMobile ? 9 : 16);
    pPos[i3 + 1] = minY + Math.random() * (maxY - minY);
    pPos[i3 + 2] = -3.8 + Math.random() * 5.2;
    pSpd[i] = 0.65 + Math.random() * 2.1;

    const r = Math.random();
    const col = r > 0.55 ? cCyan : r > 0.2 ? cViolet : cWhite;
    pCol[i3] = col.r;
    pCol[i3 + 1] = col.g;
    pCol[i3 + 2] = col.b;
  }

  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));

  const pMat = new THREE.PointsMaterial({
    size: isMobile ? 0.14 : 0.11,
    map: particleTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const particleSystem = new THREE.Points(pGeo, pMat);
  scene.add(particleSystem);

  // =========================================================
  // Futuristic Harmonic Synth Pad & Spatial Glass Chime
  // =========================================================
  let audioCtx = null;
  let masterGain = null;
  let padFilter = null;
  let soundEnabled = false;

  function ensureAudio() {
    if (audioCtx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;

    audioCtx = new Ctx();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.0001;

    padFilter = audioCtx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 280;
    padFilter.Q.value = 1.6;

    // Ethereal futuristic D-minor9 sub-pad
    const freqs = [73.42, 146.83, 220.0];
    freqs.forEach((f, i) => {
      const osc = audioCtx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      const g = audioCtx.createGain();
      g.gain.value = i === 0 ? 0.35 : 0.12;
      osc.connect(g);
      g.connect(padFilter);
      osc.start();
    });

    padFilter.connect(masterGain);
    masterGain.connect(audioCtx.destination);
  }

  function setSoundEnabled(enabled) {
    soundEnabled = Boolean(enabled);
    if (soundEnabled) {
      ensureAudio();
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      if (masterGain && audioCtx) {
        masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
        masterGain.gain.setTargetAtTime(0.06, audioCtx.currentTime, 0.4);
      }
      playSpatialChime(0);
    } else if (masterGain && audioCtx) {
      masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
      masterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.25);
    }
  }

  function playSpatialChime(idx = 0) {
    if (!soundEnabled || !audioCtx) return;
    const notes = [440, 523.25, 587.33, 659.25, 783.99, 880];
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(notes[idx % notes.length], now);
    osc.frequency.exponentialRampToValueAtTime(notes[idx % notes.length] * 1.02, now + 0.32);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.038, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  // =========================================================
  // Interaction State (Pointer, Velocity, Raycaster, Scroll)
  // =========================================================
  let targetScroll = 0;
  let currentScroll = 0;
  let activeFloor = 0;
  let focusedFloor = -1;
  let hoveredFloor = -1;

  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, energy: 0 };
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2(-99, -99);

  function updatePointer(clientX, clientY) {
    const nx = (clientX / window.innerWidth) * 2 - 1;
    const ny = -(clientY / window.innerHeight) * 2 + 1;
    const dx = nx - pointer.targetX;
    const dy = ny - pointer.targetY;
    pointer.energy = Math.min(1.6, pointer.energy + Math.hypot(dx, dy) * 3.8);
    pointer.targetX = nx;
    pointer.targetY = ny;
    ndc.set(nx, ny);
  }

  function onPointerMove(e) {
    updatePointer(e.clientX, e.clientY);
  }

  function onCanvasClick(e) {
    updatePointer(e.clientX, e.clientY);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(clickableMeshes, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.floorIndex;
      focusedFloor = idx;
      playSpatialChime(idx);
      onSelectFloor(idx);
    }
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  canvas.addEventListener('click', onCanvasClick);

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  window.addEventListener('resize', onResize);

  // =========================================================
  // Render Loop
  // =========================================================
  let rafId = 0;
  let isPaused = false;
  let lastTime = performance.now();
  let elapsed = 0;
  let lastTelemetryPush = 0;

  function onVisibilityChange() {
    isPaused = document.hidden;
    if (!isPaused) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(animate);
    }
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  const lookTarget = new THREE.Vector3();
  const totalTravelY = FLOOR_SPACING * (FLOOR_SCENES.length - 1);

  function animate(now) {
    if (isPaused) return;
    rafId = requestAnimationFrame(animate);

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if (!reducedMotion) {
      elapsed += dt;
    }

    currentScroll += (targetScroll - currentScroll) * (reducedMotion ? 0.25 : 0.09);
    pointer.x += (pointer.targetX - pointer.x) * 0.07;
    pointer.y += (pointer.targetY - pointer.y) * 0.07;
    pointer.energy *= 0.93;

    const nearestFloor = Math.min(
      FLOOR_SCENES.length - 1,
      Math.max(0, Math.round(currentScroll * (FLOOR_SCENES.length - 1)))
    );
    if (nearestFloor !== activeFloor) {
      activeFloor = nearestFloor;
      playSpatialChime(activeFloor);
    }

    if (padFilter && soundEnabled && audioCtx) {
      padFilter.frequency.setTargetAtTime(240 + currentScroll * 420, audioCtx.currentTime, 0.22);
    }

    // Smooth Glass Elevator Camera Ride with Cinematic 3D Pointer Parallax
    const camY = -currentScroll * totalTravelY;
    const targetCamX = pointer.x * (isMobile ? 0.25 : 0.65);
    const targetCamY = camY + pointer.y * (isMobile ? 0.16 : 0.34);
    const targetCamZ = (isMobile ? 5.6 : 4.65) - Math.sin(currentScroll * Math.PI * 5) * 0.18;

    camera.position.x += (targetCamX - camera.position.x) * 0.09;
    camera.position.y += (targetCamY - camera.position.y) * 0.12;
    camera.position.z += (targetCamZ - camera.position.z) * 0.09;

    lookTarget.set(pointer.x * 0.18, camY + pointer.y * 0.12, -5.75);
    camera.lookAt(lookTarget);

    cyanLight.position.set(-3.2 + pointer.x * 1.4, camera.position.y + 1.0, 2.8);
    violetLight.position.set(3.2 - pointer.x * 1.4, camera.position.y - 0.8, 2.8);

    // Raycast hover detection on active robotics floors
    let nextHovered = -1;
    if (activeFloor >= 1 && activeFloor <= 4) {
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        nextHovered = hits[0].object.userData.floorIndex;
      }
    }
    if (nextHovered !== hoveredFloor) {
      hoveredFloor = nextHovered;
      canvas.style.cursor = hoveredFloor >= 1 && hoveredFloor <= 4 ? 'pointer' : 'default';
    }

    // Animate foreground holographic rigs & parallax depth
    for (let i = 0; i < floorObjects.length; i++) {
      const fl = floorObjects[i];
      const dist = Math.abs(fl.y - camera.position.y);
      if (dist > FLOOR_SPACING * 1.65) continue;

      const isActive = i === hoveredFloor || i === focusedFloor || i === activeFloor;
      fl.boost += ((isActive ? 1 : 0) - fl.boost) * 0.1;

      fl.holoRig.rotation.y = pointer.x * 0.22;
      fl.holoRig.rotation.x = -pointer.y * 0.14;
      fl.glowSprite.material.opacity = 0.35 + Math.sin(elapsed * 1.8 + i) * 0.1 + fl.boost * 0.16;

      fl.customAnim(elapsed, fl.boost, pointer.energy);
    }

    // Animate rising quantum data particles
    if (!reducedMotion) {
      const arr = pGeo.attributes.position.array;
      const mult = 1 + pointer.energy * 1.7;
      for (let i = 0; i < pCount; i++) {
        const i3 = i * 3;
        arr[i3 + 1] += dt * pSpd[i] * mult;
        if (arr[i3 + 1] > maxY) {
          arr[i3 + 1] = minY;
        }
      }
      pGeo.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);

    if (now - lastTelemetryPush > 80) {
      lastTelemetryPush = now;
      onTelemetry({
        scroll: currentScroll,
        floorIndex: activeFloor,
      });
    }
  }

  rafId = requestAnimationFrame(animate);

  return {
    setScrollProgress(p) {
      targetScroll = Math.max(0, Math.min(1, p));
    },
    focusFloor(idx) {
      focusedFloor = idx;
      if (idx >= 0) {
        playSpatialChime(idx);
      }
    },
    setSoundEnabled,
    dispose() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('click', onCanvasClick);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.dispose();
    },
  };
}
