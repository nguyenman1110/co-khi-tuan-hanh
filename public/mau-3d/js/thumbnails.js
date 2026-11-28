// Dựng ảnh xem trước cho tất cả mẫu bằng MỘT renderer dùng chung,
// tránh mở hàng chục khung WebGL cùng lúc.
import * as THREE from 'three';
import { createStage } from './viewer.js';
import { buildGate } from './gate-builder.js';
import { getColor } from '../data/models.js';

export async function renderThumbnails(models, onThumb, w = 640, h = 420) {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const stage = createStage(renderer);
  const out = new Map();
  for (const m of models) {
    const { group } = buildGate(m.params, getColor(m.mauMacDinh).hex);
    stage.setGroup(group, w / h, 30, 10);
    renderer.render(stage.scene, stage.camera);
    const url = canvas.toDataURL('image/png');
    out.set(m.id, url);
    if (onThumb) onThumb(m.id, url);
    await new Promise((r) => setTimeout(r, 0)); // nhường luồng cho giao diện
  }
  stage.dispose();
  renderer.dispose();
  return out;
}
