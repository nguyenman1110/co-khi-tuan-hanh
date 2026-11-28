// Cảnh 3D dùng chung (ánh sáng, nền, camera) + khung xem tương tác.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildGate, setGateColor, disposeGroup } from './gate-builder.js';

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function makeRenderer(opts = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, ...opts });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  return renderer;
}

function floorTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
  grad.addColorStop(0, 'rgba(236,241,247,0.97)');
  grad.addColorStop(0.6, 'rgba(206,217,230,0.75)');
  grad.addColorStop(1, 'rgba(180,194,212,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Dựng cảnh (không gắn với canvas nào) để khung xem và ảnh xem trước cùng dùng.
export function createStage(renderer) {
  const scene = new THREE.Scene();

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.95;
  pmrem.dispose();

  const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  sun.position.set(4, 7, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const cam = sun.shadow.camera;
  cam.left = -9;
  cam.right = 9;
  cam.top = 9;
  cam.bottom = -9;
  cam.near = 0.5;
  cam.far = 30;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x4a4a55, 0.55));

  const floorMat = new THREE.MeshBasicMaterial({ map: floorTexture(), transparent: true, depthWrite: false });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(7.5, 64), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -1;
  const shadowCatcher = new THREE.Mesh(
    new THREE.CircleGeometry(12, 48),
    new THREE.ShadowMaterial({ opacity: 0.38 }),
  );
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.receiveShadow = true;
  scene.add(floor, shadowCatcher);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  let current = null;

  function clear() {
    if (current) {
      scene.remove(current);
      disposeGroup(current);
      current = null;
    }
  }

  // Đặt mô hình vào cảnh và tính vị trí camera vừa khung.
  function setGroup(group, aspect, azimuthDeg = 28, elevationDeg = 11) {
    clear();
    current = group;
    scene.add(group);
    const y = group.userData.groundY || 0;
    floor.position.y = y - 0.003;
    shadowCatcher.position.y = y - 0.001;

    const box = group.userData.fitBox ? group.userData.fitBox.clone() : new THREE.Box3().setFromObject(group);
    floor.visible = shadowCatcher.visible = !group.userData.hideFloor;
    if (group.userData.fit) {
      box.min.x = group.userData.fit.minX; // phần nhìn chính (mô hình có đoạn dài phụ như tường nhận cánh lùa)
      box.max.x = group.userData.fit.maxX;
    }
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const target = new THREE.Vector3(center.x, center.y - size.y * 0.04, 0);

    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const fitH = size.y / 2 / Math.tan(vfov / 2);
    const fitW = size.x / 2 / Math.tan(hfov / 2);
    const dist = Math.max(fitH, fitW) * 1.22 + size.z * 0.5 + 0.6;

    const az = THREE.MathUtils.degToRad(azimuthDeg);
    const el = THREE.MathUtils.degToRad(elevationDeg);
    const position = new THREE.Vector3(
      target.x + dist * Math.sin(az) * Math.cos(el),
      target.y + dist * Math.sin(el),
      target.z + dist * Math.cos(az) * Math.cos(el),
    );
    camera.position.copy(position);
    camera.lookAt(target);
    return { target, position, dist };
  }

  function getGroup() {
    return current;
  }

  function dispose() {
    clear();
    envTarget.dispose();
    floorMat.map.dispose();
    floorMat.dispose();
    floor.geometry.dispose();
    shadowCatcher.geometry.dispose();
    shadowCatcher.material.dispose();
    sun.shadow.map?.dispose();
  }

  return { scene, camera, setGroup, getGroup, clear, dispose };
}

// Khung xem tương tác: xoay, phóng to, đổi màu.
// options.zoom = false: tắt zoom bằng cuộn chuột (dùng ở trang chủ để không chặn cuộn trang).
export function createViewer(container, options = {}) {
  const renderer = makeRenderer();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;';
  container.appendChild(canvas);

  const stage = createStage(renderer);
  const controls = new OrbitControls(stage.camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.enableZoom = options.zoom !== false;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.autoRotateSpeed = 1.1;

  let wantAutoRotate = true;
  let resumeTimer = 0;
  controls.autoRotate = true;
  controls.addEventListener('start', () => {
    clearTimeout(resumeTimer);
    controls.autoRotate = false;
  });
  controls.addEventListener('end', () => {
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
      controls.autoRotate = wantAutoRotate;
    }, 2500);
  });

  function resize() {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setSize(w, h, false);
    stage.camera.aspect = w / h;
    stage.camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(stage.scene, stage.camera);
  });

  return {
    camera: stage.camera,
    controls,
    show(params, colorHex, opts = {}) {
      const keep = opts.keepCamera ? { p: stage.camera.position.clone(), t: controls.target.clone() } : null;
      const { group } = buildGate(params, colorHex, { scene: opts.scene });
      const aspect = Math.max(0.1, container.clientWidth / Math.max(1, container.clientHeight));
      const f = stage.setGroup(group, aspect);
      controls.target.copy(f.target);
      controls.minDistance = f.dist * 0.45;
      controls.maxDistance = f.dist * (group.userData.wide ? 3.2 : 1.8);
      if (keep) {
        stage.camera.position.copy(keep.p);
        controls.target.copy(keep.t);
      }
      controls.update();
    },
    setColor(hex) {
      setGateColor(stage.getGroup(), hex);
    },
    getGroup() {
      return stage.getGroup();
    },
    setAutoRotate(on) {
      wantAutoRotate = on;
      clearTimeout(resumeTimer);
      controls.autoRotate = on;
    },
    isAutoRotate() {
      return wantAutoRotate;
    },
    dispose() {
      clearTimeout(resumeTimer);
      ro.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      stage.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
