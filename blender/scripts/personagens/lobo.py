"""Lobão — lobo cinza alto e magro, malandro da quebrada (bpy).

Uso: Blender -b -P personagens/lobo.py -- [saida.blend] [pasta_render|""] [saida.glb|""]
Moletom com capuz abaixado (casca + capuz dobrado nas costas, cordões lima), calça jeans com
costuras e barra dobrada, tênis branco, brinco de argola. Focinho comprido, máscara clara de lobo,
orelhas em pé, olhos âmbar, sorriso de canto com o canino aparecendo, cauda peluda com física.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base as B
from base import V, Vector, ss, mix, mul, lx, srgb, ruido, lado
import bmesh
from mathutils import Quaternion, Euler, noise

B.iniciar('lobo', semente=21)

# --- cores ---
CINZA = srgb('#85878e')
CINZA_ESC = srgb('#3f4148')
CLARO = srgb('#ddd8cf')
FOCINHO_ESC = srgb('#2a2a2f')
MOLETOM = srgb('#2b2d42')
MOLETOM_ESC = srgb('#1d1e2e')
LIMA = srgb('#b5e48c')
ROSA = srgb('#f72585')
JEANS = srgb('#3d5d8f')
JEANS_ESC = srgb('#26406a')
COSTURA = srgb('#c98a3a')
OURO = (1.0, 0.56, 0.10)

# --- landmarks ---
OLHO = {s: V(s * 0.083, -0.15, 1.625) for s in (-1, 1)}
OLHO_R = 0.034
NARIZ_C = V(0, -0.405, 1.565)
CAB_C = V(0, 0.03, 1.6)
CINTURA_Z = 0.62     # barra do moletom
CALCA_Z = 0.68       # cós da calça (fica por baixo do moletom)
CAUDA = [(0, 0.15, 0.56), (0, 0.3, 0.5), (0.02, 0.45, 0.45), (0.06, 0.58, 0.38), (0.1, 0.7, 0.36), (0.14, 0.8, 0.4)]
CAUDA_R = [0.05, 0.075, 0.095, 0.095, 0.075, 0.04]
B.definir_esqueleto({
    'QUADRIL_Z': 0.56, 'PEITO_Z': 0.93, 'PESCOCO_Z': 1.40, 'TOPO_Z': 1.82,
    'OMBRO': (0.245, 0.02, 1.26), 'COTOVELO': (0.35, 0.035, 0.99), 'PULSO': (0.395, -0.01, 0.77), 'MAO_PONTA': (0.415, -0.05, 0.6),
    'QUADRIL_P': (0.12, 0.02, 0.56), 'JOELHO': (0.13, -0.03, 0.32), 'TORNOZELO': (0.135, 0.02, 0.11), 'DEDO_PE': (0.14, -0.2, 0.035),
    'ROSTO_Z': 1.6, 'ROSTO_Y': -0.25,
}, cadeias=[('cauda', CAUDA, 'quadril', 4, True)])

# ======================================================================
# corpo
# ======================================================================
B.metaball(0.0105)
BRACOS = B.metaball_separado('Bracos')
E, P = B.elip, B.par
# cabeça: crânio, juba das bochechas, focinho comprido
E((0, 0.04, 1.61), (0.165, 0.17, 0.145))
E((0, 0.08, 1.55), (0.14, 0.14, 0.12))
P((0.13, 0.0, 1.53), (0.105, 0.11, 0.115))                # bochechas (juba)
P((0.07, -0.115, 1.655), (0.055, 0.04, 0.024), (0.15, 0, -0.45))  # sobrancelha
for s in (-1, 1):
    E(OLHO[s] + V(0, -0.006, 0), (0.033, 0.03, 0.028), neg=True)
E((0, -0.17, 1.575), (0.085, 0.12, 0.068))                 # base do focinho
E((0, -0.28, 1.56), (0.062, 0.12, 0.052), rot=(math.radians(-6), 0, 0))
E((0, -0.37, 1.556), (0.045, 0.05, 0.04))                  # ponta
E((0, -0.22, 1.505), (0.06, 0.15, 0.035), rot=(math.radians(-4), 0, 0))   # mandíbula
P((0.05, -0.3, 1.525), (0.03, 0.08, 0.025))                # beiço
P((0.125, 0.05, 1.7), (0.05, 0.04, 0.05))                  # base das orelhas
# pescoço e tronco magro
E((0, 0.03, 1.4), (0.12, 0.12, 0.11))
E((0, 0.02, 1.2), (0.21, 0.155, 0.16))
P((0.2, 0.02, 1.245), (0.095, 0.095, 0.085))
E((0, 0.0, 0.96), (0.175, 0.135, 0.19))
E((0, 0.03, 0.67), (0.185, 0.145, 0.12))
for s in (-1, 1):
    E((s * 0.12, 0.0, 0.45), (0.095, 0.1, 0.16))
    E((s * 0.13, 0.0, 0.24), (0.068, 0.072, 0.13))
    E((s * 0.135, -0.05, 0.055), (0.065, 0.11, 0.045))
    # braço em metaball separado: não funde com o tronco (manga do moletom solta da barriga)
    B.cadeia_mb([lx(B.L['OMBRO'], s) + V(-s * 0.02, 0, 0), lx(B.L['COTOVELO'], s), lx(B.L['PULSO'], s)], [0.07, 0.058, 0.048], mb=BRACOS)
B.cadeia_mb(CAUDA, CAUDA_R)

CAUDA_LINHA = B.catmull(CAUDA, 50)
def na_cauda(co):
    best, bi = 9e9, 0
    for i, (p, _) in enumerate(CAUDA_LINHA):
        d = (co - p).length_squared
        if d < best:
            best, bi = d, i
    return math.sqrt(best), bi / (len(CAUDA_LINHA) - 1)

def claro(co, n):
    """0..1: máscara clara (embaixo do focinho, bochechas, garganta, manchinha em cima do olho, ponta da cauda não)."""
    m = 0.0
    j = ruido(co, 16) * 0.025
    if co.z > 1.3:
        # parte de baixo do focinho e da mandíbula
        if co.y < -0.12:
            m = max(m, ss(1.545, 1.525, co.z + j))
        # bochechas e garganta
        m = max(m, ss(1.5, 1.45, co.z + j) * ss(-0.02, -0.12, co.y))
        m = max(m, ss(0.11, 0.15, abs(co.x) + j) * ss(1.58, 1.52, co.z) * ss(0.06, -0.05, co.y))
        # pinta em cima do olho
        for s in (-1, 1):
            d = co - (OLHO[s] + V(s * 0.012, -0.01, 0.042))
            d.z *= 1.6
            m = max(m, ss(0.03, 0.018, d.length + j * 0.3))
    return min(m, 1.0)

def cor_pele(co, n):
    c = CINZA
    # dorso/topo mais escuro (sela do lobo), focinho por cima escuro
    c = mix(c, CINZA_ESC, 0.55 * ss(0.0, 0.14, co.y) * ss(0.9, 1.1, co.z) + 0.4 * ss(1.66, 1.78, co.z))
    if co.y < -0.12 and co.z > 1.54:
        c = mix(c, CINZA_ESC, 0.5)
    c = mix(c, CLARO, claro(co, n))
    # cauda: clara embaixo, ponta escura
    d, t = na_cauda(co)
    if co.y > 0.15 and d < 0.16 and co.z < 0.75:
        c = mix(c, CINZA_ESC, ss(0.75, 0.9, t))
        c = mix(c, CLARO, ss(0.0, -0.06, n.z) * (1 - ss(0.7, 0.85, t)) * 0.7)
    if co.y < -0.36 and co.z > 1.5:
        c = FOCINHO_ESC
    fio = noise.noise(Vector((co.x * 140, co.y * 140, co.z * 30))) * 0.5 + 0.5
    c = tuple(x * (0.82 + 0.3 * fio) for x in c)
    if co.z < 0.03 and n.z < -0.5:
        c = (0.03, 0.028, 0.03)
    return c

B.fechar_corpo(cor_pele, tris=17000)

# ======================================================================
# rosto
# ======================================================================
for s in (-1, 1):
    c = OLHO[s]
    fr = V(s * 0.35, -1, 0.05)
    B.olho(f'Olho.{s}', c, OLHO_R, fr, iris=(srgb('#f2b632'), srgb('#c97a12'), srgb('#5a2c05')), tam_iris=36, tam_pupila=12)
    B.palpebra(f'Pálpebra.{s}', c, OLHO_R, V(-s * 0.45, -0.2, 1), 0.017, CINZA_ESC, escala=1.08)
    B.palpebra(f'Pálpebra.baixo.{s}', c, OLHO_R, V(s * 0.1, -0.2, -1), 0.026, mul(CINZA_ESC, 0.7), escala=1.05)
    # orelhas pontudas em pé (concha + miolo claro)
    oc = V(s * 0.115, 0.05, 1.79)
    rq = Euler((math.radians(-12), s * math.radians(-12), s * math.radians(-14))).to_quaternion()
    def forma(v):
        k = 1 - 0.85 * max(0.0, v.z) ** 1.1
        return Vector((v.x * k, v.y * (0.6 + 0.4 * k) - 0.35 * (1 - v.x * v.x) * 0.3, v.z))
    bm = B.bm_esfera(oc, (0.065, 0.03, 0.105), rot=rq, seg=24, aneis=16, deformar=forma)
    B.finalizar(B.novo_obj(f'Orelha.{s}', bm), lambda co, n: mix(CINZA_ESC, CINZA, 0.3 + 0.2 * ruido(co, 30)), 'cabeca', B.PELE)
    bm = B.bm_esfera(oc + rq @ V(0, -0.016, -0.004), (0.045, 0.012, 0.08), rot=rq, seg=18, aneis=10, deformar=forma)
    B.finalizar(B.novo_obj(f'Orelha.dentro.{s}', bm), srgb('#b9a9a2'), 'cabeca', B.PELE)
    # tufinho claro dentro da orelha
    for k in range(3):
        a = (k - 1) * 0.012
        r0 = oc + rq @ V(a, -0.022, -0.05)
        B.tubo(f'Orelha.tufo.{s}.{k}', [r0, r0 + rq @ V(a * 0.5, -0.012, 0.04), r0 + rq @ V(a, -0.008, 0.07)], [0.004, 0.003, 0.0],
               mix(CLARO, CINZA, 0.4), 'cabeca', B.PELE, lados=5)

# brinco de argola na orelha esquerda dele (+X)
oc = V(0.15, 0.04, 1.73)
aro = [oc + V(0.0, 0.025 * math.cos(a), -0.028 + 0.025 * math.sin(a)) for a in [math.radians(v) for v in range(0, 361, 20)]]
B.tubo('Brinco', aro, 0.0035, OURO, 'cabeca', B.METAL, lados=8, tampa=False)

# nariz
bm = B.bm_esfera(NARIZ_C, (0.04, 0.03, 0.028), rot=(math.radians(-10), 0, 0), seg=32, aneis=20,
                 deformar=lambda v: Vector((v.x * (1 + 0.3 * v.z), v.y, v.z * (0.85 if v.z < 0 else 1))))
NARINAS = [NARIZ_C + V(s * 0.016, -0.026, -0.006) for s in (-1, 1)]
for v in bm.verts:
    for nc in NARINAS:
        d = (v.co - nc).length
        if d < 0.014:
            v.co += (nc - v.co).normalized() * 0.006 * (1 - d / 0.014) ** 1.5 + V(0, 0.005, 0) * (1 - d / 0.014)
B.finalizar(B.novo_obj('Nariz', bm), lambda co, n: mix((0.003, 0.0025, 0.0025), (0.03, 0.027, 0.029),
            ss(0.005, 0.013, min((co - nc).length for nc in NARINAS))), 'cabeca', B.NARIZ)
B.evitar(NARIZ_C, 0.05)

# boca: sorriso de canto (sobe do lado esquerdo dele, +X)
def lateral(x, y0, z, folga):
    """ponto na lateral do focinho (raio de fora pra dentro)"""
    s = 1 if x >= 0 else -1
    loc, nor, _, _ = B.raio_superficie((s * 0.4, y0, z), (-s, 0, 0), 0.6)
    return loc + nor * folga if loc else V(x, y0, z)
boca = []
for i in range(9):
    t = i / 8
    y = -0.375 + 0.2 * t
    boca.append(lateral(-0.01, y, 1.528 + 0.004 * t, 0.002))
boca = list(reversed(boca))
fr, _ = B.na_frente(0, 1.53, 0.002)
boca.append(fr)
for i in range(9):
    t = i / 8
    y = -0.375 + 0.22 * t
    boca.append(lateral(0.01, y, 1.528 + 0.035 * t * t, 0.002))
B.tubo('Boca', boca, [0.0035] * len(boca), (0.008, 0.006, 0.007), 'cabeca', B.PELE, lados=6)
# canino aparecendo no canto do sorriso
for s, y, tam in ((1, -0.275, 1.0), (-1, -0.3, 0.6)):
    r = lateral(s * 0.01, y, 1.532, -0.004)
    B.tubo(f'Canino.{s}', [r, r + V(s * 0.004, -0.004, -0.014 * tam), r + V(s * 0.006, -0.002, -0.026 * tam)],
           [0.0065 * tam, 0.0045 * tam, 0.0], srgb('#eee4cf'), 'cabeca', B.BRILHO, lados=8)
# bigodes curtos (pontos escuros) — só pintinhas
for s in (-1, 1):
    for k in range(3):
        p = lateral(s * 0.01, -0.33 + k * 0.025, 1.548 + (k % 2) * 0.01, 0.0)
        B.esfera(f'Pinta.{s}.{k}', p, (0.0035,) * 3, (0.01, 0.01, 0.012), 'cabeca', B.PELE, seg=6, aneis=4)

# ======================================================================
# moletom (casca) + capuz + cordões + bolso canguru
# ======================================================================
def no_moletom(co, n):
    nome, u, d = B.qual_osso(co)
    if nome == 'peito':
        return co.z < 1.37 - 0.04 * ss(0.0, -0.15, co.y)
    if nome == 'quadril':
        return co.z > CINTURA_Z
    if nome.startswith(('braco', 'antebraco')):
        return not (nome.startswith('antebraco') and u > 0.88)
    if nome.startswith('coxa'):
        return co.z > CINTURA_Z and abs(co.x) < 0.2
    return False

def cor_moletom(co, n):
    k = 0.8 + 0.2 * max(0, n.z) + 0.08 * ruido(co, 30)
    c = mul(MOLETOM, k)
    return c

def rugas_moletom(co, n):
    nome, u, d = B.qual_osso(co)
    r = 0.0
    if nome.startswith(('antebraco', 'braco')):
        r = 0.006 * max(0.0, math.sin(u * 30 + co.x * 10)) + 0.006
    if nome == 'quadril' or (nome == 'peito' and co.z < 1.0):
        r = 0.006 + 0.004 * max(0.0, math.sin(co.z * 60 + co.x * 15))
    return r

B.casca('Moletom', no_moletom, 0.014, cor_moletom, esp=0.009, rugas=rugas_moletom)

# barras canelada: cintura e punhos
def anel_canelado(nome, centro, eixo, folga, raio, peso='pele'):
    anel = B.anel_corpo(centro, eixo, folga, n=48)
    B.tubo(nome, anel + [anel[0]], raio, lambda co, n: mul(MOLETOM_ESC, 0.85 + 0.3 * (0.5 + 0.5 * math.sin(math.atan2(co.x, co.y) * 60))),
           peso, B.TECIDO, lados=10, tampa=False, perfil=lambda a: 1.0 + 0.6 * max(0.0, math.cos(a)))
anel_canelado('Moletom.barra', (0, 0.02, CINTURA_Z + 0.02), (0, 0, 1), 0.03, 0.022)
for s in (-1, 1):
    S = lado(s)
    a, b = B.osso(f'antebraco.{S}')
    anel_canelado(f'Moletom.punho.{S}', a.lerp(b, 0.85), b - a, 0.028, 0.018)

# gola + capuz caído nas costas
gola = B.anel_corpo((0, 0.03, 1.355), (0, 0, 1), 0.032, n=64)
gola = [p - V(0, 0, 0.035 * max(0, -(p.y - 0.03)) / 0.15) for p in gola]
B.tubo('Gola', gola + [gola[0]], 0.022, mul(MOLETOM, 0.9), 'pele', B.TECIDO, lados=10, tampa=False)
COSTAS_Y = max(p.y for p in gola)
def forma_capuz(v):
    # concha: parte de dentro afundada (o capuz é oco e caído)
    return Vector((v.x * (1 - 0.15 * v.z), v.y * (0.55 if v.y < 0 else 1.0), v.z))
capc = V(0, COSTAS_Y + 0.025, 1.25)
rq = Euler((math.radians(-18), 0, 0)).to_quaternion()
bm = B.bm_esfera(capc, (0.175, 0.055, 0.15), rot=rq, seg=32, aneis=20, deformar=forma_capuz)
def cor_capuz(co, n):
    rel = rq.inverted() @ (co - capc)
    if rel.y < -0.03 and abs(rel.x) < 0.13 and rel.z > -0.1:
        return mul(MOLETOM_ESC, 0.6)  # dentro do capuz
    return mul(MOLETOM, 0.85 + 0.1 * ruido(co, 25))
B.finalizar(B.novo_obj('Capuz', bm), cor_capuz, 'pele', B.TECIDO)
# borda dobrada do capuz
borda = [capc + rq @ V(0.15 * math.cos(a), -0.06, 0.13 * math.sin(a)) for a in [math.radians(v) for v in range(-10, 191, 10)]]
B.tubo('Capuz.borda', borda, 0.014, mul(MOLETOM, 0.95), 'pele', B.TECIDO, lados=8)
# cordões lima com ponteira de metal
for s in (-1, 1):
    p0, _ = B.na_frente(s * 0.05, 1.33, 0.03)
    p1, _ = B.na_frente(s * 0.055, 1.22, 0.032)
    p2, _ = B.na_frente(s * 0.05 + 0.01, 1.12, 0.034)
    B.tubo(f'Cordão.{s}', [p0 + V(0, 0, 0.01), p0, p1, p2], 0.0045, LIMA, 'pele', B.TECIDO, lados=6)
    B.cilindro(f'Cordão.ponta.{s}', p2 + V(0, 0, -0.012), (0, 0, 1), 0.006, 0.025, (0.75, 0.76, 0.8), 'pele', B.METAL, seg=10)
    B.esfera(f'Ilhós.{s}', p0 + V(0, 0, 0.008), (0.009, 0.004, 0.009), (0.75, 0.76, 0.8), 'pele', B.METAL, seg=12, aneis=6)
# bolso canguru: placa curvada seguindo a barriga
NU, NV = 18, 8
grade = []
for j in range(NV):
    v = j / (NV - 1)
    z = 0.68 + v * 0.17
    meia = 0.15 - 0.04 * v
    grade.append([B.na_frente(-meia + 2 * meia * i / (NU - 1), z, 0.03)[0] for i in range(NU)])
bm = bmesh.new()
vs = [[bm.verts.new(p) for p in l] for l in grade]
for j in range(NV - 1):
    for i in range(NU - 1):
        bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
ob = B.novo_obj('Bolso', bm)
ob.modifiers.new('S', 'SOLIDIFY').thickness = 0.008
B.finalizar(ob, lambda co, n: mul(MOLETOM, 0.92 + 0.1 * ruido(co, 30)), 'pele', B.TECIDO)
for s in (-1, 1):  # abertura das mãos (vivo escuro)
    pts = [B.na_frente(s * (0.15 - 0.04 * t), 0.69 + 0.16 * t, 0.04)[0] for t in (0, 0.33, 0.66, 1)]
    B.tubo(f'Bolso.vivo.{s}', pts, 0.006, MOLETOM_ESC, 'pele', B.TECIDO, lados=6)

# ======================================================================
# calça jeans (casca) com costuras e barra dobrada
# ======================================================================
def na_calca(co, n):
    nome, u, d = B.qual_osso(co)
    if nome == 'quadril':
        return co.z < CALCA_Z
    if nome.startswith(('coxa', 'canela')):
        return co.z < CALCA_Z
    return False

def cor_jeans(co, n):
    k = 0.8 + 0.2 * max(0, n.z) + 0.12 * ruido(co, 45) + 0.06 * math.sin((co.x + co.z) * 600)
    c = mul(JEANS, k)
    # desbotado na frente da coxa e no joelho
    if co.y < -0.02:
        c = mix(c, mul(JEANS, 1.5), 0.35 * ss(0.4, 0.3, abs(co.z - 0.42)) * ss(-0.02, -0.08, co.y))
    return c

B.casca('Calça', na_calca, 0.01, cor_jeans, esp=0.008, rugas=lambda co, n: 0.004 * max(0.0, math.sin(co.z * 70)) * ss(0.25, 0.1, co.z) + 0.003)
for s in (-1, 1):
    S = lado(s)
    a, b = B.osso(f'canela.{S}')
    anel = B.anel_corpo(a.lerp(b, 0.72), b - a, 0.024, n=40)
    B.tubo(f'Barra.{S}', anel + [anel[0]], 0.016, lambda co, n: mul(JEANS, 1.25 + 0.1 * ruido(co, 40)), 'pele', B.TECIDO, lados=10, tampa=False,
           perfil=lambda a_: 1 + 0.4 * max(0.0, math.cos(a_)))
    # pesponto laranja na lateral de fora (tubo fino, em vez de pintura que borra na malha)
    pts = []
    cadeia = [lx(B.L[k], s) for k in ('QUADRIL_P', 'JOELHO', 'TORNOZELO')]
    def eixo_y(z):
        for p, q in zip(cadeia, cadeia[1:]):
            if q.z <= z <= p.z:
                return p.y + (q.y - p.y) * (p.z - z) / (p.z - q.z)
        return cadeia[-1].y
    z0, z1 = CALCA_Z - 0.06, a.lerp(b, 0.68).z
    for k in range(28):
        z = z0 - k * (z0 - z1) / 27
        loc, nor, _, _ = B.raio_superficie(V(s * 0.6, eixo_y(z), z), (-s, 0, 0), 1.0)
        if loc:
            pts.append(loc + V(s, 0, 0) * 0.023)
    pts = [pts[0]] + [(pts[i - 1] + 2 * pts[i] + pts[i + 1]) / 4 for i in range(1, len(pts) - 1)] + [pts[-1]]
    if len(pts) > 3:
        B.tubo(f'Costura.{S}', pts, 0.0028, COSTURA, 'pele', B.TECIDO, lados=6)
    B.tenis(s, (0.82, 0.82, 0.8), cor_sola=(0.85, 0.84, 0.8), cor_detalhe=ROSA, cor_cadarco=(0.9, 0.9, 0.9), largura=0.145)
# passadores de cinto aparecendo embaixo do moletom? (moletom cobre) — sem cinto

# ======================================================================
# mãos
# ======================================================================
for s in (-1, 1):
    B.mao(s, CINZA, mul(CINZA, 0.9), largura=0.95, grossura=0.95, garras=0.028,
          cor_garra=((0.05, 0.05, 0.055), (0.3, 0.3, 0.32)), comp_dedo=0.075)

# ======================================================================
# pelo
# ======================================================================
def cobertura(co, n, reg):
    if reg == 'cabeca':
        if co.y > COSTAS_Y - 0.02 and co.z < 1.45:
            return 0.0  # embaixo do capuz
        if co.y < -0.3 and co.z < 1.54:
            return 0.4
        return 1.0
    if reg in ('tronco', 'braco', 'perna'):
        return 0.0 if co.z > 0.2 else 1.0
    return 1.0

def comprimento(co, reg):
    if reg == 'cauda':
        d, t = na_cauda(co)
        return 0.06 + 0.07 * math.sin(math.pi * min(t * 1.1, 1.0)) + 0.015
    if reg == 'cabeca':
        L = 0.012 + 0.03 * ss(0.06, 0.3, (co - NARIZ_C).length)
        if abs(co.x) > 0.1 and co.z < 1.58:
            L *= 1.5  # juba das bochechas
        if co.z < 1.45:
            L *= 1.3
        return L
    return 0.03

B.pelo(16000, comprimento, nariz=NARIZ_C, cobertura=cobertura, densidade={'cabeca': 1.5, 'cauda': 2.6}, levantar=(8, 18))

B.montar()
B.animar(andar=dict(amp=34, joelho=80, braco=22, dobra=20, inclina=4, ginga=0.03, giro_q=10, rola=5, abre=8, cauda=12),
         correr=dict(abre=10, cauda=14), parado=dict(abre=6, dobra=8, cauda=9))
B.entregar(altura=1.86)
