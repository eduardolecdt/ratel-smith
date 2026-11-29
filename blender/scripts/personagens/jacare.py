"""Jacaré Bocão — jacaré grandão da quebrada (bpy).

Uso: Blender -b -P personagens/jacare.py -- [saida.blend] [pasta_render|""] [saida.glb|""]
Sem pelo: pele de escamas (voronoi deslocado + sulcos escuros), placas retangulares na barriga,
osteodermos nas costas e na cauda, focinho comprido com dentes de cima e de baixo, olhos no alto.
Regata branca encardida, bermuda preta com faixa lima, corrente de ouro grossa, boné pra trás, chinelo.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base as B
from base import V, Vector, ss, mix, mul, lx, srgb, ruido, lado
import bmesh
from mathutils import Quaternion, Euler, noise

B.iniciar('jacare', semente=21)
import reptil
reptil.pesos_em_malha_limpa()

# --- cores ---
DORSO = srgb('#3a4626')
FLANCO = srgb('#5b6838')
VENTRE = srgb('#cdbb7c')
SULCO = srgb('#1b2210')
REGATA = srgb('#ddd5c0')
ENCARDIDO = srgb('#a89a72')
BERMUDA = srgb('#17171d')
LIMA = srgb('#b5e48c')
ROSA = srgb('#f72585')
OURO = (1.0, 0.56, 0.10)
DENTE = srgb('#efe6cf')

# --- landmarks ---
OLHO = {s: V(s * 0.108, -0.105, 1.935) for s in (-1, 1)}
OLHO_R = 0.04
CAUDA = [(0, 0.22, 0.72), (0, 0.48, 0.58), (0.0, 0.78, 0.42), (0.06, 1.08, 0.28), (0.14, 1.38, 0.17), (0.24, 1.66, 0.12)]
CAUDA_R = [0.17, 0.17, 0.145, 0.115, 0.08, 0.04]
CINTURA = 0.80
B.definir_esqueleto({
    'QUADRIL_Z': 0.62, 'PEITO_Z': 1.05, 'PESCOCO_Z': 1.58, 'TOPO_Z': 1.9,
    'OMBRO': (0.37, 0.03, 1.43), 'COTOVELO': (0.55, 0.05, 1.13), 'PULSO': (0.61, -0.03, 0.89), 'MAO_PONTA': (0.64, -0.09, 0.69),
    'QUADRIL_P': (0.2, 0.03, 0.62), 'JOELHO': (0.225, -0.04, 0.36), 'TORNOZELO': (0.23, 0.02, 0.14), 'DEDO_PE': (0.235, -0.27, 0.04),
    'ROSTO_Z': 1.83, 'ROSTO_Y': -0.3,
}, cadeias=[('cauda', CAUDA, 'quadril', 4, True)])

def linha_boca(y):
    """altura da linha da boca ao longo do focinho (ondulada, sobe no canto)."""
    t = min(max((y + 0.62) / 0.5, 0), 1)
    return 1.71 + 0.01 * math.sin(t * 9) + 0.04 * ss(0.8, 1.0, t)

# ======================================================================
# corpo
# ======================================================================
B.metaball(0.0125)
E, P = B.elip, B.par
# crânio achatado + focinho comprido (mandíbula de cima e de baixo)
E((0, 0.03, 1.83), (0.2, 0.2, 0.13))
E((0, 0.08, 1.74), (0.19, 0.19, 0.13))
for i in range(9):
    t = i / 8
    E((0, -0.12 - 0.47 * t, 1.765 - 0.005 * t), (0.165 - 0.085 * t, 0.075, 0.072 - 0.025 * t))
    E((0, -0.1 - 0.46 * t, 1.66 + 0.012 * t), (0.15 - 0.075 * t, 0.07, 0.05 - 0.016 * t))
E((0, -0.6, 1.765), (0.085, 0.06, 0.05))          # ponta do focinho alargada
P((0.03, -0.6, 1.805), (0.025, 0.025, 0.02))      # narinas elevadas
for s in (-1, 1):
    E((s * 0.108, -0.09, 1.9), (0.068, 0.075, 0.05))  # calombo dos olhos
    E(OLHO[s] + V(0, -0.004, 0), (0.037, 0.037, 0.037), neg=True)
P((0.15, -0.02, 1.7), (0.1, 0.12, 0.1))             # canto da boca / bochecha
# pescoço e tronco
E((0, 0.03, 1.56), (0.24, 0.24, 0.14))
E((0, 0.02, 1.3), (0.37, 0.28, 0.25))
P((0.31, 0.03, 1.4), (0.16, 0.15, 0.14))
E((0, -0.04, 1.02), (0.35, 0.31, 0.29))
E((0, 0.05, 0.74), (0.33, 0.27, 0.18))
for s in (-1, 1):
    E((s * 0.205, 0.0, 0.5), (0.175, 0.18, 0.2))
    E((s * 0.225, 0.0, 0.28), (0.125, 0.125, 0.14))
    E((s * 0.23, -0.08, 0.075), (0.115, 0.17, 0.05))
    for k in range(4):
        a = math.radians(-30 + k * 20)
        E((s * 0.23 + math.sin(a) * 0.09, -0.21 - math.cos(a) * 0.05 + abs(k - 1.5) * 0.012, 0.055), (0.03, 0.05, 0.03))
# braços em metaball separado: não fundem com o tronco (vão entre braço e barriga)
BRACOS = B.metaball_separado('Bracos')
for s in (-1, 1):
    B.cadeia_mb([lx(B.L['OMBRO'], s) + V(-s * 0.03, 0, 0.0), lx(B.L['COTOVELO'], s), lx(B.L['PULSO'], s)], [0.135, 0.115, 0.095], mb=BRACOS)
B.cadeia_mb(CAUDA, CAUDA_R)

CAUDA_LINHA = B.catmull(CAUDA, 60)
def na_cauda(co):
    best, bi = 9e9, 0
    for i, (p, _) in enumerate(CAUDA_LINHA):
        d = (co - p).length_squared
        if d < best:
            best, bi = d, i
    return math.sqrt(best), bi / 59, CAUDA_LINHA[bi]

def ventral(co, n):
    """0..1: barriga/garganta/parte de baixo da mandíbula e da cauda (amarelada, placas retangulares)."""
    if co.y > 0.2 and co.z < 0.8:
        d, t, (p, tan) = na_cauda(co)
        if d < 0.25:
            return ss(-0.1, -0.45, n.z)
    if co.z > 1.6 and co.y < 0.0:
        return ss(-0.2, -0.6, n.z) * ss(1.72, 1.66, co.z)
    if 0.62 < co.z < 1.62 and abs(co.x) < 0.3:
        return ss(-0.05, -0.18, co.y) * ss(-0.2, -0.55, n.y)
    return 0.0

def frac(x):
    return x - math.floor(x)

def boca(co):
    """0..1 sulco da boca"""
    if co.y > -0.05 or co.z < 1.6 or co.z > 1.8 or abs(co.x) < 0.02:
        return 0.0
    return ss(0.014, 0.0, abs(co.z - linha_boca(co.y))) * ss(-0.02, -0.08, co.y)

def escama(co, n):
    """0..1: sulco entre escamas (voronoi) / entre placas da barriga (grade)."""
    v = ventral(co, n)
    if v > 0.5:
        gx = abs(frac(co.x / 0.085 + 0.5) - 0.5)
        gz = abs(frac(co.z / 0.055) - 0.5) if co.y < 0.2 else abs(frac(co.y / 0.055) - 0.5)
        return ss(0.40, 0.5, max(gx, gz))
    esc = 24 if co.z > 1.6 else (18 if co.z < 0.55 and co.y < 0.2 else 13)
    if B.KD is not None:
        reg = B.regiao(co)
        if reg == 'braco' or reg == 'perna':
            esc = 19
    d, _ = noise.voronoi(Vector(co) * esc, distance_metric='DISTANCE', exponent=2.5)
    return ss(0.16, 0.02, d[1] - d[0])

def deslocar(co, n):
    return -0.0045 * escama(co, n) - 0.014 * boca(co) + 0.002 * ruido(co, 40)

def cor_pele(co, n):
    v = ventral(co, n)
    lado_ = ss(0.6, -0.2, n.z) if co.y > 0.2 and co.z < 0.8 else ss(-0.1, 0.35, abs(n.x))
    c = mix(DORSO, FLANCO, 0.6 * lado_)
    m = ruido(co, 7) * 0.5 + 0.5
    c = mix(c, mul(DORSO, 0.6), 0.5 * ss(0.55, 0.8, m))     # manchas escuras
    c = mix(c, VENTRE, v)
    g = escama(co, n)
    c = mix(c, SULCO if v < 0.5 else mul(VENTRE, 0.55), 0.75 * g)
    c = mul(c, 0.9 + 0.2 * (ruido(co, 60) * 0.5 + 0.5))
    c = mix(c, (0.008, 0.006, 0.005), boca(co))
    if co.z < 0.03 and n.z < -0.5:
        c = (0.03, 0.03, 0.025)
    return c

B.fechar_corpo(cor_pele, tris=36000, deslocar=deslocar)

# ======================================================================
# rosto
# ======================================================================
for s in (-1, 1):
    c = OLHO[s]
    fr = V(s * 0.55, -1, 0.35)
    B.olho(f'Olho.{s}', c, OLHO_R, fr, iris=(srgb('#d8d24a'), srgb('#8a9a20'), srgb('#3a4410')), pupila='fenda', tam_iris=40, tam_pupila=18)
    B.palpebra(f'Pálpebra.{s}', c, OLHO_R, V(-s * 0.35, -0.25, 1), 0.016, mul(DORSO, 0.9), escala=1.1, mat=B.ESCAMA)
    B.palpebra(f'Pálpebra.baixo.{s}', c, OLHO_R, V(s * 0.1, -0.2, -1), 0.022, mul(FLANCO, 0.9), escala=1.08, mat=B.ESCAMA)
    # escamas grandes em cima dos olhos (sobrancelha óssea)
    for k in range(3):
        p = c + V(s * (0.012 + k * 0.016), 0.02 + k * 0.012, 0.042 - k * 0.006)
        B.esfera(f'Cílio.osso.{s}.{k}', p, (0.014, 0.012, 0.01), mul(DORSO, 0.85), 'cabeca', B.ESCAMA, seg=10, aneis=6)
# narinas (buracos escuros na ponta)
for s in (-1, 1):
    B.esfera(f'Narina.{s}', V(s * 0.03, -0.605, 1.822), (0.011, 0.014, 0.006), (0.004, 0.004, 0.003), 'cabeca', B.NARIZ, seg=12, aneis=6)
B.evitar(V(0, -0.6, 1.8), 0.05)

# dentes: de cima apontam pra baixo, de baixo pra cima, alternando ao longo da boca
DENTES = []
for s in (-1, 1):
    k = 0
    y = -0.6
    while y < -0.08:
        z = linha_boca(y)
        loc, nor, _, _ = B.raio_superficie((s * 0.6, y, z), (-s, 0, 0), 1.0)
        if loc:
            cima = (k % 2 == 0)
            tam = 0.026 + 0.012 * (abs(y + 0.45) < 0.04) + 0.01 * (k % 3 == 0)
            raiz = loc + V(0, 0, 0.007 if cima else -0.007) - nor * 0.004
            dire = V(s * 0.25, 0, -1 if cima else 1).normalized()
            pts = [raiz, raiz + dire * tam * 0.5 + nor * 0.003, raiz + dire * tam]
            DENTES.append(B.tubo_bm(pts, [0.0075, 0.0055, 0.0], lados=7))
        y += 0.034 + 0.004 * math.sin(k * 1.7)
        k += 1
B.finalizar(B.novo_obj('Dentes', B.juntar_bm(DENTES)), DENTE, 'cabeca', B.BRILHO)
# linha da boca (lábio escuro)
for s in (-1, 1):
    pts = []
    for i in range(24):
        y = -0.6 + 0.54 * i / 23
        loc, nor, _, _ = B.raio_superficie((s * 0.6, y, linha_boca(y)), (-s, 0, 0), 1.0)
        if loc:
            pts.append(loc + nor * 0.002)
    B.tubo(f'Boca.{s}', pts, 0.006, (0.01, 0.008, 0.006), 'cabeca', B.PELE, lados=6)

# ======================================================================
# osteodermos: fileiras nas costas e na cauda
# ======================================================================
ESCUDOS = []
def escudo(p, nrm, alt, larg):
    rq = nrm.to_track_quat('Z', 'Y')
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=7, radius1=larg, radius2=larg * 0.25, depth=alt)
    bmesh.ops.transform(bm, matrix=B.Matrix.Translation(p + nrm * alt * 0.35) @ rq.to_matrix().to_4x4() @ B.Matrix.Diagonal((1, 1.5, 1, 1)), verts=bm.verts)
    ESCUDOS.append(bm)
# (as costas ficam por baixo da regata: osteodermos só na nuca, saindo da gola)
for x in (-0.07, 0.07):
    for z in (1.72, 1.79):
        p, nrm = B.nas_costas(x, z, -0.002)
        escudo(p, nrm, 0.018, 0.02)
# cauda: duas fileiras que viram crista no fim
for i in range(8, 58, 3):
    p, tan = CAUDA_LINHA[i]
    t = i / 59
    lat = tan.cross(V(0, 0, 1)).normalized()
    for s in (-1, 1) if t < 0.7 else (0,):
        o = p + lat * s * 0.05 * (1 - t) + V(0, 0, 0.25)
        loc, nrm, _, _ = B.raio_superficie(o, (0, 0, -1), 0.4)
        if loc:
            escudo(loc, (nrm + V(0, 0, 0.5)).normalized(), 0.04 * (1 - t) + 0.02, 0.03 * (1 - t) + 0.014)
B.finalizar(B.novo_obj('Osteodermos', B.juntar_bm(ESCUDOS)), lambda co, n: mix(mul(DORSO, 0.7), FLANCO, ss(0.0, 0.03, (co - B.mais_perto(co)[0]).length)),
            'pele', B.ESCAMA, suave=False)

# ======================================================================
# roupas
# ======================================================================
def na_regata(co, n):
    if co.z < CINTURA - 0.05 or co.z > 1.5:
        return False
    if B.no_braco(co, n):
        return False                  # regata: braço todo de fora
    nome, u, d = B.qual_osso(co)
    if nome.startswith(('cauda', 'cabeca')):
        return False
    if abs(co.x) > 0.27 and co.z > 1.2 + 0.25 * ss(0.27, 0.4, abs(co.x)) * 0:
        return co.z < 1.2 - 0.6 * (abs(co.x) - 0.27)   # cava funda e arredondada
    if co.y < -0.1 and co.z > 1.4 - 0.1 * ss(0.15, 0.0, abs(co.x)):
        return False  # decote
    return True

def cor_regata(co, n):
    k = 0.8 + 0.2 * max(0, n.z) + 0.08 * ruido(co, 30)
    sujo = ss(0.35, 0.75, ruido(co, 5) * 0.5 + 0.5) * 0.6 + 0.4 * ss(1.1, 0.8, co.z)
    return mul(mix(REGATA, ENCARDIDO, sujo), k)

JOELHO_Z = B.L['JOELHO'][2]
def na_bermuda(co, n):
    if co.z > CINTURA + 0.02 or co.z < JOELHO_Z - 0.015:
        return False                  # barra reta logo acima do joelho
    if B.no_braco(co, n):
        return False
    nome, u, d = B.qual_osso(co)
    return not nome.startswith('cauda')

def cor_bermuda(co, n):
    k = 0.8 + 0.25 * max(0, n.z) + 0.1 * ruido(co, 30)
    c = mul(BERMUDA, k)
    if abs(co.x) > 0.12 and co.z < CINTURA - 0.035:
        # faixa lima fina na lateral de cada perna (em volta do eixo da coxa)
        cx = B.L['QUADRIL_P'][0] * (1 if co.x > 0 else -1)
        rad = Vector((co.x - cx, co.y - 0.0, 0))
        if rad.length > 0:
            c = mix(c, LIMA, ss(0.955, 0.975, rad.normalized().x * (1 if co.x > 0 else -1)))
    return c

B.casca('Regata', na_regata, 0.011, cor_regata, esp=0.007,
        rugas=lambda co, n: 0.004 * max(0.0, math.sin(co.z * 45 + co.x * 12)) * ss(1.1, 0.85, co.z), suavizar=8)
B.casca('Bermuda', na_bermuda, 0.03, cor_bermuda, esp=0.009,
        rugas=lambda co, n: 0.007 * max(0.0, math.sin(co.z * 38 + 2 * math.cos(co.x * 20))) + 0.004 * ruido(co, 12), suavizar=8)
# cordão da bermuda
c, d = B.no_anel((0, 0.02, CINTURA - 0.01), 0, 0.045)
for s in (-1, 1):
    B.tubo(f'Cordão.{s}', [c + V(s * 0.02, 0, 0), c + V(s * 0.03, -0.01, -0.07), c + V(s * 0.025, -0.012, -0.13)], 0.006, LIMA, 'pele', B.TECIDO, lados=6)
    B.esfera(f'Cordão.ponta.{s}', c + V(s * 0.025, -0.012, -0.14), (0.009, 0.009, 0.014), mul(LIMA, 0.7), 'pele', B.BORRACHA, seg=8, aneis=6)

# corrente de ouro grossa (elos alternados) + medalhão
gz = 1.5
anel = []
for k in range(40):
    a = 2 * math.pi * k / 40
    d = V(math.sin(a), -math.cos(a), 0)
    zz = gz - 0.13 * max(0.0, math.cos(a)) ** 1.5
    c0 = V(0, 0.03, zz)
    loc, _, _, _ = B.raio_superficie(c0, d, 0.5)
    r = min((loc - c0).length if loc else 0.25, 0.29)
    anel.append(c0 + d * (r + 0.03))
ELOS = []
for k in range(len(anel)):
    a, b = anel[k], anel[(k + 1) % len(anel)]
    c = (a + b) / 2
    t = (b - a).normalized()
    up = V(0, 0, 1) if k % 2 == 0 else (c - V(0, 0.03, c.z)).normalized()
    lat = t.cross(up).normalized()
    up = lat.cross(t)
    pts = [c + t * 0.024 * math.cos(x) + up * 0.013 * math.sin(x) for x in [i * 2 * math.pi / 12 for i in range(13)]]
    ELOS.append(B.tubo_bm(pts, 0.0055, lados=6, tampa=False))
B.finalizar(B.novo_obj('Corrente', B.juntar_bm(ELOS)), OURO, 'pele', B.METAL)
frente = min(anel, key=lambda p: p.y)
pm, nm = B.na_frente(0, frente.z - 0.06, 0.03)
B.cilindro('Medalhão', pm, nm, 0.05, 0.012, OURO, 'pele', B.METAL, seg=32, bisel=0.004, suave=True)
B.esfera('Medalhão.pedra', pm + nm * 0.008, (0.022, 0.022, 0.008), ROSA, 'pele', B.BRILHO, rot=nm.to_track_quat('Z', 'Y'), seg=16, aneis=8)
B.tubo('Medalhão.argola', [pm + V(0, 0, 0.05), pm + V(0, 0, 0.068)], 0.006, OURO, 'pele', B.METAL, lados=6)

# boné pra trás (rosa, aba lima apontando pra trás)
topo, _, _, _ = B.raio_superficie((0, 0.11, 2.6), (0, 0, -1), 2.0)
cb = V(0, 0.11, topo.z - 0.05)
bm = B.bm_esfera(cb, (0.195, 0.2, 0.13), seg=40, aneis=20)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=cb, plane_no=(0, 0, 1), clear_inner=True)
ob = B.novo_obj('Boné', bm)
ob.modifiers.new('S', 'SOLIDIFY').thickness = 0.01
def cor_bone(co, n):
    r = co - cb
    a = math.atan2(r.x, -r.y)
    gomo = abs(math.sin(a * 3)) < 0.04 and r.z > 0.02
    return mul(ROSA, 0.6) if gomo else mul(ROSA, 0.85 + 0.15 * max(0, n.z))
B.finalizar(ob, cor_bone, 'cabeca', B.TECIDO)
B.esfera('Boné.botão', cb + V(0, 0, 0.135), (0.018, 0.018, 0.01), ROSA, 'cabeca', B.TECIDO, seg=12, aneis=6)
aba = B.bm_esfera(cb + V(0, 0.27, 0.004), (0.15, 0.12, 0.01), rot=(math.radians(10), 0, 0), seg=32, aneis=10,
                  deformar=lambda v: Vector((v.x, v.y, v.z + 0.6 * v.x * v.x)))
B.finalizar(B.novo_obj('Boné.aba', aba), LIMA, 'cabeca', B.TECIDO)
# fecho do snapback (na frente, já que está pra trás)
B.caixa('Boné.fecho', cb + V(0, -0.19, 0.035), (0.07, 0.012, 0.025), mul(ROSA, 0.5), 'cabeca', B.BORRACHA, bisel=0.004)

# ======================================================================
# mãos com garras e chinelo
# ======================================================================
for s in (-1, 1):
    B.mao(s, FLANCO, FLANCO, largura=1.15, grossura=1.35, garras=0.035, comp_dedo=0.07,
          cor_garra=((0.1, 0.09, 0.06), (0.55, 0.5, 0.4)), mat=B.ESCAMA)
    S = lado(s)
    tor, dedo = lx(B.L['TORNOZELO'], s), lx(B.L['DEDO_PE'], s)
    # sola do chinelo
    meio = V(tor.x, (tor.y + 0.06 + dedo.y - 0.05) / 2, 0.011)
    B.caixa(f'Chinelo.{S}', meio, (0.17, 0.4, 0.022), mul(ROSA, 0.7), f'pe.{S}', B.BORRACHA, bisel=0.01, seg=3, suave=True)
    B.caixa(f'Chinelo.sola.{S}', meio - V(0, 0, 0.008), (0.172, 0.402, 0.008), (0.85, 0.85, 0.85), f'pe.{S}', B.BORRACHA, bisel=0.003)
    # tira em Y
    entre = V(tor.x, dedo.y + 0.08, 0.03)
    for l in (-1, 1):
        lado_p = V(tor.x + l * 0.1, tor.y - 0.04, 0.03)
        meio_t = (entre + lado_p) / 2 + V(0, 0, 0.06)
        loc, nor, _, _ = B.raio_superficie(V(meio_t.x, meio_t.y, 0.3), (0, 0, -1), 1.0)
        topo_t = V(meio_t.x, meio_t.y, min(loc.z + 0.012, 0.11) if loc else 0.09)
        B.tubo(f'Chinelo.tira.{S}.{l}', [entre, topo_t, lado_p], 0.011, LIMA, f'pe.{S}', B.BORRACHA, lados=8,
               perfil=lambda a: 1.0 + 0.6 * abs(math.cos(a)))
    # garras dos pés
    for k in range(4):
        a = math.radians(-30 + k * 20)
        base = V(s * 0.23 + math.sin(a) * 0.09, -0.25 - math.cos(a) * 0.05 + abs(k - 1.5) * 0.012, 0.05)
        d = V(math.sin(a) * 0.3, -1, -0.3).normalized()
        g = [base]
        for j in range(1, 5):
            d = (d + V(0, 0, -0.2)).normalized()
            g.append(g[-1] + d * 0.011)
        B.tubo(f'Garra.pé.{S}.{k}', g, [0.013, 0.01, 0.007, 0.0035, 0.0], lambda co, n, b=base: mix((0.1, 0.09, 0.06), (0.55, 0.5, 0.4), ss(0.0, 0.03, (co - b).length)),
               f'pe.{S}', B.BRILHO, lados=8)

B.montar()
B.animar(andar=dict(amp=26, joelho=64, braco=26, dobra=22, bob=0.05, ginga=0.06, inclina=4, giro_q=9, rola=10, abre=8, cauda=16),
         correr=dict(amp=38, joelho=100, braco=46, dobra=70, bob=0.08, ginga=0.04, inclina=14, rola=6, abre=10, cauda=14),
         parado=dict(abre=6, dobra=14, respira=1.4, cauda=10))
B.entregar(altura=2.1)
