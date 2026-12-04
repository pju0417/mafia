// ══════════════════════════════════════════════════════════════
//  밤 행동 연출: 감염 연기, 스캔 링, 치료 반짝이, 방패 팝
// ══════════════════════════════════════════════════════════════
import * as THREE from 'three';

function dotTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  x.fillStyle = g; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function emojiTexture(ch) {
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const x = c.getContext('2d'); x.font = '72px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 48, 54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const TEX = {
  smoke: dotTexture('rgba(140,230,90,1)', 'rgba(60,140,40,0)'),
  spark: dotTexture('rgba(255,255,220,1)', 'rgba(255,210,63,0)'),
  heart: emojiTexture('💖'),
  plus: emojiTexture('➕'),
  eye: emojiTexture('👁️'),
  germ: emojiTexture('🦠'),
};

export function createFx(scene) {
  const parts = [];
  const rings = [];
  function sprite(tex, pos, size) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    s.position.copy(pos); s.scale.setScalar(size); scene.add(s); return s;
  }
  function burst(kind, pos, n = 20) {
    for (let i = 0; i < n; i++) {
      const p = pos.clone().add(new THREE.Vector3((Math.random() - .5) * 1.6, Math.random() * 1.5, (Math.random() - .5) * 1.6));
      let tex = TEX.spark, size = .5, vel = new THREE.Vector3((Math.random() - .5) * 1.5, 1 + Math.random() * 2, (Math.random() - .5) * 1.5), life = 1.4;
      if (kind === 'smoke') { tex = i % 5 === 0 ? TEX.germ : TEX.smoke; size = i % 5 === 0 ? .7 : .6 + Math.random() * .6; vel.multiplyScalar(.6); life = 2; }
      if (kind === 'heal') { tex = i % 3 === 0 ? TEX.heart : (i % 3 === 1 ? TEX.plus : TEX.spark); size = .6; }
      if (kind === 'guard') { tex = TEX.spark; size = .45; vel.set(Math.cos(i) * 2.5, Math.random() * 2, Math.sin(i) * 2.5); }
      if (kind === 'scan') { tex = i % 4 === 0 ? TEX.eye : TEX.spark; size = .5; }
      parts.push({ s: sprite(tex, p, size), vel, life, max: life, size });
    }
    if (kind === 'scan' || kind === 'guard' || kind === 'block') {
      const color = kind === 'scan' ? 0x7ef0ff : kind === 'guard' ? 0x4cc9f0 : 0xff4d6d;
      for (let k = 0; k < 3; k++) {
        const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 40), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
        m.rotation.x = -Math.PI / 2; m.position.copy(pos).setY(0.1 + k * 0.6); scene.add(m);
        rings.push({ m, life: 1.2 + k * 0.25, max: 1.2 + k * 0.25 });
      }
    }
  }
  function update(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt;
      if (p.life <= 0) { scene.remove(p.s); p.s.material.dispose(); parts.splice(i, 1); continue; }
      p.s.position.addScaledVector(p.vel, dt); p.vel.multiplyScalar(0.97);
      const k = p.life / p.max; p.s.material.opacity = Math.min(1, k * 2); p.s.scale.setScalar(p.size * (1.4 - k * 0.4));
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.life -= dt;
      if (r.life <= 0) { scene.remove(r.m); r.m.material.dispose(); rings.splice(i, 1); continue; }
      const k = 1 - r.life / r.max; r.m.scale.setScalar(1 + k * 4); r.m.material.opacity = 1 - k;
    }
  }
  return { burst, update };
}
