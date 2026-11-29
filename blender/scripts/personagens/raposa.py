"""Raposa — raposa grafiteira (bpy).

Uso: Blender -b -P personagens/raposa.py -- [saida.blend] [pasta_render|""] [saida.glb|""]
Pelo laranja com focinho/bochechas brancos, "meias" pretas nas mãos, orelhas grandes de ponta preta
saindo da touca, olhos âmbar amendoados com cílios, macacão jeans com alças e respingos de tinta neon
sobre camiseta listrada, lata de spray na mão direita, tênis e a cauda enorme de ponta branca (cadeia cauda1-4).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base as B
from base import V, Vector, ss, mix, mul, lx, srgb, ruido, lado
import bmesh
from mathutils import Quaternion, Euler

B.iniciar('raposa', semente=33)

LARANJA = srgb('#d8692a')
LARANJA_ESC = srgb('#a5441a')
BRANCO = srgb('#f2ece2')
PRETO = srgb('#1b1615')
JEANS = srgb('#3e5f92')
JEANS_ESC = srgb('#2b4470')
LISTRA_A = srgb('#f2efe8')
LISTRA_B = srgb('#232233')
TOUCA = srgb('#1f6f6b')
LIMA = srgb('#b5e48c')
ROSA = srgb('#f72585')
AZUL = srgb('#4cc9f0')
OURO = (1.0, 0.6, 0.14)
PRATA = (0.78, 0.79, 0.83)

CAB_C = V(0, 0.03, 1.43)
OLHO = {s: V(s * 0.085, -0.118, 1.438) for s in (-1, 1)}
OLHO_R = 0.04
NARIZ_C = V(0, -0.318, 1.362)
CAUDA = [V(0, 0.17, 0.57), V(0, 0.34, 0.46), V(0.05, 0.54, 0.37), V(0.13, 0.72, 0.38), V(0.19, 0.86, 0.48), V(0.21, 0.95, 0.62)]
CAUDA_R = [0.065, 0.095, 0.125, 0.13, 0.11, 0.06]

B.definir_esqueleto({
    'QUADRIL_Z': 0.52, 'PEITO_Z': 0.83, 'PESCOCO_Z': 1.2, 'TOPO_Z': 1.6,
    'OMBRO': (0.2, 0.01, 1.09), 'COTOVELO': (0.31, 0.02, 0.87), 'PULSO': (0.35, -0.03, 0.69), 'MAO_PONTA': (0.37, -0.07, 0.55),
    'QUADRIL_P': (0.11, 0.02, 0.54), 'JOELHO': (0.12, -0.02, 0.31), 'TORNOZELO': (0.122, 0.01, 0.1), 'DEDO_PE': (0.128, -0.19, 0.03),
    'ROSTO_Z': 1.42, 'ROSTO_Y': -0.16,
}, cadeias=[('cauda', CAUDA, 'quadril', 4, True)])

# ======================================================================
# corpo
# ======================================================================
B.metaball(0.0105)
BRACOS = B.metaball_separado('Bracos')   # braço não funde com o tronco
E, P = B.elip, B.par
E((0, 0.04, 1.45), (0.165, 0.16, 0.14))                    # crânio
E((0, 0.06, 1.38), (0.14, 0.13, 0.12))
P((0.115, -0.03, 1.35), (0.1, 0.09, 0.08))                 # bochechas (juba branca)
P((0.15, 0.0, 1.31), (0.07, 0.07, 0.06), (0, 0, 0.3))      # tufo da bochecha
for s in (-1, 1):
    E(OLHO[s] + V(0, -0.01, 0), (0.037, 0.032, 0.03), neg=True)
P((0.06, -0.12, 1.465), (0.05, 0.035, 0.022), (0.0, 0.0, -0.25))  # sobrancelha
E((0, -0.15, 1.375), (0.075, 0.1, 0.06))                   # focinho comprido
E((0, -0.235, 1.365), (0.048, 0.075, 0.038))
E((0, -0.29, 1.362), (0.03, 0.035, 0.026))
E((0, -0.19, 1.322), (0.045, 0.09, 0.025))                 # mandíbula
P((0.09, 0.05, 1.54), (0.05, 0.04, 0.035))                 # base das orelhas
E((0, 0.03, 1.2), (0.085, 0.08, 0.09))                     # pescoço
E((0, 0.0, 1.05), (0.185, 0.14, 0.14))                     # peito
P((0.17, 0.01, 1.08), (0.075, 0.07, 0.07))
E((0, 0.01, 0.88), (0.145, 0.115, 0.13))                   # cintura
E((0, 0.03, 0.66), (0.195, 0.155, 0.14))                   # quadril
P((0.1, 0.03, 0.58), (0.12, 0.13, 0.1))
for s in (-1, 1):
    E((s * 0.112, 0.0, 0.43), (0.1, 0.105, 0.15))
    E((s * 0.12, 0.0, 0.22), (0.068, 0.072, 0.12))
    E((s * 0.124, -0.05, 0.06), (0.06, 0.105, 0.045))   # pé menor que o tênis
    B.cadeia_mb([lx(B.L['OMBRO'], s) + V(-s * 0.02, 0, 0), lx(B.L['COTOVELO'], s), lx(B.L['PULSO'], s)], [0.066, 0.054, 0.045], mb=BRACOS)
B.cadeia_mb(CAUDA, CAUDA_R)

CAUDA_LINHA = B.catmull(CAUDA, 50)
def na_cauda(co):
    best, bi = 9e9, 0
    for i, (p, _) in enumerate(CAUDA_LINHA):
        d = (co - p).length_squared
        if d < best:
            best, bi = d, i
    return math.sqrt(best), bi / (len(CAUDA_LINHA) - 1)

def cor_pele(co, n):
    c = LARANJA
    c = mix(c, LARANJA_ESC, 0.4 * ss(1.5, 1.6, co.z) + 0.25 * ss(0.0, 0.15, co.y) * ss(0.9, 1.2, co.z))
    j = ruido(co, 20) * 0.012
    if co.z > 1.25 and co.y < 0.08:
        # focinho de baixo, bochechas e queixo brancos
        lim = 1.352 + 0.09 * ss(0.03, 0.16, abs(co.x)) - 0.03 * ss(-0.2, -0.3, co.y)
        c = mix(c, BRANCO, ss(lim + 0.01, lim - 0.01, co.z + j))
    if co.z <= 1.25 and co.y < -0.04 and co.z > 0.8:
        c = mix(c, BRANCO, ss(0.1, 0.06, abs(co.x) + j))       # peito
    nome, u, d = B.qual_osso(co)
    if nome.startswith('antebraco'):
        c = mix(c, PRETO, ss(0.35, 0.75, u + j * 3))          # luvas pretas naturais
    if nome.startswith('canela'):
        c = mix(c, PRETO, ss(0.3, 0.7, u + j * 3))
    if nome.startswith('cauda'):
        dd, t = na_cauda(co)
        c = mix(c, BRANCO, ss(0.8, 0.88, t + j * 2))
    fio = B.noise.noise(Vector((co.x * 160, co.y * 160, co.z * 35))) * 0.5 + 0.5
    c = tuple(x * (0.88 + 0.18 * fio) for x in c)
    c = mix(c, PRETO, ss(0.16, 0.12, co.z))   # pata preta até o pé (não aparece laranja atrás do tênis)
    return c

B.fechar_corpo(lambda co, n: mul(cor_pele(co, n), 0.85), tris=32000)

# ======================================================================
# rosto
# ======================================================================
for s in (-1, 1):
    c = OLHO[s]
    fr = V(s * 0.3, -1, 0.04)
    B.olho(f'Olho.{s}', c, OLHO_R, fr, iris=(srgb('#ffd36b'), srgb('#e38a1c'), srgb('#6a3208')), tam_iris=36, tam_pupila=12, pupila='fenda')
    B.palpebra(f'Pálpebra.{s}', c, OLHO_R, V(-s * 0.35, -0.3, 1), 0.027, mul(LARANJA_ESC, 0.7), escala=1.07)
    B.palpebra(f'Pálpebra.baixo.{s}', c, OLHO_R, V(s * 0.2, -0.25, -1), 0.03, mul(BRANCO, 0.8), escala=1.05)
    B.cilios(f'Cílios.{s}', c, OLHO_R, s, fr, n=5, comp=0.028, inclina=0.1)
    # risco escuro do canto do olho (delineado natural)
    pts = [B.mais_perto(c + V(s * 0.03, -0.02, -0.02) + V(s * 0.015 * k, 0.01 * k, -0.012 * k))[0] for k in range(4)]
    B.tubo(f'Delineado.{s}', pts, [0.004, 0.0035, 0.003, 0.0], PRETO, 'cabeca', B.PELE, lados=6)

# nariz preto na ponta
bm = B.bm_esfera(NARIZ_C, (0.027, 0.022, 0.02), rot=(math.radians(-10), 0, 0), seg=24, aneis=14,
                 deformar=lambda v: Vector((v.x * (1.0 + 0.3 * v.z), v.y, v.z)))
B.finalizar(B.novo_obj('Nariz', bm), (0.008, 0.007, 0.007), 'cabeca', B.NARIZ)
B.evitar(NARIZ_C, 0.04)
# boca: linha embaixo do focinho, sobe no canto esquerdo (sorriso de lado)
boca = []
for i in range(13):
    t = i / 12 * 2 - 1
    x = 0.04 * t
    y = -0.285 + 0.06 * abs(t)
    z = 1.335 + 0.006 * abs(t) + 0.01 * max(t, 0) ** 2
    loc, _ = B.mais_perto(V(x, y, z))
    boca.append(loc)
B.tubo('Boca', boca, 0.0028, (0.03, 0.02, 0.02), 'cabeca', B.PELE, lados=6)
B.evitar(V(0, -0.26, 1.33), 0.04)
for s in (-1, 1):
    for k in range(3):
        raiz, _ = B.mais_perto(V(s * 0.03, -0.27, 1.355 - k * 0.008))
        pts = [raiz, raiz + V(s * 0.06, 0.01, 0.006 - k * 0.01), raiz + V(s * 0.12, 0.03, -0.004 - k * 0.025)]
        B.tubo(f'Bigode.{s}.{k}', pts, [0.0016, 0.001, 0.0], (0.05, 0.04, 0.04), 'cabeca', B.BRILHO, lados=4)

# orelhas grandes (ponta preta, miolo branco), saindo pela touca
def perfil_orelha(a):
    return 1.0 / math.sqrt((math.cos(a) / 0.3) ** 2 + math.sin(a) ** 2)
for s in (-1, 1):
    S = lado(s)
    pts = [V(s * 0.085, 0.05, 1.5), V(s * 0.11, 0.055, 1.6), V(s * 0.14, 0.06, 1.7), V(s * 0.165, 0.065, 1.79)]
    am = B.catmull(pts, 30)
    raios = [0.075 * (1 - i / 29) ** 0.85 for i in range(30)]
    eixo_c = [p for p, _ in am]
    def cor_orelha(co, n, eixo_c=eixo_c):
        t = ss(1.62, 1.7, co.z)
        c = mix(LARANJA, PRETO, t)
        d = min((co - p).length for p in eixo_c[::2])
        dentro = ss(-0.2, -0.6, n.y) * ss(0.05, 0.02, d) * (1 - t)
        return mix(c, BRANCO, dentro)
    bm = B.tubo_bm(eixo_c, raios, lados=18, perfil=perfil_orelha)
    for v in bm.verts:
        dmin, idx = min(((v.co - p).length, i) for i, p in enumerate(eixo_c))
        rel = v.co - eixo_c[idx]
        if rel.y < 0:
            v.co.y += 0.014 * ss(0.05, 0.0, abs(rel.x)) * (1 - idx / 29)
    rq = Quaternion((0, 0, 1), 0)
    B.finalizar(B.novo_obj(f'Orelha.{S}', bm), cor_orelha, 'cabeca', B.PELE)
    # tufinhos brancos dentro da orelha
    for k in range(5):
        base = eixo_c[4 + k * 2] + V(s * (-0.01 + 0.006 * k), -0.012, 0)
        B.tubo(f'Orelha.tufo.{S}.{k}', [base, base + V(s * 0.01, -0.01, 0.03), base + V(s * 0.025, -0.014, 0.05)], [0.007, 0.004, 0.0],
               BRANCO, 'cabeca', B.PELE, lados=5)
    # argolinhas na orelha
    base = eixo_c[6] + V(s * 0.065, 0.0, -0.01)
    aro = [base + V(s * 0.015 * math.sin(a), 0, -0.015 + 0.015 * math.cos(a)) for a in [math.radians(v) for v in range(0, 361, 20)]]
    B.tubo(f'Argola.{S}', aro, 0.003, OURO, 'cabeca', B.METAL, lados=8, tampa=False)

# ======================================================================
# roupas
# ======================================================================
def touca_dentro(co, n):
    nome, u, d = B.qual_osso(co)
    if nome != 'cabeca':
        return False
    return co.z > 1.5 - 0.42 * (co.y - 0.03) and co.z > 1.37

def touca_barra(co, n):
    return touca_dentro(co, n) and co.z < 1.5 - 0.42 * (co.y - 0.03) + 0.045

def cor_touca(co, n):
    a = math.atan2(co.x, co.y)
    k = 0.8 + 0.2 * math.sin(a * 36) ** 2
    return mul(TOUCA, k * (0.9 + 0.2 * max(0, n.z)))

B.casca('Touca', touca_dentro, 0.028, cor_touca, mat=B.TECIDO, esp=0.012,
        rugas=lambda co, n: 0.003 * math.sin(math.atan2(co.x, co.y) * 36) + 0.018 * ss(1.52, 1.6, co.z) * ss(-0.05, 0.12, co.y))
B.casca('Touca.barra', touca_barra, 0.046, lambda co, n: mul(TOUCA, 0.75 + 0.25 * math.sin(math.atan2(co.x, co.y) * 36) ** 2),
        mat=B.TECIDO, esp=0.01)
# etiqueta rosa na barra
p, nn = B.nas_costas(0.05, 1.44, 0.06)
B.caixa('Touca.etiqueta', p, (0.04, 0.006, 0.025), ROSA, 'cabeca', B.TECIDO, rq=nn.to_track_quat('Y', 'Z'), bisel=0.002)

MAC_Z = 0.9

def respingo(co):
    """manchas de tinta neon (0 = nada, 1 = lima, 2 = rosa, 3 = azul)"""
    for k, (sem, cor) in enumerate(((V(11, 2, 5), 1), (V(-7, 4, 9), 2), (V(3, -9, 1), 3))):
        v = ruido(co * 1.0 + sem, 13)
        if v > 0.6 - 0.03 * k:
            return cor
    return 0

def na_cauda_base(co):
    return (co - CAUDA[0]).length < CAUDA_R[0] * 1.6 or (B.qual_osso(co)[0].startswith('cauda') and co.y > 0.2)

def na_camiseta(co, n):
    if co.z < 0.7 or co.z > 1.19 - 0.03 * ss(0.0, -0.12, co.y):
        return False
    if B.no_braco(co, n, 0.45):
        return False                  # manga curta
    return not B.qual_osso(co)[0].startswith(('cabeca', 'cauda'))

def cor_camiseta(co, n):
    k = 0.85 + 0.15 * max(0, n.z) + 0.06 * ruido(co, 30)
    c = mix(LISTRA_A, LISTRA_B, ss(-0.55, 0.55, math.sin(co.z * 2 * math.pi / 0.06)))
    return mul(c, k)

BARRA_Z = 0.13
def no_macacao(co, n):
    if co.z < BARRA_Z or B.no_braco(co, n) or na_cauda_base(co):
        return False
    if co.z < MAC_Z:
        return True
    return co.y < -0.02 and abs(co.x) < 0.125 and co.z < 1.1   # peitilho

def cor_macacao(co, n):
    k = 0.8 + 0.2 * max(0, n.z) + 0.15 * ruido(co, 60)
    c = mix(JEANS, JEANS_ESC, 0.5 + 0.5 * ruido(co, 9))
    r = respingo(co)
    if r:
        return (LIMA, ROSA, AZUL)[r - 1]
    return mul(c, k)

B.casca('Camiseta', na_camiseta, 0.008, cor_camiseta, esp=0.005, suavizar=8)
B.casca('Macacão', no_macacao, 0.018, cor_macacao, esp=0.009,
        rugas=lambda co, n: 0.004 * max(0.0, math.sin(co.z * 40 + co.x * 12)) * ss(0.45, 0.25, co.z) + 0.003 * max(0.0, math.sin(co.z * 70)) * ss(0.2, 0.32, co.z), suavizar=8)
for s_ in (-1, 1):   # costura lateral clara (tubo: a pintura borrava)
    B.linha_lateral(f'Macacão.costura.{s_}', s_, MAC_Z - 0.04, BARRA_Z + 0.03, 0.03, 0.003, srgb('#c9a25a'))
# barra dobrada da calça
for s in (-1, 1):
    S = lado(s)
    a, b = B.osso(f'canela.{S}')
    c = a.lerp(b, (a.z - BARRA_Z - 0.008) / (a.z - b.z))
    anel = B.anel_membro(c, (b - a), 0.03, n=32, faixa=(0.85, 1.6))
    B.tubo(f'Barra.{S}', anel + [anel[0]], 0.017, mul(JEANS, 1.25), 'pele', B.TECIDO, lados=8, tampa=False)
# alças por cima dos ombros, com botões dourados no peitilho
for s in (-1, 1):
    S = lado(s)
    frente, nf = B.na_frente(s * 0.09, 1.09, 0.03)
    costas, _ = B.nas_costas(s * 0.06, MAC_Z, 0.03)
    topo, _, _, _ = B.raio_superficie(V(s * 0.135, 0.0, 1.22), (0, 0, -1), 1.0)
    topo = (topo or V(s * 0.12, 0, 1.16)) + V(0, 0, 0.03)
    meio_f, _ = B.na_frente(s * 0.11, 1.15, 0.03)
    meio_c, _ = B.nas_costas(s * 0.1, 1.08, 0.03)
    pts = [frente, meio_f, topo + V(0, -0.03, 0), topo + V(0, 0.04, -0.005), meio_c, costas]
    am = [p for p, _ in B.catmull(pts, 24)]
    # empurra pra fora da pele
    am = [B.mais_perto(p)[0] + B.mais_perto(p)[1] * 0.03 for p in am]
    B.tubo(f'Alça.{S}', am, 0.02, mul(JEANS, 1.05), 'pele', B.TECIDO, lados=8,
           perfil=lambda a: 1.0 / math.sqrt(math.cos(a) ** 2 + (math.sin(a) / 0.25) ** 2))
    B.esfera(f'Alça.botão.{S}', frente + nf * 0.012, (0.014, 0.014, 0.006), OURO, 'pele', B.METAL, rot=nf.to_track_quat('Z', 'Y'), seg=14, aneis=6)
# bolso do peitilho
p, nn = B.na_frente(0, 1.0, 0.03)
B.caixa('Bolso', p, (0.12, 0.1, 0.01), mul(JEANS, 1.12), 'pele', B.TECIDO, rq=nn.to_track_quat('Z', 'Y'), bisel=0.004)
# pincel no bolso
B.tubo('Pincel', [p + V(0.03, -0.01, -0.02), p + V(0.04, -0.012, 0.1)], [0.006, 0.006], srgb('#c98a3a'), 'pele', B.COURO, lados=6)
B.esfera('Pincel.ponta', p + V(0.041, -0.012, 0.115), (0.009, 0.009, 0.02), ROSA, 'pele', B.TECIDO, seg=10, aneis=6)
# bandana no bolso de trás
p, nn = B.nas_costas(-0.08, 0.66, 0.03)
B.esfera('Bandana', p + V(0, 0.01, -0.03), (0.04, 0.012, 0.06), AZUL, 'pele', B.TECIDO, seg=14, aneis=8,
         deformar=lambda v: Vector((v.x * (1 - 0.4 * v.z), v.y, v.z)))

# ======================================================================
# mãos pretas, spray, tênis
# ======================================================================
for s in (-1, 1):
    mc, dm, fo, fm = B.mao(s, PRETO, PRETO, comp_dedo=0.062, grossura=0.9, unhas=(0.12, 0.11, 0.1))
    if s < 0:
        # lata de spray na mão direita
        cl = mc + dm * 0.075 - fo * 0.04
        eixo = (V(0, 0, 1) * 0.8 + fm * 0.5).normalized()
        def cor_lata(co, n, cl=cl, eixo=eixo):
            h = (co - cl).dot(eixo)
            if -0.03 < h < 0.04:
                return ROSA  # rótulo
            return (0.85, 0.86, 0.9)
        B.cilindro('Spray', cl, eixo, 0.031, 0.16, cor_lata, 'mao.D', B.METAL, seg=24, bisel=0.008, suave=True)
        B.cilindro('Spray.tampa', cl + eixo * 0.095, eixo, 0.026, 0.03, LIMA, 'mao.D', B.BORRACHA, seg=20, raio2=0.02, bisel=0.004, suave=True)
        B.cilindro('Spray.bico', cl + eixo * 0.115, eixo, 0.007, 0.012, (0.9, 0.9, 0.9), 'mao.D', B.BORRACHA, seg=10)
    B.tenis(s, srgb('#2b2d42'), cor_sola=(0.85, 0.84, 0.8), cor_detalhe=LIMA, cor_cadarco=ROSA, largura=0.14, cano=0.18,
            cor_cano=srgb('#2b2d42'))

# ======================================================================
# pelo
# ======================================================================
def comprimento(co, reg):
    if reg == 'cauda':
        d, t = na_cauda(co)
        return 0.085 + 0.07 * math.sin(math.pi * min(t * 1.15, 1.0))
    if reg == 'cabeca':
        L = 0.026 * (0.2 + 0.8 * ss(0.05, 0.2, (co - NARIZ_C).length))
        if abs(co.x) > 0.1 and co.z < 1.36:
            L *= 1.7  # juba da bochecha
        return L
    if reg == 'braco':
        return 0.012   # curto: o fio comprido riscava a luva preta e o laranja
    return 0.016

def cobertura(co, n, reg):
    if reg == 'cabeca' and co.y < -0.24:
        return 0.0
    return 1.0

def fluxo_extra(co, n, reg, v):
    if reg == 'cabeca' and abs(co.x) > 0.1 and co.z < 1.37:
        return V(1 if co.x > 0 else -1, 0.4, -0.5)  # bochecha pra fora/trás
    return v

B.pelo(15000, comprimento, nariz=NARIZ_C, cobertura=cobertura, densidade={'cauda': 2.6, 'cabeca': 1.3}, levantar=(5, 12),
       fluxo_extra=fluxo_extra, cor=lambda co, n: mul(cor_pele(co, n), 1.1))

B.montar()
B.animar(andar=dict(amp=30, joelho=72, braco=26, dobra=22, bob=0.04, ginga=0.035, inclina=4, giro_q=10, rola=7, abre=8, cauda=14),
         correr=dict(abre=10, cauda=18), parado=dict(abre=6, dobra=14, cauda=10))
B.entregar(altura=1.85)
