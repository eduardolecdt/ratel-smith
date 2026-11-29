"""Zica — coelha skatista (bpy).

Uso: Blender -b -P personagens/coelha.py -- [saida.blend] [pasta_render|""] [saida.glb|""]
Pelo creme com manchas cinza, olhos grandes com cílios, dentões, orelhas compridas que balançam
(cadeias orelhaD/orelhaE), jaqueta corta-vento aberta sobre camiseta, short + legging, joelheiras,
tênis de cano alto, argolas nas orelhas, rabinho pompom e o skate na mão direita.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base as B
from base import V, Vector, ss, mix, mul, lx, srgb, ruido, lado
import bmesh
from mathutils import Quaternion, Euler

B.iniciar('coelha', semente=21)

CREME = srgb('#f1eadc')
CREME_ESC = srgb('#d9cfbd')
CINZA = srgb('#a9a4a0')
ROSA = srgb('#f0a2b4')
NARIZ_COR = srgb('#e0657f')
AZUL = srgb('#4cc9f0')
LILAS = srgb('#9a7de0')
CAMISETA = srgb('#1d1b2b')
SHORT = srgb('#26263a')
LEGGING = srgb('#1a1726')
NEON = srgb('#f72585')
LIMA = srgb('#b5e48c')
OURO = (1.0, 0.62, 0.16)
PRATA = (0.78, 0.79, 0.83)

OLHO = {s: V(s * 0.098, -0.142, 1.405) for s in (-1, 1)}
OLHO_R = 0.05
NARIZ_C = V(0, -0.232, 1.338)
POMPOM = V(0, 0.275, 0.62)   # mais pra fora: antes ficava enterrado e parecia um buraco no short

def orelha_pts(s):
    if s < 0:   # direita: em pé, um pouco aberta
        return [V(s * 0.075, 0.05, 1.53), V(s * 0.095, 0.07, 1.66), V(s * 0.115, 0.09, 1.79), V(s * 0.13, 0.105, 1.9), V(s * 0.14, 0.11, 1.98)]
    # esquerda: dobrada no meio, a ponta cai pro lado
    return [V(s * 0.075, 0.05, 1.53), V(s * 0.1, 0.07, 1.66), V(s * 0.13, 0.08, 1.76), V(s * 0.2, 0.08, 1.8), V(s * 0.27, 0.07, 1.76)]

B.definir_esqueleto({
    'QUADRIL_Z': 0.5, 'PEITO_Z': 0.8, 'PESCOCO_Z': 1.17, 'TOPO_Z': 1.58,
    'OMBRO': (0.195, 0.01, 1.06), 'COTOVELO': (0.305, 0.02, 0.845), 'PULSO': (0.345, -0.03, 0.665), 'MAO_PONTA': (0.365, -0.07, 0.52),
    'QUADRIL_P': (0.11, 0.02, 0.52), 'JOELHO': (0.118, -0.02, 0.3), 'TORNOZELO': (0.122, 0.01, 0.1), 'DEDO_PE': (0.128, -0.19, 0.03),
    'ROSTO_Z': 1.38, 'ROSTO_Y': -0.18,
}, cadeias=[('orelhaD', orelha_pts(-1), 'cabeca', 3, False), ('orelhaE', orelha_pts(1), 'cabeca', 3, False)])

# ======================================================================
# corpo
# ======================================================================
B.metaball(0.0105)
BRACOS = B.metaball_separado('Bracos')   # braço não funde com o tronco
E, P = B.elip, B.par
E((0, 0.03, 1.41), (0.19, 0.18, 0.17))                    # crânio
E((0, 0.05, 1.33), (0.16, 0.15, 0.13))
P((0.11, -0.08, 1.31), (0.105, 0.1, 0.09))                # bochechas fofas
for s in (-1, 1):
    E(OLHO[s] + V(0, -0.012, 0), (0.046, 0.04, 0.042), neg=True)
E((0, -0.17, 1.32), (0.085, 0.08, 0.07))                  # focinho
P((0.035, -0.215, 1.31), (0.04, 0.035, 0.032))            # almofadinhas do bigode
E((0, -0.15, 1.265), (0.06, 0.06, 0.035))                 # queixo
P((0.07, 0.05, 1.54), (0.045, 0.04, 0.035))               # base das orelhas
E((0, 0.02, 1.17), (0.085, 0.08, 0.09))                   # pescoço
E((0, 0.0, 1.02), (0.19, 0.14, 0.14))                     # peito
P((0.17, 0.01, 1.05), (0.075, 0.07, 0.07))                # ombro
E((0, 0.01, 0.85), (0.15, 0.12, 0.13))                    # cintura
E((0, 0.03, 0.64), (0.2, 0.16, 0.14))                     # quadril
P((0.1, 0.03, 0.56), (0.12, 0.13, 0.1))
for s in (-1, 1):
    E((s * 0.112, 0.0, 0.42), (0.1, 0.105, 0.14))
    E((s * 0.12, 0.0, 0.22), (0.07, 0.075, 0.12))
    E((s * 0.124, -0.05, 0.06), (0.07, 0.12, 0.05))
    B.cadeia_mb([lx(B.L['OMBRO'], s) + V(-s * 0.02, 0, 0), lx(B.L['COTOVELO'], s), lx(B.L['PULSO'], s)], [0.068, 0.056, 0.047], mb=BRACOS)
E(POMPOM, 0.078)   # pompom saltado (não parece buraco)

def mancha(co):
    """manchas cinza: em volta do olho esquerdo dela (+X) e nas costas"""
    m = 0.0
    d = (co - V(0.11, -0.13, 1.43)).length + ruido(co, 16) * 0.025
    m = max(m, ss(0.085, 0.065, d))
    if co.y > 0.06 and co.z < 1.15 and (co - POMPOM).length > 0.12:
        k = ruido(co * 1.0 + V(3, 1, 0), 6)
        m = max(m, 0.8 * ss(0.25, 0.4, k))
    return m

def cor_pele(co, n):
    c = mix(CREME, CINZA, mancha(co))
    c = mix(c, CREME_ESC, 0.3 * ss(0.0, 0.15, co.y))
    # bochechas rosadas
    for s in (-1, 1):
        c = mix(c, ROSA, 0.45 * ss(0.06, 0.02, (co - V(s * 0.13, -0.16, 1.33)).length))
    fio = B.noise.noise(Vector((co.x * 160, co.y * 160, co.z * 35))) * 0.5 + 0.5
    c = tuple(x * (0.9 + 0.15 * fio) for x in c)
    if co.z < 0.04 and n.z < -0.5:
        c = ROSA
    return c

B.fechar_corpo(lambda co, n: mul(cor_pele(co, n), 0.8), tris=30000)

# ======================================================================
# rosto
# ======================================================================
for s in (-1, 1):
    c = OLHO[s]
    fr = V(s * 0.22, -1, 0.02)
    B.olho(f'Olho.{s}', c, OLHO_R, fr, iris=(srgb('#c79bff'), srgb('#7a48c9'), srgb('#2c1450')), tam_iris=34, tam_pupila=14)
    B.palpebra(f'Pálpebra.{s}', c, OLHO_R, V(-s * 0.15, -0.35, 1), 0.036, mul(CREME, 0.78), escala=1.05)
    B.palpebra(f'Pálpebra.baixo.{s}', c, OLHO_R, V(0, -0.25, -1), 0.046, mul(CREME, 0.78), escala=1.03)
    B.cilios(f'Cílios.{s}', c, OLHO_R, s, fr, n=6, comp=0.03, inclina=0.2)

# nariz rosa (triângulo de ponta pra baixo)
bm = B.bm_esfera(NARIZ_C, (0.026, 0.018, 0.018), rot=(math.radians(-15), 0, 0), seg=24, aneis=14,
                 deformar=lambda v: Vector((v.x * (1.0 + 0.45 * v.z), v.y, v.z)))
B.finalizar(B.novo_obj('Nariz', bm), NARIZ_COR, 'cabeca', B.NARIZ)
B.evitar(NARIZ_C, 0.04)
# boca: risquinho em Y saindo do nariz
LABIO = srgb('#6a3a44')
fil = [B.na_frente(0, z, -0.001)[0] for z in (1.322, 1.31, 1.298)]
B.tubo('Filtro', fil, 0.0028, LABIO, 'cabeca', B.PELE, lados=6)
for s in (-1, 1):
    pts = [B.na_frente(s * x, z, -0.0005)[0] for x, z in ((0.0, 1.298), (0.014, 1.29), (0.03, 1.292), (0.042, 1.302))]
    B.tubo(f'Boca.{s}', pts, 0.003, LABIO, 'cabeca', B.PELE, lados=6)
# dentões
for s in (-1, 1):
    p, n = B.na_frente(s * 0.0085, 1.283, -0.003)
    B.caixa(f'Dentão.{s}', p + V(0, -0.002, -0.006), (0.016, 0.008, 0.024), (0.96, 0.95, 0.92), 'cabeca', B.BRILHO,
            rq=n.to_track_quat('Y', 'Z') if False else Euler((math.radians(-8), 0, 0)), bisel=0.004, suave=True)
B.evitar(V(0, -0.2, 1.3), 0.045)
# bigodes
for s in (-1, 1):
    for k in range(3):
        raiz, _ = B.na_frente(s * 0.045, 1.31 - k * 0.012, -0.002)
        pts = [raiz, raiz + V(s * 0.07, -0.01, 0.01 - k * 0.012), raiz + V(s * 0.14, 0.01, 0.005 - k * 0.03)]
        B.tubo(f'Bigode.{s}.{k}', pts, [0.0018, 0.0012, 0.0], (0.85, 0.84, 0.82), 'cabeca', B.BRILHO, lados=4)

# --- orelhas compridas (peças separadas, cadeia de ossos) ---
def perfil_orelha(a):
    return 1.0 / math.sqrt((math.cos(a) / 0.32) ** 2 + math.sin(a) ** 2)

for s in (-1, 1):
    S = lado(s)
    pre = f'orelha{S}'
    pts = orelha_pts(s)
    am = B.catmull(pts, 40)
    raios = [0.03 + 0.03 * math.sin(math.pi * min(i / 39 * 1.15, 1.0)) ** 0.7 for i in range(40)]
    raios[-1] = 0.0
    raios[-2] *= 0.5
    segs = B.segs_osso('cabeca', f'{pre}1', f'{pre}2', f'{pre}3')
    eixo_c = [p for p, _ in am]
    def cor_orelha(co, n, eixo_c=eixo_c):
        # parte da frente (dentro da orelha) rosa no miolo
        d = min((co - p).length for p in eixo_c[::2])
        dentro = ss(-0.2, -0.6, n.y) * ss(0.032, 0.018, d)
        c = mix(CREME, CINZA, 0.5 * ss(1.85, 1.95, co.z)) if s < 0 else CREME
        return mix(c, ROSA, dentro)
    bm = B.tubo_bm([p for p, _ in am], raios, lados=18, perfil=perfil_orelha)
    # leve concha: empurra pra trás o meio da face da frente
    for v in bm.verts:
        dmin, idx = min(((v.co - p).length, i) for i, p in enumerate(eixo_c))
        rel = v.co - eixo_c[idx]
        if rel.y < 0:
            v.co.y += 0.012 * ss(0.035, 0.0, abs(rel.x)) * math.sin(math.pi * min(idx / 36, 1))
    B.finalizar(B.novo_obj(f'Orelha.{S}', bm), cor_orelha, B.pesos_cadeia(segs, 3), B.PELE)
    # argolas na base da orelha (lado de fora)
    for k, t in enumerate((0.12, 0.2)):
        base, tan = am[int(t * 39)]
        fora = Vector((s, 0, 0))
        c0 = base + fora * (raios[int(t * 39)] * 0.95) + V(0, 0, -0.01)
        r = 0.022 - 0.005 * k
        aro = [c0 + fora * r * (1 + math.cos(a)) * 0.9 + V(0, 0, -r * math.sin(a)) * 1.0 + V(0, 0, 0) for a in [math.radians(v) for v in range(0, 361, 20)]]
        aro = [c0 + V(s * r * math.sin(a), 0, -r + r * math.cos(a)) for a in [math.radians(v) for v in range(0, 361, 20)]]
        B.tubo(f'Argola.{S}.{k}', aro, 0.0035, OURO, B.pesos_cadeia(segs, 3), B.METAL, lados=8, tampa=False)

# ======================================================================
# roupas
# ======================================================================
CAMISA_Z = 0.66

def no_pompom(co):
    """pele do pompom (a bola saltada atrás): sem roupa por cima."""
    return (co - POMPOM).length < 0.1 and co.y > POMPOM.y - 0.06

def no_tronco(co, n):
    if co.z > 1.16 - 0.03 * ss(0.0, -0.12, co.y) or B.no_braco(co, n):
        return False
    if no_pompom(co):
        return False
    return not B.qual_osso(co)[0].startswith('cabeca')

def na_camiseta(co, n):
    if B.no_braco(co, n, 0.3):
        return False                 # manguinha curta por baixo da jaqueta
    if B.no_braco(co, n):
        return True
    return co.z > CAMISA_Z - 0.02 and no_tronco(co, n)

PUNHO_Z = lx(B.L['COTOVELO'], 1).lerp(lx(B.L['PULSO'], 1), 0.85).z
def na_jaqueta(co, n):
    if B.no_braco(co, n):
        return co.z > PUNHO_Z
    if co.z < 0.84 or co.z > 1.18 or not no_tronco(co, n):
        return False
    # aberta na frente: tira uma faixa do meio (mais larga embaixo)
    return not (co.y < -0.03 and abs(co.x) < 0.045 + 0.04 * ss(1.1, 0.85, co.z))

SHORT_BARRA = 0.43
def na_short(co, n):
    if co.z > CAMISA_Z + 0.04 or co.z < SHORT_BARRA or B.no_braco(co, n):
        return False
    return not no_pompom(co)

def na_legging(co, n):
    if co.z > 0.6 or B.no_braco(co, n) or no_pompom(co):
        return False
    nome = B.qual_osso(co)[0]
    return nome.startswith(('coxa', 'canela', 'quadril')) or (nome.startswith('pe.') and co.z > 0.1)

def cor_camiseta(co, n):
    k = 0.85 + 0.15 * max(0, n.z) + 0.08 * ruido(co, 30)
    c = mul(CAMISETA, k)
    # estampa: raio neon no peito
    p = V(co.x, 0, co.z - 0.98)
    if co.y < 0 and abs(p.x) < 0.06 and abs(p.z) < 0.07:
        zig = abs(p.x - 0.03 * math.sin(p.z * 60))
        if zig < 0.012:
            c = NEON
    return c

def cor_jaqueta(co, n):
    k = 0.8 + 0.2 * max(0, n.z) + 0.1 * ruido(co, 25)
    # degradê azul (tronco) → lilás (mangas): transição larga, sem serrilhado
    c = mix(AZUL, LILAS, ss(0.15, 0.27, abs(co.x)))
    c = mix(c, mul(LILAS, 0.75), ss(0.9, 0.875, co.z) * ss(0.25, 0.18, abs(co.x)))   # barra
    # emblema nas costas
    if co.y > 0.08:
        dd = (V(co.x, 0, co.z) - V(0, 0, 1.06)).length
        c = mix(c, LIMA, ss(0.05, 0.045, dd))
        c = mix(c, NEON, ss(0.027, 0.022, dd))
    return mul(c, k)

def cor_short(co, n):
    k = 0.8 + 0.2 * max(0, n.z) + 0.15 * ruido(co, 40)
    c = mul(SHORT, k)
    return c   # vivo lateral neon é tubo (linha_lateral)

def cor_legging(co, n):
    k = 0.8 + 0.25 * max(0, n.z)
    c = mul(LEGGING, k)
    return c   # listra lima é tubo (linha_lateral)

B.casca('Legging', na_legging, 0.004, cor_legging, esp=0.004)
B.casca('Camiseta', na_camiseta, 0.008, cor_camiseta, esp=0.005, suavizar=8)
B.casca('Short', na_short, 0.016, cor_short, esp=0.008, rugas=lambda co, n: 0.003 * max(0.0, math.sin(co.x * 50 + co.z * 30)), suavizar=8)
for s_ in (-1, 1):
    B.linha_lateral(f'Short.vivo.{s_}', s_, CAMISA_Z - 0.02, SHORT_BARRA + 0.01, 0.026, 0.004, NEON)
    B.linha_lateral(f'Legging.listra.{s_}', s_, SHORT_BARRA - 0.03, 0.14, 0.009, 0.005, LIMA)
    pq = lx(B.L['QUADRIL_P'], s_).lerp(lx(B.L['JOELHO'], s_), (B.L['QUADRIL_P'][2] - SHORT_BARRA) / (B.L['QUADRIL_P'][2] - B.L['JOELHO'][2]))
    barra = B.anel_corpo(V(pq.x, pq.y, SHORT_BARRA + 0.008), (0, 0, 1), 0.028, n=40)
    B.tubo(f'Short.barra.{s_}', barra + [barra[0]], 0.01, mul(SHORT, 0.8), 'pele', B.TECIDO, lados=8, tampa=False)
B.casca('Jaqueta', na_jaqueta, 0.024, cor_jaqueta, esp=0.009,
        rugas=lambda co, n: 0.005 * max(0.0, math.sin(co.z * 45 + co.x * 18)) * ss(0.12, 0.22, abs(co.x)), suavizar=8)
# gola alta da jaqueta (aberta na frente)
gola = B.anel_corpo((0, 0.02, 1.15), (0, 0, 1), 0.034, n=48, ang0=math.radians(30))[:41]
B.tubo('Jaqueta.gola', gola, 0.017, mul(LILAS, 0.8), 'pele', B.TECIDO, lados=8)
# zíperes nas bordas da abertura
for s in (-1, 1):
    pts = []
    for z in [0.87 + 0.02 * i for i in range(14)]:
        x = s * (0.05 + 0.04 * ss(1.1, 0.85, z))
        pts.append(B.na_frente(x, z, 0.036)[0])
    B.tubo(f'Zíper.{s}', pts, 0.0045, PRATA, 'pele', B.METAL, lados=6)
B.esfera('Zíper.puxador', B.na_frente(-0.06, 1.0, 0.044)[0], (0.008, 0.004, 0.015), PRATA, 'pele', B.METAL, seg=10, aneis=6)

# punhos lilás da jaqueta (tubo em vez de cor)
for s in (-1, 1):
    S = lado(s)
    a, b = B.osso(f'antebraco.{S}')
    pu = B.anel_membro(a.lerp(b, 0.82), b - a, 0.03, n=32, faixa=(0.85, 1.4))
    B.tubo(f'Jaqueta.punho.{S}', pu + [pu[0]], 0.014, mul(LILAS, 0.7), 'pele', B.TECIDO, lados=8, tampa=False)

# joelheiras
for s in (-1, 1):
    S = lado(s)
    j = lx(B.L['JOELHO'], s)
    p, n = B.na_frente(j.x, j.z + 0.01, 0.012)
    rq = n.to_track_quat('Z', 'Y')
    B.esfera(f'Joelheira.{S}', p, (0.075, 0.08, 0.03), mul(srgb('#2b2d42'), 1.0), f'canela.{S}', B.BORRACHA, rot=rq, seg=24, aneis=12,
             deformar=lambda v: Vector((v.x, v.y, v.z - 0.6 * (v.x * v.x) * 0.5)))
    B.esfera(f'Joelheira.logo.{S}', p + n * 0.026, (0.025, 0.025, 0.006), NEON, f'canela.{S}', B.BRILHO, rot=rq, seg=16, aneis=6)
    a, b = B.osso(f'canela.{S}')
    for t in (0.0, 0.25):
        anel = B.anel_membro(a.lerp(b, t) + V(0, 0, 0.03 if t == 0 else 0), (b - a), 0.005, n=28, faixa=(0.9, 1.3))
        B.tubo(f'Joelheira.tira.{S}.{t}', anel + [anel[0]], 0.007, mul(srgb('#2b2d42'), 0.8), f'canela.{S}', B.BORRACHA, lados=6, tampa=False)

# ======================================================================
# mãos, tênis de cano alto, skate
# ======================================================================
for s in (-1, 1):
    B.mao(s, CREME, CREME, unhas=NEON, comp_dedo=0.064, grossura=0.9)
    B.tenis(s, (0.92, 0.92, 0.9), cor_sola=(0.85, 0.84, 0.8), cor_detalhe=NEON, cor_cadarco=LIMA, largura=0.12, cano=0.42,
            cor_cano=(0.92, 0.92, 0.9))

# skate na mão direita (-X): shape em pé ao lado da perna
pul, pon = lx(B.L['PULSO'], -1), lx(B.L['MAO_PONTA'], -1)
mc = pul.lerp(pon, 0.6)
centro = V(mc.x - 0.075, mc.y + 0.01, mc.z - 0.16)
rq = Euler((0, math.radians(90), math.radians(-6))).to_quaternion()   # comprimento vertical, lixa pra fora (-X)
def forma_shape(v):
    x, y, z = v
    # bicos levantados (kicktails)
    lev = 0.06 * ss(0.32, 0.4, abs(x))
    return Vector((x, y, z + lev))
bm = B.bm_esfera(V(0, 0, 0), (0.4, 0.105, 0.012), seg=40, aneis=10, deformar=lambda v: Vector((v.x * (1 if abs(v.x) < 0.8 else 1), v.y, v.z)))
bm.free()
bm = B.caixa_bm(V(0, 0, 0), (0.78, 0.2, 0.014))
bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).x) > 0.1], cuts=40, use_grid_fill=True)
bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).y) > 0.1], cuts=10, use_grid_fill=True)
for v in bm.verts:
    x, y, z = v.co
    # pontas arredondadas
    if abs(x) > 0.29:
        k = (abs(x) - 0.29) / 0.1
        v.co.y = y * math.sqrt(max(0.0, 1 - min(k, 1) ** 2))
    v.co.z += 0.05 * ss(0.27, 0.39, abs(x))
bmesh.ops.transform(bm, matrix=B.Matrix.Translation(centro) @ rq.to_matrix().to_4x4(), verts=bm.verts)
ob = B.novo_obj('Skate', bm)
bv = ob.modifiers.new('B', 'BEVEL'); bv.width, bv.segments = 0.004, 2
def cor_skate(co, n):
    local = rq.inverted() @ (co - centro)
    if local.z > 0.004:
        return (0.02, 0.02, 0.025)  # lixa
    # arte embaixo: faixas neon
    f = math.sin(local.x * 18 + local.y * 6)
    return NEON if f > 0.4 else (LIMA if f < -0.5 else (0.06, 0.05, 0.12))
B.finalizar(ob, cor_skate, 'mao.D', B.COURO, suave=False)
# trucks e rodas (lado de baixo, virado pro corpo +X)
for k, x in enumerate((-0.25, 0.25)):
    tc = centro + rq @ V(x, 0, -0.03)
    B.caixa(f'Truck.{k}', tc, (0.05, 0.16, 0.03), PRATA, 'mao.D', B.METAL, rq=rq, bisel=0.006)
    for yy in (-0.085, 0.085):
        B.cilindro(f'Roda.{k}.{yy}', centro + rq @ V(x, yy, -0.055), rq @ V(0, 1, 0), 0.027, 0.032, LIMA, 'mao.D', B.BORRACHA, seg=16, bisel=0.006, suave=True)

# ======================================================================
# pelo
# ======================================================================
def comprimento(co, reg):
    d = (co - POMPOM).length
    if d < 0.1:
        return 0.05
    if reg == 'cabeca':
        L = 0.014 * (0.25 + 0.75 * ss(0.04, 0.16, (co - NARIZ_C).length))   # curtinho: fio branco comprido riscava de cinza
        if co.z > 1.5 and co.y < 0.02:
            L *= 1.3  # topete
        return L
    return 0.015   # corpo: curto (fio comprido saía da manga e virava tufo escuro no pulso)

def cobertura(co, n, reg):
    if reg == 'cabeca' and co.y < -0.19 and co.z < 1.33:
        return 0.0
    return 1.0

def fluxo_extra(co, n, reg, v):
    if reg == 'cabeca' and co.z > 1.5 and co.y < 0.02:
        return V(0, -1, -0.6)  # franjinha pra frente
    return v

B.pelo(13000, comprimento, nariz=NARIZ_C, cobertura=cobertura, densidade={'cabeca': 1.1, 'tronco': 1.3}, levantar=(4, 10),
       fluxo_extra=fluxo_extra, cor=lambda co, n: mul(cor_pele(co, n), 1.12))   # a textura do fio escurece: compensa

B.montar()
B.animar(andar=dict(amp=30, joelho=72, braco=28, dobra=20, bob=0.04, ginga=0.03, inclina=4, giro_q=10, rola=6, abre=8),
         correr=dict(abre=10), parado=dict(abre=6, dobra=14))
B.entregar(altura=1.95)
