"""Gatão — gato malhado laranja, magro e ágil, trambiqueiro da quebrada (bpy).

Uso: Blender -b -P personagens/gato.py -- [saida.blend] [pasta_render|""] [saida.glb|""]
Jaqueta bomber verde-oliva aberta (casca) com gola/punhos/barra canelados e zíper, regata branca por
baixo, bermuda cargo, tênis de cano alto, corrente dourada, boné de aba reta virado pro lado.
Rajado tabby (M na testa, listras nas bochechas, pernas e cauda), olhos verdes de pupila em fenda,
orelhas com tufos, bigodes, sorriso de canto. Cauda comprida e fina com física.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base as B
from base import V, Vector, ss, mix, mul, lx, srgb, ruido, lado
import bmesh
from mathutils import Quaternion, Euler, noise

B.iniciar('gato', semente=33)

# --- cores ---
LARANJA = srgb('#e3893a')
LISTRA = srgb('#9a4a18')
CREME = srgb('#f4e3c6')
ROSA_NARIZ = srgb('#d9877f')
BOMBER = srgb('#4a5e3a')
BOMBER_ESC = srgb('#232c1e')
FORRO = srgb('#e8742a')
REGATA = srgb('#e9e7e2')
BERMUDA = srgb('#7b6b4e')
BERMUDA_ESC = srgb('#5a4d37')
BONE = srgb('#18181d')
LIMA = srgb('#b5e48c')
ROSA = srgb('#f72585')
OURO = (1.0, 0.56, 0.10)

# --- landmarks ---
OLHO = {s: V(s * 0.072, -0.132, 1.475) for s in (-1, 1)}
OLHO_R = 0.04
NARIZ_C = V(0, -0.188, 1.425)
CINTURA_Z = 0.64
CAUDA = [(0, 0.13, 0.5), (0, 0.3, 0.42), (0.05, 0.47, 0.43), (0.1, 0.6, 0.55), (0.12, 0.65, 0.75), (0.08, 0.6, 0.93)]
CAUDA_R = [0.034, 0.038, 0.037, 0.035, 0.031, 0.022]
B.definir_esqueleto({
    'QUADRIL_Z': 0.5, 'PEITO_Z': 0.84, 'PESCOCO_Z': 1.27, 'TOPO_Z': 1.66,
    'OMBRO': (0.215, 0.02, 1.15), 'COTOVELO': (0.32, 0.035, 0.905), 'PULSO': (0.36, -0.01, 0.695), 'MAO_PONTA': (0.375, -0.05, 0.545),
    'QUADRIL_P': (0.11, 0.02, 0.5), 'JOELHO': (0.12, -0.03, 0.29), 'TORNOZELO': (0.125, 0.02, 0.1), 'DEDO_PE': (0.13, -0.18, 0.03),
    'ROSTO_Z': 1.45, 'ROSTO_Y': -0.15,
}, cadeias=[('cauda', CAUDA, 'quadril', 4, True)])

# ======================================================================
# corpo
# ======================================================================
B.metaball(0.0095)
BRACOS = B.metaball_separado('Bracos')   # braço não funde com o tronco
E, P = B.elip, B.par
E((0, 0.03, 1.48), (0.165, 0.155, 0.145))                 # crânio redondo
E((0, 0.06, 1.42), (0.14, 0.13, 0.12))
P((0.1, -0.06, 1.405), (0.1, 0.09, 0.085))                # bochechas
P((0.15, 0.0, 1.39), (0.07, 0.07, 0.07))                  # tufo das bochechas
E((0, -0.12, 1.405), (0.07, 0.065, 0.05))                 # base do focinho
P((0.036, -0.158, 1.392), (0.045, 0.04, 0.034))           # almofadinhas dos bigodes
E((0, -0.135, 1.352), (0.04, 0.035, 0.025))               # queixo
P((0.065, -0.115, 1.515), (0.05, 0.035, 0.022), (0.1, 0, -0.3))  # sobrancelha
for s in (-1, 1):
    E(OLHO[s] + V(0, -0.006, 0), (0.038, 0.035, 0.033), neg=True)
E((0, 0.03, 1.28), (0.1, 0.1, 0.08))                       # pescoço
E((0, 0.02, 1.1), (0.18, 0.13, 0.14))
P((0.175, 0.02, 1.14), (0.08, 0.08, 0.07))
E((0, 0.01, 0.88), (0.148, 0.118, 0.16))
E((0, 0.03, 0.61), (0.16, 0.13, 0.11))
for s in (-1, 1):
    E((s * 0.11, 0.0, 0.41), (0.085, 0.09, 0.14))
    E((s * 0.12, 0.0, 0.22), (0.06, 0.065, 0.12))
    E((s * 0.125, -0.05, 0.05), (0.055, 0.095, 0.037))
    B.cadeia_mb([lx(B.L['OMBRO'], s) + V(-s * 0.02, 0, 0), lx(B.L['COTOVELO'], s), lx(B.L['PULSO'], s)], [0.06, 0.05, 0.042], mb=BRACOS)
B.cadeia_mb(CAUDA, CAUDA_R)

CAUDA_LINHA = B.catmull(CAUDA, 60)
def na_cauda(co):
    best, bi = 9e9, 0
    for i, (p, _) in enumerate(CAUDA_LINHA):
        d = (co - p).length_squared
        if d < best:
            best, bi = d, i
    return math.sqrt(best), bi / (len(CAUDA_LINHA) - 1)

def creme(co, n):
    """0..1: partes claras (focinho, queixo, peito, barriga, dentro das pernas)."""
    j = ruido(co, 15) * 0.02
    m = 0.0
    if co.z > 1.3:
        d = co - V(0, -0.15, 1.385)
        d.z *= 1.4
        m = max(m, ss(0.085, 0.06, d.length + j))
        m = max(m, ss(1.37, 1.33, co.z + j) * ss(-0.02, -0.1, co.y))
    elif co.y < -0.04:
        m = max(m, ss(0.07, 0.04, abs(co.x) + j) * ss(0.6, 0.75, co.z))
    return m

def listra(co):
    """0..1: rajado tabby."""
    j = ruido(co, 9) * 0.9 + ruido(co, 23) * 0.25
    # cauda: anéis
    d, t = na_cauda(co)
    if co.y > 0.12 and d < 0.08 and co.z < 1.0:
        return ss(0.3, 0.75, math.sin(t * 2 * math.pi * 8 + j * 0.4)) * (1.3 if t > 0.92 else 1.0)
    if co.z > 1.3:
        r = 0.0
        # M na testa: 3 listras verticais
        if co.y < -0.02 and co.z > 1.5:
            r = max(r, ss(0.55, 0.9, math.cos(co.x * 2 * math.pi / 0.055 + j * 0.3)) * ss(0.11, 0.06, abs(co.x)))
        # listras horizontais nas bochechas
        if abs(co.x) > 0.11 and co.z < 1.47:
            r = max(r, ss(0.5, 0.9, math.sin((co.z - 0.05 * abs(co.x)) * 2 * math.pi / 0.04 + j * 0.3)) * ss(0.11, 0.15, abs(co.x)))
        # topo e nuca listrados
        if co.y > 0.0:
            r = max(r, 0.8 * ss(0.55, 0.9, math.sin(math.atan2(co.x, co.y) * 9 + j * 0.5)))
        return r
    # membros e tronco: faixas ao longo do osso
    nome, u, dd = B.qual_osso(co)
    if nome and nome.startswith(('braco', 'antebraco', 'coxa', 'canela')):
        a, b = B.osso(nome)
        fase = (co - a).dot((b - a).normalized()) * 2 * math.pi / 0.065
        return ss(0.35, 0.8, math.sin(fase + j * 0.6)) * ss(-0.1, 0.05, co.y + 0.05 * j)
    return ss(0.4, 0.8, math.sin(co.z * 2 * math.pi / 0.08 + j * 0.6 + abs(co.x) * 20))

def cor_pele(co, n):
    c = mix(LARANJA, LISTRA, 0.75 * listra(co))
    c = mix(c, CREME, creme(co, n))
    fio = noise.noise(Vector((co.x * 150, co.y * 150, co.z * 30))) * 0.5 + 0.5
    c = tuple(x * (0.85 + 0.25 * fio) for x in c)
    if co.z < 0.03 and n.z < -0.5:
        c = (0.12, 0.05, 0.05)
    return c

B.fechar_corpo(cor_pele, tris=17000)

# ======================================================================
# rosto
# ======================================================================
for s in (-1, 1):
    c = OLHO[s]
    fr = V(s * 0.22, -1, 0.02)
    B.olho(f'Olho.{s}', c, OLHO_R, fr, iris=(srgb('#c6e04a'), srgb('#5f9e2c'), srgb('#1f4512')), pupila='fenda',
           tam_iris=42, tam_pupila=14)
    # olhar de canto: o direito (-X) meio fechado, o esquerdo com a sobrancelha erguida
    off = 0.008 if s < 0 else 0.026
    B.palpebra(f'Pálpebra.{s}', c, OLHO_R, V(-s * 0.3, -0.25, 1), off, mul(LARANJA, 0.8), escala=1.07)
    B.palpebra(f'Pálpebra.baixo.{s}', c, OLHO_R, V(0, -0.25, -1), 0.03, mul(LARANJA, 0.75), escala=1.05)
    # orelhas grandes com tufo na ponta
    oc = V(s * 0.125, 0.03, 1.6)
    rq = Euler((math.radians(-8), s * math.radians(-18), s * math.radians(-24))).to_quaternion()
    def forma(v):
        k = 1 - 0.9 * max(0.0, v.z) ** 1.0
        return Vector((v.x * k, v.y * (0.6 + 0.4 * k), v.z))
    bm = B.bm_esfera(oc, (0.07, 0.028, 0.1), rot=rq, seg=24, aneis=16, deformar=forma)
    B.finalizar(B.novo_obj(f'Orelha.{s}', bm), lambda co, n: mix(LARANJA, LISTRA, 0.4 + 0.2 * ruido(co, 30)), 'cabeca', B.PELE)
    bm = B.bm_esfera(oc + rq @ V(0, -0.015, -0.006), (0.05, 0.012, 0.075), rot=rq, seg=18, aneis=10, deformar=forma)
    B.finalizar(B.novo_obj(f'Orelha.dentro.{s}', bm), srgb('#e7a99a'), 'cabeca', B.PELE)
    ponta = oc + rq @ V(0, 0, 0.098)
    for k in range(4):
        a = (k - 1.5) * 0.25
        B.tubo(f'Orelha.tufo.{s}.{k}', [ponta - rq @ V(0, 0, 0.01), ponta + rq @ V(a * 0.02, 0, 0.025), ponta + rq @ V(a * 0.045, 0.005, 0.05)],
               [0.006, 0.004, 0.0], mul(LISTRA, 0.6), 'cabeca', B.PELE, lados=5)
    for k in range(5):  # pelinho claro saindo de dentro
        a = (k - 2) * 0.012
        r0 = oc + rq @ V(a, -0.02, -0.06)
        B.tubo(f'Orelha.fofo.{s}.{k}', [r0, r0 + rq @ V(a * 0.4, -0.015, 0.035), r0 + rq @ V(a * 0.8, -0.01, 0.06)], [0.004, 0.003, 0.0],
               CREME, 'cabeca', B.PELE, lados=5)

# nariz rosinha triangular
bm = B.bm_esfera(NARIZ_C, (0.024, 0.016, 0.016), rot=(math.radians(-20), 0, 0), seg=24, aneis=14,
                 deformar=lambda v: Vector((v.x * (1 + 0.5 * v.z), v.y, v.z * (0.7 if v.z < 0 else 1))))
B.finalizar(B.novo_obj('Nariz', bm), ROSA_NARIZ, 'cabeca', B.NARIZ)
B.evitar(NARIZ_C, 0.03)
# boca em ω, com um canto subindo (sorriso de trambiqueiro)
fil = [B.na_frente(0, z, 0.0015)[0] for z in (1.41, 1.398, 1.388)]
B.tubo('Filtro', fil, 0.0028, (0.05, 0.02, 0.02), 'cabeca', B.PELE, lados=6)
for s in (-1, 1):
    pts = []
    for i in range(8):
        t = i / 7
        x = s * 0.045 * t
        z = 1.388 - 0.012 * math.sin(math.pi * t) + (0.018 * t * t if s > 0 else 0.002 * t)
        pts.append(B.na_frente(x, z, 0.0015)[0])
    B.tubo(f'Boca.{s}', pts, [0.0028] * 8, (0.05, 0.02, 0.02), 'cabeca', B.PELE, lados=6)
r, _ = B.na_frente(0.03, 1.385, -0.002)
B.tubo('Presinha', [r, r + V(0, -0.003, -0.01), r + V(0.001, -0.002, -0.016)], [0.0045, 0.003, 0.0], srgb('#f1ead8'), 'cabeca', B.BRILHO, lados=6)
B.evitar(V(0, -0.15, 1.385), 0.05)
# bigodes compridos
for s in (-1, 1):
    for k in range(4):
        r0, nr = B.na_frente(s * (0.035 + 0.008 * k), 1.392 + 0.008 * (k - 1.5), 0.0)
        d = V(s * 1.0, -0.15, 0.08 - 0.07 * k).normalized()
        pts = [r0 - nr * 0.004]
        for q in range(1, 6):
            d = (d + V(0, 0.04, -0.035)).normalized()
            pts.append(pts[-1] + d * 0.035)
        B.tubo(f'Bigode.{s}.{k}', pts, [0.0018, 0.0016, 0.0014, 0.0011, 0.0007, 0.0], (0.9, 0.88, 0.84), 'cabeca', B.BRILHO, lados=4)
    for k in range(3):  # pintinhas das raízes
        p, _ = B.na_frente(s * (0.03 + 0.012 * k), 1.4 - 0.008 * (k % 2), 0.0)
        B.esfera(f'Pinta.{s}.{k}', p, (0.0028,) * 3, mul(LISTRA, 0.6), 'cabeca', B.PELE, seg=6, aneis=4)

# ======================================================================
# regata (por baixo) + bomber aberta
# ======================================================================
def no_tronco(co, n):
    """pele do tronco (sem braço, cabeça nem pernas abaixo da cintura)."""
    if co.z < CINTURA_Z - 0.03 or co.z > 1.24 - 0.05 * ss(0.0, -0.12, co.y):
        return False
    if B.no_braco(co, n):
        return False
    nome, u, d = B.qual_osso(co)
    return not nome.startswith(('cabeca', 'cauda'))

PUNHO_Z = lx(B.L['COTOVELO'], 1).lerp(lx(B.L['PULSO'], 1), 0.86).z
def na_manga(co, n):
    return B.no_braco(co, n) and co.z > PUNHO_Z

def na_regata(co, n):
    if not no_tronco(co, n):
        return False
    # cava funda da regata
    return not (abs(co.x) > 0.13 and co.z > 1.0)

B.casca('Regata', na_regata, 0.006, lambda co, n: mul(REGATA, 0.85 + 0.15 * max(0, n.z) + 0.05 * ruido(co, 30)), esp=0.005,
        rugas=lambda co, n: 0.002 * max(0.0, math.sin(co.z * 80 + co.x * 30)))

ABERTO = 0.06
def na_bomber(co, n):
    if na_manga(co, n):
        return True
    if not no_tronco(co, n):
        return False
    if co.y < -0.02 and abs(co.x) < ABERTO + 0.02 * ss(1.0, 1.2, co.z):
        return False  # aberta na frente
    return True

def cor_bomber(co, n):
    k = 0.75 + 0.25 * max(0, n.z) + 0.08 * ruido(co, 35)
    c = mul(BOMBER, k)
    # costuras acolchoadas (gomos) nas mangas
    nome, u, d = B.qual_osso(co)
    if nome.startswith(('braco', 'antebraco')) and math.sin(u * 2 * math.pi * 5) > 0.93:
        c = mul(c, 0.7)
    return c

def rugas_bomber(co, n):
    nome, u, d = B.qual_osso(co)
    r = 0.004
    if nome.startswith(('braco', 'antebraco')):
        r += 0.012 * (0.5 + 0.5 * math.sin(u * 2 * math.pi * 5 - 1.57)) + 0.006  # gomos estufados
    else:
        r += 0.006 * ss(1.15, 0.7, co.z) + 0.003 * max(0.0, math.sin(co.z * 50 + co.x * 12))
    return r

B.casca('Bomber', na_bomber, 0.022, cor_bomber, esp=0.01, rugas=rugas_bomber, suavizar=8)

def anel_canelado(nome, anel, raio, cor=BOMBER_ESC, faixa=True):
    def c(co, n):
        base = mul(cor, 0.8 + 0.4 * (0.5 + 0.5 * math.sin(math.atan2(co.x, co.y + 0.5) * 70)))
        return base
    B.tubo(nome, anel, raio, c, 'pele', B.TECIDO, lados=10, tampa=False, perfil=lambda a: 1.0 + 0.5 * max(0.0, math.cos(a)))

# punhos
for s in (-1, 1):
    S = lado(s)
    a, b = B.osso(f'antebraco.{S}')
    anel = B.anel_corpo(a.lerp(b, 0.84), b - a, 0.04, n=40)
    anel_canelado(f'Punho.{S}', anel + [anel[0]], 0.02)
    # bolsinho de zíper na manga esquerda (+X)
    if s > 0:
        a2, b2 = B.osso('braco.E')
        c, d = B.no_anel(a2.lerp(b2, 0.45), 90, 0.06)
        B.caixa('Manga.bolso', c, (0.012, 0.06, 0.09), mul(BOMBER, 0.85), 'pele', B.TECIDO, bisel=0.004)
        B.tubo('Manga.zíper', [c + V(0.007, -0.025, 0.035), c + V(0.007, 0.025, 0.035)], 0.003, (0.75, 0.76, 0.8), 'pele', B.METAL, lados=6)
# barra da jaqueta (sem a frente aberta)
anel = B.anel_corpo((0, 0.02, CINTURA_Z - 0.01), (0, 0, 1), 0.05, n=64)
anel = [p for p in anel if not (p.y < -0.02 and abs(p.x) < ABERTO + 0.01)]
anel.sort(key=lambda p: math.atan2(-p.x, p.y))
anel_canelado('Barra', anel, 0.024)
# gola canelada
gola = B.anel_corpo((0, 0.03, 1.235), (0, 0, 1), 0.04, n=64)
gola = [p - V(0, 0, 0.05 * max(0, -(p.y - 0.03)) / 0.15) for p in gola]
gola = [p for p in gola if not (p.y < -0.04 and abs(p.x) < ABERTO)]
gola.sort(key=lambda p: math.atan2(-p.x, p.y))
anel_canelado('Gola', gola, 0.022)
# zíperes abertos (dentes) + forro laranja aparecendo + puxador
for s in (-1, 1):
    pts = []
    for i in range(14):
        z = CINTURA_Z + 0.005 + (1.19 - CINTURA_Z) * i / 13
        x = s * (ABERTO + 0.02 * ss(1.0, 1.2, z) + 0.004)
        pts.append(B.na_frente(x, z, 0.03)[0])
    B.tubo(f'Zíper.{s}', pts, 0.006, (0.6, 0.6, 0.62), 'pele', B.METAL, lados=6, perfil=lambda a: 1 + 0.3 * math.sin(a * 6))
    B.tubo(f'Forro.{s}', [p + V(-s * 0.009, 0.004, 0) for p in pts], 0.0065, FORRO, 'pele', B.TECIDO, lados=6)
    if s > 0:
        B.caixa('Puxador', pts[9] + V(0.004, -0.006, -0.02), (0.012, 0.004, 0.03), (0.75, 0.76, 0.8), 'pele', B.METAL, bisel=0.002)
# patch rosa no peito esquerdo
p, n = B.na_frente(0.12, 1.1, 0.04)
B.esfera('Patch', p, (0.03, 0.006, 0.03), ROSA, 'pele', B.TECIDO, rot=n.to_track_quat('Z', 'Y'), seg=20, aneis=6)
B.esfera('Patch.miolo', p + n * 0.004, (0.016, 0.004, 0.016), LIMA, 'pele', B.TECIDO, rot=n.to_track_quat('Z', 'Y'), seg=16, aneis=6)

# corrente dourada (bolinhas) em cima da regata
gc = B.anel_corpo((0, 0.03, 1.2), (0, 0, 1), 0.012, n=90)
gc = [p - V(0, 0, 0.13 * max(0.0, -(p.y - 0.0)) / 0.13 * ss(0.12, 0.0, abs(p.x))) for p in gc]
gc = [B.mais_perto(p)[0] + B.mais_perto(p)[1] * 0.014 for p in gc]
bms = [B.bm_esfera(p, (0.0065,) * 3, seg=8, aneis=6) for k, p in enumerate(gc) if k % 1 == 0]
B.finalizar(B.novo_obj('Corrente', B.juntar_bm(bms)), OURO, 'pele', B.METAL)
pc = min(gc, key=lambda p: p.z)
B.caixa('Pingente', pc + V(0, -0.006, -0.025), (0.026, 0.008, 0.032), OURO, 'pele', B.METAL, bisel=0.004)

# ======================================================================
# bermuda cargo
# ======================================================================
BARRA_Z = B.L['JOELHO'][2] - 0.025
def na_bermuda(co, n):
    if co.z > CINTURA_Z + 0.02 or co.z < BARRA_Z:
        return False
    if B.no_braco(co, n):
        return False
    return not B.qual_osso(co)[0].startswith('cauda')
B.casca('Bermuda', na_bermuda, 0.012, lambda co, n: mul(BERMUDA, 0.8 + 0.2 * max(0, n.z) + 0.1 * ruido(co, 40)), esp=0.008,
        rugas=lambda co, n: 0.008 * ss(0.4, 0.28, co.z) + 0.003 * max(0.0, math.sin(co.z * 60 + co.x * 20)), suavizar=8)
for s in (-1, 1):
    S = lado(s)
    pq = lx(B.L['JOELHO'], s)
    anel = B.anel_corpo(V(pq.x, pq.y, BARRA_Z + 0.008), (0, 0, 1), 0.026, n=40)
    anel = [q for q in anel]
    B.tubo(f'Bermuda.barra.{S}', anel + [anel[0]], 0.012, BERMUDA_ESC, 'pele', B.TECIDO, lados=8, tampa=False)
    # bolso cargo na lateral da coxa (placa curva colada na bermuda)
    a, b = B.osso(f'coxa.{S}')
    zc = a.lerp(b, 0.6).z
    B.retalho_lateral(f'Cargo.{S}', f'coxa.{S}', s, zc, 0.1, 70, 0.027, 0.01, mul(BERMUDA, 0.95))
    B.retalho_lateral(f'Cargo.aba.{S}', f'coxa.{S}', s, zc + 0.045, 0.03, 74, 0.036, 0.006, BERMUDA_ESC)
    B.tenis(s, BONE, cor_sola=(0.9, 0.89, 0.86), cor_detalhe=LIMA, cor_cadarco=(0.92, 0.92, 0.92), largura=0.13)
    # cano alto do tênis (próprio: a base erra o raio no tornozelo fino)
    a, b = B.osso(f'canela.{S}')
    eixo = (a - b).normalized()
    aneis = []
    for t in (0.05, 0.2, 0.36):
        c = b.lerp(a, t)
        anel = B.anel_membro(c, eixo, 0.014 + 0.006 * t, n=32, faixa=(0.85, 2.5))  # frente cobre o peito do pé
        aneis.append(anel)
    bm = bmesh.new()
    vb = [[bm.verts.new(p) for p in an] for an in aneis]
    for i in range(len(vb) - 1):
        for k in range(32):
            bm.faces.new((vb[i][k], vb[i][(k + 1) % 32], vb[i + 1][(k + 1) % 32], vb[i + 1][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = B.novo_obj(f'Cano.{S}', bm)
    ob.modifiers.new('S', 'SOLIDIFY').thickness = 0.01
    B.finalizar(ob, lambda co, n: LIMA if 0.17 < co.z < 0.19 else BONE, 'pele', B.COURO)
    topo_c = aneis[-1]
    B.tubo(f'Cano.borda.{S}', topo_c + [topo_c[0]], 0.008, mul(BONE, 1.5), 'pele', B.COURO, lados=6, tampa=False)

# ======================================================================
# boné de aba reta (virado um pouco pro lado esquerdo dele)
# ======================================================================
topo, _, _, _ = B.raio_superficie((0, 0.03, 2.5), (0, 0, -1), 2.0)
cc = V(0, 0.03, topo.z - 0.075)
giro = Quaternion((0, 0, 1), math.radians(22))
bm = B.bm_esfera(cc, (0.152, 0.16, 0.11), seg=40, aneis=24)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=cc, plane_no=V(0, 0, 1), clear_inner=True)
bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
B.finalizar(B.novo_obj('Boné.copa', bm), lambda co, n: mul(BONE, 0.9 + 0.2 * ruido(co, 25)), 'cabeca', B.TECIDO)
for k in range(6):  # costuras dos gomos
    a = math.radians(k * 60 + 22)
    pts = [cc + V(0.152 * math.cos(b_) * math.sin(a), -0.16 * math.cos(b_) * math.cos(a), 0.11 * math.sin(b_)) * 1.01 + V(0, 0, 0)
           for b_ in [math.radians(v) for v in range(0, 91, 10)]]
    pts = [cc + (p - cc) * 1.0 for p in pts]
    B.tubo(f'Boné.costura.{k}', pts, 0.0025, (0.06, 0.06, 0.07), 'cabeca', B.TECIDO, lados=4)
B.esfera('Boné.botão', cc + V(0, 0, 0.11), (0.014, 0.014, 0.008), BONE, 'cabeca', B.TECIDO, seg=12, aneis=6)
# aba reta: placa arredondada na frente
aba = B.bm_esfera(V(0, 0, 0), (0.135, 0.12, 0.007), seg=32, aneis=8)
bmesh.ops.bisect_plane(aba, geom=aba.verts[:] + aba.edges[:] + aba.faces[:], plane_co=V(0, 0, 0), plane_no=V(0, -1, 0), clear_inner=True)
bmesh.ops.holes_fill(aba, edges=[e for e in aba.edges if e.is_boundary], sides=0)
bmesh.ops.transform(aba, matrix=B.Matrix.Translation(cc + giro @ V(0, -0.15, 0.004)) @ giro.to_matrix().to_4x4(), verts=aba.verts)
B.finalizar(B.novo_obj('Boné.aba', aba), lambda co, n: LIMA if n.z < -0.5 else BONE, 'cabeca', B.TECIDO)
# adesivo dourado em cima da aba (estilo aba reta) e logo rosa na frente
B.esfera('Boné.adesivo', cc + giro @ V(0.04, -0.2, 0.012), (0.018, 0.018, 0.002), OURO, 'cabeca', B.BRILHO, rot=giro, seg=16, aneis=4)
pl, nl = cc + V(0, -0.15, 0.06), V(0, -1, 0.3)
B.esfera('Boné.logo', cc + V(0, -0.148, 0.055), (0.03, 0.006, 0.026), ROSA, 'cabeca', B.TECIDO, rot=V(0, -1, 0.45).to_track_quat('Z', 'Y'), seg=16, aneis=6)
BONE_Z = cc.z

# ======================================================================
# mãos
# ======================================================================
for s in (-1, 1):
    B.mao(s, CREME, LARANJA, largura=0.9, grossura=0.85, unhas=srgb('#d8c9c0'), comp_dedo=0.07)

# ======================================================================
# pelo
# ======================================================================
def cobertura(co, n, reg):
    if co.z > BONE_Z - 0.004 and reg == 'cabeca':
        return 0.0
    if reg in ('tronco', 'braco'):
        return 0.0
    if reg == 'perna' and co.z > 0.3:
        return 0.0
    return 1.0

def comprimento(co, reg):
    if reg == 'cauda':
        return 0.035
    if reg == 'cabeca':
        L = 0.008 + 0.022 * ss(0.04, 0.2, (co - NARIZ_C).length)
        if abs(co.x) > 0.13 and co.z < 1.43:
            L *= 1.9  # tufo das bochechas
        return L
    return 0.022

B.pelo(13000, comprimento, nariz=NARIZ_C, cobertura=cobertura, densidade={'cabeca': 1.5, 'cauda': 2.0}, levantar=(6, 14))

B.montar()
B.animar(andar=dict(amp=34, joelho=84, braco=20, dobra=26, bob=0.04, ginga=0.045, inclina=3, giro_q=12, rola=8, abre=8, cauda=16),
         correr=dict(abre=10, cauda=20, inclina=22), parado=dict(abre=6, dobra=14, cauda=14))
B.entregar(altura=1.66)
