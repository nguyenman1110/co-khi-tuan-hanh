// Hero trang chủ: cổng hoa sen trong cảnh biệt thự, lắc nhẹ góc nhìn, có nút mở / đóng cổng.
// Tạm dừng vẽ khi hero ra khỏi màn hình để tiết kiệm pin điện thoại.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeRenderer, createWorldScene, makeTimer } from './pano/scene-setup.js';
import { buildPanoGate } from './pano/pano-gate.js';
import { buildVilla } from './pano/villa-scene.js';
import { getModel, getColor } from '../data/models.js';

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export function createHeroVilla(container, { modelId = 'phoi-sen-4-canh', onOpenChange } = {}) {
  const model = getModel(modelId);
  const small = window.matchMedia('(max-width: 640px)').matches;
  const renderer = makeRenderer({ pixelRatioMax: small ? 1.5 : 2 });
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;';
  container.appendChild(canvas);

  const { scene, followShadow } = createWorldScene(renderer, { shadowSize: small ? 1024 : 2048 });
  const hex = getColor(model.mauMacDinh).hex;
  const gate = buildPanoGate(model.params, hex);
  scene.add(gate.group);
  const villa = buildVilla({ gateW: gate.dims.w, pillarOuter: gate.dims.pillarOuter, colorHex: hex, fenceStyle: 'qua-tram-2', fenceH: 1.0, baseH: 0.5, wallH: 1.9 });
  scene.add(villa.group);
  gate.setOpening(0);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 250);
  const target = new THREE.Vector3(0, 1.55, 0);
  let dist = 9.5;
  const EL = 0.09;
  const AZ0 = 0.2;
  const place = (az) => {
    camera.position.set(
      target.x + dist * Math.sin(az) * Math.cos(EL),
      target.y + dist * Math.sin(EL),
      target.z + dist * Math.cos(az) * Math.cos(EL),
    );
    camera.lookAt(target);
  };

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enableZoom = false; // để cuộn trang không bị chặn
  controls.enablePan = false;
  controls.minAzimuthAngle = -1.0;
  controls.maxAzimuthAngle = 1.0;
  controls.minPolarAngle = Math.PI / 2 - 0.5;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  controls.target.copy(target);

  let swaying = true;
  controls.addEventListener('start', () => (swaying = false));

  function resize() {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // vừa khung: cổng + đoạn rào hai bên (rộng ~8,4 m, cao ~5 m)
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    dist = Math.max(2.6 / Math.tan(vfov / 2), 4.2 / Math.tan(hfov / 2));
    camera.updateProjectionMatrix();
    if (swaying) place(AZ0);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();
  place(AZ0);
  controls.update();

  // ---------- mở / đóng ----------
  let opening = 0;
  let destination = 0;
  function toggle() {
    destination = destination > 0.5 ? 0 : 1;
    if (onOpenChange) onOpenChange(destination > 0.5);
    return destination > 0.5;
  }

  // ---------- vòng lặp ----------
  const clock = makeTimer();
  let t = 0;
  function frame() {
    const dt = Math.min(clock.delta(), 0.05);
    t += dt;
    opening += (destination - opening) * (1 - Math.exp(-dt * 2.6));
    if (Math.abs(destination - opening) < 0.0005) opening = destination;
    gate.setOpening(opening);
    if (swaying) place(AZ0 + 0.3 * Math.sin(t * 0.32));
    controls.update();
    followShadow(camera, controls.target, 16);
    renderer.render(scene, camera);
  }
  let running = false;
  function setRunning(on) {
    if (on === running) return;
    running = on;
    if (on) {
      clock.delta();
      renderer.setAnimationLoop(frame);
    } else {
      renderer.setAnimationLoop(null);
    }
  }
  const io = new IntersectionObserver((es) => setRunning(es[0].isIntersecting), { threshold: 0.05 });
  io.observe(container);
  setRunning(true);

  return {
    toggle,
    isOpen: () => destination > 0.5,
    dispose() {
      setRunning(false);
      io.disconnect();
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
