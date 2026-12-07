"""Tripo GLB 경량화: 정점 군집화로 폴리곤 줄이기 + 기본색 텍스처만 남겨 1024px JPEG.
usage: python shrink_glb.py in.glb out.glb grid_cells tex_size
"""
import sys, json, struct, io
import numpy as np
from PIL import Image

src, dst, cells, texsz = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
b = open(src, 'rb').read()
jl = struct.unpack('<I', b[12:16])[0]
j = json.loads(b[20:20 + jl])
bin_off = 20 + jl + 8
BIN = b[bin_off:]

CT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    n = NC[a['type']]; dt = CT[a['componentType']]
    stride = bv.get('byteStride')
    if stride and stride != n * np.dtype(dt).itemsize:
        raw = np.frombuffer(BIN, np.uint8, a['count'] * stride, off).reshape(-1, stride)
        return raw[:, :n * np.dtype(dt).itemsize].copy().view(dt).reshape(-1, n)
    return np.frombuffer(BIN, dt, a['count'] * n, off).reshape(-1, n)

prim = j['meshes'][0]['primitives'][0]
P = acc(prim['attributes']['POSITION']).astype(np.float64)
N = acc(prim['attributes']['NORMAL']).astype(np.float64)
UV = acc(prim['attributes']['TEXCOORD_0']).astype(np.float64)
I = acc(prim['indices']).reshape(-1, 3).astype(np.int64)

# node transform (Tripo는 보통 없음) 무시하고 그대로
mn, mx = P.min(0), P.max(0)
cs = (mx - mn).max() / cells
uvcs = 1.0 / (cells * 1.5)
key = np.concatenate([np.floor((P - mn) / cs), np.floor(UV / uvcs)], 1).astype(np.int64)
uniq, inv = np.unique(key, axis=0, return_inverse=True)
inv = inv.ravel()
m = len(uniq)
cnt = np.bincount(inv, minlength=m)[:, None]
# 위치는 위치 칸 기준으로만 평균 (UV 이음새에서 틈이 생기지 않게)
_, pinv = np.unique(key[:, :3], axis=0, return_inverse=True); pinv = pinv.ravel()
pc = np.bincount(pinv)[:, None]
PP = np.zeros((pc.shape[0], 3)); np.add.at(PP, pinv, P); PP /= pc
P2 = np.zeros((m, 3)); P2[inv] = PP[pinv]
UV2 = np.zeros((m, 2)); np.add.at(UV2, inv, UV); UV2 /= cnt
N2 = np.zeros((m, 3)); np.add.at(N2, inv, N)
N2 /= np.linalg.norm(N2, axis=1, keepdims=True) + 1e-9
T = inv[I]
ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])
T = T[ok]
# 중복 삼각형 제거
T = np.unique(T, axis=0)
# 안 쓰는 정점 제거
used = np.unique(T)
remap = -np.ones(m, np.int64); remap[used] = np.arange(len(used))
P2, N2, UV2, T = P2[used], N2[used], UV2[used], remap[T]

# 텍스처: baseColor만
mat = j['materials'][0]
img_i = j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
im = j['images'][img_i]; bv = j['bufferViews'][im['bufferView']]
img = Image.open(io.BytesIO(BIN[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGB')
img = img.resize((texsz, texsz), Image.LANCZOS)
jb = io.BytesIO(); img.save(jb, 'JPEG', quality=82, optimize=True); jpg = jb.getvalue()

nv = len(P2)
idx_t, idx_ct = (np.uint16, 5123) if nv < 65536 else (np.uint32, 5125)
chunks = [P2.astype(np.float32).tobytes(), N2.astype(np.float32).tobytes(), UV2.astype(np.float32).tobytes(),
          T.astype(idx_t).tobytes(), jpg]
views, blob = [], b''
for c in chunks:
    while len(blob) % 4: blob += b'\0'
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(c)}); blob += c
while len(blob) % 4: blob += b'\0'
P32 = P2.astype(np.float32)
out = {
    'asset': {'version': '2.0', 'generator': 'shrink_glb.py'},
    'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
    'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}],
    'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 1}}],
    'textures': [{'source': 0, 'sampler': 0}], 'samplers': [{'magFilter': 9729, 'minFilter': 9987}],
    'images': [{'bufferView': 4, 'mimeType': 'image/jpeg'}],
    'accessors': [
        {'bufferView': 0, 'componentType': 5126, 'count': nv, 'type': 'VEC3', 'min': P32.min(0).tolist(), 'max': P32.max(0).tolist()},
        {'bufferView': 1, 'componentType': 5126, 'count': nv, 'type': 'VEC3'},
        {'bufferView': 2, 'componentType': 5126, 'count': nv, 'type': 'VEC2'},
        {'bufferView': 3, 'componentType': idx_ct, 'count': T.size, 'type': 'SCALAR'},
    ],
    'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
}
js = json.dumps(out, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob))
glb += struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob
open(dst, 'wb').write(glb)
print(f'{src}: tris {len(I)} -> {len(T)}, verts {len(P)} -> {nv}, {len(b)//1024}KB -> {len(glb)//1024}KB')
