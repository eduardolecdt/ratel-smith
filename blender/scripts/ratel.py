"""Ratel Smith — personagem do jogo (versão detalhada), gerado 100% por bpy.

Uso:
  Blender -b -P ratel.py -- <saida.blend> [pasta_render|""] [saida.glb]

- Escala: 1 unidade = 1 m, pés em z=0, altura ~1.7. Frente = -Y no Blender (= +Z no three.js).
  Lado direito do personagem = -X.
- Corpo orgânico por metaballs (uma malha só, pesos por "bone heat").
- Pelo: ~5 mil tufos em malha (fur cards em V) espalhados na pele, seguindo o fluxo do pelo,
  com a normal da pele (pra iluminar como um volume só) e cor da pele na raiz → ponta mais clara.
- Cores no vértice (atributo "Cor") + 6 materiais: Pele, Pelo (dupla face), Brilho, Couro, Metal, Tecido.
  Sem sheen: o bloom do jogo (limiar 0.75) faria o pelo brilhar.
- Esqueleto: quadril, peito, cabeça, braço/antebraço/mão, coxa/canela/pé (D/E), cauda1-4 e fitaA1-4 / fitaB1-4
  (+ ponteiras cauda5/fitaA5/fitaB5). Cauda e fitas ganham física de mola no jogo (game/OssosMola.js).
- Animações (Actions → clipes do glTF): parado, andar, correr, pular, cair, giro.
"""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, Matrix, Euler, Quaternion, noise
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SAIDA = args[0] if args else os.path.abspath('ratel-smith.blend')
RENDER = args[1] if len(args) > 1 and args[1] else None
GLB = args[2] if len(args) > 2 and args[2] else None
N_TUFOS = int(os.environ.get('RATEL_TUFOS', '21000'))

random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
cena = bpy.context.scene
cena.render.fps = 30
colecao = bpy.data.collections.new('Ratel')
cena.collection.children.link(colecao)

# ======================================================================
# util
# ======================================================================
def ss(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)

def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))

def V(*a):
    return Vector(a[0] if len(a) == 1 else a)

def ruido(p, escala=1.0):
    return noise.noise(Vector(p) * escala)

# ======================================================================
# materiais
# ======================================================================
def material(nome, rough, metal=0.0, coat=0.0, sheen=0.0, dupla=False, spec=0.5):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    cor = nt.nodes.new('ShaderNodeVertexColor')
    cor.layer_name = 'Cor'
    nt.links.new(cor.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Specular IOR Level'].default_value = spec
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = 0.08
    if sheen:
        b.inputs['Sheen Weight'].default_value = sheen
        b.inputs['Sheen Roughness'].default_value = 0.35
        b.inputs['Sheen Tint'].default_value = (0.75, 0.8, 1.0, 1)
    m.use_backface_culling = not dupla
    return m

MATS = [
    material('Pele', 0.8, spec=0.25),
    material('Pelo', 0.75, dupla=True, spec=0.2),
    material('Brilho', 0.18, coat=0.6),
    material('Couro', 0.55, spec=0.4),
    material('Metal', 0.3, metal=1.0),
    material('Tecido', 0.85, dupla=True, spec=0.2),
    material('Nariz', 0.38, coat=0.25, spec=0.45),
]
PELE, PELO, BRILHO, COURO, METAL, TECIDO, NARIZ_MAT = range(7)

# cores lineares
PRETO = (0.010, 0.010, 0.013)
PRETO_PONTA = (0.045, 0.052, 0.075)
MANTO = (0.8, 0.81, 0.84)
MANTO_PONTA = (1.0, 1.0, 1.0)
FOCINHO = (0.06, 0.066, 0.085)
NARIZ = (0.012, 0.011, 0.013)
ORELHA_DENTRO = (0.13, 0.06, 0.055)
LABIO = (0.006, 0.004, 0.005)
DENTE = (0.82, 0.78, 0.66)
GARRA = (0.42, 0.41, 0.39)
GARRA_RAIZ = (0.06, 0.055, 0.05)
TECIDO_COR = (0.010, 0.075, 0.080)
TECIDO_SOMBRA = (0.008, 0.06, 0.064)
COURO_COR = (0.085, 0.036, 0.014)
COURO_ESCURO = (0.03, 0.012, 0.005)
COURO_CLARO = (0.16, 0.075, 0.03)
OURO = (1.0, 0.56, 0.10)
ACO = (0.62, 0.63, 0.66)

# ======================================================================
# construção de peças (bmesh → objeto com cor, material e pesos)
# ======================================================================
def novo_obj(nome, bm):
    me = bpy.data.meshes.new(nome)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(nome, me)
    colecao.objects.link(ob)
    return ob

def assar(ob):
    """Aplica modificadores/curva e transform → malha simples em coordenadas do mundo."""
    if ob.type != 'MESH' or len(ob.modifiers):
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        nome, mw = ob.name, ob.matrix_world.copy()
        bpy.data.objects.remove(ob)
        ob = bpy.data.objects.new(nome, me)
        colecao.objects.link(ob)
        ob.matrix_world = mw
    ob.data.transform(ob.matrix_world)
    ob.matrix_world = Matrix.Identity(4)
    return ob

PECAS = []
def finalizar(ob, cor, peso, mat=PELE, suave=True):
    """cor: rgb ou f(co, normal)->rgb   peso: nome do osso ou f(co)->{osso: w}   mat: índice ou f(centro, normal)->índice"""
    ob = assar(ob)
    me = ob.data
    me.materials.clear()
    for m in MATS:
        me.materials.append(m)
    attr = me.color_attributes.new('Cor', 'FLOAT_COLOR', 'POINT')
    for v in me.vertices:
        c = cor(v.co, v.normal) if callable(cor) else cor
        attr.data[v.index].color = (*c, 1.0)
    for p in me.polygons:
        p.material_index = mat(p.center, p.normal) if callable(mat) else mat
        p.use_smooth = suave
    for v in me.vertices:
        pesos = peso(v.co) if callable(peso) else {peso: 1.0}
        for osso, w in pesos.items():
            if w <= 1e-4:
                continue
            vg = ob.vertex_groups.get(osso) or ob.vertex_groups.new(name=osso)
            vg.add([v.index], w, 'REPLACE')
    PECAS.append(ob)
    return ob

def bm_esfera(centro, raios, rot=(0, 0, 0), seg=24, aneis=16, deformar=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=aneis, radius=1)
    if deformar:
        for v in bm.verts:
            v.co = deformar(v.co)
    rq = rot if isinstance(rot, Quaternion) else Euler(rot).to_quaternion()
    T = Matrix.Translation(centro) @ rq.to_matrix().to_4x4() @ Matrix.Diagonal((*raios, 1))
    bmesh.ops.transform(bm, matrix=T, verts=bm.verts)
    return bm

def esfera(nome, centro, raios, cor, peso, mat=PELE, **kw):
    return finalizar(novo_obj(nome, bm_esfera(centro, raios, **kw)), cor, peso, mat)

def base_ortonormal(d):
    d = Vector(d).normalized()
    a = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
    x = a.cross(d).normalized()
    return x, d.cross(x), d

def tubo_bm(pontos, raios, lados=12, tampa=True, perfil=None):
    """Tubo ao longo de uma polilinha (raios por ponto). perfil(ang)->escala radial opcional."""
    bm = bmesh.new()
    pts = [Vector(p) for p in pontos]
    aneis = []
    ref = None
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if ref is None:
            ref, _, _ = base_ortonormal(t)
        ref = (ref - t * ref.dot(t)).normalized()
        b = t.cross(ref)
        anel = []
        for k in range(lados):
            a = 2 * math.pi * k / lados
            r = raios[i] * (perfil(a) if perfil else 1.0)
            anel.append(bm.verts.new(p + (ref * math.cos(a) + b * math.sin(a)) * r))
        aneis.append(anel)
    for i in range(len(aneis) - 1):
        for k in range(lados):
            k2 = (k + 1) % lados
            bm.faces.new((aneis[i][k], aneis[i][k2], aneis[i + 1][k2], aneis[i + 1][k]))
    if tampa:
        for anel, inv in ((aneis[0], True), (aneis[-1], False)):
            if raios[aneis.index(anel)] > 1e-4:
                bm.faces.new(list(reversed(anel)) if inv else anel)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm

def catmull(pts, n):
    """Spline Catmull-Rom passando pelos pontos → n amostras (pos, tangente)."""
    P = [Vector(p) for p in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    seg = len(P) - 3
    out = []
    for i in range(n):
        u = i / (n - 1) * seg
        k = min(int(u), seg - 1)
        t = u - k
        p0, p1, p2, p3 = P[k], P[k + 1], P[k + 2], P[k + 3]
        t2, t3 = t * t, t * t * t
        pos = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
        tan = 0.5 * ((-p0 + p2) + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t + 3 * (-p0 + 3 * p1 - 3 * p2 + p3) * t2)
        out.append((pos, tan.normalized()))
    return out

def pesos_cadeia(ossos, potencia=4):
    """Peso por distância inversa aos segmentos dos ossos [(nome, cabeça, cauda)]."""
    segs = [(n, Vector(h), Vector(t)) for n, h, t in ossos]
    def f(co):
        ws = {}
        for n, a, b in segs:
            ab = b - a
            u = max(0.0, min(1.0, (co - a).dot(ab) / ab.length_squared))
            d = (co - (a + ab * u)).length
            ws[n] = 1.0 / (d + 0.02) ** potencia
        top = sorted(ws.items(), key=lambda kv: -kv[1])[:2]
        s = sum(w for _, w in top)
        return {n: w / s for n, w in top}
    return f

# ======================================================================
# 1. CORPO (metaballs)
# ======================================================================
K = 0.575  # superfície efetiva de um metaball isolado / raio

def metaball(nome, res):
    mb = bpy.data.metaballs.new(nome)
    mb.resolution = mb.render_resolution = res
    mb.threshold = 0.6
    ob = bpy.data.objects.new(nome, mb)
    cena.collection.objects.link(ob)
    return mb

def elip(mb, c, r, rot=(0, 0, 0), neg=False, rigidez=2.0):
    m = min(r)
    e = mb.elements.new(type='ELLIPSOID')
    e.co = c
    e.radius = m / K
    e.size_x, e.size_y, e.size_z = r[0] / m, r[1] / m, r[2] / m
    e.rotation = Euler(rot).to_quaternion()
    e.use_negative = neg
    e.stiffness = rigidez

def cadeia_mb(mb, pts, raios):
    for i in range(len(pts) - 1):
        a, b = Vector(pts[i]), Vector(pts[i + 1])
        n = max(2, int((b - a).length / (min(raios[i], raios[i + 1]) * 0.55)) + 1)
        for j in range(n if i == len(pts) - 2 else n - 1):
            t = j / (n - 1)
            r = raios[i] + (raios[i + 1] - raios[i]) * t
            elip(mb, a.lerp(b, t), (r, r, r))

# --- landmarks ---
CAB_C = Vector((0, 0.03, 1.46))
OLHO = {s: Vector((s * 0.106, -0.17, 1.462)) for s in (-1, 1)}
OLHO_R = 0.057
NARIZ_C = Vector((0, -0.338, 1.39))
OMBRO = (0.272, 0.01, 1.07)
COTOVELO = (0.385, 0.015, 0.845)
PULSO = (0.44, -0.035, 0.665)
MAO_PONTA = (0.465, -0.085, 0.50)
QUADRIL_P = (0.155, 0.02, 0.50)
JOELHO = (0.168, -0.035, 0.29)
TORNOZELO = (0.175, 0.0, 0.11)
DEDO_PE = (0.18, -0.24, 0.04)
CAUDA = [(0, 0.20, 0.55), (-0.02, 0.40, 0.46), (-0.10, 0.64, 0.38), (-0.24, 0.86, 0.40),
         (-0.38, 0.99, 0.53), (-0.46, 1.02, 0.71)]
CAUDA_R = [0.075, 0.095, 0.11, 0.10, 0.08, 0.045]
lx = lambda p, s: Vector((s * p[0], p[1], p[2]))

P = metaball('Pele', 0.0115)
# cabeça
elip(P, (0, 0.03, 1.47), (0.25, 0.225, 0.18))           # crânio (largo e achatado)
elip(P, (0, 0.07, 1.40), (0.205, 0.19, 0.16))             # nuca
for s in (-1, 1):
    elip(P, (s * 0.16, -0.04, 1.36), (0.13, 0.125, 0.115))  # bochechas
    elip(P, (s * 0.095, -0.158, 1.5), (0.085, 0.05, 0.032), rot=(0.25, s * 0.0, s * 0.5))  # sobrancelha (bravo)
    elip(P, OLHO[s] + Vector((0, -0.01, 0)), (0.05, 0.045, 0.044), neg=True)  # órbita
    elip(P, (s * 0.22, 0.05, 1.48), (0.06, 0.05, 0.06))   # base da orelha
elip(P, (0, -0.18, 1.365), (0.105, 0.14, 0.085))          # focinho
elip(P, (0, -0.272, 1.372), (0.075, 0.07, 0.058))          # ponta do focinho
elip(P, (0, -0.12, 1.30), (0.09, 0.09, 0.042))           # queixo
for s in (-1, 1):
    elip(P, (s * 0.06, -0.24, 1.335), (0.05, 0.05, 0.035))  # beiço
# pescoço / tronco
elip(P, (0, 0.04, 1.23), (0.18, 0.17, 0.11))
elip(P, (0, 0.01, 1.02), (0.265, 0.215, 0.21))              # peito
for s in (-1, 1):
    elip(P, (s * 0.23, 0.02, 1.075), (0.125, 0.12, 0.11))  # ombro
elip(P, (0, -0.02, 0.78), (0.272, 0.235, 0.24))             # barriga
elip(P, (0, 0.04, 0.57), (0.258, 0.215, 0.16))            # quadril
# pernas e pés
for s in (-1, 1):
    elip(P, (s * 0.16, 0.0, 0.40), (0.15, 0.16, 0.18))
    elip(P, (s * 0.175, 0.01, 0.21), (0.11, 0.115, 0.13))
    elip(P, (s * 0.18, -0.07, 0.055), (0.11, 0.17, 0.055))
    for i in range(5):
        a = math.radians(-40 + i * 20)
        elip(P, (s * 0.18 + math.sin(a) * 0.085, -0.195 - math.cos(a) * 0.035 + abs(i - 2) * 0.014, 0.034),
             (0.027, 0.036, 0.027))
# braços
for s in (-1, 1):
    cadeia_mb(P, [lx(OMBRO, s), lx(COTOVELO, s), lx(PULSO, s)], [0.105, 0.088, 0.074])
# cauda
cadeia_mb(P, CAUDA, CAUDA_R)

dg = bpy.context.evaluated_depsgraph_get()
me = bpy.data.meshes.new_from_object(bpy.data.objects['Pele'].evaluated_get(dg))
for o in [o for o in cena.objects if o.type == 'META']:
    bpy.data.objects.remove(o)
corpo = bpy.data.objects.new('Corpo', me)
colecao.objects.link(corpo)
dec = corpo.modifiers.new('Dec', 'DECIMATE')
dec.ratio = min(1.0, 15000 / max(sum(len(p.vertices) - 2 for p in me.polygons), 1))
corpo = assar(corpo)
me = corpo.data
print(f'[ratel] corpo: {len(me.vertices)} verts, z {min(v.co.z for v in me.vertices):.3f}..{max(v.co.z for v in me.vertices):.3f}')

BVH = BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons])

def raio_superficie(origem, direcao, dist=2.0):
    hit = BVH.ray_cast(Vector(origem), Vector(direcao).normalized(), dist)
    return hit if hit[0] is not None else (None, None, None, None)

def na_frente(x, z, folga=0.0):
    """Ponto na superfície da frente do corpo (raio vindo de -Y)."""
    loc, nor, _, _ = raio_superficie((x, -1.5, z), (0, 1, 0), 3.0)
    return loc + nor * folga if loc else Vector((x, -0.2, z))

def anel_corpo(centro, eixo, folga, n=48, ang0=0.0):
    """Anel na superfície ao redor de um eixo (raios saindo do centro). θ=0 aponta pra frente (-Y)."""
    eixo = Vector(eixo).normalized()
    frente = Vector((0, -1, 0))
    frente = (frente - eixo * frente.dot(eixo)).normalized()
    lado = eixo.cross(frente)
    pts = []
    for k in range(n):
        a = ang0 + 2 * math.pi * k / n
        d = frente * math.cos(a) + lado * math.sin(a)
        loc, nor, _, _ = raio_superficie(Vector(centro), d, 1.0)
        pts.append((Vector(centro) + d * ((loc - Vector(centro)).length + folga)) if loc else Vector(centro) + d * 0.2)
    return pts

# --- tufos de cauda: amostra densa da linha da cauda (pra fluxo/região) ---
CAUDA_LINHA = catmull(CAUDA, 60)
def na_cauda(co):
    best, bi = 9e9, 0
    for i, (p, _) in enumerate(CAUDA_LINHA):
        d = (co - p).length_squared
        if d < best:
            best, bi = d, i
    return math.sqrt(best), bi / (len(CAUDA_LINHA) - 1), CAUDA_LINHA[bi]

def dist_seg(co, a, b):
    a, b = Vector(a), Vector(b)
    ab = b - a
    u = max(0.0, min(1.0, (co - a).dot(ab) / ab.length_squared))
    return (co - (a + ab * u)).length, u

def regiao(co):
    d, t, _ = na_cauda(co)
    if co.y > 0.24 and d < CAUDA_R[min(int(t * 5), 5)] * 1.4 + 0.06 and co.z < 0.75:
        return 'cauda'
    for s in (-1, 1):
        da, _ = dist_seg(co, lx(OMBRO, s) + Vector((s * 0.04, 0, -0.04)), lx(PULSO, s))
        if da < 0.12 and abs(co.x) > 0.27:
            return 'braco'
    if co.z > 1.27 or (co.z > 1.2 and co.y < -0.12):
        return 'cabeca'
    if co.z < 0.46 and abs(co.x) > 0.03:
        return 'perna'
    return 'tronco'

# --- cor da pele / manto ---
def manto(co, n):
    """0 = preto, 1 = manto branco. Bordas com ruído (o pelo deixa serrilhado)."""
    j = ruido(co, 14) * 0.05 + ruido(co, 40) * 0.02
    m = 0.0
    if co.z > 1.18:
        d = (co - CAB_C).normalized()
        f = -d.y
        lim = 0.2 + 0.25 * f if f > 0 else 0.2 + 1.2 * f
        m = max(m, ss(lim - 0.04, lim + 0.04, d.z + j))
    # nuca → faixa nas costas (larga nos ombros, estreita na cintura)
    if 0.48 < co.z < 1.30 and co.y > -0.02:
        w = 0.055 + 0.07 * ss(0.62, 0.95, co.z) + 0.07 * ss(0.95, 1.2, co.z)
        lat = abs(co.x) - w + j
        m = max(m, ss(0.02, -0.02, lat) * ss(-0.02, 0.10, co.y + j) * ss(0.5, 0.6, co.z))
    # ombros (manto desce nos lados do pescoço e no alto do ombro)
    if 0.95 < co.z < 1.3 and co.y > -0.06:
        m = max(m, ss(1.04, 1.12, co.z + j) * ss(-0.04, 0.06, co.y + j * 0.5) * ss(0.14, 0.2, abs(co.x)) * (1 - ss(0.30, 0.36, abs(co.x))))
    # cauda: branca em cima/meio, preta nas laterais de baixo
    d, t, (p, tan) = na_cauda(co)
    if co.y > 0.22 and d < 0.25:
        rad = (co - p)
        rad = (rad - tan * rad.dot(tan)).normalized()
        cima = Vector((0.25, 0.15, 1)).normalized()
        k = rad.dot(cima) + j * 2
        m = max(m, ss(-0.35, -0.1, k) * ss(0.02, 0.12, t))
    return min(m, 1.0)

def cor_pele(co, n):
    m = manto(co, n)
    c = mix(PRETO, MANTO, m)
    fio = noise.noise(Vector((co.x * 160, co.y * 160, co.z * 35))) * 0.5 + 0.5
    c = tuple(x * (1 - (0.22 - 0.12 * m) + (0.45 - 0.25 * m) * fio) for x in c)
    # focinho e beiço um pouco mais cinza
    dn = (co - Vector((0, -0.26, 1.35))).length
    c = mix(c, FOCINHO, ss(0.2, 0.08, dn) * (1 - m))
    # sola dos pés
    if co.z < 0.03 and n.z < -0.5:
        c = (0.03, 0.028, 0.03)
    return c

finalizar(corpo, cor_pele, 'quadril', PELE)  # pesos de verdade vêm do bone heat depois
corpo = PECAS.pop()
corpo.vertex_groups.clear()

# ======================================================================
# 2. ROSTO
# ======================================================================
# --- olhos: íris pintada por ângulo (pupila, gradiente âmbar, anel escuro, reflexo) ---
for s in (-1, 1):
    c = OLHO[s]
    frente = Vector((s * 0.08, -1, 0.03)).normalized()
    brilho = (frente + Vector((-0.38, 0.0, 0.45))).normalized()
    brilho2 = (frente + Vector((0.22, 0.0, -0.2))).normalized()
    eixo_x, eixo_y, _ = base_ortonormal(frente)
    def cor_olho(co, n, c=c, frente=frente, brilho=brilho, brilho2=brilho2, ex=eixo_x, ey=eixo_y):
        d = (co - c).normalized()
        a = math.degrees(math.acos(max(-1, min(1, d.dot(frente)))))
        if d.dot(brilho) > 0.982 or d.dot(brilho2) > 0.996:
            return (1.0, 1.0, 0.97)
        if a < 13:
            return (0.004, 0.003, 0.003)
        if a < 31:
            t = (a - 13) / 18
            raio = 0.5 + 0.5 * math.sin(math.atan2(d.dot(ey), d.dot(ex)) * 23)  # raios da íris
            base = mix((0.8, 0.4, 0.06), (0.42, 0.16, 0.025), ss(0.0, 0.55, t))
            base = mix(base, (0.16, 0.05, 0.01), ss(0.55, 1.0, t))
            return tuple(x * (0.82 + 0.3 * raio) for x in base)
        if a < 34:
            return (0.03, 0.012, 0.005)
        return mix((0.72, 0.69, 0.62), (0.35, 0.32, 0.3), ss(70, 100, a))
    esfera(f'Olho.{s}', c, (OLHO_R,) * 3, cor_olho, 'cabeca', BRILHO, rot=frente.to_track_quat('Z', 'Y'), seg=40, aneis=40)

    # pálpebras finas: a de cima corta o topo inclinado (cara de marrento), a de baixo só um friso
    for nome, raio, plano_no, off, cor in (('Pálpebra', 1.06, Vector((-s * 0.36, -0.25, 1)), 0.029, PRETO),
                                           ('Pálpebra.baixo', 1.045, Vector((s * 0.1, -0.25, -1)), 0.037, (0.03, 0.031, 0.038))):
        bm = bm_esfera(c, (OLHO_R * raio,) * 3, seg=32, aneis=20)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=c + plano_no.normalized() * off,
                               plane_no=plano_no.normalized(), clear_inner=True)
        borda = [e for e in bm.edges if e.is_boundary]
        bmesh.ops.holes_fill(bm, edges=borda, sides=0)
        finalizar(novo_obj(f'{nome}.{s}', bm), cor, 'cabeca', PELE)

    # orelhas: concha preta + miolo rosado, viradas pra frente/fora
    oc = Vector((s * 0.262, 0.05, 1.49))
    rq = Euler((math.radians(-6), s * math.radians(-30), s * math.radians(-18))).to_quaternion()
    bm = bm_esfera(oc, (0.08, 0.036, 0.074), rot=rq, seg=24, aneis=14,
                   deformar=lambda v: Vector((v.x, v.y, v.z * (0.85 if v.z < 0 else 1.0))))
    finalizar(novo_obj(f'Orelha.{s}', bm), PRETO, 'cabeca', PELE)
    dentro = oc + rq @ Vector((0, -0.024, 0.006))
    esfera(f'Orelha.dentro.{s}', dentro, (0.055, 0.016, 0.05), ORELHA_DENTRO, 'cabeca', PELE, rot=rq, seg=18, aneis=10)

# --- nariz: triângulo arredondado brilhante com narinas ---
def forma_nariz(v):
    x, y, z = v
    largura = 1.0 + 0.32 * z            # mais largo em cima
    z2 = z * (0.9 if z < 0 else 1.0)
    return Vector((x * largura, y, z2))
bm = bm_esfera(NARIZ_C, (0.066, 0.046, 0.04), rot=(math.radians(-12), 0, 0), seg=40, aneis=24, deformar=forma_nariz)
NARINAS = [NARIZ_C + Vector((s * 0.029, -0.04, -0.006)) for s in (-1, 1)]
for v in bm.verts:
    for nc in NARINAS:
        d = (v.co - nc).length
        if d < 0.022:
            v.co += (nc - v.co).normalized() * 0.011 * (1 - d / 0.022) ** 1.5 + Vector((0, 0.009, 0)) * (1 - d / 0.022)
    rel = v.co - NARIZ_C
    if rel.y < -0.02 and rel.z < 0.0 and abs(rel.x) < 0.008:  # sulco do septo
        v.co.y += 0.004 * (1 - abs(rel.x) / 0.008)
def cor_nariz(co, n):
    d = min((co - nc).length for nc in NARINAS)
    return mix((0.003, 0.0025, 0.0025), (0.032, 0.027, 0.029), ss(0.008, 0.02, d))
finalizar(novo_obj('Nariz', bm), cor_nariz, 'cabeca', NARIZ_MAT)

# --- boca: sorriso de canto (sobe do lado esquerdo do personagem, +X) ---
boca = []
for i in range(15):
    t = i / 14
    x = -0.135 + 0.28 * t
    u = t * 2 - 1
    z = 1.31 + 0.03 * u * u + 0.014 * max(u, 0) ** 2
    boca.append(na_frente(x, z, 0.0015))
for k in (1, 2):  # ganchinho no canto do sorriso
    boca.append(na_frente(0.145 + 0.008 * k, 1.356 + 0.006 * k - 0.004 * k * k, 0.0015))
finalizar(novo_obj('Boca', tubo_bm(boca, [0.0045 + 0.003 * math.sin(math.pi * min(i / 14, 1)) for i in range(len(boca))], lados=8)),
          LABIO, 'cabeca', PELE)
filtro = [na_frente(0, z, -0.001) for z in (1.356, 1.344, 1.332)]
finalizar(novo_obj('Filtro', tubo_bm(filtro, [0.003, 0.003, 0.0035], lados=6)), LABIO, 'cabeca', PELE)
# presas (a do lado direito dele aparece mais)
for s, tam in ((-1, 0.95), (1, 0.8)):
    x = s * 0.038
    i = min(range(15), key=lambda k: abs(boca[k].x - x))
    x = boca[i].x
    raiz = boca[i] + Vector((0, -0.002, 0.003))
    pts = [raiz, raiz + Vector((0, -0.006, -0.016 * tam)), raiz + Vector((0, -0.004, -0.03 * tam))]
    finalizar(novo_obj(f'Presa.{s}', tubo_bm(pts, [0.0095 * tam, 0.0065 * tam, 0.0], lados=8)), DENTE, 'cabeca', BRILHO)

# ======================================================================
# 3. LENÇO (gola franzida, triângulo no peito, nó atrás, duas pontas ao vento)
# ======================================================================
def cor_tecido(co, n):
    k = 0.75 + 0.25 * max(0, n.z) + 0.12 * ruido(co, 30)
    return tuple(min(1, x * k) for x in TECIDO_COR)

GOLA_Z = 1.19
# gola: pano enrolado/torcido em volta do pescoço (mais baixa na frente)
NG = 96
anel = anel_corpo((0, 0.03, GOLA_Z), (0, 0, 1), 0.026, n=NG)
anel = [p - Vector((0, 0, 0.04 * max(0, -(p.y - 0.03)) / 0.2)) for p in anel]
anel.append(anel[0])
raios = [0.03 * (1 + 0.22 * math.sin(k * 2 * math.pi * 7 / NG) + 0.1 * math.sin(k * 2 * math.pi * 17 / NG + 1)) for k in range(NG + 1)]
bm = tubo_bm(anel, raios, lados=12, tampa=False, perfil=lambda a: 1.0 + 0.12 * math.sin(a * 3))
ob = novo_obj('Lenço.gola', bm)
finalizar(ob, cor_tecido, 'peito', TECIDO)
# vincos de torção (faixas finas em espiral por cima da gola)
for k0 in range(0, NG, 8):
    pts = []
    for j in range(7):
        k = (k0 + j) % NG
        a = j / 6 * math.pi * 1.1 - 0.4
        p = anel[k]
        c = Vector((0, 0.03, p.z))
        rad = (p - c).normalized()
        pts.append(p + rad * math.cos(a) * raios[k] * 0.98 + Vector((0, 0, 1)) * math.sin(a) * raios[k] * 0.98)
    finalizar(novo_obj(f'Lenço.vinco.{k0}', tubo_bm(pts, [0.004] * 7, lados=5)), lambda co, n: tuple(x * 0.7 for x in TECIDO_COR), 'peito', TECIDO)

# triângulo: desce da gola até a ponta no meio do peito, com dobras
NU, NV = 30, 20
grade = []
for j in range(NV):
    v = j / (NV - 1)
    z = GOLA_Z - 0.065 - v * 0.27
    meia = 0.21 * (1 - v) ** 0.9 + 0.006
    linha = []
    for i in range(NU):
        u = i / (NU - 1) * 2 - 1
        x = 0.015 * v + u * meia
        zz = z + 0.035 * (u * u) * (1 - v)         # bordas sobem (pano caído em V)
        p = na_frente(x, zz, 0.035 + 0.025 * (1 - abs(u)) * math.sin(math.pi * v))
        p.y -= 0.02 * math.sin(u * 4 * math.pi + v * 3) * math.sin(math.pi * min(v * 1.3, 1)) + 0.01 * v
        linha.append(p)
    grade.append(linha)
bm = bmesh.new()
vs = [[bm.verts.new(p) for p in linha] for linha in grade]
for j in range(NV - 1):
    for i in range(NU - 1):
        bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
ob = novo_obj('Lenço.frente', bm)
ob.modifiers.new('S', 'SOLIDIFY').thickness = 0.01
finalizar(ob, cor_tecido, 'peito', TECIDO)

# nó atrás (um pouco pro lado direito dele)
NO = Vector((-0.045, 0.235, GOLA_Z + 0.01))
for i, (d, r, rot) in enumerate([((0, 0, 0), (0.045, 0.035, 0.04), (0.3, 0, 0.4)),
                                 ((-0.04, 0.01, 0.015), (0.035, 0.03, 0.03), (0, 0.6, 0.2)),
                                 ((0.035, 0.0, -0.01), (0.032, 0.028, 0.03), (0.2, -0.4, -0.3))]):
    bm = bm_esfera(NO + Vector(d), r, rot=rot, seg=16, aneis=10,
                   deformar=lambda v: v * (1 + 0.12 * math.sin(v.x * 9 + v.z * 5)))
    finalizar(novo_obj(f'Lenço.nó.{i}', bm), cor_tecido, 'peito', TECIDO)

def fita(nome, pts, largura, torcao, ondas, ossos, n=48, m=6):
    """Fita de pano ao longo de uma spline; largura(t), torção(t) em rad; ponta afinada."""
    amostras = catmull(pts, n)
    bm = bmesh.new()
    linhas = []
    for i, (p, tan) in enumerate(amostras):
        t = i / (n - 1)
        lado = Vector((0, 0, 1))
        lado = (lado - tan * lado.dot(tan)).normalized()
        lado = Quaternion(tan, torcao(t)) @ lado
        nrm = tan.cross(lado)
        w = largura(t)
        linha = []
        for j in range(m):
            u = j / (m - 1) - 0.5
            onda = ondas * math.sin(t * 9 + u * 2.5) * (0.3 + t) + 0.006 * math.sin(u * 7 + t * 20)
            linha.append(bm.verts.new(p + lado * (u * w) + nrm * onda))
        linhas.append(linha)
    for i in range(n - 1):
        for j in range(m - 1):
            bm.faces.new((linhas[i][j], linhas[i][j + 1], linhas[i + 1][j + 1], linhas[i + 1][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = novo_obj(nome, bm)
    ob.modifiers.new('S', 'SOLIDIFY').thickness = 0.006
    return finalizar(ob, cor_tecido, pesos_cadeia(ossos, 3), TECIDO)

FITA1 = [NO + Vector((-0.02, 0.01, 0.02)), (-0.24, 0.36, 1.28), (-0.48, 0.47, 1.25), (-0.72, 0.56, 1.32), (-0.92, 0.62, 1.30)]
FITA2 = [NO + Vector((-0.02, 0.01, -0.02)), (-0.22, 0.38, 1.13), (-0.44, 0.52, 1.10), (-0.66, 0.62, 1.04), (-0.84, 0.70, 1.00)]
FITA1 = [Vector(p) for p in FITA1]
FITA2 = [Vector(p) for p in FITA2]
def cadeia_ossos(prefixo, pts, n=4, pai='peito'):
    """n ossos ao longo da spline + ponteira (não deforma; dá o comprimento do último osso pra física do jogo)."""
    juntas = [p for p, _ in catmull(pts, n + 1)]
    ossos = []
    for i in range(n):
        ossos.append((f'{prefixo}{i + 1}', juntas[i], juntas[i + 1], pai if i == 0 else f'{prefixo}{i}'))
    d = (juntas[-1] - juntas[-2])
    ossos.append((f'{prefixo}{n + 1}', juntas[-1], juntas[-1] + d * 0.5, f'{prefixo}{n}'))  # ponteira
    return ossos

OSSOS_FITA_A = cadeia_ossos('fitaA', FITA1)
OSSOS_FITA_B = cadeia_ossos('fitaB', FITA2)
OSSO_FITA1 = [('peito', (0, 0.02, 0.85), (0, 0.02, 1.16))] + [(n, h, t) for n, h, t, _ in OSSOS_FITA_A[:-1]]
OSSO_FITA2 = [('peito', (0, 0.02, 0.85), (0, 0.02, 1.16))] + [(n, h, t) for n, h, t, _ in OSSOS_FITA_B[:-1]]
fita('Lenço.ponta1', FITA1, lambda t: 0.05 + 0.06 * math.sin(math.pi * min(t * 1.4, 1)) * (1 - ss(0.75, 1, t)) + 0.01 * (1 - t),
     lambda t: 0.5 * math.sin(t * 5) + 0.3, 0.012, OSSO_FITA1)
fita('Lenço.ponta2', FITA2, lambda t: 0.045 + 0.055 * math.sin(math.pi * min(t * 1.4, 1)) * (1 - ss(0.75, 1, t)) + 0.01 * (1 - t),
     lambda t: -0.6 * math.sin(t * 4 + 1) - 0.2, 0.014, OSSO_FITA2)

# ======================================================================
# 4. BRAÇADEIRAS + LUVAS + GARRAS
# ======================================================================
for s in (-1, 1):
    S = 'D' if s < 0 else 'E'
    cot, pul = lx(COTOVELO, s), lx(PULSO, s)
    eixo = (pul - cot).normalized()
    # braçadeira de couro: anéis medidos na superfície real do antebraço (+ folga), alarga pro cotovelo
    NB = 36
    aneis = []
    for t, folga in ((0.0, 0.014), (0.25, 0.016), (0.5, 0.019), (0.75, 0.024), (1.0, 0.032)):
        aneis.append(anel_corpo(pul.lerp(cot, 0.04 + 0.6 * t), eixo, folga, n=NB))
    bm = bmesh.new()
    vb = [[bm.verts.new(p) for p in a] for a in aneis]
    for i in range(len(vb) - 1):
        for k in range(NB):
            bm.faces.new((vb[i][k], vb[i][(k + 1) % NB], vb[i + 1][(k + 1) % NB], vb[i + 1][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = novo_obj(f'Braçadeira.{S}', bm)
    ob.modifiers.new('S', 'SOLIDIFY').thickness = 0.01
    finalizar(ob, lambda co, n: mix(COURO_COR, COURO_CLARO, 0.35 + 0.35 * ruido(co, 25)), f'antebraco.{S}', COURO)
    for a, extra, r in ((aneis[0], 0.004, 0.008), (aneis[-1], 0.006, 0.011)):
        cen = sum(a, Vector()) / len(a)
        pts = [cen + (p - cen) * (((p - cen).length + extra) / (p - cen).length) for p in a]
        pts.append(pts[0])
        finalizar(novo_obj(f'Braçadeira.aro.{S}', tubo_bm(pts, [r] * len(pts), lados=8, tampa=False)), COURO_ESCURO, f'antebraco.{S}', COURO)
    # rebites dourados do lado de fora
    for t in (0.3, 0.55, 0.8):
        a = anel_corpo(pul.lerp(cot, 0.04 + 0.6 * t), eixo, 0.03, n=NB)
        p = max(a, key=lambda q: q.x * s)
        esfera(f'Rebite.{S}.{t}', p, (0.008, 0.008, 0.008), OURO, f'antebraco.{S}', METAL, seg=10, aneis=6)

    # mão: luva de couro (dorso pra fora) com recorte, dedos pretos saindo por baixo, garras compridas
    ponta = lx(MAO_PONTA, s)
    dmao = (ponta - pul).normalized()
    fora = Vector((s, 0, 0))
    fora = (fora - dmao * fora.dot(dmao)).normalized()
    frente_m = dmao.cross(fora) * s
    mao_c = pul + dmao * 0.085
    M = Matrix((fora * s, frente_m, dmao)).transposed()
    rq = M.to_quaternion()
    def cor_luva(co, n, c=mao_c, fora=fora, frente_m=frente_m, dmao=dmao):
        d = co - c
        if d.dot(fora) > 0.03 and (d.dot(frente_m) / 0.026) ** 2 + ((d.dot(dmao) + 0.005) / 0.03) ** 2 < 1:
            return PRETO  # recorte oval no dorso
        return mix(COURO_COR, COURO_CLARO, 0.3 + 0.35 * ruido(co, 30))
    esfera(f'Luva.{S}', mao_c, (0.06, 0.085, 0.1), cor_luva, f'mao.{S}', COURO, rot=rq, seg=28, aneis=18,
           deformar=lambda v: Vector((v.x * (1 + 0.12 * v.z) + 0.15 * max(0, v.x) * (1 - v.z * v.z), v.y * (1 + 0.15 * v.z), v.z)))
    # punho e tira dos dedos
    a = anel_corpo(pul + dmao * 0.01, dmao, 0.014, n=24)
    finalizar(novo_obj(f'Luva.punho.{S}', tubo_bm(a + [a[0]], [0.012] * 25, lados=8, tampa=False)), COURO_ESCURO, f'mao.{S}', COURO)
    c2 = mao_c + dmao * 0.035
    pts = [c2 + fora * 0.056 * math.cos(2 * math.pi * k / 24) + frente_m * 0.078 * math.sin(2 * math.pi * k / 24) for k in range(25)]
    for i in range(5):
        if i < 4:
            off = (i - 1.5) * 0.036
            base_d = mao_c + dmao * 0.085 + frente_m * off - fora * 0.008
            d1 = dmao
            d2 = (dmao * 0.55 - fora * 0.75).normalized()
            comp = 0.07 - abs(i - 1.5) * 0.007
        else:
            base_d = mao_c + frente_m * 0.07 - fora * 0.025 + dmao * 0.025
            d1 = (dmao * 0.5 + frente_m * 0.5 - fora * 0.4).normalized()
            d2 = (dmao * 0.5 - fora * 0.6 + frente_m * 0.2).normalized()
            comp = 0.045
        p1 = base_d + d1 * comp * 0.5
        p2 = p1 + d2 * comp * 0.5
        finalizar(novo_obj(f'Dedo.{S}.{i}', tubo_bm([base_d - d1 * 0.015, base_d, p1, p2], [0.023, 0.024, 0.021, 0.017], lados=10)),
                  PRETO, f'mao.{S}', PELE)
        esfera(f'Dedo.ponta.{S}.{i}', p2, (0.017, 0.017, 0.017), PRETO, f'mao.{S}', PELE, seg=10, aneis=6)
        # garra curva e comprida (ratel cava com as unhas da frente)
        g = [p2 - d2 * 0.004]
        dg_ = (dmao * 0.75 - fora * 0.45).normalized()
        L = 0.06 if i < 4 else 0.038
        for k in range(1, 6):
            dg_ = (dg_ - fora * 0.22).normalized()
            g.append(g[-1] + dg_ * L / 5)
        rr = [0.0105 * (1 - k / 5) ** 0.8 + 0.0005 for k in range(6)]
        rr[-1] = 0.0
        finalizar(novo_obj(f'Garra.mão.{S}.{i}', tubo_bm(g, rr, lados=8)),
                  lambda co, n, raiz=g[0]: mix(GARRA_RAIZ, GARRA, ss(0.006, 0.03, (co - raiz).length)), f'mao.{S}', BRILHO)

    # garras dos pés
    for i in range(5):
        a = math.radians(-40 + i * 20)
        base = Vector((s * 0.18 + math.sin(a) * 0.085, -0.215 - math.cos(a) * 0.035 + abs(i - 2) * 0.014, 0.036))
        d = Vector((math.sin(a) * 0.35, -1, -0.25)).normalized()
        g = [base]
        for k in range(1, 5):
            d = (d + Vector((0, 0, -0.18))).normalized()
            g.append(g[-1] + d * 0.009)
        finalizar(novo_obj(f'Garra.pé.{S}.{i}', tubo_bm(g, [0.011, 0.009, 0.006, 0.003, 0.0], lados=8)),
                  lambda co, n, b=base: mix(GARRA_RAIZ, GARRA, ss(0.0, 0.025, (co - b).length)), f'pe.{S}', BRILHO)

# ======================================================================
# 5. CINTO (acompanha a cintura) + fivela favo de mel + bolsinhas + ferramentas
# ======================================================================
CINTO_Z, CINTO_H = 0.625, 0.075
NA = 72
def anel_cinto(dz, folga):
    return anel_corpo((0, 0.02, CINTO_Z + dz), (0, 0, 1), folga, n=NA)
bm = bmesh.new()
camadas = [anel_cinto(dz, 0.026 + 0.004 * math.cos(dz * 40)) for dz in (-CINTO_H / 2, -CINTO_H / 6, CINTO_H / 6, CINTO_H / 2)]
vs = [[bm.verts.new(p) for p in c] for c in camadas]
for i in range(3):
    for k in range(NA):
        bm.faces.new((vs[i][k], vs[i][(k + 1) % NA], vs[i + 1][(k + 1) % NA], vs[i + 1][k]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
ob = novo_obj('Cinto', bm)
ob.modifiers.new('S', 'SOLIDIFY').thickness = 0.014
finalizar(ob, lambda co, n: mix(COURO_COR, COURO_CLARO, 0.25 + 0.3 * ruido(co, 22)), 'quadril', COURO)
# costuras (pespontos claros)
for dz in (-CINTO_H / 2 + 0.01, CINTO_H / 2 - 0.01):
    anel = anel_cinto(dz, 0.042)
    for k in range(0, NA, 2):
        a, b = anel[k], anel[(k + 1) % NA]
        p0, p1 = a.lerp(b, 0.15), a.lerp(b, 0.6)
        finalizar(novo_obj(f'Costura.{dz:.3f}.{k}', tubo_bm([p0, p1], [0.0022, 0.0022], lados=4)), (0.45, 0.3, 0.16), 'quadril', COURO)

def no_cinto(ang, folga=0.04, dz=0.0):
    """posição e normal no cinto. ang=0 frente (-Y), positivo vai pro lado esquerdo dele (+X)."""
    a = math.radians(ang)
    d = Vector((math.sin(a), -math.cos(a), 0))
    loc, nor, _, _ = raio_superficie((0, 0.02, CINTO_Z + dz), d, 1.0)
    return Vector((0, 0.02, CINTO_Z + dz)) + d * ((loc - Vector((0, 0.02, CINTO_Z + dz))).length + folga), d

# fivela hexagonal dourada com favo
fc, fn = no_cinto(4, 0.05)
rqf = fn.to_track_quat('Z', 'Y')
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.058, radius2=0.054, depth=0.016)
bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(30), 3, 'Z'))
bmesh.ops.transform(bm, matrix=Matrix.Translation(fc) @ rqf.to_matrix().to_4x4(), verts=bm.verts)
ob = novo_obj('Fivela', bm)
bv = ob.modifiers.new('B', 'BEVEL'); bv.width, bv.segments = 0.004, 2
finalizar(ob, mix(OURO, (0.5, 0.25, 0.03), 0.35), 'quadril', METAL, suave=False)
for i, (hx, hy) in enumerate([(0, 0)] + [(math.cos(math.radians(60 * k + 30)) * 0.031, math.sin(math.radians(60 * k + 30)) * 0.031) for k in range(6)]):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.0165, radius2=0.0145, depth=0.008)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(30), 3, 'Z'))
    bmesh.ops.transform(bm, matrix=Matrix.Translation(fc) @ rqf.to_matrix().to_4x4() @ Matrix.Translation((hx, hy, 0.01)), verts=bm.verts)
    ob = novo_obj(f'Favo.{i}', bm)
    bv = ob.modifiers.new('B', 'BEVEL'); bv.width, bv.segments = 0.002, 1
    finalizar(ob, OURO, 'quadril', METAL, suave=False)

def caixa_bm(centro, tam, rq):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(centro) @ rq.to_matrix().to_4x4() @ Matrix.Diagonal((*tam, 1)), verts=bm.verts)
    return bm

def bolsinha(nome, ang, larg=0.08, alt=0.085, prof=0.045):
    c, d = no_cinto(ang, 0.045 + prof / 2, -0.008)
    rq = Quaternion((0, 0, 1), math.radians(ang))
    ob = novo_obj(nome, caixa_bm(c, (larg, prof, alt), rq))
    bv = ob.modifiers.new('B', 'BEVEL'); bv.width, bv.segments = 0.012, 3
    finalizar(ob, lambda co, n: mix(COURO_COR, COURO_CLARO, 0.35 + 0.3 * ruido(co, 30)), 'quadril', COURO)
    # aba
    ca = c + d * (prof / 2 + 0.004) + Vector((0, 0, alt * 0.22))
    ob = novo_obj(nome + '.aba', caixa_bm(ca, (larg * 1.04, 0.008, alt * 0.55), rq))
    bv = ob.modifiers.new('B', 'BEVEL'); bv.width, bv.segments = 0.004, 2
    finalizar(ob, mix(COURO_COR, COURO_ESCURO, 0.3), 'quadril', COURO)
    esfera(nome + '.botão', ca + d * 0.006 - Vector((0, 0, alt * 0.12)), (0.009, 0.005, 0.009), OURO, 'quadril', METAL,
           rot=d.to_track_quat('Y', 'Z'), seg=12, aneis=6)

for i, ang in enumerate((38, 64, 112, -128, -62)):
    bolsinha(f'Bolsinha.{i}', ang)

# ferramentas penduradas (chave de fenda + chave de boca) do lado direito dele
for k, (ang, tipo) in enumerate(((-24, 'fenda'), (-15, 'boca'), (-152, 'boca'))):
    c, d = no_cinto(ang, 0.05)
    up = Vector((0, 0, 1))
    if tipo == 'fenda':
        cabo = [c + up * 0.075, c + up * 0.03]
        finalizar(novo_obj(f'Ferramenta.{k}.cabo', tubo_bm(cabo, [0.009, 0.011], lados=8)), OURO, 'quadril', METAL)
        haste = [c + up * 0.03, c - up * 0.09, c - up * 0.1]
        finalizar(novo_obj(f'Ferramenta.{k}.haste', tubo_bm(haste, [0.004, 0.004, 0.0015], lados=6)), ACO, 'quadril', METAL)
    else:
        haste = [c + up * 0.06, c - up * 0.09]
        finalizar(novo_obj(f'Ferramenta.{k}.haste', tubo_bm(haste, [0.0055, 0.0055], lados=4,
                                                            perfil=lambda a: 1.0 + 0.8 * abs(math.cos(a)))), ACO, 'quadril', METAL)
        for ponta, r in ((c + up * 0.07, 0.014), (c - up * 0.1, 0.011)):
            x, y, _ = base_ortonormal(d)
            arco = [ponta + (x * math.cos(a) + up * math.sin(a)) * r for a in [math.radians(v) for v in range(-60, 241, 20)]]
            finalizar(novo_obj(f'Ferramenta.{k}.boca', tubo_bm(arco, [0.005] * len(arco), lados=6)), ACO, 'quadril', METAL)
    # presilha de couro segurando
    finalizar(novo_obj(f'Ferramenta.{k}.presilha', caixa_bm(c + d * 0.002, (0.03, 0.012, 0.03), Quaternion((0, 0, 1), math.radians(ang)))),
              COURO_ESCURO, 'quadril', COURO, suave=False)

# ======================================================================
# 6. PELO (tufos em V seguindo o fluxo)
# ======================================================================
def fluxo(co, n, reg):
    if reg == 'cauda':
        _, t, (p, tan) = na_cauda(co)
        v = tan + Vector((0, 0, -0.15))
    elif reg == 'cabeca':
        v = (co - Vector((0, -0.34, 1.40)))
        v.z *= 0.6
        if co.z < 1.40:
            v += Vector((0, 0, -0.08))
    elif reg == 'braco':
        s = 1 if co.x > 0 else -1
        v = lx(PULSO, s) - lx(OMBRO, s)
    else:
        v = Vector((0, 0.0, -1)) + Vector((co.x, 0, 0)) * 0.6
        if co.y > 0.05 and reg == 'tronco':
            v += Vector((0, 0.25, 0))
    v = v - n * v.dot(n)
    if v.length < 1e-5:
        v = Vector((0, 0, -1)) - n * n.z
    return v.normalized()

def cobertura(co, n, reg):
    """0 = sem pelo (coberto por acessório / rosto limpo), 1 = normal."""
    if reg == 'cabeca':
        if (co - NARIZ_C).length < 0.075:
            return 0.0
        for s in (-1, 1):
            if (co - OLHO[s]).length < 0.07:
                return 0.0
        if co.y < -0.14 and 1.27 < co.z < 1.37 and abs(co.x) < 0.17:
            return 0.0  # boca e beiço
        if co.z < GOLA_Z + 0.035:
            return 0.0  # debaixo do lenço
        return 1.0
    if abs(co.z - CINTO_Z) < CINTO_H / 2 + 0.008 and reg in ('tronco', 'cauda'):
        return 0.0
    zg = GOLA_Z - 0.04 * max(0, -(co.y - 0.03)) / 0.2
    if abs(co.z - zg) < 0.04 and reg != 'braco':
        return 0.0  # gola do lenço
    if reg == 'braco':
        s = 1 if co.x > 0 else -1
        _, u = dist_seg(co, lx(OMBRO, s), lx(PULSO, s))
        if u > 0.32:
            return 0.0  # braçadeira / luva
    if reg == 'tronco' and co.y < -0.1 and 0.86 < co.z < GOLA_Z:
        v = (GOLA_Z - 0.06 - co.z) / 0.27
        if abs(co.x - 0.015 * v) < 0.21 * max(0.0, 1 - v) ** 0.9 + 0.01:
            return 0.1  # embaixo do triângulo
    if co.z < 0.025:
        return 0.0
    return 1.0

def comprimento(co, reg):
    if reg == 'cauda':
        _, t, _ = na_cauda(co)
        return 0.07 + 0.08 * math.sin(math.pi * min(t * 1.2, 1.0)) + 0.02 * (t > 0.85)
    if reg == 'cabeca':
        dn = (co - NARIZ_C).length
        L = 0.009 + 0.041 * ss(0.08, 0.26, dn)
        if abs(co.x) > 0.17 and co.z < 1.42:
            L *= 1.2  # bochecha fofa
        return L
    if reg == 'braco':
        return 0.05
    if reg == 'perna':
        return 0.045 if co.z > 0.08 else 0.02
    return 0.058

# amostragem por área
vs_co = [v.co.copy() for v in me.vertices]
vs_no = [v.normal.copy() for v in me.vertices]
cor_attr = me.color_attributes['Cor']
vs_cor = [tuple(cor_attr.data[i].color[:3]) for i in range(len(me.vertices))]
me.calc_loop_triangles()
tris = []
pesos_amostra = []
for lt in me.loop_triangles:
    a, b, c = (vs_co[i] for i in lt.vertices)
    area = ((b - a).cross(c - a)).length / 2
    cc = (a + b + c) / 3
    reg = regiao(cc)
    w = cobertura(cc, lt.normal, reg)
    if reg == 'cauda':
        w *= 2.2
    elif reg == 'cabeca':
        w *= 2.4 if cc.z > 1.47 else 1.6
    tris.append((lt.vertices[:], reg))
    pesos_amostra.append(area * w)
acum = []
s_ = 0.0
for w in pesos_amostra:
    s_ += w
    acum.append(s_)
import bisect
# --- textura de fios (atlas 2x2): o card é largo, quem desenha os fios é o alfa ---
def gerar_textura_fios(caminho, tam=512, fios=60, semente=11):
    import numpy as np
    rng = np.random.default_rng(semente)
    W = H = tam * 2
    rgb = np.zeros((H, W), np.float32)
    alfa = np.zeros((H, W), np.float32)
    xs = np.arange(tam, dtype=np.float32)
    for ty in range(2):
        for tx in range(2):
            r_, a_ = np.zeros((tam, tam), np.float32), np.zeros((tam, tam), np.float32)
            for _ in range(fios):
                x0 = rng.uniform(0.08, 0.92) * tam
                comp = rng.uniform(0.6, 0.99)
                larg = rng.uniform(0.028, 0.06) * tam          # meia-largura na raiz (px)
                curva = rng.uniform(-0.12, 0.12) * tam
                onda = rng.uniform(-0.02, 0.02) * tam
                brilho = rng.uniform(0.78, 1.0)
                y = np.arange(tam, dtype=np.float32) / tam    # 0 = raiz, 1 = ponta do card
                u = np.clip(y / comp, 0, 1)
                cx = x0 + curva * u * u + onda * np.sin(u * 9 + x0)
                hw = larg * (1 - u) ** 0.85
                dentro = (y <= comp)[:, None]
                cob = np.clip(hw[:, None] + 0.8 - np.abs(xs[None, :] - cx[:, None]), 0, 1) * dentro
                tom = (brilho * (0.72 + 0.28 * u))[:, None]     # raiz um pouco mais escura → ponta clara
                r_ = r_ * (1 - cob) + tom * cob
                a_ = 1 - (1 - a_) * (1 - cob)
            # base do card preenchida (cobre a pele entre os fios)
            yy = (np.arange(tam, dtype=np.float32) / tam)[:, None]
            base = np.clip(1 - yy / 0.22, 0, 1) ** 1.5 * 0.95 * np.clip(1 - np.abs(xs[None, :] / tam - 0.5) / 0.48, 0, 1) ** 0.5
            r_ = r_ * (1 - base * (1 - a_)) + 0.75 * base * (1 - a_)
            a_ = 1 - (1 - a_) * (1 - base)
            rgb[ty * tam:(ty + 1) * tam, tx * tam:(tx + 1) * tam] = r_
            alfa[ty * tam:(ty + 1) * tam, tx * tam:(tx + 1) * tam] = a_
    # cor dos pixels transparentes = cinza claro (evita borda escura no mipmap)
    rgb = np.where(alfa > 0.02, np.clip(rgb / np.maximum(alfa, 1e-3), 0, 1), 0.8)  # despremultiplica
    px = np.stack([rgb, rgb, rgb, alfa], axis=-1).astype(np.float32)
    img = bpy.data.images.new('PeloFios', W, H, alpha=True)
    img.pixels.foreach_set(px.ravel())
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    img.filepath_raw = caminho
    img.file_format = 'PNG'
    img.save()
    return img

TEX_FIOS = gerar_textura_fios(os.path.join(os.path.dirname(os.path.abspath(SAIDA)), 'texturas', 'pelo-fios.png'))
# material do pelo: cor do vértice × textura; alfa da textura recorta os fios
mp = MATS[PELO]
nt = mp.node_tree
bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
cor_n = next(n for n in nt.nodes if n.type == 'VERTEX_COLOR')
tex_n = nt.nodes.new('ShaderNodeTexImage')
tex_n.image = TEX_FIOS
mult = nt.nodes.new('ShaderNodeMix')
mult.data_type, mult.blend_type = 'RGBA', 'MULTIPLY'
mult.inputs['Factor'].default_value = 1.0
nt.links.new(cor_n.outputs['Color'], mult.inputs[6])
nt.links.new(tex_n.outputs['Color'], mult.inputs[7])
nt.links.new(mult.outputs[2], bsdf.inputs['Base Color'])
nt.links.new(tex_n.outputs['Alpha'], bsdf.inputs['Alpha'])
try:
    mp.surface_render_method = 'DITHERED'
except AttributeError:
    mp.blend_method = 'HASHED'

bm = bmesh.new()
uv_lay = bm.loops.layers.uv.new('UVMap')
TUFO_ORIGEM = []   # por vértice do pelo: índice do vértice da pele que ele segue
TUFO_NORMAL = []
TUFO_COR = []
for k in range(N_TUFOS):
    ti = bisect.bisect_left(acum, random.random() * s_)
    (i0, i1, i2), reg = tris[min(ti, len(tris) - 1)]
    r1, r2 = random.random(), random.random()
    if r1 + r2 > 1:
        r1, r2 = 1 - r1, 1 - r2
    w0, w1, w2 = 1 - r1 - r2, r1, r2
    p = vs_co[i0] * w0 + vs_co[i1] * w1 + vs_co[i2] * w2
    n = (vs_no[i0] * w0 + vs_no[i1] * w1 + vs_no[i2] * w2).normalized()
    origem = (i0, i1, i2)[max(range(3), key=lambda q: (w0, w1, w2)[q])]
    t = fluxo(p, n, reg)
    t = (Quaternion(n, random.uniform(-0.3, 0.3)) @ t).normalized()
    b = n.cross(t).normalized()
    L = comprimento(p, reg) * random.uniform(0.85, 1.4)
    W = L * random.uniform(0.55, 0.75) + 0.005
    lev = math.radians(random.uniform(8, 18) if reg != 'cauda' else random.uniform(14, 32))
    if reg == 'cabeca':
        lev *= 0.3 if p.z > 1.47 else 0.55
    eixo1 = (t * math.cos(lev) + n * math.sin(lev))
    eixo2 = (t * math.cos(lev * 0.2) - n * math.sin(lev * 0.2))   # ponta deita de volta na pele
    # leve curvatura transversal (o card abraça a pele) + torção aleatória
    p0 = p - n * 0.004
    p2 = p0 + eixo1 * L * 0.6 + eixo2 * L * 0.45 + b * random.uniform(-0.1, 0.1) * L
    vv = [[bm.verts.new(p0 - b * W / 2 - n * W * 0.06), bm.verts.new(p0 + b * W / 2 - n * W * 0.06)],
          [bm.verts.new(p2 - b * W * 0.45), bm.verts.new(p2 + b * W * 0.45)]]
    tx, ty = random.randint(0, 1), random.randint(0, 1)
    u0, u1 = tx * 0.5 + 0.004, tx * 0.5 + 0.496
    v0, v1 = ty * 0.5 + 0.004, ty * 0.5 + 0.496
    if random.random() < 0.5:
        u0, u1 = u1, u0   # espelha a variação
    f = bm.faces.new((vv[0][0], vv[0][1], vv[1][1], vv[1][0]))
    for loop, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
        loop[uv_lay].uv = uv
    cb = cor_pele(p + t * L * 0.5, n)  # cor pelo meio do fio: preto não invade o manto (e vice-versa)
    clara = sum(cb) / 3 > 0.12
    ponta = mix(cb, MANTO_PONTA if clara else PRETO_PONTA, 0.8 if clara else 0.5)
    raiz = tuple(min(1.0, x * (1.15 if clara else 0.8)) for x in cb)
    cores = [raiz, raiz, ponta, ponta]
    nn = (n * 0.9 + eixo1 * 0.1).normalized()
    for q in range(4):
        TUFO_ORIGEM.append(origem)
        TUFO_NORMAL.append(nn)
        TUFO_COR.append(cores[q])
pelo = novo_obj('Pelo', bm)
pme = pelo.data
pme.materials.clear()
for m_ in MATS:
    pme.materials.append(m_)
for p in pme.polygons:
    p.material_index = PELO
    p.use_smooth = True
attr = pme.color_attributes.new('Cor', 'FLOAT_COLOR', 'POINT')
for i, c in enumerate(TUFO_COR):
    attr.data[i].color = (*c, 1.0)
pme.normals_split_custom_set_from_vertices(TUFO_NORMAL)
print(f'[ratel] cards de pelo={N_TUFOS} tris_pelo={sum(len(p.vertices) - 2 for p in pme.polygons)}')

PELE_COPIA = me.copy()  # pele pura (pra calcular os pesos sem os acessórios)

# ======================================================================
# 7. junta peças rígidas/acessórios numa malha
# ======================================================================
top = sorted(PECAS, key=lambda o: -sum(len(p.vertices) - 2 for p in o.data.polygons))[:12]
print('[ratel] pecas pesadas:', [(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons)) for o in top])
bpy.ops.object.select_all(action='DESELECT')
for o in PECAS:
    o.select_set(True)
corpo.select_set(True)
bpy.context.view_layer.objects.active = corpo
bpy.ops.object.join()
ratel = bpy.context.active_object
ratel.name = ratel.data.name = 'Ratel'

# ======================================================================
# 8. esqueleto
# ======================================================================
C = [Vector(p) for p in CAUDA]
OSSOS = [  # nome, cabeça, cauda, pai
    ('quadril', (0, 0.02, 0.50), (0, 0.02, 0.82), None),
    ('peito', (0, 0.02, 0.82), (0, 0.02, 1.17), 'quadril'),
    ('cabeca', (0, 0.03, 1.19), (0, 0.03, 1.64), 'peito'),
] + cadeia_ossos('cauda', CAUDA, n=4, pai='quadril') + OSSOS_FITA_A + OSSOS_FITA_B
PONTEIRAS = {'cauda5', 'fitaA5', 'fitaB5'}
for s in (-1, 1):
    S = 'D' if s < 0 else 'E'
    OSSOS += [
        (f'braco.{S}', lx(OMBRO, s), lx(COTOVELO, s), 'peito'),
        (f'antebraco.{S}', lx(COTOVELO, s), lx(PULSO, s), f'braco.{S}'),
        (f'mao.{S}', lx(PULSO, s), lx(MAO_PONTA, s), f'antebraco.{S}'),
        (f'coxa.{S}', lx(QUADRIL_P, s), lx(JOELHO, s), 'quadril'),
        (f'canela.{S}', lx(JOELHO, s), lx(TORNOZELO, s), f'coxa.{S}'),
        (f'pe.{S}', lx(TORNOZELO, s), lx(DEDO_PE, s), f'canela.{S}'),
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
    b.head, b.tail, b.roll = Vector(h), Vector(t), 0
    if pai:
        b.parent = arm_d.edit_bones[pai]
bpy.ops.object.mode_set(mode='OBJECT')

# --- pesos da pele: bone heat só nos ossos do corpo, num objeto temporário com a pele pura ---
n_pele = len(vs_co)
pele_tmp = bpy.data.objects.new('PeleTmp', PELE_COPIA)
colecao.objects.link(pele_tmp)
for b in arm_d.bones:
    b.use_deform = not b.name.startswith('fita') and b.name not in PONTEIRAS
bpy.ops.object.select_all(action='DESELECT')
pele_tmp.select_set(True)
arm.select_set(True)
bpy.context.view_layer.objects.active = arm
ok_heat = True
try:
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
except Exception as e:
    ok_heat = False
    print('[ratel] bone heat falhou:', e)
for b in arm_d.bones:
    b.use_deform = b.name not in PONTEIRAS
if not ok_heat or len(pele_tmp.vertex_groups) == 0:
    f = pesos_cadeia([(n, h, t) for n, h, t, _ in OSSOS if not n.startswith('fita') and n not in PONTEIRAS], 4)
    for v in pele_tmp.data.vertices:
        for osso, w in f(v.co).items():
            vg = pele_tmp.vertex_groups.get(osso) or pele_tmp.vertex_groups.new(name=osso)
            vg.add([v.index], w, 'REPLACE')
PESOS_PELE = [[] for _ in range(n_pele)]
nomes_tmp = {g.index: g.name for g in pele_tmp.vertex_groups}
for v in pele_tmp.data.vertices:
    PESOS_PELE[v.index] = [(nomes_tmp[g.group], g.weight) for g in v.groups if g.weight > 1e-3]
for i in range(n_pele):
    for osso, w in PESOS_PELE[i]:
        vg = ratel.vertex_groups.get(osso) or ratel.vertex_groups.new(name=osso)
        vg.add([i], w, 'REPLACE')
bpy.data.objects.remove(pele_tmp)
# o grupo 'quadril' placeholder do corpo foi limpo antes; pelo segue o vértice de origem
for i, orig in enumerate(TUFO_ORIGEM):
    for osso, w in PESOS_PELE[orig]:
        vg = pelo.vertex_groups.get(osso) or pelo.vertex_groups.new(name=osso)
        vg.add([i], w, 'REPLACE')

for ob in (ratel, pelo):
    ob.parent = arm
    ob.matrix_parent_inverse = Matrix.Identity(4)
    for m_ in list(ob.modifiers):
        ob.modifiers.remove(m_)
    mod = ob.modifiers.new('Esqueleto', 'ARMATURE')
    mod.object = arm

# ======================================================================
# 9. animações — rotações em graus nos eixos do personagem (X = direita, Y = trás, Z = cima)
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
def acao(nome, frames, passo, pose_em, ciclo=True):
    act = bpy.data.actions.new(nome)
    act.use_fake_user = True
    arm.animation_data.action = act
    for f in list(range(0, frames, passo)) + [frames]:
        rots, desloc = pose_em((f % frames) / frames if ciclo else f / frames)
        chave(f, rots, desloc)
    for fc in act.fcurves:  # ciclo: tangentes contínuas na emenda
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
            kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
        if ciclo:
            fc.modifiers.new('CYCLES')
    act.use_frame_range = True
    act.frame_start, act.frame_end = 0, frames
    ACOES[nome] = act

def suave(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)

def perna(fase, amp, joelho, apoio, rolar=1.0):
    """(coxa, canela, pé) em graus. fase 0 = calcanhar tocando o chão com a perna à frente.
    Apoio: a perna varre de frente pra trás com o pé chapado (rola do calcanhar pra ponta).
    Balanço: dobra o joelho, tira o pé do chão e leva de volta à frente."""
    f = fase % 1.0
    if f < apoio:
        u = f / apoio
        coxa = -amp + 2 * amp * u
        canela = joelho * 0.16 * math.sin(math.pi * u)          # amortece o peso
        rol = (-14 * (1 - suave(u / 0.2)) + 30 * suave((u - 0.7) / 0.3)) * rolar
    else:
        u = (f - apoio) / (1 - apoio)
        coxa = amp - 2 * amp * (0.5 - 0.5 * math.cos(math.pi * u))
        canela = joelho * math.sin(math.pi * min(u / 0.85, 1.0)) ** 1.2
        rol = (30 * (1 - suave(u / 0.35)) - 14 * suave((u - 0.75) / 0.25)) * rolar
    return coxa, canela, -(coxa + canela) + rol

def ciclo_passada(amp, joelho, apoio, braco, dobra, bob, ginga, inclina, giro_q, rola, pulso=0.0):
    """Passada com o corpo vivo: o quadril rola pro lado do pé de apoio (gingado de ratel),
    sobe e desce 2x por ciclo, o tronco gira ao contrário do quadril e balança um pouco depois dele
    (sobreposição), a cabeça compensa pra ficar estável e os braços vão soltos com o cotovelo atrasado."""
    def pose(t):
        a = 2 * math.pi * t
        # sem rebolado: quadril rola/gira pouco e o tronco + cabeça anulam o balanço (ombros e olhar nivelados)
        rq, gq = rola * 0.4, giro_q * 0.55
        cd, ce = perna(t, amp, joelho, apoio), perna(t + 0.5, amp, joelho, apoio)
        bd = braco * math.cos(a - 0.3)
        queda = math.cos(4 * math.pi * (t - 0.06))          # 1 = mais baixo (logo depois do contato)
        rots = {
            'coxa.D': (cd[0], 2, 0), 'canela.D': (cd[1], 0, 0), 'pe.D': (cd[2], 0, 0),
            'coxa.E': (ce[0], -2, 0), 'canela.E': (ce[1], 0, 0), 'pe.E': (ce[2], 0, 0),
            # quadril: gira (Z) acompanhando a perna e rola (Y) pro lado do apoio
            'quadril': (2 * queda, rq * math.sin(a + 0.3), gq * math.cos(a)),
            'peito': (inclina + 2.5 * math.cos(4 * math.pi * t - 0.9) + pulso * queda,
                      -rq * 0.9 * math.sin(a + 0.22), -gq * 1.5 * math.cos(a - 0.2)),
            'cabeca': (-inclina * 0.75 - 2 * math.cos(4 * math.pi * t - 1.6), -rq * 0.1 * math.sin(a + 0.1),
                       gq * 0.45 * math.cos(a - 0.4)),
            'braco.D': (bd, 10 + 1.5 * math.sin(a), 0), 'braco.E': (-bd, -10 + 1.5 * math.sin(a), 0),
            'antebraco.D': (-dobra - 0.45 * braco * max(0, -math.cos(a - 0.9)), 0, 0),
            'antebraco.E': (-dobra - 0.45 * braco * max(0, math.cos(a - 0.9)), 0, 0),
            'mao.D': (-8 * math.cos(a - 1.3), 0, 0), 'mao.E': (8 * math.cos(a - 1.3), 0, 0),
            'cauda1': (4, 0, 8 * math.sin(a - 0.6)),
        }
        z = -bob * queda
        x = -ginga * 0.45 * math.sin(a + 0.3)
        return rots, (x, 0, z)
    return pose

def pose_parado(t):
    a = 2 * math.pi * t
    s1, s2 = math.sin(a), math.sin(2 * a)
    joelho = 6 + 2 * s1
    rots = {'peito': (-2 * s1, 0, 1.5 * math.sin(a + 1)), 'cabeca': (2 * s1, 0, 6 * math.sin(a + 0.6)),
            'braco.D': (2 * s1, 5 + 2 * s1, 0), 'braco.E': (-1 * s1, -5 - 2 * s1, 0),
            'antebraco.D': (-12 - 3 * s1, 0, 0), 'antebraco.E': (-12 - 3 * math.sin(a + 0.5), 0, 0),
            'cauda1': (5, 0, 7 * s1)}
    for S, k in (('D', 1), ('E', -1)):
        coxa = -joelho * 0.5 + k * 1.5 * s1
        rots[f'coxa.{S}'] = (coxa, -k * 2, 0)
        rots[f'canela.{S}'] = (joelho, 0, 0)
        rots[f'pe.{S}'] = (-(coxa + joelho), 0, 0)
    return rots, (0.008 * s1, 0, -0.012 * (1 - math.cos(a)) / 2 - 0.006)

def pose_pular(t):
    k = suave(t / 0.6)
    rots = {
        'coxa.D': (-25 - 45 * k, 0, 0), 'canela.D': (20 + 75 * k, 0, 0), 'pe.D': (25 - 20 * k, 0, 0),
        'coxa.E': (-10 - 20 * k, 0, 0), 'canela.E': (25 + 35 * k, 0, 0), 'pe.E': (30, 0, 0),
        'braco.D': (-30, 40 + 95 * k, 0), 'braco.E': (-30, -40 - 95 * k, 0),
        'antebraco.D': (-15, 0, 0), 'antebraco.E': (-15, 0, 0),
        'peito': (-6 * k, 0, 0), 'cabeca': (-8 * k, 0, 0), 'cauda1': (-20 * k, 0, 0),
    }
    return rots, (0, 0, 0)

def pose_cair(t):
    a = 2 * math.pi * t
    s1 = math.sin(a)
    return {
        'coxa.D': (-20 + 18 * s1, 0, 0), 'canela.D': (35 - 15 * s1, 0, 0), 'pe.D': (20, 0, 0),
        'coxa.E': (-20 - 18 * s1, 0, 0), 'canela.E': (35 + 15 * s1, 0, 0), 'pe.E': (20, 0, 0),
        'braco.D': (-20, 100 + 12 * s1, 0), 'braco.E': (-20, -100 - 12 * s1, 0),
        'antebraco.D': (-30 + 15 * s1, 0, 0), 'antebraco.E': (-30 - 15 * s1, 0, 0),
        'peito': (-4, 0, 0), 'cabeca': (-10, 0, 0), 'cauda1': (25, 0, 6 * s1),
    }, (0, 0, 0)

def pose_giro(t):
    a = 2 * math.pi * t
    s1 = math.sin(a)
    return {
        'braco.D': (0, 80 + 4 * s1, 0), 'braco.E': (0, -80 - 4 * s1, 0),
        'antebraco.D': (0, 0, 0), 'antebraco.E': (0, 0, 0),
        'coxa.D': (-10, 12, 0), 'canela.D': (20, 0, 0), 'pe.D': (-10, 0, 0),
        'coxa.E': (-10, -12, 0), 'canela.E': (20, 0, 0), 'pe.E': (-10, 0, 0),
        'peito': (8, 0, 0), 'cabeca': (-6, 0, 0), 'cauda1': (30, 0, 0),
    }, (0, 0, -0.03)

# andar: 16 quadros (0,53 s), correr: 14 quadros (0,47 s) — o jogo ajusta o timeScale pela velocidade (PASSADA em Jogador.js)
acao('parado', 60, 2, pose_parado)
acao('andar', 16, 1, ciclo_passada(amp=32, joelho=78, apoio=0.56, braco=32, dobra=24, bob=0.045, ginga=0.035, inclina=7, giro_q=9, rola=7))
acao('correr', 14, 1, ciclo_passada(amp=46, joelho=115, apoio=0.38, braco=58, dobra=78, bob=0.075, ginga=0.02, inclina=18, giro_q=12, rola=4, pulso=4))
acao('pular', 12, 1, pose_pular, ciclo=False)
acao('cair', 20, 2, pose_cair)
acao('giro', 10, 2, pose_giro)
arm.animation_data.action = ACOES['parado']

tris_total = sum(len(p.vertices) - 2 for p in ratel.data.polygons) + sum(len(p.vertices) - 2 for p in pelo.data.polygons)
print(f'[ratel] triangulos={tris_total} (pelo {sum(len(p.vertices) - 2 for p in pelo.data.polygons)}) ossos={len(arm_d.bones)} acoes={list(ACOES)}')

# ======================================================================
# 10. cena de visualização
# ======================================================================
mundo = bpy.data.worlds.new('Fundo')
mundo.use_nodes = True
bg = next(n for n in mundo.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs['Color'].default_value = (0.012, 0.013, 0.022, 1)
bg.inputs['Strength'].default_value = 1.0
cena.world = mundo

def luz(nome, pos, energia, tam, cor=(1, 1, 1), alvo=(0, 0, 0.9)):
    d = bpy.data.lights.new(nome, 'AREA')
    d.energy, d.color, d.size = energia, cor, tam
    o = bpy.data.objects.new(nome, d)
    cena.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()

luz('Principal', (2.5, -3.2, 3.2), 900, 2.5, (1, 0.96, 0.9))
luz('Preenchimento', (-3.2, -2.4, 1.4), 260, 3.0, (0.7, 0.8, 1.0))
luz('Recorte1', (-2.0, 3.0, 2.4), 700, 1.5, (0.75, 0.85, 1.0))
luz('Recorte2', (2.5, 2.6, 2.0), 500, 1.5, (1.0, 0.85, 0.7))

cam_d = bpy.data.cameras.new('Câmera')
cam = bpy.data.objects.new('Câmera', cam_d)
cena.collection.objects.link(cam)
cena.camera = cam

def mirar(pos, alvo=(0, 0, 0.86), orto=None, lente=60):
    cam.location = pos
    cam.rotation_euler = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    if orto:
        cam_d.type, cam_d.ortho_scale = 'ORTHO', orto
    else:
        cam_d.type, cam_d.lens = 'PERSP', lente

ORTO = 1.70 * 430 / 393
mirar((0.9, -6, 0.86), orto=ORTO)
for motor in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
    try:
        cena.render.engine = motor
        break
    except TypeError:
        pass
cena.view_settings.view_transform = 'AgX'
cena.view_settings.look = 'AgX - Medium High Contrast'
cena.view_settings.exposure = -0.9
cena.render.resolution_x, cena.render.resolution_y = 760, 860
cena.frame_start, cena.frame_end = 0, 60

os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=SAIDA)

if RENDER:
    os.makedirs(RENDER, exist_ok=True)
    cena.render.resolution_x, cena.render.resolution_y = 380 * 2, 430 * 2
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
    for nome, pos, alvo, orto, lente in (('frente', (0.9, -6, 0.86), (0, 0, 0.86), ORTO, 0),
                                         ('lado', (6, -0.6, 0.86), (0, 0.18, 0.86), ORTO * 1.15, 0),
                                         ('costas', (-0.4, 6, 0.86), (-0.08, 0, 0.86), ORTO * 1.05, 0),
                                         ('rosto', (0.35, -1.9, 1.42), (0, 0, 1.38), None, 85)):
        mirar(pos, alvo, orto, lente or 60)
        cena.render.filepath = os.path.join(RENDER, nome + '.png')
        bpy.ops.render.render(write_still=True)
    cena.render.resolution_x, cena.render.resolution_y = 380, 430
    mirar((2.4, -5.2, 1.4), orto=ORTO * 1.1)
    quadros = {'parado': [30], 'andar': [6], 'correr': [4, 12], 'pular': [12], 'cair': [5], 'giro': [0]}
    for nome, fs in quadros.items():
        arm.animation_data.action = ACOES[nome]
        for f in fs:
            cena.frame_set(f)
            cena.render.filepath = os.path.join(RENDER, 'anim', f'{nome}-{f:02d}.png')
            bpy.ops.render.render(write_still=True)
    arm.animation_data.action = ACOES['parado']
    cena.frame_set(0)

# ======================================================================
# 11. exporta .glb (malhas + esqueleto + 6 clipes)
# ======================================================================

def compactar_glb(caminho):
    """Pós-processo do .glb: WEIGHTS_0 → uint8 normalizado (glTF puro), COLOR_0 → uint16 normalizado,
    NORMAL → int8 normalizado (KHR_mesh_quantization, lido nativamente pelo GLTFLoader do three)."""
    import json, struct
    import numpy as np
    dados = open(caminho, 'rb').read()
    tam_json = struct.unpack('<I', dados[12:16])[0]
    j = json.loads(dados[20:20 + tam_json])
    ini_bin = 20 + tam_json
    binario = dados[ini_bin + 8: ini_bin + 8 + struct.unpack('<I', dados[ini_bin:ini_bin + 4])[0]]
    views, accs = j['bufferViews'], j['accessors']
    N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    novos = {}  # índice da view → bytes

    def ler(a):
        v = views[a['bufferView']]
        ini = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        n = a['count'] * N[a['type']]
        return np.frombuffer(binario, dtype=np.float32, count=n, offset=ini).reshape(a['count'], N[a['type']])

    def trocar(a, arr, comp):
        views.append({'buffer': 0, 'byteLength': arr.nbytes, 'target': 34962})
        novos[len(views) - 1] = arr.tobytes()
        a['bufferView'] = len(views) - 1
        a.pop('byteOffset', None)
        a['componentType'] = comp
        a['normalized'] = True
        a.pop('min', None)
        a.pop('max', None)

    feitos = set()
    for m in j['meshes']:
        for pr in m['primitives']:
            at = pr['attributes']
            for nome, i in at.items():
                a = accs[i]
                if i in feitos or a['componentType'] != 5126:
                    continue
                if nome.startswith('WEIGHTS_'):
                    w = ler(a)
                    q = np.floor(w * 255 + 0.5).astype(np.int32)
                    falta = 255 - q.sum(axis=1)
                    q[np.arange(len(q)), q.argmax(axis=1)] += falta
                    trocar(a, np.clip(q, 0, 255).astype(np.uint8), 5121)
                elif nome.startswith('TEXCOORD_'):
                    uv = ler(a)
                    if uv.min() >= 0 and uv.max() <= 1:
                        trocar(a, np.clip(np.round(uv * 65535), 0, 65535).astype(np.uint16), 5123)
                elif nome.startswith('COLOR_'):
                    trocar(a, np.clip(np.round(ler(a) * 65535), 0, 65535).astype(np.uint16), 5123)
                elif nome == 'NORMAL':
                    n = ler(a)
                    q = np.clip(np.round(n * 127), -127, 127).astype(np.int8)
                    q = np.concatenate([q, np.zeros((len(q), 1), np.int8)], axis=1)  # vec3 int8 alinhado em 4 bytes
                    views.append({'buffer': 0, 'byteLength': q.nbytes, 'byteStride': 4, 'target': 34962})
                    novos[len(views) - 1] = q.tobytes()
                    a['bufferView'] = len(views) - 1
                    a.pop('byteOffset', None)
                    a['componentType'] = 5120
                    a['normalized'] = True
                    a.pop('min', None)
                    a.pop('max', None)
                feitos.add(i)
    # reconstrói o buffer só com as views em uso
    usadas = sorted({a['bufferView'] for a in accs if 'bufferView' in a} |
                    {im['bufferView'] for im in j.get('images', []) if 'bufferView' in im})
    remap, partes, pos = {}, [], 0
    for i in usadas:
        v = views[i]
        b = novos[i] if i in novos else binario[v.get('byteOffset', 0): v.get('byteOffset', 0) + v['byteLength']]
        pad = (-pos) % 4
        partes.append(b'\0' * pad)
        pos += pad
        nv = dict(v)
        nv['byteOffset'] = pos
        nv['byteLength'] = len(b)
        partes.append(b)
        pos += len(b)
        remap[i] = len(remap)
        v['_novo'] = nv
    j['bufferViews'] = [views[i]['_novo'] for i in usadas]
    for a in accs:
        if 'bufferView' in a:
            a['bufferView'] = remap[a['bufferView']]
    for im in j.get('images', []):
        if 'bufferView' in im:
            im['bufferView'] = remap[im['bufferView']]
    novo_bin = b''.join(partes)
    novo_bin += b'\0' * ((-len(novo_bin)) % 4)
    j['buffers'] = [{'byteLength': len(novo_bin)}]
    for m in j.get('materials', []):
        if m.get('name') == 'Pelo':
            m['alphaMode'] = 'MASK'
            m['alphaCutoff'] = 0.4
            m['doubleSided'] = True
    for k in ('extensionsUsed', 'extensionsRequired'):
        j[k] = sorted(set(j.get(k, [])) | {'KHR_mesh_quantization'})
    js = json.dumps(j, separators=(',', ':')).encode()
    js += b' ' * ((-len(js)) % 4)
    total = 12 + 8 + len(js) + 8 + len(novo_bin)
    with open(caminho, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        f.write(struct.pack('<II', len(novo_bin), 0x004E4942) + novo_bin)

if GLB:
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
    bpy.ops.object.select_all(action='DESELECT')
    for o in (arm, ratel, pelo):
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm
    os.makedirs(os.path.dirname(GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_selection=True, export_apply=False,
                              export_yup=True, export_cameras=False, export_lights=False,
                              export_animations=True, export_animation_mode='ACTIONS', export_skins=True,
                              export_def_bones=False, export_vertex_color='MATERIAL')
    compactar_glb(GLB)
    print(f'[ratel] glb={GLB} ({os.path.getsize(GLB) // 1024} KB)')
