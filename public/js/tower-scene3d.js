import * as THREE from '../vendor/three.module.js';

export const FLOOR_SCENES = [
  { file: './assets/studio/cover-01-telegram.webp' },
  { file: './assets/studio/cover-01-telegram.webp' },
  { file: './assets/studio/cover-02-automation.webp' },
  { file: './assets/studio/cover-03-voice.webp' },
  { file: './assets/studio/cover-04-studio.webp' },
  { file: './assets/studio/cover-03-voice.webp' },
];

/**
 * HooshYar AI — Clean Studio 3D Sculptural Backdrop (Light & Dark Mode)
 * Renders understated, ultra-clean floating ceramic, frosted glass, and velvety lavender
 * 3D geometric accents positioned around the outer studio periphery so all typography
 * stays crystal clear while the page carries authentic tactile 3D depth on scroll & hover.
 */
export function createHooshYar3DScene(canvas, callbacks = {}) {
  const { onTelemetry = () => {}, onFallback = () => {} } = callbacks;

  const isMobile = window.matchMedia('(max-width: 820px)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer = null;
  try {
    if (!canvas) throw new Error('Canvas missing');
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobile,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    console.warn('WebGL unavailable; clean studio CSS backdrop active.', err);
    onFallback();
    return createFallbackController(onTelemetry);
  }

  let webglLost = false;
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      webglLost = true;
      onFallback();
    },
    false
  );

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    isMobile ? 48 : 38,
    window.innerWidth / window.innerHeight,
    0.1,
    80
  );
  camera.position.set(0, 0, isMobile ? 11.5 : 10.5);

  // Soft Studio Three-Point Lighting (dynamically shifts for Light & Dark themes)
  const ambientLight = new THREE.AmbientLight(0xffffff, 1.35);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(6, 9, 8);
  scene.add(keyLight);

  const lavenderRim = new THREE.PointLight(0x8a77d4, 14, 34, 1.5);
  lavenderRim.position.set(-7, 3, 6);
  scene.add(lavenderRim);

  const coolFill = new THREE.PointLight(0xd8d0f7, 9, 30, 1.5);
  coolFill.position.set(7, -4, 5);
  scene.add(coolFill);

  // Sculptural Studio Materials (tactile ceramic, velvety lavender, brushed graphite)
  const matLavender = new THREE.MeshPhysicalMaterial({
    color: 0x8977cf,
    roughness: 0.28,
    metalness: 0.08,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
    transparent: true,
    opacity: 0.68,
  });

  const matCeramic = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.2,
    metalness: 0.04,
    clearcoat: 0.75,
    clearcoatRoughness: 0.16,
    transparent: true,
    opacity: 0.72,
  });

  const matGlass = new THREE.MeshPhysicalMaterial({
    color: 0xc8bdf2,
    roughness: 0.12,
    metalness: 0.05,
    transmission: 0.5,
    thickness: 0.6,
    transparent: true,
    opacity: 0.52,
  });

  const matRing = new THREE.MeshStandardMaterial({
    color: 0x7b67c4,
    roughness: 0.3,
    metalness: 0.25,
    transparent: true,
    opacity: 0.34,
  });

  // Curated Minimal Peripheral 3D Sculptures (strictly at edges so center copy stays 100% uncluttered!)
  const items = [];
  const specs = isMobile
    ? [
        { type: 'torus', pos: [-3.4, 3.8, -3.5], scale: 0.65, mat: matLavender, rot: [0.6, 0.3, 0] },
        { type: 'sphere', pos: [3.5, 1.4, -4.2], scale: 0.72, mat: matGlass, rot: [0, 0, 0] },
        { type: 'capsule', pos: [-3.2, -3.5, -3.8], scale: 0.6, mat: matCeramic, rot: [0.4, 0.5, 0.8] },
        { type: 'ring', pos: [3.2, -7.2, -4.0], scale: 0.9, mat: matRing, rot: [0.8, -0.3, 0] },
        { type: 'sphere', pos: [-3.3, -11.5, -4.0], scale: 0.68, mat: matLavender, rot: [0, 0, 0] },
      ]
    : [
        { type: 'torus', pos: [-6.6, 2.7, -2.5], scale: 0.86, mat: matLavender, rot: [0.65, 0.4, 0.2] },
        { type: 'sphere', pos: [6.8, 2.2, -3.2], scale: 0.95, mat: matGlass, rot: [0, 0, 0] },
        { type: 'ring', pos: [6.4, -1.8, -2.8], scale: 1.15, mat: matRing, rot: [0.9, -0.35, 0.2] },
        { type: 'capsule', pos: [-6.8, -3.6, -2.6], scale: 0.78, mat: matCeramic, rot: [0.5, 0.4, 0.9] },
        { type: 'torus', pos: [6.6, -6.9, -2.4], scale: 0.82, mat: matLavender, rot: [-0.5, 0.6, 0.3] },
        { type: 'sphere', pos: [-6.4, -9.8, -3.0], scale: 0.92, mat: matGlass, rot: [0, 0, 0] },
        { type: 'ring', pos: [6.5, -12.6, -2.6], scale: 1.25, mat: matRing, rot: [0.7, 0.4, -0.2] },
        { type: 'capsule', pos: [-6.5, -15.2, -2.8], scale: 0.8, mat: matCeramic, rot: [0.3, -0.5, 0.7] },
      ];

  specs.forEach((s, i) => {
    let geo;
    if (s.type === 'torus') geo = new THREE.TorusGeometry(0.92, 0.28, 24, 56);
    else if (s.type === 'ring') geo = new THREE.TorusGeometry(1.35, 0.035, 16, 72);
    else if (s.type === 'capsule') geo = new THREE.CapsuleGeometry(0.42, 0.9, 14, 24);
    else geo = new THREE.SphereGeometry(0.88, 36, 36);

    const mesh = new THREE.Mesh(geo, s.mat);
    mesh.position.set(...s.pos);
    mesh.scale.setScalar(s.scale);
    mesh.rotation.set(...s.rot);
    scene.add(mesh);

    items.push({
      mesh,
      baseY: s.pos[1],
      baseX: s.pos[0],
      speed: 0.22 + (i % 4) * 0.07,
      phase: i * 1.15,
    });
  });

  function setTheme(theme) {
    const isDark = theme === 'dark';
    if (isDark) {
      ambientLight.intensity = 0.85;
      keyLight.intensity = 1.15;
      lavenderRim.color.setHex(0xa28ff0);
      lavenderRim.intensity = 18;
      matLavender.color.setHex(0x9a88e8);
      matLavender.opacity = 0.5;
      matCeramic.color.setHex(0x282541);
      matCeramic.opacity = 0.65;
      matGlass.color.setHex(0x7c6bc4);
      matGlass.opacity = 0.36;
      matRing.color.setHex(0xa897ee);
      matRing.opacity = 0.3;
    } else {
      ambientLight.intensity = 1.45;
      keyLight.intensity = 1.55;
      lavenderRim.color.setHex(0x8a77d4);
      lavenderRim.intensity = 12;
      matLavender.color.setHex(0x8977cf);
      matLavender.opacity = 0.55;
      matCeramic.color.setHex(0xffffff);
      matCeramic.opacity = 0.68;
      matGlass.color.setHex(0xd4cbf6);
      matGlass.opacity = 0.44;
      matRing.color.setHex(0x7b67c4);
      matRing.opacity = 0.28;
    }
  }

  setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

  let targetScroll = 0;
  let currentScroll = 0;
  let activeFloor = 0;
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };

  function onPointerMove(e) {
    if (reducedMotion) return;
    pointer.targetX = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.targetY = -(e.clientY / window.innerHeight) * 2 + 1;
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  function onResize() {
    if (webglLost) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  window.addEventListener('resize', onResize);

  let rafId = 0;
  let isPaused = false;
  let lastTime = performance.now();
  let elapsed = 0;
  let lastTelemetryPush = 0;

  function onVisibilityChange() {
    isPaused = document.hidden;
    if (!isPaused && !webglLost) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(animate);
    }
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  const totalTravelY = 14.5;

  function animate(now) {
    if (isPaused || webglLost) return;
    rafId = requestAnimationFrame(animate);

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if (!reducedMotion) elapsed += dt;

    currentScroll += (targetScroll - currentScroll) * (reducedMotion ? 0.35 : 0.09);
    pointer.x += (pointer.targetX - pointer.x) * 0.06;
    pointer.y += (pointer.targetY - pointer.y) * 0.06;

    const camY = -currentScroll * totalTravelY;
    const parallax = reducedMotion ? 0 : isMobile ? 0.12 : 0.45;
    camera.position.x += (pointer.x * parallax - camera.position.x) * 0.07;
    camera.position.y += (camY + pointer.y * (parallax * 0.6) - camera.position.y) * 0.1;
    camera.lookAt(0, camY, -2);

    lavenderRim.position.y = camera.position.y + 3;
    coolFill.position.y = camera.position.y - 3;

    if (!reducedMotion) {
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        it.mesh.position.y = it.baseY + Math.sin(elapsed * it.speed * 2 + it.phase) * 0.28;
        it.mesh.rotation.x += dt * it.speed * 0.4;
        it.mesh.rotation.y += dt * it.speed * 0.55;
      }
    }

    renderer.render(scene, camera);

    if (now - lastTelemetryPush > 90) {
      lastTelemetryPush = now;
      const nearestFloor = Math.min(5, Math.max(0, Math.round(currentScroll * 5)));
      activeFloor = nearestFloor;
      onTelemetry({ scroll: currentScroll, floorIndex: activeFloor });
    }
  }

  rafId = requestAnimationFrame(animate);

  return {
    setScrollProgress(p) {
      targetScroll = Math.max(0, Math.min(1, p));
    },
    focusFloor() {},
    setDirection() {},
    setTheme,
    dispose() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.dispose();
    },
  };
}

function createFallbackController(onTelemetry) {
  return {
    setScrollProgress(p) {
      const clamped = Math.max(0, Math.min(1, p));
      const floorIndex = Math.min(5, Math.max(0, Math.round(clamped * 5)));
      onTelemetry({ scroll: clamped, floorIndex });
    },
    focusFloor() {},
    setDirection() {},
    setTheme() {},
    dispose() {},
  };
}
