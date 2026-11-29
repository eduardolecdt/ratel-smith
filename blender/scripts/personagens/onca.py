"""Pintada — onça-pintada lutadora (bpy).

Uso: Blender -b -P personagens/onca.py -- [saida.blend] [pasta_render|""] [saida.glb|""]
Atlética (cintura fina, quadril um pouco mais largo), pelo dourado com rosetas, barriga clara,
olhos verde-âmbar com cílios, orelhas redondas com brinco de argola. Top esportivo rosa neon,
short de luta preto com faixa lima, bandagens brancas nas mãos, tênis de luta de cano médio,
topete de pelo e cauda longa pintada (física de mola no jogo).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base as B
from base import V, Vector, ss, mix, mul, lx, srgb, ruido, lado
import bmesh
from mathutils import Quaternion, Euler, noise

B.iniciar('onca')

# --- cores ---
OURO_PELO = srgb('#d39a3c')
OURO_ESC = srgb('#a86a22')
CREME = srgb('#f0e4cc')
MANCHA = srgb('#1a120c')
MIOLO = srgb('#9c5f1c')
NARIZ_COR = srgb('#8a4a3e')
ROSA = srgb('#f72585')
LIMA = srgb('#b5e48c')
PRETO = srgb('#151418')
BRANCO = srgb('#ece9e2')
OURO = (1.0, 0.56, 0.10)

# --- landmarks ---
OLHO = {s: V(s * 0.074, -0.158, 1.535) for s in (-1, 1)}
OLHO_R = 0.034
NARIZ_C = V(0, -0.238, 1.47)
CAUDA = [(0, 0.1, 0.86), (0, 0.24, 0.74), (0.04, 0.44, 0.6), (0.1, 0.64, 0.54), (0.13, 0.84, 0.6), (0.12, 0.98, 0.74)]
CAUDA_R = [0.05, 0.045, 0.04, 0.037, 0.034, 0.028]
B.definir_esqueleto({
    'QUADRIL_Z': 0.78, 'PEITO_Z': 1.0, 'PESCOCO_Z': 1.32, 'TOPO_Z': 1.72,
    'OMBRO': (0.215, 0.02, 1.235), 'COTOVELO': (0.32, 0.04, 0.985), 'PULSO': (0.36, -0.02, 0.77), 'MAO_PONTA': (0.375, -0.07, 0.61),
    'QUADRIL_P': (0.118, 0.02, 0.77), 'JOELHO': (0.125, -0.03, 0.44), 'TORNOZELO': (0.13, 0.01, 0.1), 'DEDO_PE': (0.135, -0.19, 0.03),
    'ROSTO_Z': 1.5, 'ROSTO_Y': -0.15,
}, cadeias=[('cauda', CAUDA, 'quadril', 4, True)])

# ======================================================================
# corpo
# ======================================================================
B.metaball(0.0095)
BRACOS = B.metaball_separado('Bracos')   # braço não funde com o tronco
E, P = B.elip, B.par
# cabeça de felino: crânio redondo, bochechas largas, focinho curto
E((0, 0.02, 1.535), (0.175, 0.165, 0.15))
P((0.105, -0.075, 1.47), (0.095, 0.085, 0.08))           # bochechas
E((0, -0.15, 1.46), (0.085, 0.075, 0.062))               # focinho
P((0.038, -0.205, 1.44), (0.045, 0.04, 0.036))           # almofadas dos bigodes
E((0, -0.175, 1.405), (0.048, 0.045, 0.03))              # queixo
E((0, -0.16, 1.51), (0.05, 0.08, 0.04))                  # cana do nariz
P((0.07, -0.15, 1.578), (0.05, 0.03, 0.02), (0.15, 0.0, -0.25))  # sobrancelha (decidida)
for s in (-1, 1):
    E(OLHO[s] + V(0, -0.006, 0), (0.034, 0.03, 0.03), neg=True)
# pescoço e tronco atlético
E((0, 0.02, 1.33), (0.075, 0.075, 0.09))
E((0, 0.01, 1.17), (0.185, 0.13, 0.12))                  # peito
P((0.17, 0.02, 1.22), (0.08, 0.075, 0.07))               # ombro
E((0, 0.0, 1.06), (0.16, 0.12, 0.11))                    # costelas
E((0, 0.01, 0.95), (0.13, 0.105, 0.09))                  # cintura
E((0, 0.03, 0.83), (0.18, 0.135, 0.1))                   # quadril
P((0.075, 0.07, 0.78), (0.095, 0.085, 0.085))            # glúteo
# pernas longas e fortes
for s in (-1, 1):
    B.cadeia_mb([lx(B.L['QUADRIL_P'], s), lx(B.L['JOELHO'], s), lx(B.L['TORNOZELO'], s)], [0.095, 0.062, 0.048])
    E(lx((0.125, -0.01, 0.62), s), (0.085, 0.085, 0.13))   # coxa
    E(lx((0.13, 0.03, 0.3), s), (0.058, 0.064, 0.09))      # panturrilha
    E(lx((0.135, -0.05, 0.05), s), (0.05, 0.1, 0.04))      # pé
# braços
for s in (-1, 1):
    B.cadeia_mb([lx(B.L['OMBRO'], s) + V(-s * 0.02, 0, 0), lx(B.L['COTOVELO'], s), lx(B.L['PULSO'], s)], [0.062, 0.05, 0.042], mb=BRACOS)
    E(lx((0.265, 0.0, 1.1), s), (0.05, 0.05, 0.075))       # bíceps
    E(lx((0.32, 0.01, 0.9), s), (0.047, 0.047, 0.07))      # antebraço
B.cadeia_mb(CAUDA, CAUDA_R)

CAUDA_LINHA = B.catmull(CAUDA, 60)
def na_cauda(co):
    best, bi = 9e9, 0
    for i, (p, _) in enumerate(CAUDA_LINHA):
        d = (co - p).length_squared
        if d < best:
            best, bi = d, i
    return math.sqrt(best), bi / (len(CAUDA_LINHA) - 1)

def barriga(co, n):
    """0..1: parte clara (barriga, peito, queixo, parte de dentro das pernas/braços, baixo da cauda)"""
    m = 0.0
    if co.z < 1.2 and co.z > 0.8:
        m = max(m, ss(0.0, -0.09, co.y) * ss(0.1, 0.05, abs(co.x)))
    if co.z > 1.36 and co.z < 1.5:
        m = max(m, ss(-0.12, -0.17, co.y) * ss(1.46, 1.42, co.z))   # queixo e beiço
    if 1.25 < co.z <= 1.4:
        m = max(m, ss(-0.02, -0.08, co.y) * ss(0.07, 0.03, abs(co.x)))
    nome, u, d = B._qual_osso_dist(co)
    if nome.startswith(('coxa', 'canela', 'braco', 'antebraco')):
        dentro = V(-1 if co.x > 0 else 1, 0, 0)
        m = max(m, ss(0.55, 0.85, n.dot(dentro)) * 0.75)
    if co.y > 0.2:
        d, t = na_cauda(co)
        if d < 0.08:
            m = max(m, ss(-0.2, -0.6, n.z) * 0.9)
    return m

def manchas(co, n):
    """(preto, miolo): rosetas no corpo, pintas sólidas na cabeça/pernas/barriga, anéis na cauda."""
    nome, u, d = B._qual_osso_dist(co)
    j = noise.noise(co * 30) * 0.03
    if nome.startswith('cauda') or co.y > 0.25:
        d, t = na_cauda(co)
        if d < 0.1:
            anel = 0.5 + 0.5 * math.cos(t * 2 * math.pi * 6.5 + j * 8)
            return max(ss(0.72, 0.8, anel) * ss(0.4, 0.5, t), ss(0.88, 0.92, t)), 0.0
    if nome == 'cabeca':
        if co.y < -0.12 and co.z < 1.52:
            return 0.0, 0.0   # focinho limpo
        if (co - OLHO[1 if co.x > 0 else -1]).length < 0.06:
            return 0.0, 0.0
        dist = noise.voronoi(co * 34)[0][0]
        return ss(0.16, 0.13, dist + j), 0.0
    if nome.startswith(('canela', 'pe.', 'mao', 'antebraco')) or barriga(co, n) > 0.5:
        dist = noise.voronoi(co * 20 + V(1.3, 2.2, 0.4))[0][0]
        return ss(0.2, 0.17, dist + j), 0.0
    dist = noise.voronoi(co * 9.0 + V(3.1, 0.7, 1.9))[0][0]
    anel = ss(0.14, 0.17, dist + j) * ss(0.42, 0.38, dist + j)
    falha = ss(-0.25, -0.1, noise.noise(co * 26))
    return anel * (0.6 + 0.4 * falha), ss(0.16, 0.12, dist + j) * 0.9

def cor_pele(co, n):
    c = mix(OURO_PELO, OURO_ESC, 0.25 * ss(0.0, 0.15, co.y) + 0.08 * ss(1.6, 1.7, co.z))
    c = mix(c, CREME, barriga(co, n))
    preto, miolo = manchas(co, n)
    c = mix(c, MIOLO, miolo * (1 - barriga(co, n) * 0.6))
    c = mix(c, MANCHA, preto)
    fio = noise.noise(Vector((co.x * 160, co.y * 160, co.z * 35))) * 0.5 + 0.5
    c = tuple(x * (0.86 + 0.24 * fio) for x in c)
    # marcas pretas que descem do olho (linha de lágrima)
    for s in (-1, 1):
        rel = co - (OLHO[s] + V(s * 0.012, -0.02, -0.035))
        if co.y < -0.1 and abs(rel.x - s * 0.012 * (rel.z / -0.05)) < 0.008 and -0.05 < rel.z < 0.0:
            c = MANCHA
    if co.z < 0.03 and n.z < -0.5:
        c = (0.04, 0.03, 0.03)
    return c

B.fechar_corpo(cor_pele, tris=32000)

# ======================================================================
# rosto
# ======================================================================
for s in (-1, 1):
    c = OLHO[s]
    fr = V(s * 0.1, -1, 0.04)
    B.olho(f'Olho.{s}', c, OLHO_R, fr, iris=(srgb('#d8d24a'), srgb('#8fae3a'), srgb('#3f5f1c')), tam_iris=34, tam_pupila=12)
    B.palpebra(f'Pálpebra.{s}', c, OLHO_R, V(-s * 0.3, -0.3, 1), 0.024, MANCHA, escala=1.06)
    B.palpebra(f'Pálpebra.baixo.{s}', c, OLHO_R, V(s * 0.1, -0.25, -1), 0.03, mul(MANCHA, 2.5), escala=1.045)
    B.cilios(f'Cílios.{s}', c, OLHO_R, s, fr, n=6, comp=0.024, inclina=-0.1)
    # orelha redonda: fora preta com mancha clara, dentro creme peludinho
    oc = V(s * 0.125, 0.04, 1.665)
    rq = Euler((math.radians(-10), s * math.radians(-12), s * math.radians(-28))).to_quaternion()
    bm = B.bm_esfera(oc, (0.055, 0.024, 0.052), rot=rq, seg=22, aneis=12,
                     deformar=lambda v: Vector((v.x, v.y + 0.35 * (1 - v.x * v.x - v.z * v.z) * (1 if v.y > 0 else 0), v.z * (0.8 if v.z < 0 else 1))))
    def cor_orelha(co, n, oc=oc, rq=rq):
        rel = rq.inverted() @ (co - oc)
        if rel.y > 0.004 and (rel.x / 0.025) ** 2 + ((rel.z - 0.005) / 0.022) ** 2 < 1:
            return CREME
        return mix(MANCHA, OURO_PELO, ss(-0.02, -0.04, rel.z))
    B.finalizar(B.novo_obj(f'Orelha.{s}', bm), cor_orelha, 'cabeca', B.PELE)
    B.esfera(f'Orelha.dentro.{s}', oc + rq @ V(0, -0.012, -0.002), (0.038, 0.01, 0.034), mix(CREME, srgb('#c88a7a'), 0.4), 'cabeca', B.PELE,
             rot=rq, seg=16, aneis=8)
    B.evitar(oc, 0.07)
# brinco de argola na orelha esquerda dela (+X)
ob_ = V(0.16, 0.035, 1.625)
aro = [ob_ + V(0.012 * math.sin(a), 0.004, -0.022 - 0.022 * math.cos(a)) for a in [math.radians(v) for v in range(0, 361, 20)]]
B.tubo('Brinco', aro, 0.0028, OURO, 'cabeca', B.METAL, lados=6, tampa=False)

# nariz felino (triângulo rosado com narinas laterais)
def forma_nariz(v):
    x, y, z = v
    return Vector((x * (0.55 + 0.6 * max(0.0, z + 0.3)), y, z))
bm = B.bm_esfera(NARIZ_C, (0.034, 0.022, 0.022), rot=(math.radians(-15), 0, 0), seg=32, aneis=18, deformar=forma_nariz)
NARINAS = [NARIZ_C + V(s * 0.016, -0.016, -0.004) for s in (-1, 1)]
for v in bm.verts:
    for nc in NARINAS:
        d = (v.co - nc).length
        if d < 0.012:
            v.co += (nc - v.co).normalized() * 0.005 * (1 - d / 0.012) + V(0, 0.004, 0) * (1 - d / 0.012)
B.finalizar(B.novo_obj('Nariz', bm), lambda co, n: mix(mul(NARIZ_COR, 0.3), NARIZ_COR, ss(0.004, 0.012, min((co - nc).length for nc in NARINAS))),
            'cabeca', B.NARIZ)
B.evitar(NARIZ_C, 0.035)

# boca em "w": filtro do nariz até o meio, depois duas curvinhas
filtro = [B.na_frente(0, z, 0.001)[0] for z in (1.452, 1.44, 1.428)]
B.tubo('Filtro', filtro, [0.0025, 0.0025, 0.003], MANCHA, 'cabeca', B.PELE, lados=6)
for s in (-1, 1):
    pts = []
    for i in range(9):
        t = i / 8
        x = s * 0.045 * t
        z = 1.428 - 0.01 * math.sin(math.pi * t) + 0.006 * t
        pts.append(B.na_frente(x, z, 0.0015)[0])
    B.tubo(f'Boca.{s}', pts, [0.0026 + 0.0015 * math.sin(math.pi * i / 8) for i in range(9)], MANCHA, 'cabeca', B.PELE, lados=6)
B.evitar(V(0, -0.2, 1.43), 0.035)
# bigodes (4 de cada lado saindo das almofadas)
bms = []
for s in (-1, 1):
    for k in range(4):
        raiz, nr = B.na_frente(s * (0.03 + 0.008 * k), 1.444 - 0.008 * k, -0.002)
        d = V(s * 1, -0.25, 0.12 - 0.08 * k).normalized()
        Lb = 0.13 + 0.015 * (k % 2)
        pts = [raiz, raiz + d * Lb * 0.5 + V(0, 0, 0.004), raiz + d * Lb + V(0, 0.01, -0.012)]
        bms.append(B.tubo_bm(pts, [0.0014, 0.001, 0.0003], lados=4))
B.finalizar(B.novo_obj('Bigodes', B.juntar_bm(bms)), (0.85, 0.83, 0.78), 'cabeca', B.BRILHO)
# pintinhas na almofada dos bigodes
for s in (-1, 1):
    for k in range(3):
        for j in range(2):
            p, n = B.na_frente(s * (0.028 + 0.012 * j + 0.004 * k), 1.452 - 0.01 * k, 0.0)
            B.esfera(f'Pinta.{s}.{k}.{j}', p, (0.0028,) * 3, MANCHA, 'cabeca', B.PELE, seg=6, aneis=4)

# ======================================================================
# roupa: top esportivo e short de luta
# ======================================================================
TOP_BAIXO = 1.045
def no_top(co, n):
    if co.z < TOP_BAIXO or co.z > 1.3 or B.no_braco(co, n):
        return False
    if B.qual_osso(co)[0].startswith(('cabeca', 'cauda')):
        return False
    if co.y < 0:   # decote reto na frente
        return co.z < 1.235 - 0.02 * ss(0.03, 0.12, abs(co.x))
    return co.z < 1.2 - 0.06 * ss(0.03, 0.1, abs(co.x)) + 0.05 * ss(0.1, 0.17, abs(co.x))  # costas nadador

def cor_top(co, n):
    k = 0.8 + 0.25 * max(0, n.z) + 0.1 * ruido(co, 30)
    c = mix(PRETO, ROSA, ss(TOP_BAIXO + 0.028, TOP_BAIXO + 0.04, co.z))   # elástico preto embaixo
    if co.y > 0.02:
        c = mix(c, PRETO, ss(0.02, 0.012, abs(co.x)) * ss(TOP_BAIXO + 0.03, TOP_BAIXO + 0.04, co.z))   # costura das costas
    return mul(c, k)

SHORT_BARRA = 0.645
def no_short(co, n):
    if co.z > 0.92 or co.z < SHORT_BARRA or B.no_braco(co, n):
        return False
    return not B.qual_osso(co)[0].startswith('cauda')

def cor_short(co, n):
    k = 0.8 + 0.25 * max(0, n.z) + 0.1 * ruido(co, 30)
    c = PRETO   # cós e barra lima são tubos (borda limpa)
    if co.z < 0.86 and abs(co.x) > 0.06:
        cx = B.L['QUADRIL_P'][0] * (1 if co.x > 0 else -1)
        rad = V(co.x - cx, co.y - 0.0, 0)
        if rad.length > 0:
            c = mix(c, LIMA, ss(0.95, 0.975, rad.normalized().x * (1 if co.x > 0 else -1)))   # faixa lateral fina
    return mul(c, k)

B.casca('Top', no_top, 0.007, cor_top, esp=0.006, suavizar=8)
for s_ in (-1, 1):
    alca = []
    for k in range(13):
        t = k / 12
        x = s_ * (0.075 + 0.04 * math.sin(math.pi * t))
        a = math.pi * t
        c = V(x, 0.02, 1.15)
        d = V(0, -math.cos(a), math.sin(a))
        loc, nor, _, _ = B.raio_superficie(c, d, 0.6)
        alca.append(loc + nor * 0.009 if loc else c + d * 0.15)
    B.tubo(f'Top.alça.{s_}', alca, 0.008, PRETO, 'pele', B.TECIDO, lados=6, perfil=lambda a: 1.0 + 1.2 * abs(math.cos(a)))
B.casca('Short', no_short, 0.009, cor_short, esp=0.007, rugas=lambda co, n: 0.003 * max(0.0, math.sin(co.z * 90 + co.x * 30)), suavizar=8)

# cós e barras lima do short (tubos: a cor por vértice serrilhava)
cos_ = B.anel_corpo((0, 0.03, 0.905), (0, 0, 1), 0.02, n=64)
B.tubo('Short.cós', cos_ + [cos_[0]], 0.016, LIMA, 'pele', B.TECIDO, lados=8, tampa=False,
       perfil=lambda a: 1.0 + 0.4 * max(0.0, math.cos(a)))
for s_ in (-1, 1):
    pq = lx(B.L['QUADRIL_P'], s_).lerp(lx(B.L['JOELHO'], s_), (B.L['QUADRIL_P'][2] - SHORT_BARRA) / (B.L['QUADRIL_P'][2] - B.L['JOELHO'][2]))
    barra = B.anel_corpo(V(pq.x, pq.y, SHORT_BARRA + 0.01), (0, 0, 1), 0.02, n=48)
    B.tubo(f'Short.barra.{s_}', barra + [barra[0]], 0.012, mul(LIMA, 0.85), 'pele', B.TECIDO, lados=8, tampa=False)

# ======================================================================
# mãos com bandagem e tênis de luta
# ======================================================================
def bandagem(s, mao_c, dmao, fora, frente_m):
    S = lado(s)
    pul = lx(B.L['PULSO'], s)
    a, b = B.osso(f'antebraco.{S}')
    eixo = (b - a).normalized()
    pts, raios_ = [], []
    voltas = 12
    N = 360
    for i in range(N):
        t = i / (N - 1)
        ang = t * 2 * math.pi * voltas
        if t < 0.45:   # punho/pulso: mede a pele
            c = pul - eixo * (0.08 * (1 - t / 0.45))
            d = fora * math.cos(ang) + frente_m * math.sin(ang)
            d = (d - eixo * d.dot(eixo)).normalized()
            loc, nor, _, _ = B.raio_superficie(c, d, 0.3)
            r0 = B.segs_braco(s)[1][2] * 0.9
            r = min(max((loc - c).length if loc else r0, r0 * 0.8), r0 * 1.15) + 0.006
            pts.append(c + d * r)
        else:          # palma: elipse da palma (raios do B.mao)
            k = (t - 0.45) / 0.55
            c = pul + dmao * (0.01 + 0.09 * k)
            ax = 0.052 * 1.0 * 1.07 + 0.004
            ay = 0.075 * 1.0 * 1.0 + 0.004
            zz = (c - mao_c).dot(dmao) / 0.085
            esc = math.sqrt(max(0.35, 1 - zz * zz))
            pts.append(c + (fora * math.cos(ang) * ax + frente_m * math.sin(ang) * ay) * esc * 1.18)
    pesos = B.pesos_cadeia(B.segs_osso(f'antebraco.{S}', f'mao.{S}'), 4)
    B.tubo(f'Bandagem.{S}', pts, 0.0055, lambda co, n: mul(BRANCO, 0.85 + 0.15 * ruido(co, 60)), pesos, B.TECIDO, lados=6,
           perfil=lambda a: 1.0 + 0.9 * abs(math.cos(a)))

for s in (-1, 1):
    mc, dm, fo, fm = B.mao(s, OURO_PELO, OURO_PELO, largura=0.95, grossura=0.95, unhas=srgb('#2a2220'), comp_dedo=0.066)
    bandagem(s, mc, dm, fo, fm)
    B.tenis(s, PRETO, cor_sola=(0.75, 0.74, 0.72), cor_detalhe=ROSA, cor_cadarco=ROSA, largura=0.11, cano=0.3, cor_cano=PRETO)

# ======================================================================
# pelo: curto no corpo, topete no alto da cabeça, cauda mais fofa
# ======================================================================
TOPO = B.raio_superficie((0, 0.0, 2.5), (0, 0, -1), 2.0)[0]
def comprimento(co, reg):
    if reg == 'cabeca':
        L_ = 0.01 + 0.022 * ss(0.04, 0.2, (co - NARIZ_C).length)
        # topete: faixa no meio do alto da cabeça, mais comprido pra trás
        if co.z > TOPO.z - 0.09 and abs(co.x) < 0.05 and co.y > -0.1:
            L_ = 0.07 + 0.05 * ss(-0.1, 0.12, co.y)
        return L_
    return {'cauda': 0.035, 'braco': 0.011, 'perna': 0.011, 'tronco': 0.012}.get(reg, 0.012)

def fluxo_extra(co, n, reg, v):
    if reg == 'cabeca' and co.z > TOPO.z - 0.09 and abs(co.x) < 0.05 and co.y > -0.1:
        return V(0, 1, 0.6)   # topete arrepiado pra trás
    return v

def cobertura(co, n, reg):
    if reg == 'cabeca' and co.y < -0.17 and co.z < 1.46 and abs(co.x) < 0.05:
        return 0.3
    if reg in ('braco', 'perna', 'tronco'):
        return 0.0    # pelo rente: tufo no corpo arrastava a cor das rosetas em riscos
    return 1.0

B.pelo(17000, comprimento, nariz=NARIZ_C, cobertura=cobertura, densidade={'cabeca': 1.8, 'cauda': 1.5},
       levantar=(3, 8), fluxo_extra=fluxo_extra)

B.montar()
B.animar(andar=dict(amp=34, joelho=78, braco=30, dobra=22, bob=0.04, ginga=0.03, inclina=5, giro_q=11, rola=6, abre=8, cauda=12),
         correr=dict(amp=50, joelho=118, braco=60, dobra=82, bob=0.07, ginga=0.02, inclina=16, rola=4, abre=10, cauda=10),
         parado=dict(abre=8, dobra=30, joelho=8, cauda=12))
B.entregar(altura=1.75)
