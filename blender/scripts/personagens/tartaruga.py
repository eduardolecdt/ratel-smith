"""Casco Duro — tartaruga da quebrada, perigosa (bpy).

Uso: Blender -b -P personagens/tartaruga.py -- [saida.blend] [pasta_render|""] [saida.glb|""]
Larga e baixa. Casco rígido nas costas (placas em relevo com anéis de crescimento, borda, espetos de
metal, pichação rosa/lima e riscos), plastrão na frente, pele escamada verde-acinzentada, bico,
cicatriz costurada no olho, olhar mal-encarado. Bandana rosa neon com pontas soltas (física),
soco-inglês dourado, munhequeiras com tachas, bermuda jeans com corrente de carteira, tênis.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base as B
from base import V, Vector, ss, mix, mul, lx, srgb, ruido, lado
import bmesh
from mathutils import Quaternion, Euler, Matrix, noise

B.iniciar('tartaruga', semente=33)
import reptil
reptil.pesos_em_malha_limpa()

# --- cores ---
PELE_C = srgb('#6f7d58')
PELE_ESC = srgb('#3f4a33')
PELE_CLARA = srgb('#a9a978')
SULCO = srgb('#262c1c')
CASCO = srgb('#4a3a22')
CASCO_CLARO = srgb('#8a6a3a')
CASCO_ESC = srgb('#241a0e')
PLASTRAO = srgb('#c9b27a')
ROSA = srgb('#f72585')
LIMA = srgb('#b5e48c')
JEANS = srgb('#2e4a6e')
OURO = (1.0, 0.56, 0.10)
ACO = (0.62, 0.63, 0.66)
CICATRIZ = srgb('#b98a7a')

# --- landmarks ---
CAB_C = V(0, -0.06, 1.24)
OLHO = {s: V(s * 0.098, -0.205, 1.285) for s in (-1, 1)}
OLHO_R = 0.036
CINTURA = 0.53
B.definir_esqueleto({
    'QUADRIL_Z': 0.43, 'PEITO_Z': 0.72, 'PESCOCO_Z': 1.06, 'TOPO_Z': 1.36, 'CABECA_Y': -0.03,
    'OMBRO': (0.33, 0.0, 0.98), 'COTOVELO': (0.5, -0.02, 0.76), 'PULSO': (0.545, -0.08, 0.58), 'MAO_PONTA': (0.565, -0.13, 0.44),
    'QUADRIL_P': (0.18, 0.02, 0.43), 'JOELHO': (0.2, -0.04, 0.25), 'TORNOZELO': (0.205, 0.0, 0.1), 'DEDO_PE': (0.21, -0.2, 0.03),
    'ROSTO_Z': 1.25, 'ROSTO_Y': -0.22,
}, cadeias=[('fitaA', [(-0.03, 0.17, 1.27), (-0.07, 0.27, 1.2), (-0.12, 0.36, 1.1), (-0.15, 0.43, 0.98)], 'cabeca', 3, False),
            ('fitaB', [(0.03, 0.17, 1.26), (0.08, 0.26, 1.17), (0.12, 0.33, 1.06), (0.17, 0.38, 0.95)], 'cabeca', 3, False)])

# ======================================================================
# corpo
# ======================================================================
B.metaball(0.011)
E, P = B.elip, B.par
# cabeça: crânio arredondado, bico em gancho, mandíbula forte
E(CAB_C, (0.165, 0.18, 0.14))
E((0, -0.02, 1.17), (0.15, 0.16, 0.1))
E((0, -0.14, 1.32), (0.12, 0.07, 0.045))                    # testa franzida
P((0.07, -0.205, 1.325), (0.06, 0.035, 0.025), (0.0, 0.0, -0.4))  # sobrancelha brava
for s in (-1, 1):
    E(OLHO[s] + V(0, -0.004, 0), (0.034, 0.032, 0.03), neg=True)
E((0, -0.2, 1.21), (0.1, 0.08, 0.07))                        # focinho
E((0, -0.255, 1.215), (0.065, 0.05, 0.055))                  # bico de cima
E((0, -0.272, 1.185), (0.035, 0.03, 0.035))                  # gancho do bico
E((0, -0.19, 1.13), (0.11, 0.08, 0.045))                     # mandíbula
P((0.12, -0.08, 1.2), (0.07, 0.08, 0.07))                    # bochecha
# pescoço grosso
E((0, 0.0, 1.03), (0.15, 0.15, 0.12))
# tronco largo (o casco vai por cima)
E((0, 0.03, 0.82), (0.34, 0.27, 0.25))
P((0.28, 0.0, 0.94), (0.14, 0.13, 0.12))
E((0, 0.03, 0.6), (0.33, 0.27, 0.2))
E((0, 0.05, 0.46), (0.28, 0.22, 0.14))
for s in (-1, 1):
    E((s * 0.18, 0.0, 0.34), (0.14, 0.145, 0.15))
    E((s * 0.2, 0.0, 0.2), (0.1, 0.1, 0.1))
    E((s * 0.205, -0.05, 0.065), (0.07, 0.1, 0.04))     # pé menor que o tênis (não transborda)
# braços em metaball separado: não fundem com o tronco (vão entre braço e barriga)
BRACOS = B.metaball_separado('Bracos')
for s in (-1, 1):
    B.cadeia_mb([lx(B.L['OMBRO'], s) + V(-s * 0.03, 0, 0), lx(B.L['COTOVELO'], s), lx(B.L['PULSO'], s)], [0.12, 0.1, 0.085], mb=BRACOS)

def frac(x):
    return x - math.floor(x)

def escama(co, n):
    esc = 30 if co.z > 1.08 else 20
    d, _ = noise.voronoi(Vector(co) * esc, distance_metric='DISTANCE', exponent=2.5)
    return ss(0.16, 0.02, d[1] - d[0])

def cicatriz(co):
    """distância até a cicatriz (corta o olho esquerdo dele, +X, da testa até a bochecha)."""
    a, b = V(0.06, -0.24, 1.36), V(0.15, -0.19, 1.19)
    d, u = B.dist_seg(co, a, b)
    return d if co.y < -0.1 and co.x > 0 else 9.0

def bico(co):
    """0..1 bico (córneo, mais escuro e liso)"""
    d = co - V(0, -0.25, 1.19)
    d.z *= 1.3
    return ss(0.085, 0.06, d.length) * ss(-0.18, -0.22, co.y)

def z_boca(x):
    return 1.19 - 0.035 * min(1.0, abs(x) / 0.12) ** 2

def boca(co):
    if co.y > -0.1 or abs(co.x) > 0.13:
        return 0.0
    return ss(0.01, 0.0, abs(co.z - z_boca(co.x)))

def deslocar(co, n):
    d = -0.003 * escama(co, n) * (1 - bico(co))
    d -= 0.004 * ss(0.006, 0.0, cicatriz(co))
    d -= 0.01 * boca(co)
    return d + 0.0015 * ruido(co, 50)

def cor_pele(co, n):
    c = mix(PELE_C, PELE_ESC, 0.5 * ss(0.0, 0.6, n.z) + 0.3 * ss(0.0, 0.2, co.y))
    c = mix(c, PELE_CLARA, ss(-0.2, -0.7, n.z) * 0.8 + ss(-0.15, -0.5, n.y) * ss(1.12, 1.0, co.z) * 0.5)
    m = ruido(co, 9) * 0.5 + 0.5
    c = mix(c, mul(PELE_ESC, 0.7), 0.45 * ss(0.6, 0.8, m))
    c = mix(c, SULCO, 0.65 * escama(co, n) * (1 - bico(co)))
    c = mix(c, mix(srgb('#6e6448'), srgb('#a39470'), ss(1.2, 1.24, co.z)), bico(co))
    c = mix(c, CICATRIZ, ss(0.012, 0.004, cicatriz(co)))
    c = mix(c, (0.01, 0.008, 0.006), boca(co))
    if co.z < 0.03 and n.z < -0.5:
        c = (0.03, 0.03, 0.025)
    return mul(c, 0.92 + 0.16 * (ruido(co, 60) * 0.5 + 0.5))

B.fechar_corpo(cor_pele, tris=30000, deslocar=deslocar)

# ======================================================================
# rosto
# ======================================================================
for s in (-1, 1):
    c = OLHO[s]
    fr = V(s * 0.3, -1, 0.05)
    B.olho(f'Olho.{s}', c, OLHO_R, fr, iris=(srgb('#e0a020'), srgb('#9a4a10'), srgb('#3a1404')), tam_iris=34, tam_pupila=12)
    # pálpebra pesada e inclinada (canto de dentro mais baixo = cara de mau)
    B.palpebra(f'Pálpebra.{s}', c, OLHO_R, V(-s * 0.45, -0.3, 1), 0.007, mul(PELE_ESC, 0.9), escala=1.1, mat=B.ESCAMA)
    B.palpebra(f'Pálpebra.baixo.{s}', c, OLHO_R, V(s * 0.15, -0.25, -1), 0.018, mul(PELE_C, 0.9), escala=1.08, mat=B.ESCAMA)
# pontos da cicatriz
a, b = V(0.06, -0.24, 1.36), V(0.15, -0.19, 1.19)
for k in range(5):
    p = a.lerp(b, 0.1 + k * 0.2)
    loc, nor = B.mais_perto(p)
    t = (b - a).normalized()
    x = nor.cross(t).normalized()
    B.tubo(f'Ponto.{k}', [loc - x * 0.012 + nor * 0.001, loc + nor * 0.004, loc + x * 0.012 + nor * 0.001], 0.0022, (0.05, 0.03, 0.03), 'cabeca', B.PELE, lados=5)
# bico córneo de cima (em gancho, cobre a ponta do focinho)
def forma_bico(v):
    x, y, z = v
    return Vector((x * (1 - 0.25 * max(0, -y)), y, z - 0.35 * max(0, -y) ** 2 if y < 0 else z))
bm = B.bm_esfera(V(0, -0.272, 1.222), (0.08, 0.055, 0.048), rot=(math.radians(-10), 0, 0), seg=32, aneis=20, deformar=forma_bico)
B.finalizar(B.novo_obj('Bico', bm), lambda co, n: mix(srgb('#4a4232'), srgb('#9a8a62'), ss(1.19, 1.25, co.z) * 0.8 + 0.2 * (ruido(co, 40) * 0.5 + 0.5)), 'cabeca', B.BRILHO)
# narinas
for s in (-1, 1):
    B.esfera(f'Narina.{s}', V(s * 0.02, -0.29, 1.235), (0.008, 0.006, 0.005), (0.005, 0.004, 0.003), 'cabeca', B.NARIZ, seg=10, aneis=6)
bpts = [B.na_frente(-0.125 + 0.25 * i / 18, z_boca(-0.125 + 0.25 * i / 18), 0.001)[0] for i in range(19)]
B.tubo('Boca', bpts, [0.004 + 0.003 * math.sin(math.pi * i / 18) for i in range(19)], (0.01, 0.008, 0.006), 'cabeca', B.PELE, lados=6)

# ======================================================================
# casco (peça rígida no peito): placas em relevo, borda, espetos, pichação
# ======================================================================
CC = V(0, 0.05, 0.84)
RX, RY, RZ = 0.37, 0.31, 0.39
def no_casco(theta, phi):
    """ponto do elipsoide (theta: 0 = costas (+Y), + vai pra +X; phi: altura)"""
    return CC + V(RX * math.sin(theta) * math.cos(phi), RY * math.cos(theta) * math.cos(phi), RZ * math.sin(phi))
CENTROS = []
for k in range(5):
    CENTROS.append(no_casco(0, math.radians(-52 + k * 26)))            # vertebrais
for s in (-1, 1):
    for k in range(4):
        CENTROS.append(no_casco(s * math.radians(50), math.radians(-42 + k * 28)))   # costais
    for k in range(9):
        CENTROS.append(no_casco(s * math.radians(84), math.radians(-70 + k * 17.5)))  # marginais
for k in range(5):
    CENTROS.append(no_casco(math.radians(-36 + k * 18), math.radians(-78)))          # marginais de baixo
    CENTROS.append(no_casco(math.radians(-36 + k * 18), math.radians(76)))           # nucal (em cima)

def placa(co):
    ds = sorted(((co - c).length, i) for i, c in enumerate(CENTROS))
    return ds[0][0], ds[1][0] - ds[0][0], ds[0][1]

# pichação: traços (no espaço theta/phi) e riscos
def ang(co):
    r = co - CC
    return math.atan2(r.x / RX, r.y / RY), math.asin(max(-1, min(1, r.z / RZ)))
TAGS = [  # (cor, pontos (theta°, phi°), largura°)
    (ROSA, [(-60, 10), (-40, 28), (-24, 8), (-8, 30), (8, 6)], 3.5),          # zigue-zague
    (ROSA, [(18, -10), (30, 22), (42, -10)], 3.0),                            # "A"
    (LIMA, [(22, 4), (38, 4)], 2.5),
    (LIMA, [(-55, -30), (-15, -38), (25, -30), (55, -36)], 2.8),              # risco de baixo
]
def tag(co):
    th, ph = ang(co)
    th, ph = math.degrees(th), math.degrees(ph)
    for cor, pts, larg in TAGS:
        for a, b in zip(pts, pts[1:]):
            d, u = B.dist_seg(V(th, ph, 0), V(a[0], a[1], 0), V(b[0], b[1], 0))
            jit = noise.noise(Vector((th * 0.3, ph * 0.3, 1))) * 0.8
            if d < larg + jit:
                return cor
    return None

def risco(co):
    th, ph = ang(co)
    v = noise.noise(Vector((th * 3, ph * 30, 7)))
    return ss(0.03, 0.0, abs(v)) * ss(0.4, 0.6, noise.noise(Vector((th * 2, ph * 2, 3))) * 0.5 + 0.5)

bm = B.bm_esfera(CC, (RX, RY, RZ), seg=96, aneis=64)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=CC + V(0, -0.05, 0), plane_no=(0, 1, 0), clear_inner=True)
# deforma: abaulado + sulcos entre placas + placas com degrau
BORDA = []
for v in bm.verts:
    d1, gap, i = placa(v.co)
    nrm = (v.co - CC)
    nrm = V(nrm.x / RX ** 2, nrm.y / RY ** 2, nrm.z / RZ ** 2).normalized()
    v.co += nrm * (0.022 * ss(0.0, 0.035, gap) - 0.006 + 0.008 * ss(0.12, 0.0, d1) + 0.002 * ruido(v.co, 30))
for e in bm.edges:
    if e.is_boundary:
        BORDA.append(e)
# casca fechada (espessura pra dentro)
ret = bmesh.ops.extrude_edge_only(bm, edges=BORDA)
novos = [v for v in ret['geom'] if isinstance(v, bmesh.types.BMVert)]
for v in novos:
    v.co += V(0, 0.035, 0)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
def cor_casco(co, n):
    d1, gap, i = placa(co)
    if co.y < CC.y - 0.03:
        return CASCO_ESC
    c = mix(CASCO, CASCO_CLARO, 0.5 + 0.5 * math.sin(d1 * 160) * ss(0.02, 0.06, gap) * 0.6)   # anéis de crescimento
    c = mix(c, mul(CASCO_CLARO, 1.1), 0.4 * ss(0.15, 0.02, d1))
    c = mix(c, CASCO_ESC, ss(0.02, 0.0, gap))
    t = tag(co)
    if t and gap > 0.012:
        c = mix(c, t, 0.9 * (0.75 + 0.25 * ruido(co, 40)))
    c = mix(c, (0.55, 0.5, 0.42), 0.7 * risco(co))
    return mul(c, 0.85 + 0.25 * (ruido(co, 25) * 0.5 + 0.5))
B.finalizar(B.novo_obj('Casco', bm), cor_casco, 'peito', B.ESCAMA)
# borda (aro grosso em volta)
aro = []
for k in range(73):
    a = 2 * math.pi * k / 72
    # elipse no plano y = CC.y - 0.05 (corte)
    phi = math.asin(math.sin(a))
    yy = -0.05
    cth = yy / RY
    p = CC + V(RX * math.cos(a) * math.sqrt(max(0, 1 - cth ** 2)), yy, RZ * math.sin(a) * math.sqrt(max(0, 1 - cth ** 2)))
    aro.append(p)
B.tubo('Casco.borda', aro, 0.024, lambda co, n: mul(CASCO_ESC, 1.4 + 0.4 * ruido(co, 30)), 'peito', B.ESCAMA, lados=10, tampa=False)
# espetos de metal nas vertebrais e pinos nas marginais
ESP = []
for i, c in enumerate(CENTROS):
    nrm = (c - CC)
    nrm = V(nrm.x / RX ** 2, nrm.y / RY ** 2, nrm.z / RZ ** 2).normalized()
    if c.y < CC.y - 0.02:
        continue
    if i < 5:
        bmx = bmesh.new()
        bmesh.ops.create_cone(bmx, cap_ends=True, segments=10, radius1=0.026, radius2=0.0, depth=0.075)
        bmesh.ops.transform(bmx, matrix=Matrix.Translation(c + nrm * 0.055) @ nrm.to_track_quat('Z', 'Y').to_matrix().to_4x4(), verts=bmx.verts)
        ESP.append(bmx)
        ESP.append(B.bm_esfera(c + nrm * 0.022, (0.034, 0.034, 0.012), rot=nrm.to_track_quat('Z', 'Y'), seg=12, aneis=6))
    elif 5 + 8 <= i < 5 + 26 and (i % 2 == 0):
        ESP.append(B.bm_esfera(c + nrm * 0.022, (0.014, 0.014, 0.012), rot=nrm.to_track_quat('Z', 'Y'), seg=10, aneis=6))
    elif 5 <= i < 5 + 26:
        bmx = bmesh.new()
        bmesh.ops.create_cone(bmx, cap_ends=True, segments=8, radius1=0.016, radius2=0.0, depth=0.04)
        bmesh.ops.transform(bmx, matrix=Matrix.Translation(c + nrm * 0.04) @ nrm.to_track_quat('Z', 'Y').to_matrix().to_4x4(), verts=bmx.verts)
        ESP.append(bmx)
B.finalizar(B.novo_obj('Espetos', B.juntar_bm(ESP)), ACO, 'peito', B.METAL)

# ======================================================================
# plastrão (frente) — casca da pele com placas
# ======================================================================
def no_plastrao(co, n):
    nome, u, d = B.qual_osso(co)
    if nome not in ('peito', 'quadril'):
        return False
    return co.y < -0.06 and abs(co.x) < 0.25 - 0.08 * ss(0.95, 1.02, co.z) and CINTURA + 0.02 < co.z < 1.0
def cor_plastrao(co, n):
    gx = abs(co.x) < 0.008
    gz = min(abs(co.z - z) for z in (0.6, 0.71, 0.82, 0.92)) < 0.007
    c = mul(PLASTRAO, 0.85 + 0.2 * ruido(co, 20))
    c = mix(c, mul(PLASTRAO, 0.45), 1.0 if (gx or gz) else 0.0)
    return mix(c, (0.55, 0.5, 0.42), 0.5 * ss(0.03, 0.0, abs(noise.noise(Vector((co.x * 25, co.z * 4, 2))))))
B.casca('Plastrão', no_plastrao, 0.008, cor_plastrao, mat=B.ESCAMA, esp=0.016,
        rugas=lambda co, n: -0.004 * (abs(co.x) < 0.01 or min(abs(co.z - z) for z in (0.6, 0.71, 0.82, 0.92)) < 0.008))

# ======================================================================
# bermuda jeans + corrente de carteira
# ======================================================================
JOELHO_Z = B.L['JOELHO'][2]
def na_bermuda(co, n):
    if co.z > CINTURA + 0.025 or co.z < JOELHO_Z - 0.03:
        return False                  # cós reto e barra reta logo abaixo do joelho
    return not B.no_braco(co, n)
def cor_jeans(co, n):
    k = 0.78 + 0.25 * max(0, n.z) + 0.1 * ruido(co, 35)
    gasto = ss(0.3, 0.7, ruido(co, 6) * 0.5 + 0.5) * 0.35
    c = mix(JEANS, srgb('#7a98b8'), gasto)
    trama = 0.92 + 0.08 * math.sin((co.x + co.z) * 600)
    return mul(c, k * trama)
B.casca('Bermuda', na_bermuda, 0.022, cor_jeans, esp=0.009,
        rugas=lambda co, n: (0.006 * max(0.0, math.sin(co.z * 42 + 2 * math.cos(co.x * 25))) + 0.003 * ruido(co, 14)) * ss(CINTURA, CINTURA - 0.07, co.z),
        suavizar=8)
B.cinto(CINTURA - 0.005, 0.05, srgb('#151515'), folga=0.042, costura=(0.3, 0.3, 0.3))
fc, fn = B.no_anel((0, 0.02, CINTURA - 0.005), 0, 0.058)
B.caixa('Fivela', fc, (0.07, 0.012, 0.05), ACO, 'pele', B.METAL, rq=fn.to_track_quat('Y', 'Z'), bisel=0.005)
# corrente da carteira: do passante da frente (+X) até atrás, em arco caído
a, _ = B.no_anel((0, 0.02, CINTURA - 0.01), 40, 0.05)
b, _ = B.no_anel((0, 0.02, CINTURA - 0.03), 150, 0.06)
ELOS = []
N = 26
for k in range(N):
    t = k / (N - 1)
    p = a.lerp(b, t) - V(0, 0, 0.17 * math.sin(math.pi * t))
    p = p + (p - V(0, 0.02, p.z)).normalized() * 0.03 * math.sin(math.pi * t)
    ELOS.append(p)
ELB = []
for k in range(N - 1):
    c = (ELOS[k] + ELOS[k + 1]) / 2
    t = (ELOS[k + 1] - ELOS[k]).normalized()
    up = V(0, 0, 1) if k % 2 else (c - V(0, 0.02, c.z)).normalized()
    lat = t.cross(up).normalized()
    up = lat.cross(t)
    ELB.append(B.tubo_bm([c + t * 0.013 * math.cos(x) + up * 0.007 * math.sin(x) for x in [i * 2 * math.pi / 10 for i in range(11)]], 0.003, lados=5, tampa=False))
B.finalizar(B.novo_obj('Corrente', B.juntar_bm(ELB)), ACO, 'pele', B.METAL)

# ======================================================================
# bandana rosa neon na testa (faixa + nó atrás + duas pontas com física)
# ======================================================================
EIXO_B = V(0, 0.32, 1).normalized()
CB = V(0, -0.05, 1.335)
def anel_b(off, folga):
    return B.anel_corpo(CB + EIXO_B * off, EIXO_B, folga, n=64)
def cor_band(co, n):
    k = 0.8 + 0.2 * max(0, n.z) + 0.1 * ruido(co, 30)
    pt = noise.noise(Vector(co) * 70) > 0.45
    return (0.95, 0.9, 0.92) if pt else mul(ROSA, k)
bmb = bmesh.new()
camadas = [anel_b(off, 0.012 + 0.004 * math.cos(off * 50)) for off in (-0.03, -0.01, 0.01, 0.03)]
vs = [[bmb.verts.new(p) for p in c] for c in camadas]
for i in range(3):
    for k in range(64):
        bmb.faces.new((vs[i][k], vs[i][(k + 1) % 64], vs[i + 1][(k + 1) % 64], vs[i + 1][k]))
bmesh.ops.recalc_face_normals(bmb, faces=bmb.faces)
ob = B.novo_obj('Bandana', bmb)
ob.modifiers.new('S', 'SOLIDIFY').thickness = 0.008
B.finalizar(ob, cor_band, 'cabeca', B.TECIDO)
B.COBERTOS.append(lambda co, n: abs((co - CB).dot(EIXO_B)) < 0.035)
NO = max(camadas[1], key=lambda p: p.y) + V(0, 0.015, 0)
for i, (d, r) in enumerate([((0, 0, 0), (0.032, 0.025, 0.03)), ((-0.028, 0.006, -0.01), (0.026, 0.02, 0.022)), ((0.028, 0.006, -0.01), (0.026, 0.02, 0.022))]):
    bm = B.bm_esfera(NO + V(d), r, seg=14, aneis=8, deformar=lambda v: v * (1 + 0.12 * math.sin(v.x * 9 + v.z * 5)))
    B.finalizar(B.novo_obj(f'Bandana.nó.{i}', bm), cor_band, 'cabeca', B.TECIDO)

def fita(nome, pts, largura, torcao, ondas, ossos, n=36, m=6):
    amostras = B.catmull(pts, n)
    bm = bmesh.new()
    linhas = []
    for i, (p, tan) in enumerate(amostras):
        t = i / (n - 1)
        ld = V(1, 0, 0)
        ld = (ld - tan * ld.dot(tan)).normalized()
        ld = Quaternion(tan, torcao(t)) @ ld
        nrm = tan.cross(ld)
        w = largura(t)
        linha = []
        for j in range(m):
            u = j / (m - 1) - 0.5
            onda = ondas * math.sin(t * 9 + u * 2.5) * (0.3 + t) + 0.004 * math.sin(u * 7 + t * 20)
            linha.append(bm.verts.new(p + ld * (u * w) + nrm * onda))
        linhas.append(linha)
    for i in range(n - 1):
        for j in range(m - 1):
            bm.faces.new((linhas[i][j], linhas[i][j + 1], linhas[i + 1][j + 1], linhas[i + 1][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = B.novo_obj(nome, bm)
    ob.modifiers.new('S', 'SOLIDIFY').thickness = 0.005
    return B.finalizar(ob, cor_band, B.pesos_cadeia(ossos, 3), B.TECIDO)
for pref, sinal in (('fitaA', 1), ('fitaB', -1)):
    juntas = [B.osso(f'{pref}{i}')[0] for i in (1, 2, 3)] + [B.osso(f'{pref}3')[1]]
    juntas[0] = NO + V(-0.01 * sinal, 0.01, -0.005)
    fita(f'Bandana.{pref}', juntas, lambda t: 0.04 + 0.025 * math.sin(math.pi * min(t * 1.3, 1)) * (1 - ss(0.8, 1, t)) + 0.006,
         lambda t: sinal * (0.6 * math.sin(t * 4) + 0.3), 0.01, B.segs_osso('cabeca', f'{pref}1', f'{pref}2', f'{pref}3'))

# ======================================================================
# mãos, soco-inglês, munhequeiras, tênis
# ======================================================================
for s in (-1, 1):
    S = lado(s)
    mc, dmao, fora, frente_m = B.mao(s, PELE_C, PELE_C, largura=1.15, grossura=1.4, garras=0.02, comp_dedo=0.058,
                                     cor_garra=((0.12, 0.1, 0.06), (0.5, 0.45, 0.35)), mat=B.ESCAMA, curva=1.0)
    tam = (lx(B.L['MAO_PONTA'], s) - lx(B.L['PULSO'], s)).length / 0.18
    # munhequeira preta com tachas
    pul, cot = lx(B.L['PULSO'], s), lx(B.L['COTOVELO'], s)
    eixo = (pul - cot).normalized()
    r_ante = B.segs_braco(s)[1][2]
    bx, by, _ = B.base_ortonormal(eixo)
    def anel_m(t, extra=0.0):
        """anel em volta do antebraço: raio medido por raio em cada direção, sem extremos, + folga."""
        c = pul.lerp(cot, t)
        dirs = [bx * math.cos(a) + by * math.sin(a) for a in [2 * math.pi * k / 32 for k in range(32)]]
        rs = []
        for d in dirs:
            loc, _, _, _ = B.raio_superficie(c, d, 0.3)
            rs.append((loc - c).length if loc else None)
        ok = sorted(r for r in rs if r)
        med = ok[len(ok) // 2] if ok else r_ante
        rs = [min(max(r or med, med * 0.85), med * 1.2) for r in rs]
        rs = [(rs[k - 1] + 2 * rs[k] + rs[(k + 1) % 32]) / 4 for k in range(32)]
        return [c + d * (r + 0.014 + extra) for d, r in zip(dirs, rs)]
    aneis = [anel_m(t) for t in (0.06, 0.2, 0.34)]
    bm = bmesh.new()
    vb = [[bm.verts.new(p) for p in a] for a in aneis]
    for i in range(2):
        for k in range(32):
            bm.faces.new((vb[i][k], vb[i][(k + 1) % 32], vb[i + 1][(k + 1) % 32], vb[i + 1][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = B.novo_obj(f'Munhequeira.{S}', bm)
    ob.modifiers.new('S', 'SOLIDIFY').thickness = 0.014
    B.finalizar(ob, (0.015, 0.015, 0.017), f'antebraco.{S}', B.COURO)
    TACHAS = []
    for k in range(0, 32, 4):
        p = aneis[1][k]
        nr = (p - pul.lerp(cot, 0.2)).normalized()
        bmx = bmesh.new()
        bmesh.ops.create_cone(bmx, cap_ends=True, segments=8, radius1=0.009, radius2=0.0, depth=0.02)
        bmesh.ops.transform(bmx, matrix=Matrix.Translation(p + nr * 0.022) @ nr.to_track_quat('Z', 'Y').to_matrix().to_4x4(), verts=bmx.verts)
        TACHAS.append(bmx)
    B.finalizar(B.novo_obj(f'Tachas.{S}', B.juntar_bm(TACHAS)), ACO, f'antebraco.{S}', B.METAL)
    B.evitar(pul.lerp(cot, 0.14), 0.1)
    B.tenis(s, (0.02, 0.02, 0.022), cor_sola=(0.9, 0.9, 0.88), cor_detalhe=ROSA, cor_cadarco=LIMA, largura=0.21)
# soco-inglês na mão direita (-X)
s = -1
pul, ponta = lx(B.L['PULSO'], s), lx(B.L['MAO_PONTA'], s)
dmao = (ponta - pul).normalized()
fora = V(s, 0, 0)
fora = (fora - dmao * fora.dot(dmao)).normalized()
frente_m = dmao.cross(fora) * s
tam = (ponta - pul).length / 0.18
mao_c = pul + dmao * 0.08 * tam
SOCO = []
for i in range(4):
    off = (i - 1.5) * 0.034 * 1.15 * tam
    base_d = mao_c + dmao * 0.072 * tam + frente_m * off - fora * 0.006 * tam
    c = base_d + dmao * 0.022 * tam
    x, y, _ = B.base_ortonormal(dmao)
    SOCO.append(B.tubo_bm([c + (x * math.cos(a) + y * math.sin(a)) * 0.036 for a in [k * 2 * math.pi / 16 for k in range(17)]], 0.0075, lados=8, tampa=False))
c0 = mao_c + dmao * 0.094 * tam + fora * 0.038
SOCO.append(B.tubo_bm([c0 + frente_m * (-0.075 * tam), c0 + frente_m * (0.075 * tam)], 0.013, lados=10, perfil=lambda a: 1.0 + 0.4 * abs(math.cos(a))))
c1 = mao_c + dmao * 0.07 * tam - fora * 0.04
SOCO.append(B.tubo_bm([c1 + frente_m * (-0.06 * tam), c1 + frente_m * (0.06 * tam)], 0.011, lados=10))
B.finalizar(B.novo_obj('Soco-inglês', B.juntar_bm(SOCO)), OURO, 'mao.D', B.METAL)

B.montar()
B.animar(andar=dict(amp=24, joelho=60, braco=22, dobra=40, bob=0.04, ginga=0.05, inclina=8, giro_q=10, rola=10, abre=10, cauda=4),
         correr=dict(amp=36, joelho=95, braco=40, dobra=85, bob=0.07, ginga=0.03, inclina=16, rola=6, abre=12, cauda=4),
         parado=dict(abre=8, dobra=48, joelho=12, respira=1.3, cauda=3))
B.entregar(altura=1.5)
