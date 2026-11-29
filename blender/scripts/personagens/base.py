"""Base compartilhada dos personagens do Ratel Smith (bpy, em segundo plano).

Cada personagem é um script curto (personagens/<id>.py) que:
  1. chama iniciar(id) e define o esqueleto (definir_esqueleto) pelos landmarks;
  2. monta o corpo em metaballs (elip / cadeia_mb) e fecha (fechar_corpo) com a função de cor;
  3. veste: cascas tiradas da própria pele (casca → roupa que deforma junto), peças (esfera, tubo, caixa…);
  4. pelo (opcional) → montar() → animar() → entregar().

Convenções (iguais às do Ratel): 1 unidade = 1 m, pés em z=0, frente = -Y (= +Z no three.js),
lado direito do personagem = -X. Ossos: quadril, peito, cabeca, braco/antebraco/mao, coxa/canela/pe (.D/.E)
+ cadeias (cauda1-4, orelhaD1-3…) com ponteira final (física de mola no jogo, game/OssosMola.js).
Clipes do glTF: parado, andar, correr, pular, cair, giro.
"""
import bpy, bmesh, math, sys, os, random, bisect
from mathutils import Vector, Matrix, Euler, Quaternion, noise
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

AQUI = os.path.dirname(os.path.abspath(__file__))
BLENDER = os.path.abspath(os.path.join(AQUI, '..', '..'))
JOGO = os.path.abspath(os.path.join(BLENDER, '..'))  # a pasta blender/ fica na raiz do jogo

# ======================================================================
# util
# ======================================================================
def ss(a, b, x):
    if a == b:
        return 1.0 if x >= b else 0.0
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)

def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))

def mul(c, k):
    return tuple(min(1.0, x * k) for x in c)

def V(*a):
    return Vector(a[0] if len(a) == 1 else a)

def ruido(p, escala=1.0):
    return noise.noise(Vector(p) * escala)

def lx(p, s):
    """espelha um landmark do lado esquerdo (+X) pro lado s (-1 = direito)."""
    return Vector((s * p[0], p[1], p[2]))

def srgb(h):
    """'#rrggbb' → rgb linear"""
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def lado(s):
    return 'D' if s < 0 else 'E'

# ======================================================================
# estado do personagem atual
# ======================================================================
cena = colecao = None
ID = ''
ARGS = []
PECAS = []
MATS = []
PELE, PELO, BRILHO, COURO, METAL, TECIDO, NARIZ, ESCAMA, BORRACHA = range(9)
CORPO = ME = BVH = None
COR_PELE = None
COBERTOS = []      # funções (co, n) -> bool das cascas (sem pelo embaixo)
EVITAR = []        # (centro, raio) sem pelo (olhos, nariz, boca…)
OSSOS = []         # (nome, cabeça, cauda, pai)
PONTEIRAS = set()
FORA_DA_PELE = set()   # ossos que não entram no bone heat (cadeias de pano, orelhas separadas…)
L = {}
ACOES = {}
ARM = PERSONAGEM = PELO_OB = None
N_PELE = 0
PESOS_PELE = []

def iniciar(ident, semente=7):
    global cena, colecao, ID, ARGS, PECAS, MATS, CORPO, ME, BVH, COBERTOS, EVITAR, OSSOS, PONTEIRAS, FORA_DA_PELE, ACOES
    ID = ident
    ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    random.seed(semente)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    cena = bpy.context.scene
    cena.render.fps = 30
    colecao = bpy.data.collections.new(ident)
    cena.collection.children.link(colecao)
    PECAS, COBERTOS, EVITAR, OSSOS, ACOES = [], [], [], [], {}
    PONTEIRAS, FORA_DA_PELE = set(), set()
    CORPO = ME = BVH = None
    MATS = [
        material('Pele', 0.8, spec=0.25),
        material('Pelo', 0.75, dupla=True, spec=0.2),
        material('Brilho', 0.18, coat=0.6),
        material('Couro', 0.55, spec=0.4),
        material('Metal', 0.3, metal=1.0),
        material('Tecido', 0.88, dupla=True, spec=0.18),
        material('Nariz', 0.38, coat=0.25, spec=0.45),
        material('Escama', 0.55, spec=0.42),
        material('Borracha', 0.7, spec=0.3),
    ]
    print(f'[{ID}] iniciando')

def caminhos():
    """(blend, pasta_render, glb) — argumentos opcionais depois de --; "" desliga."""
    blend = ARGS[0] if len(ARGS) > 0 and ARGS[0] else os.path.join(BLENDER, 'personagens', f'{ID}.blend')
    render = ARGS[1] if len(ARGS) > 1 else os.path.join(BLENDER, 'renders', 'personagens', ID)
    glb = ARGS[2] if len(ARGS) > 2 else os.path.join(JOGO, 'public', 'modelos', 'personagens', f'{ID}.glb')
    return blend, render or None, glb or None

# ======================================================================
# materiais (cor no vértice, atributo "Cor")
# ======================================================================
def material(nome, rough, metal=0.0, coat=0.0, dupla=False, spec=0.5):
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
    m.use_backface_culling = not dupla
    return m

# ======================================================================
# peças (bmesh → objeto com cor, material e pesos)
# ======================================================================
def novo_obj(nome, bm):
    me = bpy.data.meshes.new(nome)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(nome, me)
    colecao.objects.link(ob)
    return ob

def assar(ob):
    """Aplica modificadores e transform → malha simples em coordenadas do mundo."""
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

def finalizar(ob, cor, peso, mat=PELE, suave=True, origem=None):
    """cor: rgb ou f(co, normal)->rgb
    peso: nome do osso | f(co)->{osso: w} | 'pele' (copia do vértice de pele mais próximo)
    mat: índice ou f(centro, normal)->índice
    origem: lista (por vértice) do índice do vértice da pele que ele copia (cascas)"""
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
    org = me.attributes.new('origem', 'INT', 'POINT')
    if origem is not None:
        for i, o in enumerate(origem):
            org.data[i].value = o + 1
    elif peso == 'pele':
        for i in range(len(me.vertices)):
            org.data[i].value = -1
    else:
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

def esfera(nome, centro, raios, cor, peso, mat=PELE, suave=True, **kw):
    return finalizar(novo_obj(nome, bm_esfera(centro, raios, **kw)), cor, peso, mat, suave)

def base_ortonormal(d):
    d = Vector(d).normalized()
    a = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
    x = a.cross(d).normalized()
    return x, d.cross(x), d

def tubo_bm(pontos, raios, lados=12, tampa=True, perfil=None, ref0=None):
    """Tubo ao longo de uma polilinha (raio por ponto). perfil(ang)->escala radial opcional."""
    bm = bmesh.new()
    pts = [Vector(p) for p in pontos]
    if not isinstance(raios, (list, tuple)):
        raios = [raios] * len(pts)
    aneis = []
    ref = Vector(ref0) if ref0 else None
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
        for idx, inv in ((0, True), (len(aneis) - 1, False)):
            if raios[idx] > 1e-4:
                bm.faces.new(list(reversed(aneis[idx])) if inv else aneis[idx])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm

def tubo(nome, pontos, raios, cor, peso, mat=PELE, lados=10, tampa=True, perfil=None, suave=True):
    return finalizar(novo_obj(nome, tubo_bm(pontos, raios, lados, tampa, perfil)), cor, peso, mat, suave)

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

def caixa_bm(centro, tam, rq=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    rq = rq or Quaternion()
    if not isinstance(rq, Quaternion):
        rq = Euler(rq).to_quaternion()
    bmesh.ops.transform(bm, matrix=Matrix.Translation(centro) @ rq.to_matrix().to_4x4() @ Matrix.Diagonal((*tam, 1)), verts=bm.verts)
    return bm

def caixa(nome, centro, tam, cor, peso, mat=COURO, rq=None, bisel=0.0, seg=2, suave=False):
    ob = novo_obj(nome, caixa_bm(centro, tam, rq))
    if bisel:
        bv = ob.modifiers.new('B', 'BEVEL')
        bv.width, bv.segments = bisel, seg
    return finalizar(ob, cor, peso, mat, suave)

def cilindro_bm(centro, eixo, raio, altura, seg=24, raio2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=raio, radius2=raio if raio2 is None else raio2, depth=altura)
    rq = Vector(eixo).normalized().to_track_quat('Z', 'Y')
    bmesh.ops.transform(bm, matrix=Matrix.Translation(centro) @ rq.to_matrix().to_4x4(), verts=bm.verts)
    return bm

def cilindro(nome, centro, eixo, raio, altura, cor, peso, mat=METAL, seg=24, raio2=None, bisel=0.0, suave=False):
    ob = novo_obj(nome, cilindro_bm(centro, eixo, raio, altura, seg, raio2))
    if bisel:
        bv = ob.modifiers.new('B', 'BEVEL')
        bv.width, bv.segments = bisel, 2
        bv.limit_method = 'ANGLE'
    return finalizar(ob, cor, peso, mat, suave)

def pesos_cadeia(ossos, potencia=4):
    """Peso por distância inversa aos segmentos [(nome, cabeça, cauda)] (os 2 mais próximos)."""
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

def dist_seg(co, a, b):
    a, b = Vector(a), Vector(b)
    ab = b - a
    u = max(0.0, min(1.0, (co - a).dot(ab) / ab.length_squared))
    return (co - (a + ab * u)).length, u

# ======================================================================
# esqueleto (definido cedo: o pelo e as roupas usam os segmentos)
# ======================================================================
def cadeia_ossos(prefixo, pts, n=4, pai='peito'):
    """n ossos ao longo da spline + ponteira (não deforma; dá o comprimento do último osso pra física)."""
    juntas = [p for p, _ in catmull(pts, n + 1)]
    ossos = []
    for i in range(n):
        ossos.append((f'{prefixo}{i + 1}', juntas[i], juntas[i + 1], pai if i == 0 else f'{prefixo}{i}'))
    d = juntas[-1] - juntas[-2]
    ossos.append((f'{prefixo}{n + 1}', juntas[-1], juntas[-1] + d * 0.5, f'{prefixo}{n}'))
    PONTEIRAS.add(f'{prefixo}{n + 1}')
    return ossos

def definir_esqueleto(lm, cadeias=()):
    """lm: QUADRIL (z, y), PEITO_Z, PESCOCO_Z, TOPO_Z, OMBRO, COTOVELO, PULSO, MAO_PONTA, QUADRIL_P, JOELHO,
    TORNOZELO, DEDO_PE (lado esquerdo, +X); opcional COLUNA_Y.
    cadeias: [(prefixo, pontos, pai, n, na_pele)]"""
    global OSSOS, L
    L = lm
    y = lm.get('COLUNA_Y', 0.02)
    yc = lm.get('CABECA_Y', y)
    OSSOS = [
        ('quadril', (0, y, lm['QUADRIL_Z']), (0, y, lm['PEITO_Z']), None),
        ('peito', (0, y, lm['PEITO_Z']), (0, y, lm['PESCOCO_Z'] - 0.02), 'quadril'),
        ('cabeca', (0, yc, lm['PESCOCO_Z']), (0, yc, lm['TOPO_Z']), 'peito'),
    ]
    for s in (-1, 1):
        S = lado(s)
        OSSOS += [
            (f'braco.{S}', lx(lm['OMBRO'], s), lx(lm['COTOVELO'], s), 'peito'),
            (f'antebraco.{S}', lx(lm['COTOVELO'], s), lx(lm['PULSO'], s), f'braco.{S}'),
            (f'mao.{S}', lx(lm['PULSO'], s), lx(lm['MAO_PONTA'], s), f'antebraco.{S}'),
            (f'coxa.{S}', lx(lm['QUADRIL_P'], s), lx(lm['JOELHO'], s), 'quadril'),
            (f'canela.{S}', lx(lm['JOELHO'], s), lx(lm['TORNOZELO'], s), f'coxa.{S}'),
            (f'pe.{S}', lx(lm['TORNOZELO'], s), lx(lm['DEDO_PE'], s), f'canela.{S}'),
        ]
    for prefixo, pts, pai, n, na_pele in cadeias:
        ossos = cadeia_ossos(prefixo, pts, n, pai)
        OSSOS += ossos
        if not na_pele:
            FORA_DA_PELE.update(o[0] for o in ossos)

def osso(nome):
    for o in OSSOS:
        if o[0] == nome:
            return Vector(o[1]), Vector(o[2])
    raise KeyError(nome)

def segs_osso(*nomes):
    """[(nome, cabeça, cauda)] pra pesos_cadeia"""
    return [(n, *osso(n)) for n in nomes]

def _segs_pele():
    return [(n, Vector(h), Vector(t)) for n, h, t, _ in OSSOS if n not in PONTEIRAS and n not in FORA_DA_PELE]

_SEGS = None
KD = None
def _qual_osso_dist(co):
    global _SEGS
    if _SEGS is None or _SEGS[0] is not OSSOS:
        _SEGS = (OSSOS, _segs_pele())
    best = (None, 0, 9e9)
    for n, a, b in _SEGS[1]:
        d, u = dist_seg(co, a, b)
        if d < best[2]:
            best = (n, u, d)
    return best

def peso_em(co):
    """pesos (lista (osso, w)) do vértice de pele mais próximo."""
    return PESOS_PELE[KD.find(Vector(co))[1]]

def qual_osso(co):
    """(nome, u ao longo do osso, distância) do osso dominante (pelo bone heat da pele)."""
    if KD is None or not PESOS_PELE:
        return _qual_osso_dist(co)
    ws = peso_em(co)
    if not ws:
        return _qual_osso_dist(co)
    n = max(ws, key=lambda kv: kv[1])[0]
    a, b = osso(n)
    d, u = dist_seg(Vector(co), a, b)
    return (n, u, d)

def regiao(co):
    n, u, d = qual_osso(co)
    if n.startswith('cabeca'):
        return 'cabeca'
    if n.startswith(('braco', 'antebraco', 'mao')):
        return 'braco'
    if n.startswith(('coxa', 'canela', 'pe.')):
        return 'perna'
    if n.startswith('cauda'):
        return 'cauda'
    if n in ('quadril', 'peito'):
        return 'tronco'
    return 'extra'

# ======================================================================
# corpo (metaballs)
# ======================================================================
K = 0.575  # superfície efetiva de um metaball isolado / raio
_MB = None

def metaball(res=0.0115):
    global _MB
    mb = bpy.data.metaballs.new('Pele')
    mb.resolution = mb.render_resolution = res
    mb.threshold = 0.6
    ob = bpy.data.objects.new('Pele', mb)
    cena.collection.objects.link(ob)
    _MB = mb
    return mb

def metaball_separado(nome, res=None):
    """Outra família de metaball (nome sem ponto): não funde com a pele — ex. braço com vão até a barriga.
    O fechar_corpo junta todas as famílias numa malha só."""
    mb = bpy.data.metaballs.new(nome)
    mb.resolution = mb.render_resolution = res or _MB.resolution
    mb.threshold = _MB.threshold
    ob = bpy.data.objects.new(nome, mb)
    cena.collection.objects.link(ob)
    return mb

def elip(c, r, rot=(0, 0, 0), neg=False, rigidez=2.0, mb=None):
    mb = mb or _MB
    if not isinstance(r, (list, tuple, Vector)):
        r = (r, r, r)
    m = min(r)
    e = mb.elements.new(type='ELLIPSOID')
    e.co = c
    e.radius = m / K
    e.size_x, e.size_y, e.size_z = r[0] / m, r[1] / m, r[2] / m
    e.rotation = rot if isinstance(rot, Quaternion) else Euler(rot).to_quaternion()
    e.use_negative = neg
    e.stiffness = rigidez
    return e

def par(c, r, rot=(0, 0, 0), **kw):
    """elip espelhado nos dois lados (c e rot do lado esquerdo +X)."""
    for s_ in (-1, 1):
        elip(lx(c, s_), r, (rot[0], rot[1] * s_, rot[2] * s_), **kw)

def cadeia_mb(pts, raios, mb=None):
    for i in range(len(pts) - 1):
        a, b = Vector(pts[i]), Vector(pts[i + 1])
        n = max(2, int((b - a).length / (min(raios[i], raios[i + 1]) * 0.55)) + 1)
        for j in range(n if i == len(pts) - 2 else n - 1):
            t = j / (n - 1)
            r = raios[i] + (raios[i + 1] - raios[i]) * t
            elip(a.lerp(b, t), (r, r, r), mb=mb)

def fechar_corpo(cor, tris=15000, deslocar=None):
    """Converte os metaballs em malha (decimada até ~tris), aplica o deslocamento opcional
    (f(co, normal) -> metros ao longo da normal: escamas, rugas) e pinta com cor(co, n)."""
    global CORPO, ME, BVH, COR_PELE, N_PELE
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(bpy.data.objects['Pele'].evaluated_get(dg))
    familias = [o for o in cena.objects if o.type == 'META' and o.name != 'Pele' and '.' not in o.name]
    if familias:
        bm = bmesh.new()
        bm.from_mesh(me)
        for o in familias:
            m2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
            bm.from_mesh(m2)
            bpy.data.meshes.remove(m2)
        bm.to_mesh(me)
        bm.free()
    for o in [o for o in cena.objects if o.type == 'META']:
        bpy.data.objects.remove(o)
    corpo = bpy.data.objects.new('Corpo', me)
    colecao.objects.link(corpo)
    total = max(sum(len(p.vertices) - 2 for p in me.polygons), 1)
    if total > tris:
        dec = corpo.modifiers.new('Dec', 'DECIMATE')
        dec.ratio = tris / total
    corpo = assar(corpo)
    me = corpo.data
    if deslocar:
        cos = [v.co.copy() for v in me.vertices]
        nos = [v.normal.copy() for v in me.vertices]
        for v, co, n in zip(me.vertices, cos, nos):
            v.co = co + n * deslocar(co, n)
        me.update()
    COR_PELE = cor
    # pesos (bone heat) antes da cor: assim qual_osso() dentro de cor(...) já usa as regiões certas
    ME = corpo.data
    N_PELE = len(ME.vertices)
    BVH = BVHTree.FromPolygons([v.co.copy() for v in ME.vertices], [tuple(p.vertices) for p in ME.polygons])
    _calcular_pesos()
    CORPO = finalizar(corpo, cor, 'quadril', PELE)
    PECAS.pop()
    CORPO.vertex_groups.clear()
    ME = CORPO.data
    zs = [v.co.z for v in ME.vertices]
    print(f'[{ID}] corpo: {len(ME.vertices)} verts, z {min(zs):.3f}..{max(zs):.3f}')
    return CORPO

def material_por_face(f):
    """troca o material das faces da pele (f(centro, normal) -> índice)."""
    for p in ME.polygons:
        p.material_index = f(p.center, p.normal)

# ======================================================================
# consultas na superfície
# ======================================================================
# ======================================================================
# braço x tronco pela geometria (o bone heat joga a lateral do tronco no braço quando eles encostam)
# ======================================================================
_BRACO_SEGS = {}
def _raio_braco(p, eixo, s):
    """raio da pele do braço em p (mediana dos raios pro lado de fora)."""
    eixo = eixo.normalized()
    lat = (Vector((s, 0, 0)) - eixo * eixo.x).normalized()
    out = eixo.cross(lat).normalized()
    rs = []
    for k in range(9):                       # só o lado de fora (o de dentro bate no tronco)
        ang = math.radians(-80 + 20 * k)
        d = lat * math.cos(ang) + out * math.sin(ang)
        ult, o = None, p.copy()
        for _ in range(6):                   # atravessa superfícies internas (tronco sobreposto): fica a de fora
            loc, _, _, _ = raio_superficie(o, d, 0.35 - (o - p).length)
            if not loc:
                break
            ult, o = loc, loc + d * 1e-4
        if ult:
            rs.append((ult - p).length)
    rs.sort()
    return rs[len(rs) // 2] if rs else 0.1

def segs_braco(s):
    """[(a, b, raio)] ombro→cotovelo→pulso→ponta da mão do lado s."""
    if s not in _BRACO_SEGS or _BRACO_SEGS[s][0] is not BVH:
        pts = [lx(L[k], s) for k in ('OMBRO', 'COTOVELO', 'PULSO', 'MAO_PONTA')]
        segs = []
        for i in range(3):
            a, b = Vector(pts[i]), Vector(pts[i + 1])
            r = _raio_braco(a.lerp(b, 0.5), b - a, s)
            segs.append((a, b, max(min(r, segs[-1][2]), segs[-1][2] * 0.8) if segs else r))  # mão: raios batem na coxa ou escapam
        _BRACO_SEGS[s] = (BVH, segs)
        print(f'[{ID}] raios do braço {s:+d}:', [round(r, 3) for _, _, r in segs])
    return _BRACO_SEGS[s][1]

def no_braco(co, n, de_u=0.0, folga=1.35):
    """True se o vértice é pele do braço do ponto de_u do osso do braço (0 = ombro) até a mão."""
    co = Vector(co)
    s = 1 if co.x > 0 else -1
    if abs(co.x) < abs(L['OMBRO'][0]) * 0.55:
        return False
    for i, (a, b, r) in enumerate(segs_braco(s)):
        d, u = dist_seg(co, a, b)
        if i == 0 and u < de_u:
            continue
        if d > r * folga:
            continue
        ab = (b - a).normalized()
        rad = co - (a + (b - a) * u)
        rad -= ab * rad.dot(ab)
        if rad.length < 1e-5 or n.dot(rad.normalized()) > 0.15:
            return True
    return False

def anel_membro(c, eixo, folga, n=32, faixa=(0.85, 1.2), alisar=2):
    """Anel em volta de um membro fino (pulso, tornozelo, canela): mede a pele por raios em volta do eixo,
    limita os extremos à faixa x mediana (raio que escapa/bate longe não estica) e alisa. Sempre por fora da pele."""
    c, eixo = Vector(c), Vector(eixo).normalized()
    bx, by, _ = base_ortonormal(eixo)
    dirs = [bx * math.cos(2 * math.pi * k / n) + by * math.sin(2 * math.pi * k / n) for k in range(n)]
    rs = []
    for d in dirs:
        loc, _, _, _ = raio_superficie(c, d, 0.4)
        rs.append((loc - c).length if loc else None)
    ok = sorted(r for r in rs if r)
    med = ok[len(ok) // 2] if ok else 0.05
    rs = [min(max(r or med, med * faixa[0]), med * faixa[1]) for r in rs]
    for _ in range(alisar):
        rs = [max(rs[k], (rs[k - 1] + 2 * rs[k] + rs[(k + 1) % n]) / 4) for k in range(n)]
    return [c + d * (r + folga) for d, r in zip(dirs, rs)]

def linha_lateral(nome, s, z0, z1, folga, raio, cor, peso='pele', mat=TECIDO, n=28):
    """Linha (pesponto, vivo, listra) descendo pela lateral de fora da perna do lado s, de z0 a z1,
    seguindo o eixo quadril→joelho→tornozelo. Tubo de verdade: não borra como pintura por vértice."""
    cadeia = [lx(L[k], s) for k in ('QUADRIL_P', 'JOELHO', 'TORNOZELO')]
    def eixo_y(z):
        for p, q in zip(cadeia, cadeia[1:]):
            if q[2] <= z <= p[2]:
                return p[1] + (q[1] - p[1]) * (p[2] - z) / (p[2] - q[2])
        return cadeia[0][1] if z > cadeia[0][2] else cadeia[-1][1]
    pts = []
    for k in range(n):
        z = z0 + (z1 - z0) * k / (n - 1)
        # atravessa tudo de fora pra dentro e fica com a última superfície antes do eixo da perna
        # (a primeira pode ser o braço pendurado do lado)
        ex = s * abs(cadeia[0][0])
        o, achado = Vector((s * 0.9, eixo_y(z), z)), None
        for _ in range(8):
            loc, nor, _, _ = raio_superficie(o, (-s, 0, 0), 1.0)
            if not loc or loc.x * s < ex * s:
                break
            achado, o = loc, loc + Vector((-s, 0, 0)) * 1e-4
        if achado:
            pts.append(achado + Vector((s, 0, 0)) * folga)
    if len(pts) < 4:
        return None
    pts = [pts[0]] + [(pts[i - 1] + 2 * pts[i] + pts[i + 1]) / 4 for i in range(1, len(pts) - 1)] + [pts[-1]]
    return tubo(nome, pts, raio, cor, peso, mat, lados=6)

def retalho_lateral(nome, osso_nome, s, zc, alt, abertura, folga, esp, cor, peso='pele', mat=TECIDO, nu=10, nv=8):
    """Placa curva colada na lateral de fora de um membro (bolso cargo, aba): raios de fora pra dentro em volta
    do eixo do osso, de zc-alt/2 a zc+alt/2, abrindo `abertura` graus. Devolve a grade de pontos."""
    a, b = osso(osso_nome)
    grade = []
    for j in range(nv):
        z = zc - alt / 2 + alt * j / (nv - 1)
        t = min(max((a.z - z) / (a.z - b.z), 0.0), 1.0) if abs(a.z - b.z) > 1e-6 else 0.5
        eixo = a.lerp(b, t)
        linha = []
        for i in range(nu):
            ang = math.radians(-abertura / 2 + abertura * i / (nu - 1))
            d = Vector((s * math.cos(ang), math.sin(ang), 0))
            o = Vector((eixo.x, eixo.y, z))
            loc, nor, _, _ = raio_superficie(o + d * 0.6, -d, 1.0)
            linha.append(loc + nor * folga if loc else o + d * 0.2)
        grade.append(linha)
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in l] for l in grade]
    for j in range(nv - 1):
        for i in range(nu - 1):
            bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = novo_obj(nome, bm)
    ob.modifiers.new('S', 'SOLIDIFY').thickness = esp
    bv = ob.modifiers.new('B', 'BEVEL')
    bv.width, bv.segments = min(0.003, esp * 0.3), 2
    finalizar(ob, cor, peso, mat)
    return grade

def raio_superficie(origem, direcao, dist=2.0):
    hit = BVH.ray_cast(Vector(origem), Vector(direcao).normalized(), dist)
    return hit if hit[0] is not None else (None, None, None, None)

def na_frente(x, z, folga=0.0, y0=-2.0):
    """Ponto na superfície da frente (raio vindo de -Y)."""
    loc, nor, _, _ = raio_superficie((x, y0, z), (0, 1, 0), 4.0)
    return (loc + nor * folga, nor) if loc else (Vector((x, -0.2, z)), Vector((0, -1, 0)))

def nas_costas(x, z, folga=0.0):
    loc, nor, _, _ = raio_superficie((x, 2.0, z), (0, -1, 0), 4.0)
    return (loc + nor * folga, nor) if loc else (Vector((x, 0.2, z)), Vector((0, 1, 0)))

def mais_perto(co):
    loc, nor, i, d = BVH.find_nearest(Vector(co))
    return loc, nor

def anel_corpo(centro, eixo, folga, n=48, ang0=0.0):
    """Anel na superfície em volta de um eixo (raios saindo do centro). θ=0 aponta pra frente (-Y)."""
    eixo = Vector(eixo).normalized()
    frente = Vector((0, -1, 0))
    frente = (frente - eixo * frente.dot(eixo))
    if frente.length < 1e-4:
        frente = Vector((1, 0, 0)) - eixo * eixo.x
    frente.normalize()
    ld = eixo.cross(frente)
    raios = []
    for k in range(n):
        a = ang0 + 2 * math.pi * k / n
        d = frente * math.cos(a) + ld * math.sin(a)
        loc, nor, _, _ = raio_superficie(Vector(centro), d, 1.5)
        raios.append((d, (loc - Vector(centro)).length if loc else None))
    achados = sorted(r for _, r in raios if r is not None)
    # sem acerto (centro fora da pele): usa a mediana dos acertos, ou a distância até a superfície mais próxima
    reserva = achados[len(achados) // 2] if achados else (mais_perto(centro)[0] - Vector(centro)).length
    return [Vector(centro) + d * ((r if r is not None and r < reserva * 2.5 else reserva) + folga) for d, r in raios]

def no_anel(centro, ang, folga=0.0):
    """ponto e direção na superfície em volta de um eixo vertical. ang=0 frente, + vai pro lado esquerdo (+X)."""
    c = Vector(centro)
    a = math.radians(ang)
    d = Vector((math.sin(a), -math.cos(a), 0))
    loc, nor, _, _ = raio_superficie(c, d, 1.5)
    r = (loc - c).length if loc else 0.2
    return c + d * (r + folga), d

# ======================================================================
# roupas: casca tirada da pele (mesmos vértices → deforma igual)
# ======================================================================
def casca(nome, dentro, folga, cor, mat=TECIDO, esp=0.008, rugas=None, suavizar=4, cobre=True):
    """dentro(co, n) -> bool por vértice da pele; folga = distância da pele; rugas(co, n) -> metros extra.
    Faz uma casca fechada (fora + dentro + borda), com a borda alisada (sem serrilhado da malha)."""
    cos = [v.co.copy() for v in ME.vertices]
    nos = [v.normal.copy() for v in ME.vertices]
    dentro_v = [dentro(c, n) for c, n in zip(cos, nos)]
    faces = [p for p in ME.polygons if all(dentro_v[i] for i in p.vertices)]
    if not faces:
        print(f'[{ID}] casca {nome}: vazia')
        return None
    usados = sorted({i for p in faces for i in p.vertices})
    # borda: arestas usadas por uma face só
    cont = {}
    for p in faces:
        vs = list(p.vertices)
        for k in range(len(vs)):
            e = tuple(sorted((vs[k], vs[(k + 1) % len(vs)])))
            cont[e] = cont.get(e, 0) + 1
    borda = [e for e, c in cont.items() if c == 1]
    viz = {}
    for a, b in borda:
        viz.setdefault(a, []).append(b)
        viz.setdefault(b, []).append(a)
    pos = {i: cos[i].copy() for i in usados}
    for _ in range(suavizar):
        novo = {}
        for i, nb in viz.items():
            if len(nb) == 2:
                novo[i] = pos[i] * 0.5 + (pos[nb[0]] + pos[nb[1]]) * 0.25
        for i, p in novo.items():
            loc, _, _, _ = BVH.find_nearest(p)
            pos[i] = loc if loc else p
    bm = bmesh.new()
    fora, dent, origem = {}, {}, []
    for i in usados:
        n = nos[i]
        extra = rugas(cos[i], n) if rugas else 0.0
        dent[i] = bm.verts.new(pos[i] + n * (folga + extra))
        origem.append(i)
    for i in usados:
        n = nos[i]
        extra = rugas(cos[i], n) if rugas else 0.0
        fora[i] = bm.verts.new(pos[i] + n * (folga + extra + esp))
        origem.append(i)
    for p in faces:
        vs = list(p.vertices)
        try:
            bm.faces.new([fora[i] for i in vs])
            bm.faces.new([dent[i] for i in reversed(vs)])
        except ValueError:
            pass
    for p in faces:
        vs = list(p.vertices)
        for k in range(len(vs)):
            a, b = vs[k], vs[(k + 1) % len(vs)]
            if cont[tuple(sorted((a, b)))] == 1:
                try:
                    bm.faces.new((fora[b], fora[a], dent[a], dent[b]))
                except ValueError:
                    pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = novo_obj(nome, bm)
    if cobre:
        COBERTOS.append(dentro)
    return finalizar(ob, cor, None, mat, origem=origem)

# ======================================================================
# rosto
# ======================================================================
def olho(nome, c, R, frente, iris=((0.8, 0.4, 0.06), (0.42, 0.16, 0.025), (0.16, 0.05, 0.01)),
         pupila='redonda', esclera=((0.72, 0.69, 0.62), (0.35, 0.32, 0.3)), tam_iris=31, tam_pupila=13, peso='cabeca'):
    """Olho com íris pintada por ângulo (pupila redonda/fenda, gradiente, anel escuro, 2 reflexos)."""
    c = Vector(c)
    frente = Vector(frente).normalized()
    brilho = (frente + Vector((-0.38, 0.0, 0.45))).normalized()
    brilho2 = (frente + Vector((0.22, 0.0, -0.2))).normalized()
    ex, ey, _ = base_ortonormal(frente)
    sp = math.sin(math.radians(tam_pupila))
    def cor_olho(co, n):
        d = (co - c).normalized()
        a = math.degrees(math.acos(max(-1, min(1, d.dot(frente)))))
        if d.dot(brilho) > 0.982 or d.dot(brilho2) > 0.996:
            return (1.0, 1.0, 0.97)
        px, py = d.dot(ex), d.dot(ey)
        if d.dot(frente) > 0:
            if pupila == 'fenda' and (px / (sp * 0.35)) ** 2 + (py / (sp * 1.9)) ** 2 < 1:
                return (0.004, 0.003, 0.003)
            if pupila == 'redonda' and a < tam_pupila:
                return (0.004, 0.003, 0.003)
            if pupila == 'horizontal' and (px / (sp * 1.6)) ** 2 + (py / (sp * 0.5)) ** 2 < 1:
                return (0.004, 0.003, 0.003)
        if a < tam_iris:
            t = a / tam_iris
            raio = 0.5 + 0.5 * math.sin(math.atan2(py, px) * 23)
            base = mix(iris[0], iris[1], ss(0.3, 0.75, t))
            base = mix(base, iris[2], ss(0.75, 1.0, t))
            return tuple(x * (0.82 + 0.3 * raio) for x in base)
        if a < tam_iris + 3:
            return tuple(x * 0.25 for x in iris[2])
        return mix(esclera[0], esclera[1], ss(70, 100, a))
    EVITAR.append((c, R * 1.25))
    return esfera(nome, c, (R,) * 3, cor_olho, peso, BRILHO, rot=frente.to_track_quat('Z', 'Y'), seg=40, aneis=40)

def palpebra(nome, c, R, plano_no, off, cor, escala=1.06, peso='cabeca', mat=PELE):
    """casca de esfera em volta do olho cortada por um plano (a parte do lado de plano_no fica)."""
    c = Vector(c)
    pn = Vector(plano_no).normalized()
    bm = bm_esfera(c, (R * escala,) * 3, seg=32, aneis=20)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=c + pn * off, plane_no=pn, clear_inner=True)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    return finalizar(novo_obj(nome, bm), cor, peso, mat)

def cilios(nome, c, R, s, frente, n=5, comp=0.035, cor=(0.01, 0.01, 0.012), peso='cabeca', inclina=0.0):
    """cílios curvos saindo da borda de cima do olho, mais compridos pro canto de fora."""
    c = Vector(c)
    frente = Vector(frente).normalized()
    ex = Vector((1, 0, 0))
    up = Vector((0, 0, 1))
    for i in range(n):
        t = i / (n - 1)
        a = math.radians(-30 + 85 * t)  # do canto de dentro pro de fora
        d = (frente * math.cos(a * 0.6) * 0.6 + up * 0.75 + ex * s * math.sin(a) * 0.8).normalized()
        d = (d + up * inclina).normalized()
        raiz = c + d * R * 1.07
        L = comp * (0.7 + 0.6 * t)
        dir1 = (d + up * 0.6 + ex * s * 0.4 * t).normalized()
        pts = [raiz, raiz + dir1 * L * 0.5, raiz + (dir1 + frente * 0.25 + ex * s * 0.4).normalized() * L]
        finalizar(novo_obj(f'{nome}.{i}', tubo_bm(pts, [0.0032, 0.0022, 0.0], lados=5)), cor, peso, PELE)

def evitar(centro, raio):
    EVITAR.append((Vector(centro), raio))

# ======================================================================
# mãos e calçados
# ======================================================================
def mao(s, cor_palma, cor_dedo, dedos=4, largura=1.0, garras=None, cor_garra=((0.06, 0.055, 0.05), (0.42, 0.41, 0.39)),
        mat=PELE, comp_dedo=0.07, grossura=1.0, unhas=None, curva=0.75, polegar=True):
    """Mão genérica: palma oval + 4 dedos (+ polegar), garras opcionais (comprimento), unhas (cor) opcional."""
    S = lado(s)
    pul, ponta = lx(L['PULSO'], s), lx(L['MAO_PONTA'], s)
    dmao = (ponta - pul).normalized()
    fora = Vector((s, 0, 0))
    fora = (fora - dmao * fora.dot(dmao)).normalized()
    frente_m = dmao.cross(fora) * s
    tam = (ponta - pul).length / 0.18
    mao_c = pul + dmao * 0.08 * tam
    M = Matrix((fora * s, frente_m, dmao)).transposed()
    rq = M.to_quaternion()
    g = grossura * tam
    esfera(f'Palma.{S}', mao_c, (0.052 * g, 0.075 * largura * tam, 0.085 * tam), cor_palma, f'mao.{S}', mat, rot=rq, seg=24, aneis=16,
           deformar=lambda v: Vector((v.x * (1 + 0.12 * v.z) + 0.12 * max(0, v.x) * (1 - v.z * v.z), v.y * (1 + 0.15 * v.z), v.z)))
    nd = dedos + (1 if polegar else 0)
    for i in range(nd):
        if i < dedos:
            off = (i - (dedos - 1) / 2) * 0.034 * largura * tam
            base_d = mao_c + dmao * 0.072 * tam + frente_m * off - fora * 0.006 * tam
            d1 = dmao
            d2 = (dmao * (1 - curva * 0.6) - fora * curva).normalized()
            comp = (comp_dedo - abs(i - (dedos - 1) / 2) * 0.007) * tam
            r0 = 0.021 * g
        else:
            base_d = mao_c + frente_m * 0.062 * tam * largura - fora * 0.022 * tam + dmao * 0.02 * tam
            d1 = (dmao * 0.5 + frente_m * 0.5 - fora * 0.4).normalized()
            d2 = (dmao * 0.5 - fora * 0.6 + frente_m * 0.2).normalized()
            comp = comp_dedo * 0.68 * tam
            r0 = 0.021 * g
        p1 = base_d + d1 * comp * 0.5
        p2 = p1 + d2 * comp * 0.5
        tubo(f'Dedo.{S}.{i}', [base_d - d1 * 0.015 * tam, base_d, p1, p2], [r0, r0 * 1.04, r0 * 0.92, r0 * 0.78], cor_dedo, f'mao.{S}', mat)
        esfera(f'Dedo.ponta.{S}.{i}', p2, (r0 * 0.78,) * 3, cor_dedo, f'mao.{S}', mat, seg=10, aneis=6)
        if garras:
            gpts = [p2 - d2 * 0.004]
            dg_ = (dmao * 0.75 - fora * 0.45).normalized()
            Lg = garras * (1 if i < dedos else 0.65) * tam
            for k in range(1, 6):
                dg_ = (dg_ - fora * 0.22).normalized()
                gpts.append(gpts[-1] + dg_ * Lg / 5)
            rr = [0.0095 * g * (1 - k / 5) ** 0.8 + 0.0005 for k in range(6)]
            rr[-1] = 0.0
            tubo(f'Garra.{S}.{i}', gpts, rr, lambda co, n, raiz=gpts[0]: mix(cor_garra[0], cor_garra[1], ss(0.004, 0.025, (co - raiz).length)),
                 f'mao.{S}', BRILHO, lados=8)
        elif unhas:
            nc = p2 + (d2 * 0.6 - fora * 0.55).normalized() * r0 * 0.55
            esfera(f'Unha.{S}.{i}', nc, (r0 * 0.6, r0 * 0.22, r0 * 0.7), unhas, f'mao.{S}', BRILHO,
                   rot=d2.to_track_quat('Z', 'Y'), seg=12, aneis=8)
    return mao_c, dmao, fora, frente_m

def tenis(s, cor_cabedal, cor_sola=(0.75, 0.74, 0.72), cor_detalhe=(0.6, 0.02, 0.05), cor_cadarco=(0.85, 0.85, 0.85),
          largura=0.13, cano=0.0, cor_cano=None, mat=COURO, bico=0.0):
    """Tênis/bota em volta do pé: sola biselada, cabeçal oval, faixa lateral, cadarços e (bota) cano no tornozelo."""
    S = lado(s)
    tor, dedo = lx(L['TORNOZELO'], s), lx(L['DEDO_PE'], s)
    calc = Vector((tor.x, tor.y + 0.05, 0.0))
    ponta = Vector((dedo.x, dedo.y - 0.04 - bico, 0.0))
    meio = (calc + ponta) / 2
    comp = (ponta - calc).length
    rq = Quaternion((0, 0, 1), math.atan2(ponta.x - calc.x, -(ponta.y - calc.y)) * -1)
    caixa(f'Sola.{S}', meio + Vector((0, 0, 0.018)), (largura, comp, 0.036), cor_sola, f'pe.{S}', BORRACHA, rq=rq, bisel=0.012, seg=3, suave=True)
    def cor_cab(co, n, meio=meio):
        rel = co - meio
        if abs(rel.x) > largura * 0.40 and 0.03 < co.z < 0.075 and abs(rel.y + comp * 0.05) < comp * 0.3:
            return cor_detalhe  # faixa lateral
        if rel.y < -comp * 0.38 and co.z < 0.06:
            return mix(cor_cabedal, cor_sola, 0.5)  # biqueira
        return mix(cor_cabedal, mul(cor_cabedal, 0.8), 0.5 + 0.5 * ruido(co, 30))
    esfera(f'Cabedal.{S}', meio + Vector((0, -comp * 0.02, 0.05)), (largura * 0.52, comp * 0.54, 0.08), cor_cab, f'pe.{S}', mat, rot=rq,
           seg=28, aneis=16, deformar=lambda v: Vector((v.x, v.y, v.z * (0.5 if v.z < 0 else 1.0) * (1 - 0.35 * max(0, -v.y)))))
    # colarinho do tornozelo
    col = tor + Vector((0, 0.01, -0.01))
    esfera(f'Colarinho.{S}', Vector((col.x, col.y, 0.105)), (largura * 0.42, largura * 0.48, 0.04), mul(cor_cabedal, 0.85), f'pe.{S}', mat, seg=20, aneis=10)
    # cadarços
    for k in range(4):
        t = k / 3
        p = meio.lerp(calc, 0.15) + (ponta - calc).normalized() * (-0.02 - t * comp * 0.28)
        loc, nor, _, _ = (None, None, None, None)
        pz = 0.1 - t * 0.035
        tubo(f'Cadarço.{S}.{k}', [p + Vector((-largura * 0.18, 0, pz)), p + Vector((0, -0.004, pz + 0.006)), p + Vector((largura * 0.18, 0, pz))],
             0.0045, cor_cadarco, f'pe.{S}', TECIDO, lados=6)
    if cano:
        can, tor2 = osso(f'canela.{S}')
        eixo = (can - tor2).normalized()
        aneis = [anel_membro(tor2.lerp(can, t), eixo, 0.012 + 0.004 * t, n=32, faixa=(0.85, 2.5)) for t in (0.0, cano * 0.5, cano)]
        bm = bmesh.new()
        vb = [[bm.verts.new(p) for p in a] for a in aneis]
        for i in range(len(vb) - 1):
            for k in range(32):
                bm.faces.new((vb[i][k], vb[i][(k + 1) % 32], vb[i + 1][(k + 1) % 32], vb[i + 1][k]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        ob = novo_obj(f'Cano.{S}', bm)
        ob.modifiers.new('S', 'SOLIDIFY').thickness = 0.012
        finalizar(ob, cor_cano or cor_cabedal, 'pele', mat)
    evitar(Vector((tor.x, tor.y, 0.06)), 0.13)

def cinto(z, h, cor, folga=0.022, mat=COURO, costura=(0.45, 0.3, 0.16), centro_y=0.02, n=72, peso='pele'):
    """Faixa em volta do corpo (acompanha a superfície) com pespontos."""
    def anel_c(dz, f):
        return anel_corpo((0, centro_y, z + dz), (0, 0, 1), f, n=n)
    bm = bmesh.new()
    camadas = [anel_c(dz, folga + 0.004 * math.cos(dz * 40)) for dz in (-h / 2, -h / 6, h / 6, h / 2)]
    vs = [[bm.verts.new(p) for p in c] for c in camadas]
    for i in range(3):
        for k in range(n):
            bm.faces.new((vs[i][k], vs[i][(k + 1) % n], vs[i + 1][(k + 1) % n], vs[i + 1][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = novo_obj('Cinto', bm)
    ob.modifiers.new('S', 'SOLIDIFY').thickness = 0.012
    finalizar(ob, lambda co, nn: mix(cor, mul(cor, 1.6), 0.25 + 0.3 * ruido(co, 22)), peso, mat)
    if costura:
        pts_all = []
        for dz in (-h / 2 + 0.009, h / 2 - 0.009):
            anel = anel_c(dz, folga + 0.014)
            for k in range(0, n, 2):
                a, b = anel[k], anel[(k + 1) % n]
                pts_all.append((a.lerp(b, 0.15), a.lerp(b, 0.6)))
        bm = bmesh.new()
        for p0, p1 in pts_all:
            t = tubo_bm([p0, p1], [0.002, 0.002], lados=4)
            me_t = bpy.data.meshes.new('t')
            t.to_mesh(me_t)
            t.free()
            bm.from_mesh(me_t)
            bpy.data.meshes.remove(me_t)
        finalizar(novo_obj('Costura.cinto', bm), costura, peso, mat)
    COBERTOS.append(lambda co, nn, z=z, h=h: abs(co.z - z) < h / 2 + 0.01 and co.y > -9)

def juntar_bm(lista):
    """junta vários bmesh num só (pra não criar centenas de objetos)."""
    bm = bmesh.new()
    for b in lista:
        me_t = bpy.data.meshes.new('t')
        b.to_mesh(me_t)
        b.free()
        bm.from_mesh(me_t)
        bpy.data.meshes.remove(me_t)
    return bm

# ======================================================================
# pelo (cards em V seguindo o fluxo, iguais aos do Ratel)
# ======================================================================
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
                larg = rng.uniform(0.028, 0.06) * tam
                curva = rng.uniform(-0.12, 0.12) * tam
                onda = rng.uniform(-0.02, 0.02) * tam
                brilho = rng.uniform(0.78, 1.0)
                y = np.arange(tam, dtype=np.float32) / tam
                u = np.clip(y / comp, 0, 1)
                cx = x0 + curva * u * u + onda * np.sin(u * 9 + x0)
                hw = larg * (1 - u) ** 0.85
                dentro = (y <= comp)[:, None]
                cob = np.clip(hw[:, None] + 0.8 - np.abs(xs[None, :] - cx[:, None]), 0, 1) * dentro
                tom = (brilho * (0.72 + 0.28 * u))[:, None]
                r_ = r_ * (1 - cob) + tom * cob
                a_ = 1 - (1 - a_) * (1 - cob)
            yy = (np.arange(tam, dtype=np.float32) / tam)[:, None]
            base = np.clip(1 - yy / 0.22, 0, 1) ** 1.5 * 0.95 * np.clip(1 - np.abs(xs[None, :] / tam - 0.5) / 0.48, 0, 1) ** 0.5
            r_ = r_ * (1 - base * (1 - a_)) + 0.75 * base * (1 - a_)
            a_ = 1 - (1 - a_) * (1 - base)
            rgb[ty * tam:(ty + 1) * tam, tx * tam:(tx + 1) * tam] = r_
            alfa[ty * tam:(ty + 1) * tam, tx * tam:(tx + 1) * tam] = a_
    rgb = np.where(alfa > 0.02, np.clip(rgb / np.maximum(alfa, 1e-3), 0, 1), 0.8)
    px = np.stack([rgb, rgb, rgb, alfa], axis=-1).astype(np.float32)
    img = bpy.data.images.new('PeloFios', W, H, alpha=True)
    img.pixels.foreach_set(px.ravel())
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    img.filepath_raw = caminho
    img.file_format = 'PNG'
    img.save()
    return img

def textura_fios():
    caminho = os.path.join(BLENDER, 'texturas', 'pelo-fios.png')
    if os.path.exists(caminho):
        img = bpy.data.images.load(caminho)
        img.name = 'PeloFios'
        return img
    return gerar_textura_fios(caminho)

def pelo(n_tufos, comprimento, nariz=None, cobertura=None, densidade=None, levantar=(8, 18), cor=None, ponta=None,
         fluxo_extra=None, largura=(0.55, 0.75)):
    """Espalha n_tufos cards de pelo na pele (fora das cascas/olhos/acessórios).
    comprimento: dict região -> m (regiões: cabeca, braco, perna, tronco, cauda, extra) ou f(co, reg) -> m
    nariz: ponto de onde o pelo do rosto 'sai' (fluxo e pelo curtinho em volta)
    cobertura(co, n, reg) -> 0..1 extra; densidade: dict região -> multiplicador
    cor(co, n) -> rgb (padrão: a cor da pele); ponta(c) -> rgb da ponta (padrão: mais clara)."""
    global PELO_OB
    cor = cor or COR_PELE
    nariz = Vector(nariz) if nariz else None
    densidade = densidade or {}
    me = ME
    vs_co = [v.co.copy() for v in me.vertices]
    vs_no = [v.normal.copy() for v in me.vertices]
    me.calc_loop_triangles()

    def comp(co, reg):
        if callable(comprimento):
            return comprimento(co, reg)
        Lr = comprimento.get(reg, comprimento.get('tronco', 0.04))
        if reg == 'cabeca' and nariz is not None:
            Lr *= 0.2 + 0.8 * ss(0.04, 0.2, (co - nariz).length)
        return Lr

    def cob(co, n, reg):
        for c, r in EVITAR:
            if (co - c).length < r:
                return 0.0
        for f in COBERTOS:
            if f(co, n):
                return 0.0
        if co.z < 0.025:
            return 0.0
        return cobertura(co, n, reg) if cobertura else 1.0

    def fluxo(co, n, reg):
        nome, u, _ = qual_osso(co)
        if reg == 'cabeca' and nariz is not None:
            v = co - nariz
            v.z *= 0.6
            if co.z < nariz.z:
                v += Vector((0, 0, -0.08))
        elif reg in ('braco', 'perna', 'cauda', 'extra'):
            a, b = osso(nome)
            v = (b - a).normalized() + (Vector((0, 0, -0.15)) if reg == 'cauda' else Vector())
        else:
            v = Vector((0, 0, -1)) + Vector((co.x, 0, 0)) * 0.6
            if co.y > 0.05:
                v += Vector((0, 0.25, 0))
        if fluxo_extra:
            v = fluxo_extra(co, n, reg, v)
        v = v - n * v.dot(n)
        if v.length < 1e-5:
            v = Vector((0, 0, -1)) - n * n.z
        return v.normalized()

    tris, pesos = [], []
    for lt in me.loop_triangles:
        a, b, c = (vs_co[i] for i in lt.vertices)
        area = ((b - a).cross(c - a)).length / 2
        cc = (a + b + c) / 3
        reg = regiao(cc)
        w = cob(cc, lt.normal, reg) * densidade.get(reg, 1.0)
        tris.append((lt.vertices[:], reg))
        pesos.append(area * w)
    acum, s_ = [], 0.0
    for w in pesos:
        s_ += w
        acum.append(s_)
    if s_ <= 0:
        print(f'[{ID}] sem área pra pelo')
        return None

    tex = textura_fios()
    mp = MATS[PELO]
    nt = mp.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    cor_n = next(n for n in nt.nodes if n.type == 'VERTEX_COLOR')
    tex_n = nt.nodes.new('ShaderNodeTexImage')
    tex_n.image = tex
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
    origem_l, normal_l, cor_l = [], [], []
    for k in range(n_tufos):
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
        Lt = comp(p, reg) * random.uniform(0.85, 1.4)
        W = Lt * random.uniform(*largura) + 0.004
        lev = math.radians(random.uniform(*levantar) * (1.6 if reg == 'cauda' else 1.0))
        if reg == 'cabeca':
            lev *= 0.45
        eixo1 = (t * math.cos(lev) + n * math.sin(lev))
        eixo2 = (t * math.cos(lev * 0.2) - n * math.sin(lev * 0.2))
        p0 = p - n * 0.003
        p2 = p0 + eixo1 * Lt * 0.6 + eixo2 * Lt * 0.45 + b * random.uniform(-0.1, 0.1) * Lt
        vv = [[bm.verts.new(p0 - b * W / 2 - n * W * 0.06), bm.verts.new(p0 + b * W / 2 - n * W * 0.06)],
              [bm.verts.new(p2 - b * W * 0.45), bm.verts.new(p2 + b * W * 0.45)]]
        tx, ty = random.randint(0, 1), random.randint(0, 1)
        u0, u1 = tx * 0.5 + 0.004, tx * 0.5 + 0.496
        v0, v1 = ty * 0.5 + 0.004, ty * 0.5 + 0.496
        if random.random() < 0.5:
            u0, u1 = u1, u0
        f = bm.faces.new((vv[0][0], vv[0][1], vv[1][1], vv[1][0]))
        for loop, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
            loop[uv_lay].uv = uv
        cb = cor(p + t * Lt * 0.5, n)
        lum = sum(cb) / 3
        pt = ponta(cb) if ponta else mix(cb, tuple(min(1.0, x * 1.9 + 0.015) for x in cb), 0.6)
        raiz = tuple(min(1.0, x * (1.3 if lum > 0.12 else 0.9)) for x in cb)
        cores = [raiz, raiz, pt, pt]
        nn = (n * 0.9 + eixo1 * 0.1).normalized()
        for q in range(4):
            origem_l.append(origem)
            normal_l.append(nn)
            cor_l.append(cores[q])
    ob = novo_obj('Pelo', bm)
    pme = ob.data
    pme.materials.clear()
    for m_ in MATS:
        pme.materials.append(m_)
    for p in pme.polygons:
        p.material_index = PELO
        p.use_smooth = True
    attr = pme.color_attributes.new('Cor', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(cor_l):
        attr.data[i].color = (*c, 1.0)
    pme.normals_split_custom_set_from_vertices(normal_l)
    ob['origem'] = 0
    PELO_OB = ob
    PELO_OB['_origem'] = origem_l
    print(f'[{ID}] cards de pelo={n_tufos}')
    return ob

# ======================================================================
# montagem: junta peças, esqueleto, pesos
# ======================================================================
def _criar_armadura():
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
    return arm

def _calcular_pesos():
    """bone heat na pele pura (só ossos de pele) → PESOS_PELE e KD (usados pelas roupas e pelo)."""
    global PESOS_PELE, KD
    arm = _criar_armadura()
    arm_d = arm.data
    pele_tmp = bpy.data.objects.new('PeleTmp', ME.copy())
    colecao.objects.link(pele_tmp)
    for b in arm_d.bones:
        b.use_deform = b.name not in PONTEIRAS and b.name not in FORA_DA_PELE
    bpy.ops.object.select_all(action='DESELECT')
    pele_tmp.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    ok = True
    try:
        bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    except Exception as e:
        ok = False
        print(f'[{ID}] bone heat falhou:', e)
    nomes_tmp = {g.index: g.name for g in pele_tmp.vertex_groups}
    pesos = [[(nomes_tmp[g.group], g.weight) for g in v.groups if g.weight > 1e-3] for v in pele_tmp.data.vertices]
    vazios = sum(1 for p in pesos if not p)
    if not ok or vazios:
        print(f'[{ID}] bone heat incompleto ({vazios} vértices sem peso) → completando por distância')
        f = pesos_cadeia(_segs_pele(), 4)
        for i, v in enumerate(pele_tmp.data.vertices):
            if not pesos[i]:
                pesos[i] = list(f(v.co).items())
    me_tmp = pele_tmp.data
    bpy.data.objects.remove(pele_tmp)
    bpy.data.meshes.remove(me_tmp)
    bpy.data.objects.remove(arm)
    bpy.data.armatures.remove(arm_d)
    PESOS_PELE = pesos
    KD = KDTree(N_PELE)
    for i, v in enumerate(ME.vertices):
        KD.insert(v.co, i)
    KD.balance()

def montar():
    global ARM, PERSONAGEM
    print(f'[{ID}] peças: {len(PECAS)}')
    bpy.ops.object.select_all(action='DESELECT')
    for o in PECAS:
        o.select_set(True)
    CORPO.select_set(True)
    bpy.context.view_layer.objects.active = CORPO
    bpy.ops.object.join()
    pers = bpy.context.active_object
    pers.name = pers.data.name = 'Corpo'
    arm = _criar_armadura()
    arm_d = arm.data
    for b in arm_d.bones:
        b.use_deform = b.name not in PONTEIRAS
    pesos = PESOS_PELE

    me = pers.data
    for i in range(N_PELE):
        for nome, w in pesos[i]:
            vg = pers.vertex_groups.get(nome) or pers.vertex_groups.new(name=nome)
            vg.add([i], w, 'REPLACE')
    # cascas (copiam o vértice de origem) e peças 'pele' (vértice de pele mais próximo)
    kd = KD
    org = me.attributes.get('origem')
    n_cop = n_prox = 0
    if org:
        vals = [0] * len(me.vertices)
        org.data.foreach_get('value', vals)
        for i in range(N_PELE, len(me.vertices)):
            o = vals[i]
            if o == 0:
                continue
            src = o - 1 if o > 0 else kd.find(me.vertices[i].co)[1]
            if o > 0:
                n_cop += 1
            else:
                n_prox += 1
            for nome, w in pesos[src]:
                vg = pers.vertex_groups.get(nome) or pers.vertex_groups.new(name=nome)
                vg.add([i], w, 'REPLACE')
        me.attributes.remove(me.attributes['origem'])
    else:
        print(f'[{ID}] AVISO: atributo origem sumiu no join')
    print(f'[{ID}] pesos: {n_cop} copiados de casca, {n_prox} pelo mais próximo')

    obs = [pers]
    if PELO_OB:
        for i, o in enumerate(PELO_OB['_origem']):
            for nome, w in pesos[o]:
                vg = PELO_OB.vertex_groups.get(nome) or PELO_OB.vertex_groups.new(name=nome)
                vg.add([i], w, 'REPLACE')
        del PELO_OB['_origem']
        del PELO_OB['origem']
        obs.append(PELO_OB)
    for ob in obs:
        ob.parent = arm
        ob.matrix_parent_inverse = Matrix.Identity(4)
        for m_ in list(ob.modifiers):
            ob.modifiers.remove(m_)
        mod = ob.modifiers.new('Esqueleto', 'ARMATURE')
        mod.object = arm
    ARM, PERSONAGEM = arm, pers
    tris = sum(len(p.vertices) - 2 for o in obs for p in o.data.polygons)
    print(f'[{ID}] triangulos={tris} ossos={len(arm_d.bones)}')

# ======================================================================
# animações — rotações em graus nos eixos do personagem (X = direita, Y = trás, Z = cima)
#   braço/perna pra baixo: X negativo = pra frente · ossos pra cima: X positivo = inclina pra frente
#   abrir braço/perna: Y positivo no lado D (-X), negativo no lado E (+X)
# ======================================================================
def suave(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)

def perna(fase, amp, joelho, apoio, rolar=1.0):
    f = fase % 1.0
    if f < apoio:
        u = f / apoio
        coxa = -amp + 2 * amp * u
        canela = joelho * 0.16 * math.sin(math.pi * u)
        rol = (-14 * (1 - suave(u / 0.2)) + 30 * suave((u - 0.7) / 0.3)) * rolar
    else:
        u = (f - apoio) / (1 - apoio)
        coxa = amp - 2 * amp * (0.5 - 0.5 * math.cos(math.pi * u))
        canela = joelho * math.sin(math.pi * min(u / 0.85, 1.0)) ** 1.2
        rol = (30 * (1 - suave(u / 0.35)) - 14 * suave((u - 0.75) / 0.25)) * rolar
    return coxa, canela, -(coxa + canela) + rol

def ciclo_passada(amp, joelho, apoio, braco, dobra, bob, ginga, inclina, giro_q, rola, pulso=0.0, abre=10, cauda=8, extra=None):
    def pose(t):
        a = 2 * math.pi * t
        # sem rebolado: quadril rola/gira pouco e o tronco + cabeça anulam o balanço (ombros e olhar nivelados)
        rq, gq = rola * 0.4, giro_q * 0.55
        cd, ce = perna(t, amp, joelho, apoio), perna(t + 0.5, amp, joelho, apoio)
        bd = braco * math.cos(a - 0.3)
        queda = math.cos(4 * math.pi * (t - 0.06))
        rots = {
            'coxa.D': (cd[0], 2, 0), 'canela.D': (cd[1], 0, 0), 'pe.D': (cd[2], 0, 0),
            'coxa.E': (ce[0], -2, 0), 'canela.E': (ce[1], 0, 0), 'pe.E': (ce[2], 0, 0),
            'quadril': (2 * queda, rq * math.sin(a + 0.3), gq * math.cos(a)),
            'peito': (inclina + 2.5 * math.cos(4 * math.pi * t - 0.9) + pulso * queda,
                      -rq * 0.9 * math.sin(a + 0.22), -gq * 1.5 * math.cos(a - 0.2)),
            'cabeca': (-inclina * 0.75 - 2 * math.cos(4 * math.pi * t - 1.6), -rq * 0.1 * math.sin(a + 0.1),
                       gq * 0.45 * math.cos(a - 0.4)),
            'braco.D': (bd, abre + 1.5 * math.sin(a), 0), 'braco.E': (-bd, -abre + 1.5 * math.sin(a), 0),
            'antebraco.D': (-dobra - 0.45 * braco * max(0, -math.cos(a - 0.9)), 0, 0),
            'antebraco.E': (-dobra - 0.45 * braco * max(0, math.cos(a - 0.9)), 0, 0),
            'mao.D': (-8 * math.cos(a - 1.3), 0, 0), 'mao.E': (8 * math.cos(a - 1.3), 0, 0),
            'cauda1': (4, 0, cauda * math.sin(a - 0.6)),
        }
        if extra:
            extra(rots, t)
        return rots, (-ginga * 0.45 * math.sin(a + 0.3), 0, -bob * queda)
    return pose

def pose_parado_padrao(abre=5, dobra=12, joelho=6, respira=1.0, cauda=7, extra=None):
    def pose(t):
        a = 2 * math.pi * t
        s1 = math.sin(a)
        jo = joelho + 2 * s1
        rots = {'peito': (-2 * s1 * respira, 0, 1.5 * math.sin(a + 1)), 'cabeca': (2 * s1, 0, 6 * math.sin(a + 0.6)),
                'braco.D': (2 * s1, abre + 2 * s1, 0), 'braco.E': (-1 * s1, -abre - 2 * s1, 0),
                'antebraco.D': (-dobra - 3 * s1, 0, 0), 'antebraco.E': (-dobra - 3 * math.sin(a + 0.5), 0, 0),
                'cauda1': (5, 0, cauda * s1)}
        for S, k in (('D', 1), ('E', -1)):
            coxa = -jo * 0.5 + k * 1.5 * s1
            rots[f'coxa.{S}'] = (coxa, -k * 2, 0)
            rots[f'canela.{S}'] = (jo, 0, 0)
            rots[f'pe.{S}'] = (-(coxa + jo), 0, 0)
        if extra:
            extra(rots, t)
        return rots, (0.008 * s1, 0, -0.012 * (1 - math.cos(a)) / 2 - 0.006)
    return pose

def pose_pular(abre=40):
    def pose(t):
        k = suave(t / 0.6)
        return {
            'coxa.D': (-25 - 45 * k, 0, 0), 'canela.D': (20 + 75 * k, 0, 0), 'pe.D': (25 - 20 * k, 0, 0),
            'coxa.E': (-10 - 20 * k, 0, 0), 'canela.E': (25 + 35 * k, 0, 0), 'pe.E': (30, 0, 0),
            'braco.D': (-30, abre + 95 * k, 0), 'braco.E': (-30, -abre - 95 * k, 0),
            'antebraco.D': (-15, 0, 0), 'antebraco.E': (-15, 0, 0),
            'peito': (-6 * k, 0, 0), 'cabeca': (-8 * k, 0, 0), 'cauda1': (-20 * k, 0, 0),
        }, (0, 0, 0)
    return pose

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
    s1 = math.sin(2 * math.pi * t)
    return {
        'braco.D': (0, 80 + 4 * s1, 0), 'braco.E': (0, -80 - 4 * s1, 0),
        'antebraco.D': (0, 0, 0), 'antebraco.E': (0, 0, 0),
        'coxa.D': (-10, 12, 0), 'canela.D': (20, 0, 0), 'pe.D': (-10, 0, 0),
        'coxa.E': (-10, -12, 0), 'canela.E': (20, 0, 0), 'pe.E': (-10, 0, 0),
        'peito': (8, 0, 0), 'cabeca': (-6, 0, 0), 'cauda1': (30, 0, 0),
    }, (0, 0, -0.03)

ANDAR = dict(amp=32, joelho=78, apoio=0.56, braco=32, dobra=24, bob=0.045, ginga=0.035, inclina=7, giro_q=9, rola=7)
CORRER = dict(amp=46, joelho=115, apoio=0.38, braco=58, dobra=78, bob=0.075, ginga=0.02, inclina=18, giro_q=12, rola=4, pulso=4)

def animar(andar=None, correr=None, parado=None, pular=None, quadros=(60, 16, 14)):
    """Gera as 6 ações. andar/correr: overrides do ciclo; parado: kwargs de pose_parado_padrao."""
    arm = ARM
    arm.animation_data_create()
    REST = {b.name: b.matrix_local.to_3x3() for b in arm.data.bones}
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
    def acao(nome, frames, passo, pose_em, ciclo=True):
        act = bpy.data.actions.new(nome)
        act.use_fake_user = True
        arm.animation_data.action = act
        for f in list(range(0, frames, passo)) + [frames]:
            rots, desloc = pose_em((f % frames) / frames if ciclo else f / frames)
            chave(f, rots, desloc)
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'BEZIER'
                kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
            if ciclo:
                fc.modifiers.new('CYCLES')
        act.use_frame_range = True
        act.frame_start, act.frame_end = 0, frames
        ACOES[nome] = act
    acao('parado', quadros[0], 2, pose_parado_padrao(**(parado or {})))
    acao('andar', quadros[1], 1, ciclo_passada(**{**ANDAR, **(andar or {})}))
    acao('correr', quadros[2], 1, ciclo_passada(**{**CORRER, **(correr or {})}))
    acao('pular', 12, 1, pose_pular(**(pular or {})), ciclo=False)
    acao('cair', 20, 2, pose_cair)
    acao('giro', 10, 2, pose_giro)
    arm.animation_data.action = ACOES['parado']

# ======================================================================
# entrega: .blend, renders de conferência e .glb compactado
# ======================================================================
def luz(nome, pos, energia, tam, cor=(1, 1, 1), alvo=(0, 0, 0.9)):
    d = bpy.data.lights.new(nome, 'AREA')
    d.energy, d.color, d.size = energia, cor, tam
    o = bpy.data.objects.new(nome, d)
    cena.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()

def compactar_glb(caminho):
    """WEIGHTS → uint8, COLOR/UV → uint16, NORMAL → int8 (KHR_mesh_quantization)."""
    import json, struct
    import numpy as np
    dados = open(caminho, 'rb').read()
    tam_json = struct.unpack('<I', dados[12:16])[0]
    j = json.loads(dados[20:20 + tam_json])
    ini_bin = 20 + tam_json
    binario = dados[ini_bin + 8: ini_bin + 8 + struct.unpack('<I', dados[ini_bin:ini_bin + 4])[0]]
    views, accs = j['bufferViews'], j['accessors']
    N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    novos = {}
    def ler(a):
        v = views[a['bufferView']]
        ini = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        n = a['count'] * N[a['type']]
        return np.frombuffer(binario, dtype=np.float32, count=n, offset=ini).reshape(a['count'], N[a['type']])
    def trocar(a, arr, comp, stride=None):
        v = {'buffer': 0, 'byteLength': arr.nbytes, 'target': 34962}
        if stride:
            v['byteStride'] = stride
        views.append(v)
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
            for nome, i in pr['attributes'].items():
                a = accs[i]
                if i in feitos or a['componentType'] != 5126:
                    continue
                if nome.startswith('WEIGHTS_'):
                    w = ler(a)
                    q = np.floor(w * 255 + 0.5).astype(np.int32)
                    q[np.arange(len(q)), q.argmax(axis=1)] += 255 - q.sum(axis=1)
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
                    q = np.concatenate([q, np.zeros((len(q), 1), np.int8)], axis=1)
                    trocar(a, q, 5120, stride=4)
                feitos.add(i)
    usadas = sorted({a['bufferView'] for a in accs if 'bufferView' in a} | {im['bufferView'] for im in j.get('images', []) if 'bufferView' in im})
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

def _repouso():
    ARM.animation_data.action = None
    for pb in ARM.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)

def entregar(altura=1.7, exposicao=-0.9, anim=True):
    blend, render, glb = caminhos()
    mundo = bpy.data.worlds.new('Fundo')
    mundo.use_nodes = True
    bg = next(n for n in mundo.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (0.012, 0.013, 0.022, 1)
    cena.world = mundo
    H = altura
    k = H / 1.7
    zc = H * 0.5
    luz('Principal', (2.5 * k, -3.2 * k, 3.2 * k), 900 * k * k, 2.5 * k, (1, 0.96, 0.9), (0, 0, zc))
    luz('Preenchimento', (-3.2 * k, -2.4 * k, 1.4 * k), 260 * k * k, 3.0 * k, (0.7, 0.8, 1.0), (0, 0, zc))
    luz('Recorte1', (-2.0 * k, 3.0 * k, 2.4 * k), 700 * k * k, 1.5 * k, (0.75, 0.85, 1.0), (0, 0, zc))
    luz('Recorte2', (2.5 * k, 2.6 * k, 2.0 * k), 500 * k * k, 1.5 * k, (1.0, 0.85, 0.7), (0, 0, zc))
    cam_d = bpy.data.cameras.new('Câmera')
    cam = bpy.data.objects.new('Câmera', cam_d)
    cena.collection.objects.link(cam)
    cena.camera = cam
    def mirar(pos, alvo, orto=None, lente=60):
        cam.location = pos
        cam.rotation_euler = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
        if orto:
            cam_d.type, cam_d.ortho_scale = 'ORTHO', orto
        else:
            cam_d.type, cam_d.lens = 'PERSP', lente
    ORTO = H * 430 / 393 * 1.06
    mirar((0.9 * k, -6 * k, zc), (0, 0, zc), ORTO)
    for motor in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
        try:
            cena.render.engine = motor
            break
        except TypeError:
            pass
    cena.view_settings.view_transform = 'AgX'
    cena.view_settings.look = 'AgX - Medium High Contrast'
    cena.view_settings.exposure = exposicao
    cena.render.resolution_x, cena.render.resolution_y = 760, 860
    cena.frame_start, cena.frame_end = 0, 60
    os.makedirs(os.path.dirname(blend), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=blend)
    print(f'[{ID}] blend={blend}')

    if render:
        os.makedirs(render, exist_ok=True)
        _repouso()
        topo = max(v.co.z for v in PERSONAGEM.data.vertices)
        rz = L.get('ROSTO_Z', topo - H * 0.15)
        ry = L.get('ROSTO_Y', -0.2)
        for nome, pos, alvo, orto, lente in (('frente', (0.9 * k, -6 * k, zc), (0, 0, zc), ORTO, 0),
                                             ('lado', (6 * k, -0.6 * k, zc), (0, 0.1 * k, zc), ORTO * 1.15, 0),
                                             ('costas', (-0.4 * k, 6 * k, zc), (0, 0, zc), ORTO * 1.05, 0),
                                             ('rosto', (0.45 * k, ry - 1.9 * k, rz + 0.04), (0, ry * 0.5, rz), None, 85)):
            mirar(pos, alvo, orto, lente or 60)
            cena.render.filepath = os.path.join(render, nome + '.png')
            bpy.ops.render.render(write_still=True)
        if anim:
            cena.render.resolution_x, cena.render.resolution_y = 380, 430
            mirar((2.4 * k, -5.2 * k, zc + 0.5 * k), (0, 0, zc), ORTO * 1.1)
            for nome, fs in {'andar': [6], 'correr': [4]}.items():
                ARM.animation_data.action = ACOES[nome]
                for f in fs:
                    cena.frame_set(f)
                    cena.render.filepath = os.path.join(render, 'anim', f'{nome}-{f:02d}.png')
                    bpy.ops.render.render(write_still=True)
        ARM.animation_data.action = ACOES['parado']
        cena.frame_set(0)

    if glb:
        _repouso()
        bpy.ops.object.select_all(action='DESELECT')
        for o in (ARM, PERSONAGEM, PELO_OB):
            if o:
                o.select_set(True)
        bpy.context.view_layer.objects.active = ARM
        os.makedirs(os.path.dirname(glb), exist_ok=True)
        bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_apply=False,
                                  export_yup=True, export_cameras=False, export_lights=False,
                                  export_animations=True, export_animation_mode='ACTIONS', export_skins=True,
                                  export_def_bones=False, export_vertex_color='MATERIAL')
        compactar_glb(glb)
        print(f'[{ID}] glb={glb} ({os.path.getsize(glb) // 1024} KB)')
