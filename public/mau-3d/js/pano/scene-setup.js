// Cảnh ngoài trời dùng chung (trời, sương, ánh sáng, bóng đổ) cho trang chi tiết và hero trang chủ.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#86afd2');
  g.addColorStop(0.55, '#c9dce8');
  g.addColorStop(1, '#e8eef0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeRenderer({ pixelRatioMax = 2, preserveDrawingBuffer = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioMax));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  return renderer;
}

// shadowSize: 2048 (máy bàn) hoặc 1024 (hero trên điện thoại)
export function createWorldScene(renderer, { shadowSize = 2048 } = {}) {
  const scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.fog = new THREE.Fog('#e3ebee', 38, 95);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x8d8f86, 1.6));

  const sun = new THREE.DirectionalLight(0xfff1db, 3.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.01;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 80;
  scene.add(sun, sun.target);
  const SUN_DIR = new THREE.Vector3(-0.45, 0.78, 0.6).normalize();

  const sc = sun.shadow.camera;
  let lastHalf = 0;
  // Vùng bóng đổ bám theo điểm đang nhìn: zoom sát vẫn nét, nhìn xa vẫn đủ phủ.
  function followShadow(camera, target, maxHalf = 22) {
    const d = camera.position.distanceTo(target);
    const half = THREE.MathUtils.clamp(d * 0.75, 0.9, maxHalf);
    if (Math.abs(half - lastHalf) > 0.02) {
      sc.left = -half;
      sc.right = half;
      sc.top = half;
      sc.bottom = -half;
      sc.updateProjectionMatrix();
      lastHalf = half;
    }
    sun.target.position.copy(target);
    sun.position.copy(target).addScaledVector(SUN_DIR, 35);
  }

  return { scene, sun, followShadow };
}

// Bộ đếm thời gian giữa các khung hình (thay THREE.Clock đã bị đánh dấu lỗi thời).
export function makeTimer() {
  let last = performance.now();
  return {
    delta() {
      const now = performance.now();
      const d = (now - last) / 1000;
      last = now;
      return d;
    },
  };
}
