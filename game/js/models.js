// ══════════════════════════════════════════════════════════════
//  Tripo3D로 만든 기관 건물 모델 (assets/models/*.glb)
//  - 외부 라이브러리 없이 읽는 아주 작은 GLB 읽개 (위치·법선·UV·기본색 텍스처 1장)
//  - 불러오기 전/실패하면 원래 만든 상자 건물이 그대로 보임
// ══════════════════════════════════════════════════════════════
import * as THREE from 'three';

const BASE = new URL('../assets/models/', import.meta.url);
const cache = new Map();

const TYPES = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

async function parseGLB(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('GLB 아님');
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
  const binStart = 20 + jsonLen + 8;
  const view = i => {
    const bv = json.bufferViews[i];
    return { off: binStart + (bv.byteOffset || 0), len: bv.byteLength };
  };
  const accessor = i => {
    const a = json.accessors[i], v = view(a.bufferView), T = TYPES[a.componentType];
    const n = a.count * SIZES[a.type];
    return new THREE.BufferAttribute(new T(buf.slice(v.off + (a.byteOffset || 0), v.off + (a.byteOffset || 0) + n * T.BYTES_PER_ELEMENT)), SIZES[a.type]);
  };
  const prim = json.meshes[0].primitives[0];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', accessor(prim.attributes.POSITION));
  if (prim.attributes.NORMAL !== undefined) geo.setAttribute('normal', accessor(prim.attributes.NORMAL));
  else geo.computeVertexNormals();
  if (prim.attributes.TEXCOORD_0 !== undefined) geo.setAttribute('uv', accessor(prim.attributes.TEXCOORD_0));
  if (prim.indices !== undefined) geo.setIndex(accessor(prim.indices));

  let map = null;
  const mat = json.materials?.[prim.material ?? 0];
  const texRef = mat?.pbrMetallicRoughness?.baseColorTexture;
  if (texRef) {
    const img = json.images[json.textures[texRef.index].source], v = view(img.bufferView);
    const bmp = await createImageBitmap(new Blob([new Uint8Array(buf, v.off, v.len)], { type: img.mimeType }));
    map = new THREE.Texture(bmp);
    map.flipY = false; map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4; map.needsUpdate = true;
  }
  return { geo, map };
}

/** GLB 하나 불러오기 (같은 파일은 한 번만) */
export function loadModel(name) {
  if (!cache.has(name)) {
    cache.set(name, fetch(new URL(name + '.glb', BASE))
      .then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.arrayBuffer(); })
      .then(parseGLB));
  }
  return cache.get(name);
}

/**
 * 모델을 메시로 만들어 group에 넣기.
 * size: 가로(바닥 너비 중 큰 쪽) 크기. 바닥이 y=0에 닿고 가운데가 원점.
 * toonMat(map) 으로 만화 재질을 받아서 마을 다른 건물과 같은 느낌으로 맞춤.
 */
export async function placeModel(group, name, size, toonMat) {
  const { geo, map } = await loadModel(name);
  const mesh = new THREE.Mesh(geo, toonMat(map));
  geo.computeBoundingBox();
  const b = geo.boundingBox, w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z), k = size / w;
  mesh.scale.setScalar(k);
  mesh.position.set(-(b.min.x + b.max.x) / 2 * k, -b.min.y * k, -(b.min.z + b.max.z) / 2 * k);
  group.add(mesh);
  return { mesh, height: (b.max.y - b.min.y) * k };
}
