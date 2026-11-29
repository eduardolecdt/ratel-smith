"""Ratel Smith — personagem do jogo (low-poly estilizado), gerado 100% por bpy.

Uso:
  Blender -b -P ratel.py -- <saida.blend> [pasta_render|""] [saida.glb]

- Escala: 1 unidade = 1 m, pés em z=0, altura ~1.7. Frente = -Y no Blender (= +Z no three.js).
- Cada peça é presa rigidamente a um osso (corpo, cauda e lenço têm peso misturado).
- Cores ficam no vértice (atributo "Cor"), com 3 materiais só: fosco, brilho e metal = 3 draw calls.
- Animações (Actions → clipes do glTF): parado, andar, correr, pular, cair, giro.
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix, Euler

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SAIDA = args[0] if args else os.path.abspath('ratel-smith.blend')
RENDER = args[1] if len(args) > 1 and args[1] else None
GLB = args[2] if len(args) > 2 and args[2] else None

bpy.ops.wm.read_factory_settings(use_empty=True)
cena = bpy.context.scene
cena.render.fps = 30
colecao = bpy.data.collections.new('Ratel')
cena.collection.children.link(colecao)

# ======================================================================
# materiais (3) + paleta de cores por vértice
# ======================================================================
def principled(m):
    nt = m.node_tree
    b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if b is None:
        nt.nodes.clear()
        b = nt.nodes.new('ShaderNodeBsdfPrincipled')
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(b.outputs[0], out.inputs[0])
    return b

def material_vc(nome, rough, metal=0.0, coat=0.0):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    b = principled(m)
    cor = m.node_tree.nodes.new('ShaderNodeVertexColor')
    cor.layer_name = 'Cor'
    m.node_tree.links.new(cor.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if coat:
        b.inputs['Coat Weight'].default_value = coat
    return m

MATS = [material_vc('Fosco', 0.78), material_vc('Brilho', 0.28, coat=0.4), material_vc('Metal', 0.32, metal=1.0)]
FOSCO, BRILHO, METAL = 0, 1, 2

CORES = {  # cor linear, material
    'pelo': ((0.018, 0.018, 0.022), FOSCO),
    'manto': ((0.62, 0.63, 0.66), FOSCO),
    'olho': ((0.85, 0.82, 0.75), BRILHO),
    'iris': ((0.85, 0.28, 0.03), BRILHO),
    'pupila': ((0.005, 0.005, 0.005), BRILHO),
    'nariz': ((0.03, 0.025, 0.03), BRILHO),
    'boca': ((0.35, 0.03, 0.04), FOSCO),
    'orelha': ((0.12, 0.05, 0.05), FOSCO),
    'dente': ((0.9, 0.88, 0.8), BRILHO),
    'garra': ((0.55, 0.55, 0.55), BRILHO),
    'lenco': ((0.02, 0.2, 0.2), FOSCO),
    'couro': ((0.16, 0.07, 0.03), FOSCO),
    'ouro': ((0.9, 0.55, 0.08), METAL),
}

# ======================================================================
# helpers de modelagem
# ======================================================================
def ss(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)

def novo_obj(nome, bm):
    me = bpy.data.meshes.new(nome)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(nome, me)
    colecao.objects.link(ob)
    return ob

def finalizar(ob, cores, peso, regra=None, suave=True):
    """Assa modificadores/curva em malha, aplica transform, pinta cor por vértice e cria os pesos dos ossos."""
    if ob.type != 'MESH' or len(ob.modifiers):
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        nome, mw = ob.name, ob.matrix_world.copy()
        bpy.data.objects.remove(ob)
        ob = bpy.data.objects.new(nome, me)
        colecao.objects.link(ob)
        ob.matrix_world = mw
    me = ob.data
    me.transform(ob.matrix_world)
    ob.matrix_world = Matrix.Identity(4)
    if isinstance(cores, str):
        cores = (cores,)
    attr = me.color_attributes.new('Cor', 'FLOAT_COLOR', 'CORNER')
    me.materials.clear()
    for m in MATS:
        me.materials.append(m)
    for p in me.polygons:
        k = cores[1] if (regra and len(cores) > 1 and regra(p.center, p.normal)) else cores[0]
        rgb, classe = CORES[k]
        for li in p.loop_indices:
            attr.data[li].color = (*rgb, 1.0)
        p.material_index = classe
        p.use_smooth = suave
    for v in me.vertices:
        pesos = peso(v.co) if callable(peso) else {peso: 1.0}
        for osso, w in pesos.items():
            if w <= 1e-4:
                continue
            vg = ob.vertex_groups.get(osso) or ob.vertex_groups.new(name=osso)
            vg.add([v.index], w, 'REPLACE')
    return ob

def cortar(bm, cortes):
    for co, no in cortes:
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector(co), plane_no=Vector(no).normalized())

def elipsoide(nome, centro, raios, cores, peso, rot=(0, 0, 0), seg=20, aneis=12, deformar=None, cortes=(), regra=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=aneis, radius=1)
    if deformar:
        for v in bm.verts:
            v.co = deformar(v.co)
    T = Matrix.Translation(centro) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*raios, 1))
    bmesh.ops.transform(bm, matrix=T, verts=bm.verts)
    cortar(bm, cortes)
    return finalizar(novo_obj(nome, bm), cores, peso, regra)

def membro(nome, a, b, raio, cores, peso, seg=14, aneis=10, cortes=(), regra=None):
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=aneis, radius=1)
    T = Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal((raio, raio, d.length / 2 + raio * 0.35, 1))
    bmesh.ops.transform(bm, matrix=T, verts=bm.verts)
    cortar(bm, cortes)
    return finalizar(novo_obj(nome, bm), cores, peso, regra)

def cone(nome, base, ponta, raio, cor, peso, seg=6):
    base, ponta = Vector(base), Vector(ponta)
    d = ponta - base
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=raio, radius2=0.0, depth=d.length)
    T = Matrix.Translation((base + ponta) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=T, verts=bm.verts)
    return finalizar(novo_obj(nome, bm), cor, peso, suave=False)

def cilindro(nome, centro, raio, altura, cor, peso, rot=(0, 0, 0), lados=16, escala=(1, 1, 1), tampa=True, espessura=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=tampa, segments=lados, radius1=raio, radius2=raio, depth=altura)
    T = Matrix.Translation(centro) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*escala, 1))
    bmesh.ops.transform(bm, matrix=T, verts=bm.verts)
    ob = novo_obj(nome, bm)
    if espessura:
        ob.modifiers.new('Espessura', 'SOLIDIFY').thickness = espessura
    return finalizar(ob, cor, peso, suave=not tampa or lados > 8)

def caixa(nome, centro, tamanho, rot_z, cor, peso, chanfro=0.012):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    T = Matrix.Translation(centro) @ Matrix.Rotation(rot_z, 4, 'Z') @ Matrix.Diagonal((*tamanho, 1))
    bmesh.ops.transform(bm, matrix=T, verts=bm.verts)
    ob = novo_obj(nome, bm)
    bv = ob.modifiers.new('Chanfro', 'BEVEL')
    bv.width, bv.segments = chanfro, 2
    return finalizar(ob, cor, peso, suave=False)

def curva(nome, pontos, cor, peso, bevel=0.0, extrude=0.0, espessura=0.0, torcao=0.0, bezier=True):
    cu = bpy.data.curves.new(nome, 'CURVE')
    cu.dimensions = '3D'
    cu.resolution_u = 6
    cu.bevel_depth = bevel
    cu.bevel_resolution = 2
    cu.extrude = extrude
    if bezier:
        sp = cu.splines.new('BEZIER')
        sp.bezier_points.add(len(pontos) - 1)
        for i, p in enumerate(pontos):
            bp = sp.bezier_points[i]
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = 'AUTO'
            bp.tilt = torcao * i
    else:
        sp = cu.splines.new('POLY')
        sp.points.add(len(pontos) - 1)
        for i, p in enumerate(pontos):
            sp.points[i].co = (*p, 1)
    ob = bpy.data.objects.new(nome, cu)
    colecao.objects.link(ob)
    if espessura:
        ob.modifiers.new('Espessura', 'SOLIDIFY').thickness = espessura
    return finalizar(ob, cor, peso)

def sup_y(c, r, x, z):
    """y da superfície frontal de uma elipsoide (frente = -Y)."""
    k = 1 - ((x - c[0]) / r[0]) ** 2 - ((z - c[2]) / r[2]) ** 2
    return c[1] - r[1] * math.sqrt(max(k, 0))

def acima(ponto, normal):
    p, n = Vector(ponto), Vector(normal)
    return lambda c, _n: (c - p).dot(n) > 0

# ======================================================================
# pesos (nome do osso → peso)
# ======================================================================
peso_corpo = lambda co: {'peito': ss(0.62, 0.98, co.z), 'quadril': 1 - ss(0.62, 0.98, co.z)}
def peso_cauda(co):
    t1, t2 = ss(0.26, 0.38, co.y), ss(0.48, 0.66, co.y)
    return {'quadril': 1 - t1, 'cauda1': t1 * (1 - t2), 'cauda2': t1 * t2}
def peso_fita(co):
    a, b = ss(0.14, 0.32, -co.x), ss(0.42, 0.64, -co.x)
    return {'peito': 1 - a, 'lenco1': a * (1 - b), 'lenco2': a * b}

# ======================================================================
# modelo
# ======================================================================
# --- corpo (manto prateado nas costas com borda reta: cortes por plano) ---
CORPO_C, CORPO_R = Vector((0, 0.02, 0.76)), (0.36, 0.30, 0.43)
def pera(co):
    f = 1 + 0.12 * max(-co.z, 0)
    return Vector((co.x * f, co.y * f - 0.05 * max(-co.z, 0) * (co.y < 0), co.z))
mantoA, mantoB = acima((0, 0.10, 0), (-0.25, 1, 0)), acima((0, 0.10, 0), (0.25, 1, 0))
ombro_z, ombro_y = acima((0, 0, 1.05), (0, 0, 1)), acima((0, -0.12, 0), (0, 1, 0))
elipsoide('Corpo', CORPO_C, CORPO_R, ('pelo', 'manto'), peso_corpo, seg=36, aneis=24, deformar=pera,
          cortes=[((0, 0.10, 0), (-0.25, 1, 0)), ((0, 0.10, 0), (0.25, 1, 0)), ((0, 0, 0.62), (0, 0, 1)),
                  ((0, 0, 1.05), (0, 0, 1)), ((0, -0.12, 0), (0, 1, 0))],
          regra=lambda c, n: (mantoA(c, n) and mantoB(c, n) and c.z > 0.62) or (ombro_z(c, n) and ombro_y(c, n)))

# --- cabeça ---
CAB_C, CAB_R = Vector((0, -0.03, 1.39)), (0.30, 0.28, 0.27)
def bochecha(co):
    f = 1 + 0.08 * max(-co.z, 0)
    return Vector((co.x * f, co.y, co.z * (0.95 if co.z > 0 else 1)))
CAPA = ((0, -0.24, 1.50), (0, 0.75, 1))
elipsoide('Cabeça', CAB_C, CAB_R, ('pelo', 'manto'), 'cabeca', seg=40, aneis=28, deformar=bochecha,
          cortes=[CAPA], regra=acima(*CAPA))

FOC_C, FOC_R = Vector((0, -0.29, 1.31)), (0.155, 0.19, 0.115)
elipsoide('Focinho', FOC_C, FOC_R, 'pelo', 'cabeca', seg=20, aneis=12)
elipsoide('Nariz', (0, -0.475, 1.355), (0.075, 0.05, 0.055), 'nariz', 'cabeca', seg=14, aneis=8)

for lado in (-1, 1):
    s = 'D' if lado < 0 else 'E'  # -X é a direita do personagem (ele olha pra -Y)
    elipsoide(f'Orelha.{s}', (lado * 0.27, 0.03, 1.50), (0.07, 0.035, 0.065), 'pelo', 'cabeca', rot=(0, lado * 0.4, 0), seg=12, aneis=8)
    elipsoide(f'Orelha.{s}.dentro', (lado * 0.272, 0.0, 1.50), (0.045, 0.02, 0.042), 'orelha', 'cabeca', rot=(0, lado * 0.4, 0), seg=10, aneis=6)
    ex, ez = lado * 0.115, 1.44
    ey = sup_y(CAB_C, CAB_R, ex, ez)
    elipsoide(f'Olho.{s}', (ex, ey + 0.025, ez), (0.058, 0.05, 0.05), 'olho', 'cabeca', seg=14, aneis=10)
    elipsoide(f'Íris.{s}', (ex - lado * 0.006, ey - 0.018, ez - 0.004), (0.036, 0.012, 0.036), 'iris', 'cabeca', seg=14, aneis=8)
    elipsoide(f'Pupila.{s}', (ex - lado * 0.008, ey - 0.027, ez - 0.004), (0.016, 0.006, 0.02), 'pupila', 'cabeca', seg=10, aneis=6)
    elipsoide(f'Pálpebra.{s}', (ex, ey, ez + 0.035), (0.075, 0.045, 0.03), 'pelo', 'cabeca', rot=(0.25, 0, -lado * 0.38), seg=14, aneis=8)
    mx = lado * 0.055
    my = sup_y(FOC_C, FOC_R, mx, 1.255) + 0.006
    cone(f'Presa.{s}', (mx, my, 1.262), (mx, my - 0.004, 1.225), 0.014, 'dente', 'cabeca', seg=5)

boca = []
for i in range(7):
    t = i / 6
    x = -0.105 + 0.21 * t
    z = 1.262 - 0.02 * math.sin(math.pi * t) + 0.018 * t
    boca.append((x, sup_y(FOC_C, FOC_R, x, z) - 0.003, z))
curva('Boca', boca, 'boca', 'cabeca', bevel=0.011, bezier=False)

# --- lenço ---
bpy.ops.mesh.primitive_torus_add(major_segments=28, minor_segments=10, major_radius=0.24, minor_radius=0.05,
                                 location=(0, 0.0, 1.10), rotation=(-0.22, 0, 0))
gola = bpy.context.active_object
gola.name = 'Lenço'
gola.scale = (1.2, 1.12, 1.0)
for c in gola.users_collection:
    c.objects.unlink(gola)
colecao.objects.link(gola)
finalizar(gola, 'lenco', 'peito')
elipsoide('Lenço.frente', (0.02, -0.28, 0.99), (0.16, 0.045, 0.12), 'lenco', 'peito', rot=(0.25, 0, 0),
          deformar=lambda co: Vector((co.x * (0.35 + 0.65 * (co.z + 1) / 2), co.y, co.z)), seg=16, aneis=10)
curva('Lenço.ponta1', [(-0.14, 0.18, 1.14), (-0.42, 0.42, 1.10), (-0.70, 0.55, 1.18), (-0.95, 0.62, 1.10)], 'lenco', peso_fita, extrude=0.06, espessura=0.012, torcao=0.5)
curva('Lenço.ponta2', [(-0.13, 0.20, 1.10), (-0.38, 0.45, 1.00), (-0.62, 0.62, 0.98), (-0.85, 0.75, 0.90)], 'lenco', peso_fita, extrude=0.05, espessura=0.012, torcao=-0.4)

# --- braços ---
OMBRO, COTOVELO, PULSO, MAO = (0.30, 0.0, 1.03), (0.42, -0.02, 0.84), (0.45, -0.09, 0.67), (0.46, -0.13, 0.55)
lx = lambda p, lado: (lado * p[0], p[1], p[2])
for lado in (-1, 1):
    s = 'D' if lado < 0 else 'E'
    membro(f'Braço.{s}', lx(OMBRO, lado), lx(COTOVELO, lado), 0.105, 'pelo', f'braco.{s}')
    membro(f'Antebraço.{s}', lx(COTOVELO, lado), lx(PULSO, lado), 0.09, 'pelo', f'antebraco.{s}')
    cilindro(f'Luva.punho.{s}', (lado * 0.445, -0.08, 0.68), 0.098, 0.09, 'couro', f'antebraco.{s}', rot=(0.35, lado * 0.15, 0))
    elipsoide(f'Luva.{s}', (lado * 0.46, -0.12, 0.59), (0.085, 0.075, 0.085), 'couro', f'mao.{s}', seg=16, aneis=10)
    for i in range(4):
        dx = lado * (0.46 + (i - 1.5) * 0.032)
        cone(f'Garra.mão.{s}.{i}', (dx, -0.17, 0.545), (dx + lado * 0.005, -0.24, 0.48), 0.014, 'garra', f'mao.{s}')

# --- cinto ---
cilindro('Cinto', (0, 0.02, 0.60), 1.0, 0.085, 'couro', 'quadril', lados=36, escala=(0.372, 0.322, 1), tampa=False, espessura=0.02)
cilindro('Fivela', (0.03, -0.31, 0.60), 0.068, 0.03, 'ouro', 'quadril', rot=(math.pi / 2, 0, 0), lados=6)
for ang in (-62, -32, 38, 66):
    a = math.radians(ang)
    caixa(f'Bolsinha.{ang}', (0.385 * math.sin(a), 0.02 - 0.335 * math.cos(a), 0.585), (0.085, 0.045, 0.085), a, 'couro', 'quadril')

# --- pernas ---
for lado in (-1, 1):
    s = 'D' if lado < 0 else 'E'
    elipsoide(f'Coxa.{s}', (lado * 0.19, 0.0, 0.36), (0.15, 0.16, 0.21), 'pelo', f'coxa.{s}', seg=18, aneis=12)
    elipsoide(f'Pé.{s}', (lado * 0.20, -0.09, 0.075), (0.11, 0.18, 0.075), 'pelo', f'pe.{s}', seg=18, aneis=10)
    for i in range(4):
        dx = lado * 0.20 + (i - 1.5) * 0.045
        cone(f'Garra.pé.{s}.{i}', (dx, -0.24, 0.05), (dx * 1.02, -0.32, 0.015), 0.016, 'garra', f'pe.{s}')

# --- cauda (branca em cima, preta embaixo, ponta branca) ---
LINHA = ((0, 0.28, 0.44), (0, -0.74, 1))
PONTA = ((0, 0.80, 0), (0, 1, 0))
membro('Cauda', (0, 0.28, 0.46), (0, 0.82, 0.86), 0.125, ('pelo', 'manto'), peso_cauda, seg=20, aneis=16,
       cortes=[LINHA, PONTA], regra=lambda c, n: acima(*LINHA)(c, n) or acima(*PONTA)(c, n))

# ======================================================================
# junta tudo numa malha só
# ======================================================================
malhas = [o for o in colecao.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in malhas:
    o.select_set(True)
bpy.context.view_layer.objects.active = malhas[0]
bpy.ops.object.join()
ratel = bpy.context.active_object
ratel.name = 'Ratel'
ratel.data.name = 'Ratel'

# ======================================================================
# esqueleto
# ======================================================================
OSSOS = [  # nome, cabeça, cauda, pai
    ('quadril', (0, 0, 0.52), (0, 0, 0.80), None),
    ('peito', (0, 0, 0.80), (0, 0, 1.08), 'quadril'),
    ('cabeca', (0, 0, 1.10), (0, 0, 1.55), 'peito'),
    ('cauda1', (0, 0.26, 0.47), (0, 0.55, 0.66), 'quadril'),
    ('cauda2', (0, 0.55, 0.66), (0, 0.86, 0.88), 'cauda1'),
    ('lenco1', (-0.15, 0.18, 1.13), (-0.50, 0.45, 1.08), 'peito'),
    ('lenco2', (-0.50, 0.45, 1.08), (-0.95, 0.66, 1.05), 'lenco1'),
]
for lado in (-1, 1):
    s = 'D' if lado < 0 else 'E'
    OSSOS += [
        (f'braco.{s}', lx(OMBRO, lado), lx(COTOVELO, lado), 'peito'),
        (f'antebraco.{s}', lx(COTOVELO, lado), lx(PULSO, lado), f'braco.{s}'),
        (f'mao.{s}', lx(PULSO, lado), lx(MAO, lado), f'antebraco.{s}'),
        (f'coxa.{s}', (lado * 0.19, 0, 0.52), (lado * 0.20, -0.04, 0.14), 'quadril'),
        (f'pe.{s}', (lado * 0.20, -0.04, 0.14), (lado * 0.20, -0.26, 0.06), f'coxa.{s}'),
    ]

arm_d = bpy.data.armatures.new('Esqueleto')
arm = bpy.data.objects.new('Esqueleto', arm_d)
colecao.objects.link(arm)
arm_d.display_type = 'STICK'
arm.show_in_front = True
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active = arm
arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for nome, h, t, pai in OSSOS:
    b = arm_d.edit_bones.new(nome)
    b.head, b.tail, b.roll = h, t, 0
    if pai:
        b.parent = arm_d.edit_bones[pai]
bpy.ops.object.mode_set(mode='OBJECT')

ratel.parent = arm
mod = ratel.modifiers.new('Esqueleto', 'ARMATURE')
mod.object = arm

# ======================================================================
# animações — rotações em graus nos eixos do personagem (X = direita, Y = trás, Z = cima)
#   braço/perna pra baixo: X negativo = pra frente, positivo = pra trás
#   ossos pra cima (peito/cabeça): X positivo = inclina pra frente
#   abrir braço/perna: Y positivo no lado D (-X), negativo no lado E (+X)
# ======================================================================
arm.animation_data_create()
REST = {b.name: b.matrix_local.to_3x3() for b in arm_d.bones}

def local(nome, graus):
    Mr = REST[nome]
    R = Euler([math.radians(g) for g in graus], 'XYZ').to_matrix()
    return (Mr.transposed() @ R @ Mr).to_quaternion()

def chave(frame, rots, desloc=(0, 0, 0)):
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = local(pb.name, rots.get(pb.name, (0, 0, 0)))
        pb.keyframe_insert('rotation_quaternion', frame=frame, group=pb.name)
        pb.location = REST[pb.name].transposed() @ Vector(desloc) if pb.name == 'quadril' else Vector()
        pb.keyframe_insert('location', frame=frame, group=pb.name)

ACOES = {}
def acao(nome, frames, passo, pose_em):
    act = bpy.data.actions.new(nome)
    act.use_fake_user = True
    arm.animation_data.action = act
    for f in list(range(0, frames, passo)) + [frames]:
        rots, desloc = pose_em(f / frames)
        chave(f, rots, desloc)
    act.use_frame_range = True
    act.frame_start, act.frame_end = 0, frames
    ACOES[nome] = act

def ciclo_passada(amp_perna, amp_braco, bob, inclina, dobra, cauda, fita):
    def pose(t):
        a = 2 * math.pi * t
        c, s2 = math.cos(a), math.sin(a)
        return {
            'coxa.D': (-amp_perna * c, 0, 0), 'coxa.E': (amp_perna * c, 0, 0),
            'pe.D': (-0.3 * amp_perna * max(s2, 0), 0, 0), 'pe.E': (-0.3 * amp_perna * max(-s2, 0), 0, 0),
            'braco.D': (amp_braco * c, 8, 0), 'braco.E': (-amp_braco * c, -8, 0),
            'antebraco.D': (-dobra, 0, 0), 'antebraco.E': (-dobra, 0, 0),
            'quadril': (0, 0, 6 * c), 'peito': (inclina, 0, -9 * c),
            'cabeca': (-inclina * 0.7, 0, 4 * c),
            'cauda1': (cauda, 0, 10 * s2), 'cauda2': (0, 0, 16 * math.sin(a - 0.9)),
            'lenco1': (0, fita * 0.5 * math.sin(2 * a), fita * math.sin(2 * a)),
            'lenco2': (0, fita * 0.6 * math.sin(2 * a - 1.2), fita * 1.4 * math.sin(2 * a - 1.2)),
        }, (0, 0, bob * abs(math.sin(a)))
    return pose

def pose_parado(t):
    a = 2 * math.pi * t
    s1 = math.sin(a)
    return {
        'quadril': (0, 0, 0), 'peito': (-2 * s1, 0, 0), 'cabeca': (2 * s1, 0, 7 * math.sin(a + 0.6)),
        'braco.D': (0, 7 + 2 * s1, 0), 'braco.E': (0, -7 - 2 * s1, 0),
        'antebraco.D': (-15, 0, 0), 'antebraco.E': (-15, 0, 0),
        'cauda1': (5, 0, 12 * s1), 'cauda2': (0, 0, 18 * math.sin(a - 0.9)),
        'lenco1': (0, 4 * s1, 6 * math.sin(2 * a)), 'lenco2': (0, 0, 10 * math.sin(2 * a - 1)),
    }, (0, 0, -0.012 * (1 - math.cos(a)) / 2)

def pose_pular(t):
    k = ss(0, 0.5, t)  # sai do impulso e encolhe
    return {
        'coxa.D': (-20 - 35 * k, 0, 0), 'coxa.E': (-20 - 5 * k, 0, 0),
        'pe.D': (10 + 20 * k, 0, 0), 'pe.E': (10 + 15 * k, 0, 0),
        'braco.D': (-30, 40 + 105 * k, 0), 'braco.E': (-30, -40 - 105 * k, 0),  # braços em V pra cima
        'antebraco.D': (-10, 0, 0), 'antebraco.E': (-10, 0, 0),
        'peito': (-6 * k, 0, 0), 'cabeca': (-8 * k, 0, 0),
        'cauda1': (-25 * k, 0, 0), 'cauda2': (-10 * k, 0, 0),
        'lenco1': (0, 0, -20 * k), 'lenco2': (0, 0, -25 * k),
    }, (0, 0, 0)

def pose_cair(t):
    a = 2 * math.pi * t
    s1 = math.sin(a)
    return {
        'coxa.D': (-15 + 15 * s1, 0, 0), 'coxa.E': (-15 - 15 * s1, 0, 0),
        'pe.D': (20, 0, 0), 'pe.E': (20, 0, 0),
        'braco.D': (-20, 110 + 12 * s1, 0), 'braco.E': (-20, -110 - 12 * s1, 0),
        'antebraco.D': (-30 + 15 * s1, 0, 0), 'antebraco.E': (-30 - 15 * s1, 0, 0),
        'peito': (-4, 0, 0), 'cabeca': (-10, 0, 0),
        'cauda1': (30 + 5 * s1, 0, 0), 'cauda2': (10, 0, 8 * s1),
        'lenco1': (0, 10, 20 * math.sin(2 * a)), 'lenco2': (0, 12, 28 * math.sin(2 * a - 1)),
    }, (0, 0, 0)

def pose_giro(t):
    a = 2 * math.pi * t
    s1 = math.sin(a)
    return {
        'braco.D': (0, 85 + 4 * s1, 0), 'braco.E': (0, -85 - 4 * s1, 0),
        'antebraco.D': (0, 0, 0), 'antebraco.E': (0, 0, 0),
        'coxa.D': (0, 12, 0), 'coxa.E': (0, -12, 0),
        'peito': (8, 0, 0), 'cabeca': (-6, 0, 0),
        'cauda1': (35, 0, 0), 'cauda2': (15, 0, 0),
        'lenco1': (0, 15, -30), 'lenco2': (0, 15, -35),
    }, (0, 0, 0.05)

acao('parado', 60, 6, pose_parado)
acao('andar', 24, 3, ciclo_passada(amp_perna=28, amp_braco=24, bob=0.035, inclina=4, dobra=25, cauda=0, fita=10))
acao('correr', 16, 2, ciclo_passada(amp_perna=45, amp_braco=50, bob=0.06, inclina=13, dobra=70, cauda=15, fita=18))
acao('pular', 12, 2, pose_pular)
acao('cair', 20, 4, pose_cair)
acao('giro', 10, 2, pose_giro)
arm.animation_data.action = ACOES['parado']

tris = sum(len(p.vertices) - 2 for p in ratel.data.polygons)
print(f'[ratel] triangulos={tris} ossos={len(arm_d.bones)} acoes={list(ACOES)}')

# ======================================================================
# cena de visualização (só o personagem)
# ======================================================================
mundo = bpy.data.worlds.new('Fundo')
mundo.use_nodes = True
bg = next((n for n in mundo.node_tree.nodes if n.type == 'BACKGROUND'), None)
if bg is None:
    bg = mundo.node_tree.nodes.new('ShaderNodeBackground')
    out = mundo.node_tree.nodes.new('ShaderNodeOutputWorld')
    mundo.node_tree.links.new(bg.outputs[0], out.inputs[0])
bg.inputs['Color'].default_value = (0.32, 0.33, 0.36, 1)
bg.inputs['Strength'].default_value = 0.6
cena.world = mundo

def luz(nome, pos, energia, tam=1.0, cor=(1, 1, 1), alvo=(0, 0, 0.9)):
    d = bpy.data.lights.new(nome, 'AREA')
    d.energy, d.color, d.size = energia, cor, tam
    o = bpy.data.objects.new(nome, d)
    cena.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()

luz('Principal', (2.2, -2.8, 3.0), 650, 2.0)
luz('Preenchimento', (-3.0, -2.0, 1.6), 220, 3.0, (0.75, 0.85, 1.0))
luz('Recorte', (0.5, 3.0, 2.6), 500, 1.5, (0.6, 1.0, 0.95))

cam_d = bpy.data.cameras.new('Câmera')
cam_d.lens = 85
cam = bpy.data.objects.new('Câmera', cam_d)
cena.collection.objects.link(cam)
cena.camera = cam

def mirar(pos, alvo=(0, 0, 0.92)):
    cam.location = pos
    cam.rotation_euler = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()

mirar((2.4, -5.2, 1.6))
for motor in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
    try:
        cena.render.engine = motor
        break
    except TypeError:
        pass
cena.render.resolution_x, cena.render.resolution_y = 900, 1100
cena.view_settings.view_transform = 'AgX'
cena.view_settings.look = 'AgX - Punchy'
cena.frame_start, cena.frame_end = 0, 60

os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=SAIDA)

if RENDER:
    os.makedirs(RENDER, exist_ok=True)
    cena.render.resolution_x, cena.render.resolution_y = 450, 560
    quadros = {'parado': [0, 30], 'andar': [0, 6, 12], 'correr': [0, 4, 8], 'pular': [12], 'cair': [5], 'giro': [0]}
    for nome, fs in quadros.items():
        arm.animation_data.action = ACOES[nome]
        for f in fs:
            cena.frame_set(f)
            cena.render.filepath = os.path.join(RENDER, f'{nome}-{f:02d}.png')
            bpy.ops.render.render(write_still=True)
    mirar((0, -5.6, 1.2))
    arm.animation_data.action = ACOES['parado']
    cena.frame_set(0)
    cena.render.filepath = os.path.join(RENDER, 'frente.png')
    bpy.ops.render.render(write_still=True)
    mirar((-2.6, 4.8, 1.8))
    cena.render.filepath = os.path.join(RENDER, 'costas.png')
    bpy.ops.render.render(write_still=True)
    mirar((2.4, -5.2, 1.6))
    arm.animation_data.action = ACOES['parado']
    cena.frame_set(0)

# ======================================================================
# exporta .glb (malha + esqueleto + 6 clipes)
# ======================================================================
if GLB:
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    ratel.select_set(True)
    bpy.context.view_layer.objects.active = arm
    os.makedirs(os.path.dirname(GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_selection=True, export_apply=False,
                              export_yup=True, export_cameras=False, export_lights=False,
                              export_animations=True, export_animation_mode='ACTIONS', export_skins=True,
                              export_def_bones=False, export_vertex_color='MATERIAL')
    print(f'[ratel] glb={GLB}')
