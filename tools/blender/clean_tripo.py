"""
Tripo3D 건물 모델 다듬기 (Blender 4.2+ / 5.x)
===========================================
찰흙처럼 울퉁불퉁한 표면과 노이즈 낀 텍스처를, 애니메이션 풍에 맞는
매끈한 표면 + 깨끗한 색면 + 은은한 그림자(AO)로 바꿉니다.

하는 일 (3D 스캔/AI 모델 정리할 때 쓰는 리토폴로지 + 굽기 방식)
  1) 새 표면 만들기: 복셀 리메시로 구멍·찢어진 면 없는 닫힌 표면을 새로 만듦
  2) 표면 다듬기: 부피를 지키는 라플라시안 스무딩 → 찰흙 같은 울퉁불퉁함 제거
  3) 폴리곤 정리: 목표 면 수로 줄이기, 부드러운 음영 + 가중 법선
  4) UV 새로 펴기 → 원본 텍스처 색을 새 표면에 굽기(selected-to-active)
  5) 텍스처 정리: 점 노이즈 제거(중앙값 필터) → 색 수를 줄여 깨끗한 색면(포스터화)
  6) 앰비언트 오클루전(AO) 굽기: 틈·안쪽에 은은한 그림자를 텍스처에 넣어 입체감
  7) 깨끗한 재질: 거칠기 0.55, 금속성 0 (노이즈 낀 거칠기/법선 맵 대신 값 하나)
  8) 게임이 읽는 형태(메시 1개 · 재질 1개 · 기본색 텍스처 1장, JPEG)로 GLB 내보내기

사용법 (둘 중 편한 것)
  blender -b -P tools/blender/clean_tripo.py -- 입력.glb 출력.glb [옵션]
  python  tools/blender/clean_tripo.py 입력.glb 출력.glb [옵션]      # pip install bpy 환경

옵션
  --voxel V         리메시 칸 크기 = 모델 크기 × V (기본 0.0045, 작을수록 세밀하지만 울퉁불퉁함도 남음)
  --smooth N        스무딩 반복 횟수 (기본 6, 클수록 매끈, 너무 크면 작은 장식이 뭉개짐)
  --smooth-factor F 한 번에 다듬는 세기 (기본 0.5)
  --faces N         최종 삼각형 수 (기본 30000)
  --colors K        텍스처 색 수 (기본 18, 작을수록 만화 같음)
  --ao S            AO 세기 0~1 (기본 0.55, 0이면 굽지 않음)
  --ao-samples N    AO 굽기 샘플 (기본 48)
  --roughness R     재질 거칠기 (기본 0.55)
  --tex N           텍스처 크기 (기본 1024)
  --blend 파일.blend  다듬은 결과를 .blend로도 저장 (Blender에서 더 손볼 때)

폴더 전체 처리: tools/blender/clean_all.sh 참고
"""
import sys, os, math, argparse, time
import bpy, bmesh
import numpy as np


# ───────────────────────── 인자 ─────────────────────────
def parse_args():
    argv = sys.argv
    argv = argv[argv.index('--') + 1:] if '--' in argv else argv[1:]
    p = argparse.ArgumentParser(description='Tripo GLB 다듬기')
    p.add_argument('src'); p.add_argument('dst')
    p.add_argument('--voxel', type=float, default=0.0045)
    p.add_argument('--smooth', type=int, default=6)
    p.add_argument('--smooth-factor', type=float, default=0.5)
    p.add_argument('--faces', type=int, default=30000)
    p.add_argument('--colors', type=int, default=18)
    p.add_argument('--ao', type=float, default=0.55)
    p.add_argument('--ao-samples', type=int, default=48)
    p.add_argument('--roughness', type=float, default=0.55)
    p.add_argument('--tex', type=int, default=1024)
    p.add_argument('--blend', default=None)
    return p.parse_args(argv)


def log(*a):
    print('[clean_tripo]', *a, flush=True)


# ───────────────────────── 불러오기 ─────────────────────────
def import_glb(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(path))
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if not meshes:
        raise SystemExit('메시가 없습니다: ' + path)
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    # 부모(빈 노드) 떼고 변환 적용
    if obj.parent:
        mw = obj.matrix_world.copy(); obj.parent = None; obj.matrix_world = mw
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in list(bpy.context.scene.objects):
        if o is not obj:
            bpy.data.objects.remove(o, do_unlink=True)
    return obj


def base_color_image(obj):
    """원래 재질에서 기본색 텍스처 이미지를 찾음"""
    for slot in obj.material_slots:
        m = slot.material
        if not m or not m.use_nodes:
            continue
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                for l in n.outputs['Color'].links:
                    if l.to_socket.name == 'Base Color':
                        return n.image
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                return n.image
    return None


# ───────────────────────── 1) 새 표면 (리메시) ─────────────────────────
def apply_mod(obj, mod):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def remesh_copy(src, voxel_rel):
    """원본을 복사해 복셀 리메시: 구멍 · 겹친 면 · 뒤집힌 면이 없는 닫힌 표면"""
    size = max(src.dimensions)
    me = src.data.copy()
    obj = bpy.data.objects.new('clean', me)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.clear()
    m = obj.modifiers.new('vox', 'REMESH')
    m.mode = 'VOXEL'; m.voxel_size = size * voxel_rel; m.adaptivity = 0.0
    m.use_smooth_shade = True
    apply_mod(obj, m)
    # 아주 작은 조각(떠다니는 부스러기) 지우기
    bm = bmesh.new(); bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table(); bm.faces.index_update()
    seen, islands = set(), []
    for f in bm.faces:
        if f.index in seen:
            continue
        stack, isl = [f], []
        seen.add(f.index)
        while stack:
            g = stack.pop(); isl.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen:
                        seen.add(h.index); stack.append(h)
        islands.append(isl)
    biggest = max(len(i) for i in islands)
    crumbs = [f for i in islands if len(i) < biggest * 0.004 for f in i]
    if crumbs:
        bmesh.ops.delete(bm, geom=crumbs, context='FACES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(obj.data); bm.free(); obj.data.update()
    log(f'리메시: 칸 {size * voxel_rel:.4f}, 면 {len(obj.data.polygons)} (조각 {len(islands)}개 중 부스러기 면 {len(crumbs)} 삭제)')
    return obj, size


# ───────────────────────── 2·3) 다듬기 ─────────────────────────
def smooth_surface(obj, iters, factor):
    if iters <= 0:
        return
    # 라플라시안 스무딩: 울퉁불퉁한 고주파 노이즈만 줄이고 부피는 유지
    m = obj.modifiers.new('lap', 'LAPLACIANSMOOTH')
    m.iterations = iters
    m.lambda_factor = factor
    m.lambda_border = 0.0
    m.use_volume_preserve = True
    m.use_normalized = True
    apply_mod(obj, m)
    log(f'표면 다듬기: 라플라시안 {iters}회 (세기 {factor})')


def tidy_polys(obj, faces):
    n0 = len(obj.data.polygons) * 2  # 리메시 결과는 사각형 → 삼각형 2개
    if faces < n0:
        m = obj.modifiers.new('dec', 'DECIMATE')
        m.ratio = faces / n0; m.use_collapse_triangulate = True
        apply_mod(obj, m)
    m = obj.modifiers.new('tri', 'TRIANGULATE')
    apply_mod(obj, m)
    for p in obj.data.polygons:
        p.use_smooth = True
    # 가중 법선: 넓은 면은 평평하게, 둥근 곳은 부드럽게 (만화풍 음영이 깔끔해짐)
    m = obj.modifiers.new('wn', 'WEIGHTED_NORMAL')
    m.weight = 50; m.keep_sharp = False; m.mode = 'FACE_AREA'
    apply_mod(obj, m)
    log(f'폴리곤 정리: 삼각형 {len(obj.data.polygons)}개')


def unwrap(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True); bpy.context.view_layer.objects.active = obj
    if not obj.data.uv_layers:
        obj.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, area_weight=0.0, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')


def setup_cycles(samples):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.render.bake.margin = 6
    return sc


def bake_color_from(src, dst, size, model_size):
    """원본(src)의 기본색을 새 표면(dst)의 UV로 굽기"""
    sc = setup_cycles(1)
    img = bpy.data.images.new('baked_color', size, size, alpha=False)
    tmp = bpy.data.materials.new('bake_target'); tmp.use_nodes = True
    node = tmp.node_tree.nodes.new('ShaderNodeTexImage'); node.image = img
    tmp.node_tree.nodes.active = node
    dst.data.materials.clear(); dst.data.materials.append(tmp)
    bpy.ops.object.select_all(action='DESELECT')
    src.select_set(True); dst.select_set(True); bpy.context.view_layer.objects.active = dst
    b = sc.render.bake
    b.use_selected_to_active = True
    b.cage_extrusion = model_size * 0.02
    b.max_ray_distance = model_size * 0.06
    b.use_pass_direct = False; b.use_pass_indirect = False; b.use_pass_color = True
    t = time.time()
    bpy.ops.object.bake(type='DIFFUSE')
    b.use_selected_to_active = False
    log(f'원본 색 굽기: {size}px ({time.time() - t:.0f}초)')
    return img


# ───────────────────────── 4) 텍스처 정리 ─────────────────────────
def img_to_np(img):
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)


def np_to_img(arr, name):
    h, w = arr.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    rgba = np.ones((h, w, 4), np.float32); rgba[..., :3] = arr[..., :3]
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    img.pack()   # 만든 이미지를 바로 묶어 둠 (안 하면 내보낼 때 빈 이미지로 다시 만들어질 수 있음)
    return img


def resize_np(a, n):
    """가장 가까운 이웃 리사이즈 (정사각 n×n)"""
    h, w = a.shape[:2]
    ys = (np.arange(n) * h / n).astype(int); xs = (np.arange(n) * w / n).astype(int)
    return a[ys][:, xs]


def median_filter(a, r=2):
    """채널별 (2r+1)² 중앙값 필터 — 점 노이즈 · 검은 반점 제거"""
    h, w, _ = a.shape
    p = np.pad(a, ((r, r), (r, r), (0, 0)), mode='edge')
    out = np.empty_like(a)
    for c in range(3):
        stack = np.stack([p[y:y + h, x:x + w, c] for y in range(2 * r + 1) for x in range(2 * r + 1)], 0)
        out[..., c] = np.median(stack, 0)
    return out


def kmeans_palette(px, k, iters=14, seed=1):
    rng = np.random.default_rng(seed)
    sample = px[rng.choice(len(px), min(len(px), 60000), replace=False)]
    # k-means++ 비슷하게 퍼진 초기값
    cent = [sample[rng.integers(len(sample))]]
    for _ in range(1, k):
        d = np.min(((sample[:, None] - np.array(cent)[None]) ** 2).sum(-1), 1)
        cent.append(sample[rng.choice(len(sample), p=d / d.sum())])
    cent = np.array(cent)
    for _ in range(iters):
        lab = np.argmin(((sample[:, None] - cent[None]) ** 2).sum(-1), 1)
        for i in range(k):
            sel = sample[lab == i]
            if len(sel):
                cent[i] = sel.mean(0)
    return cent


def mode_filter(lab, k, r=1):
    """라벨 다수결 필터: 색면 경계의 지글지글한 픽셀 정리"""
    h, w = lab.shape
    p = np.pad(lab, r, mode='edge')
    votes = np.zeros((k, h, w), np.int16)
    for y in range(2 * r + 1):
        for x in range(2 * r + 1):
            win = p[y:y + h, x:x + w]
            for i in range(k):
                votes[i] += (win == i)
    return np.argmax(votes, 0)


def clean_texture(img, k, size):
    a = img_to_np(img)[..., :3]
    if a.shape[0] != size or a.shape[1] != size:
        a = resize_np(a, size)
    # 이미지가 선형으로 읽혔으면 sRGB로 (색 군집은 보이는 색 기준이 자연스러움)
    srgb = img.colorspace_settings.name.lower().startswith('srgb')
    a = np.clip(a, 0, 1)
    a = median_filter(a, 2)
    # 아주 어두운 반점(구멍처럼 보이는 점)은 주변 밝은 색으로 메우기
    lum = a @ np.array([0.3, 0.59, 0.11], np.float32)
    dark = lum < 0.06
    if dark.any():
        big = median_filter(a, 4)
        a[dark] = big[dark]
    px = a.reshape(-1, 3)
    cent = kmeans_palette(px, k)
    lab = np.empty(len(px), np.int32)
    for s in range(0, len(px), 200000):  # 메모리 아끼며 배정
        lab[s:s + 200000] = np.argmin(((px[s:s + 200000, None] - cent[None]) ** 2).sum(-1), 1)
    lab = mode_filter(lab.reshape(a.shape[:2]), k, 1)
    # 색을 살짝 밝고 맑게 (애니메이션 풍 파스텔)
    hsv_boost = np.clip(cent * 1.04 + 0.015, 0, 1)
    out = hsv_boost[lab].astype(np.float32)
    log(f'  평균색 {out.reshape(-1, 3).mean(0).round(2)}')
    log(f'텍스처 정리: {size}px, 색 {k}개로 포스터화 (어두운 반점 {int(dark.sum())}px 메움)')
    new = np_to_img(out, 'clean_base')
    new.colorspace_settings.name = img.colorspace_settings.name if srgb else 'sRGB'
    return new


# ───────────────────────── 5) AO 굽기 ─────────────────────────
def bake_ao(obj, size, samples):
    sc = setup_cycles(samples)
    # 땅에서 올라오는 그림자도 조금 생기게 바닥판 하나 깔기
    bpy.ops.mesh.primitive_plane_add(size=max(obj.dimensions) * 4, location=(0, 0, min((obj.matrix_world @ v.co).z for v in obj.data.vertices)))
    ground = bpy.context.active_object
    ao_img = bpy.data.images.new('ao', size, size, alpha=False, float_buffer=False)
    ao_img.colorspace_settings.name = 'Non-Color'
    mat = obj.active_material
    nt = mat.node_tree
    node = nt.nodes.new('ShaderNodeTexImage'); node.image = ao_img
    nt.nodes.active = node
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True); bpy.context.view_layer.objects.active = obj
    t = time.time()
    bpy.ops.object.bake(type='AO')
    log(f'AO 굽기: {size}px, 샘플 {samples} ({time.time() - t:.0f}초)')
    nt.nodes.remove(node)
    bpy.data.objects.remove(ground, do_unlink=True)
    return img_to_np(ao_img)[..., 0]


def blur(a, r):
    """가벼운 상자 블러 (AO를 부드럽게)"""
    k = 2 * r + 1
    p = np.pad(a, r, mode='edge')
    c = np.cumsum(np.cumsum(p, 0), 1)
    c = np.pad(c, ((1, 0), (1, 0)))
    return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)


# ───────────────────────── 6) 재질 ─────────────────────────
def make_clean_material(obj, base_img, roughness):
    mat = bpy.data.materials.new('clean_toon_pbr')
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = base_img
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = 0.0
    for name in ('Specular IOR Level', 'Specular'):
        if name in bsdf.inputs:
            bsdf.inputs[name].default_value = 0.35
            break
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    return mat


# ───────────────────────── 7) 내보내기 ─────────────────────────
def export_glb(obj, path):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True); bpy.context.view_layer.objects.active = obj
    kw = dict(filepath=os.path.abspath(path), export_format='GLB', use_selection=True,
              export_yup=True, export_apply=True, export_texcoords=True, export_normals=True,
              export_materials='EXPORT', export_image_format='JPEG', export_jpeg_quality=88,
              export_animations=False, export_skins=False, export_morph=False, export_cameras=False,
              export_lights=False, export_extras=False)
    props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    for opt in ('export_tangents', 'export_attributes', 'export_vertex_color'):
        if opt in props:
            kw[opt] = False if opt != 'export_vertex_color' else 'NONE'
    kw = {k: v for k, v in kw.items() if k in props}
    bpy.ops.export_scene.gltf(**kw)


def main():
    a = parse_args()
    t0 = time.time()
    src = import_glb(a.src)
    src_img = base_color_image(src)
    obj, size = remesh_copy(src, a.voxel)
    smooth_surface(obj, a.smooth, a.smooth_factor)
    tidy_polys(obj, a.faces)
    unwrap(obj)
    if src_img is None:
        log('기본색 텍스처가 없어 흰색 재질로 만듭니다')
        clean = np_to_img(np.ones((a.tex, a.tex, 3), np.float32) * 0.9, 'clean_base')
    else:
        baked = bake_color_from(src, obj, a.tex, size)
        clean = clean_texture(baked, a.colors, a.tex)
    bpy.data.objects.remove(src, do_unlink=True)
    make_clean_material(obj, clean, a.roughness)
    if a.ao > 0:
        ao = bake_ao(obj, a.tex, a.ao_samples)
        ao = blur(ao, 2)
        ao = np.clip((ao - 0.15) / 0.85, 0, 1)            # 대부분 밝게, 틈만 어둡게
        shade = (1 - a.ao) + a.ao * ao
        warm = np.stack([shade, shade * 0.97 + 0.03 * shade ** 2, shade * 0.93 + 0.07 * shade ** 2], -1)  # 그림자를 살짝 따뜻하게
        base = img_to_np(clean)[..., :3] * warm
        final = np_to_img(np.clip(base, 0, 1), 'clean_base_ao')
        obj.active_material.node_tree.nodes['Image Texture'].image = final
    export_glb(obj, a.dst)
    if a.blend:  # 내보낸 다음에 저장 (먼저 저장하면 이미지가 파일 기준으로 다시 연결돼 내보내기가 깨짐)
        for img in list(bpy.data.images):
            if img.users == 0:
                bpy.data.images.remove(img)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend))
    sz = os.path.getsize(a.dst) // 1024
    log(f'완료: {a.dst} ({len(obj.data.polygons)}면, {sz}KB, {time.time() - t0:.0f}초)')


if __name__ == '__main__':
    main()
