"""Rino — rinoceronte segurança grandalhão (bpy).

Uso: Blender -b -P personagens/rinoceronte.py -- [saida.blend] [pasta_render|""] [saida.glb|""]
Pele cinza grossa sem pelo, com dobras no pescoço/cotovelo/joelho, chifre grande + chifre pequeno,
orelhas em tubo, olhinhos pequenos atrás dos óculos escuros, boca larga. Camiseta preta justa com
"RINO" nas costas e selo neon no peito, calça cargo com bolsos, coturno, corrente de ouro grossa,
ponto de rádio com fio enrolado no ouvido e rabinho curto com tufo.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base as B
from base import V, Vector, ss, mix, mul, lx, srgb, ruido, lado
import bmesh
from mathutils import Quaternion, Euler, noise

B.iniciar('rinoceronte')

# --- cores ---
CINZA = srgb('#5d5a57')
CINZA_ESC = srgb('#46433f')
CINZA_CLARO = srgb('#77726c')
SULCO = srgb('#3a3735')
BOCA = srgb('#4a3a38')
CAMISA = srgb('#17171a')
CALCA = srgb('#3d4130')
CALCA_ESC = srgb('#2b2e22')
BOTA = srgb('#4a2f1e')
CHIFRE = srgb('#c9b99a')
CHIFRE_BASE = srgb('#6e6253')
LIMA = srgb('#b5e48c')
ROSA = srgb('#f72585')
OURO = (1.0, 0.56, 0.10)
PRETO = (0.012, 0.012, 0.014)

# --- landmarks ---
OLHO = {s: V(s * 0.152, -0.235, 1.735) for s in (-1, 1)}
OLHO_R = 0.026
CINTO_Z = 0.74
B.definir_esqueleto({
    'QUADRIL_Z': 0.60, 'PEITO_Z': 1.04, 'PESCOCO_Z': 1.50, 'TOPO_Z': 1.98,
    'OMBRO': (0.42, 0.03, 1.42), 'COTOVELO': (0.6, 0.05, 1.12), 'PULSO': (0.655, -0.03, 0.87), 'MAO_PONTA': (0.68, -0.09, 0.67),
    'QUADRIL_P': (0.19, 0.02, 0.62), 'JOELHO': (0.205, -0.04, 0.36), 'TORNOZELO': (0.21, 0.0, 0.13), 'DEDO_PE': (0.215, -0.26, 0.04),
    'ROSTO_Z': 1.68, 'ROSTO_Y': -0.3,
}, cadeias=[('cauda', [(0, 0.33, 0.76), (0, 0.41, 0.7), (0, 0.46, 0.6), (0, 0.48, 0.5)], 'quadril', 2, False)])

# ======================================================================
# corpo
# ======================================================================
B.metaball(0.0125)
E, P = B.elip, B.par
# cabeça comprida, caída pra frente
E((0, 0.03, 1.74), (0.2, 0.22, 0.17))                     # crânio
E((0, -0.17, 1.67), (0.175, 0.2, 0.145))                  # meio da cara
E((0, -0.35, 1.6), (0.16, 0.12, 0.125))                   # focinho
E((0, -0.43, 1.575), (0.12, 0.07, 0.085))                 # beiço de cima (preênsil)
E((0, -0.3, 1.5), (0.145, 0.16, 0.07))                    # queixo/maxilar
P((0.13, -0.12, 1.62), (0.11, 0.13, 0.11))                # bochechas
P((0.1, -0.21, 1.775), (0.07, 0.05, 0.035), (0.0, 0.0, -0.3))  # sobrancelha (bravo)
for s in (-1, 1):
    E(OLHO[s] + V(s * 0.004, -0.004, 0), (0.028, 0.028, 0.026), neg=True)
P((0.14, 0.12, 1.86), (0.05, 0.05, 0.05))                 # base da orelha
# pescoço grosso + cupim
E((0, 0.04, 1.5), (0.28, 0.25, 0.14))
E((0, 0.14, 1.58), (0.24, 0.17, 0.13))
# tronco em V (ombros enormes)
E((0, 0.03, 1.3), (0.43, 0.27, 0.18))                     # peitoral/trapézio
P((0.37, 0.03, 1.39), (0.17, 0.16, 0.15))                 # deltoide
E((0, 0.0, 1.08), (0.36, 0.26, 0.2))
E((0, -0.04, 0.88), (0.34, 0.27, 0.19))                   # barriga firme
E((0, 0.05, 0.7), (0.32, 0.25, 0.15))                     # quadril
# pernas
for s in (-1, 1):
    B.cadeia_mb([lx(B.L['QUADRIL_P'], s), lx(B.L['JOELHO'], s), lx(B.L['TORNOZELO'], s)], [0.15, 0.12, 0.1])
    E((s * 0.21, 0.04, 0.27), (0.11, 0.12, 0.13))            # panturrilha
    E((s * 0.215, -0.05, 0.065), (0.07, 0.11, 0.045))           # pé (menor que o coturno)
# braços grossos em metaball separado (não fundem com a barriga)
BRACOS = B.metaball_separado('Bracos')
for s in (-1, 1):
    B.cadeia_mb([lx(B.L['OMBRO'], s) + V(-s * 0.03, 0, 0), lx(B.L['COTOVELO'], s), lx(B.L['PULSO'], s)], [0.135, 0.115, 0.09], mb=BRACOS)
    E(lx((0.54, -0.02, 1.27), s), (0.1, 0.1, 0.13), mb=BRACOS)           # bíceps
    E(lx((0.635, 0.03, 1.0), s), (0.1, 0.1, 0.12), mb=BRACOS)            # antebraço

# --- dobras da pele: (ponto, normal do plano, largura do sulco, raio de alcance) ---
DOBRAS = []
for k, (z, inc) in enumerate(((1.56, 0.45), (1.5, 0.35), (1.44, 0.25))):
    DOBRAS.append((V(0, 0.06, z), V(0, inc, 1).normalized(), 0.008, 0.34))
for s in (-1, 1):
    S = lado(s)
    a, b = B.osso(f'braco.{S}')
    c, d = B.osso(f'antebraco.{S}')
    for off in (-0.03, 0.0, 0.03):
        DOBRAS.append((b + (d - c).normalized() * off, (d - c).normalized(), 0.006, 0.13))
    for off in (0.0, 0.035):
        DOBRAS.append((d + (d - c).normalized() * off, (d - c).normalized(), 0.005, 0.1))  # pulso
    a, b = B.osso(f'coxa.{S}')
    DOBRAS.append((b, (b - a).normalized(), 0.007, 0.15))
    # olho: pés de galinha
    DOBRAS.append((OLHO[s] + V(s * 0.05, 0.02, 0), V(s, 0.3, 0).normalized(), 0.004, 0.06))
    DOBRAS.append((OLHO[s] + V(s * 0.07, 0.03, 0), V(s, 0.3, 0).normalized(), 0.004, 0.06))
# focinho: rugas em cima do nariz
for z in (1.66, 1.7):
    DOBRAS.append((V(0, -0.32, z), V(0, -0.5, 1).normalized(), 0.005, 0.13))

def dobra(co):
    r = 0.0
    for p, nrm, larg, alc in DOBRAS:
        rel = co - p
        h = rel.dot(nrm)
        rad = (rel - nrm * h).length
        if rad > alc:
            continue
        r = max(r, ss(larg, 0.0, abs(h)) * ss(alc, alc * 0.6, rad))
    return r

def deslocar(co, n):
    d = -0.009 * dobra(co)
    # couro granulado (bem grosso)
    d += 0.0025 * noise.noise(co * 38) + 0.0015 * noise.noise(co * 90)
    return d

def cor_pele(co, n):
    c = CINZA
    c = mix(c, CINZA_ESC, 0.45 * ss(0.0, 0.25, co.y) * ss(1.3, 1.6, co.z) + 0.25 * ss(1.75, 1.9, co.z))
    c = mix(c, CINZA_CLARO, 0.35 * ss(-0.15, -0.3, co.y) * ss(1.2, 0.9, co.z))
    k = 0.85 + 0.25 * (noise.noise(co * 25) * 0.5 + 0.5) + 0.08 * noise.noise(co * 120)
    c = mul(c, k)
    # beiço e boca
    if co.y < -0.36 and 1.5 < co.z < 1.58:
        c = mix(c, BOCA, 0.5 * ss(-0.36, -0.44, co.y))
    c = mix(c, SULCO, 0.85 * dobra(co))
    if co.z < 0.2:
        c = mix(c, mul(BOTA, 0.8), ss(0.19, 0.16, co.z))   # tornozelo dentro do coturno: cor do couro
    return c

B.fechar_corpo(cor_pele, tris=26000, deslocar=deslocar)

# ======================================================================
# rosto
# ======================================================================
for s in (-1, 1):
    c = OLHO[s]
    fr = V(s * 0.55, -1, 0.05)
    B.olho(f'Olho.{s}', c, OLHO_R, fr, iris=(srgb('#6a4a2a'), srgb('#3a2412'), srgb('#1a0e06')), tam_iris=36, tam_pupila=15)
    B.palpebra(f'Pálpebra.{s}', c, OLHO_R, V(-s * 0.45, -0.2, 1), 0.006, mul(CINZA_ESC, 0.9), escala=1.12)
    B.palpebra(f'Pálpebra.baixo.{s}', c, OLHO_R, V(s * 0.1, -0.2, -1), 0.014, mul(CINZA_ESC, 0.85), escala=1.1)
    # orelha em tubo (cone oco, aberto pra frente/fora)
    base_o = V(s * 0.15, 0.12, 1.87)
    eixo = V(s * 0.55, 0.15, 1).normalized()
    pts = [base_o + eixo * t for t in (0.0, 0.04, 0.09, 0.13, 0.155)]
    raios = [0.042, 0.048, 0.042, 0.028, 0.0]
    abertura = V(s * 0.3, -1, 0.1).normalized()
    bm = B.tubo_bm(pts, raios, lados=16)
    for v in bm.verts:
        rel = v.co - base_o
        h = rel.dot(eixo)
        rad = rel - eixo * h
        if rad.length > 1e-4 and rad.normalized().dot(abertura) > 0.3 and h > 0.03:
            v.co -= rad * 0.55  # achata a frente → concha
    B.finalizar(B.novo_obj(f'Orelha.{s}', bm), lambda co, n: mul(CINZA_ESC, 0.9 + 0.2 * noise.noise(co * 40)), 'cabeca', B.PELE)
    B.esfera(f'Orelha.dentro.{s}', base_o + eixo * 0.085 + abertura * 0.012, (0.026, 0.008, 0.045), srgb('#4a3433'), 'cabeca', B.PELE,
             rot=abertura.to_track_quat('Y', 'Z'), seg=14, aneis=8)
    # pelinhos na ponta da orelha
    for k in range(5):
        a = k / 4 * math.pi - math.pi / 2
        q = base_o + eixo * 0.15 + V(math.cos(a) * 0.012 * s, 0, math.sin(a) * 0.006)
        B.tubo(f'Orelha.pelo.{s}.{k}', [q, q + eixo * 0.03 + V(s * 0.01 * math.cos(a), 0, 0)], [0.004, 0.0], CINZA_ESC, 'cabeca', B.PELE, lados=5)

# chifres
def cor_chifre(co, n, base_z=1.62, topo=1.98):
    t = ss(base_z, topo, co.z)
    c = mix(CHIFRE_BASE, CHIFRE, ss(0.0, 0.45, t))
    return mul(c, 0.85 + 0.25 * (0.5 + 0.5 * math.sin(co.z * 260 + noise.noise(co * 30) * 3)))  # estrias
chifre1 = [V(0, -0.37, 1.655), V(0, -0.41, 1.74), V(0, -0.425, 1.82), V(0, -0.41, 1.9), V(0, -0.37, 1.96)]
amostras = [p for p, _ in B.catmull(chifre1, 14)]
B.tubo('Chifre', amostras, [0.078 * (1 - i / 13) ** 1.15 + 0.0015 for i in range(13)] + [0.0], cor_chifre, 'cabeca', B.BRILHO, lados=16)
chifre2 = [V(0, -0.2, 1.8), V(0, -0.215, 1.85), V(0, -0.21, 1.9)]
B.tubo('Chifre.2', [p for p, _ in B.catmull(chifre2, 8)], [0.047 * (1 - i / 7) ** 1.1 + 0.001 for i in range(7)] + [0.0],
       lambda co, n: cor_chifre(co, n, 1.78, 1.9), 'cabeca', B.BRILHO, lados=14)
B.evitar(V(0, -0.38, 1.7), 0.1)

# narinas (fendas escuras no fim do focinho)
for s in (-1, 1):
    p, n = B.na_frente(s * 0.065, 1.6, -0.006)
    B.esfera(f'Narina.{s}', p, (0.022, 0.012, 0.011), (0.02, 0.016, 0.016), 'cabeca', B.PELE,
             rot=Euler((0, s * 0.5, s * 0.6)).to_quaternion() @ n.to_track_quat('Y', 'Z'), seg=14, aneis=8)
# boca larga (linha do beiço que vai até o meio da bochecha)
boca = []
for i in range(21):
    t = i / 20
    u = t * 2 - 1
    x = u * 0.135
    z = 1.535 + 0.018 * u * u
    loc, nor = B.na_frente(x, z)
    boca.append(loc + nor * 0.002)
B.tubo('Boca', boca, [0.004 + 0.003 * math.sin(math.pi * i / 20) for i in range(21)], (0.012, 0.009, 0.009), 'cabeca', B.PELE, lados=8)

# ======================================================================
# roupa: camiseta preta justa e calça cargo
# ======================================================================
def gola_z(co):
    return 1.46 - 0.07 * ss(0.0, -0.2, co.y) - 0.03 * ss(0.05, 0.2, co.y)

def na_camisa(co, n):
    if co.z < CINTO_Z - 0.02:
        return False
    if B.no_braco(co, n, 0.5):
        return False                  # manga curta: do meio do braço pra baixo fica de fora
    if co.z > gola_z(co) and (abs(co.x) < 0.33 or co.z > 1.62):
        return False
    nome, u, d = B.qual_osso(co)
    return not nome.startswith('cabeca')

def na_calca(co, n):
    if co.z > CINTO_Z + 0.02 or B.no_braco(co, n):
        return False
    nome, u, d = B.qual_osso(co)
    if nome.startswith('pe.'):
        return co.z > 0.1            # barra entra no coturno
    return True

def cor_camisa(co, n):
    k = 0.75 + 0.35 * max(0, n.z) + 0.12 * ruido(co, 30)
    return mul(CAMISA, k)

def rugas_camisa(co, n):
    # repuxado no peitoral/braço (malha justa)
    return 0.0025 * max(0.0, math.sin(co.x * 45 + co.z * 30)) * ss(0.3, 0.45, abs(co.x)) * ss(1.2, 1.35, co.z)

def cor_calca(co, n):
    k = 0.78 + 0.25 * max(0, n.z) + 0.12 * ruido(co, 28)
    c = mul(CALCA, k)
    return c

B.casca('Camisa', na_camisa, 0.011, cor_camisa, esp=0.008, rugas=rugas_camisa, suavizar=8)
B.casca('Calça', na_calca, 0.013, cor_calca, esp=0.009,
        rugas=lambda co, n: 0.006 * max(0.0, math.sin(co.z * 45 + co.x * 8)) * ss(0.12, 0.3, co.z) + 0.004 * ss(0.25, 0.12, co.z), suavizar=8)

# barra das mangas e gola canelada
for s in (-1, 1):
    S = lado(s)
    a, b = B.osso(f'braco.{S}')
    anel = B.anel_corpo(a.lerp(b, 0.47), (b - a), 0.021, n=40)
    B.tubo(f'Manga.barra.{S}', anel + [anel[0]], 0.011, mul(CAMISA, 1.3), 'pele', B.TECIDO, lados=8, tampa=False)
gola = []
for k in range(64):
    a = 2 * math.pi * k / 64
    d = V(math.sin(a), -math.cos(a), 0)
    z = 1.46 - 0.07 * ss(0.0, 0.8, -d.y) - 0.03 * ss(0.2, 0.8, d.y)
    loc, nor, _, _ = B.raio_superficie(V(0, 0.04, z - 0.005), d, 1.0)
    gola.append(loc + d * 0.022 if loc else V(0, 0.04, z) + d * 0.25)
B.tubo('Gola', gola + [gola[0]], 0.011, mul(CAMISA, 1.3), 'pele', B.TECIDO, lados=8, tampa=False)
B.evitar(V(0, 0.05, 1.47), 0.0)

# "RINO" nas costas (fonte de blocos) e selo neon no peito
GLIFOS = {
    'R': ['1110', '1001', '1110', '1010', '1001'],
    'I': ['111', '010', '010', '010', '111'],
    'N': ['1001', '1101', '1011', '1001', '1001'],
    'O': ['0110', '1001', '1001', '1001', '0110'],
}
cel = 0.034
larg_total = sum(len(GLIFOS[ch][0]) + 1 for ch in 'RINO') - 1
x0 = larg_total * cel / 2
bms = []
x = x0
for ch in 'RINO':
    g = GLIFOS[ch]
    for r, linha in enumerate(g):
        for c_, bit in enumerate(linha):
            if bit == '1':
                px = x - c_ * cel - cel / 2   # visto de costas: +X fica à esquerda de quem olha
                pz = 1.3 - r * cel
                p, n = B.nas_costas(px, pz, 0.024)
                bms.append(B.caixa_bm(p, (cel * 0.96, cel * 0.96, 0.004), n.to_track_quat('Z', 'Y')))
    x -= (len(g[0]) + 1) * cel
B.finalizar(B.novo_obj('Estampa.costas', B.juntar_bm(bms)), LIMA, 'pele', B.TECIDO, suave=False)
# "SEGURANÇA" em faixa fina embaixo (risco neon)
p, n = B.nas_costas(0, 1.09, 0.023)
B.caixa('Estampa.faixa', p, (0.3, 0.02, 0.004), ROSA, 'pele', B.TECIDO, rq=n.to_track_quat('Z', 'Y'))
# selo no peito: anel rosa + chifre lima estilizado
pc, nc = B.na_frente(0.17, 1.3, 0.023)
rq = nc.to_track_quat('Z', 'Y')
anel = [pc + rq @ V(math.cos(a) * 0.055, math.sin(a) * 0.055, 0) for a in [math.radians(v) for v in range(0, 361, 15)]]
B.tubo('Selo.anel', anel, 0.007, ROSA, 'pele', B.TECIDO, lados=6, tampa=False)
tri = bmesh.new()
vs = [tri.verts.new(pc + rq @ q) for q in (V(-0.025, -0.03, 0.003), V(0.022, -0.03, 0.003), V(0.012, 0.038, 0.003))]
tri.faces.new(vs)
ob = B.novo_obj('Selo.chifre', tri)
ob.modifiers.new('S', 'SOLIDIFY').thickness = 0.004
B.finalizar(ob, LIMA, 'pele', B.TECIDO)

# bolsos cargo nas coxas (lado de fora) e bolsos de trás
for s in (-1, 1):
    S = lado(s)
    a, b = B.osso(f'coxa.{S}')
    def retalho(nome, zc, alt, larg, folga, esp, cor):
        """placa curvada colada na lateral da coxa (raios de fora pra dentro)."""
        NU, NV = 10, 8
        grade = []
        for j in range(NV):
            z = zc - alt / 2 + alt * j / (NV - 1)
            t = (a.z - z) / (a.z - b.z)
            eixo = a.lerp(b, min(max(t, 0), 1))
            linha = []
            for i in range(NU):
                ang = math.radians(-larg / 2 + larg * i / (NU - 1))
                d = V(s * math.cos(ang), math.sin(ang), 0)
                loc, nor, _, _ = B.raio_superficie(V(eixo.x, eixo.y, z) + d * 0.6, -d, 1.0)
                linha.append(loc + nor * folga if loc else V(eixo.x, eixo.y, z) + d * 0.2)
            grade.append(linha)
        bm = bmesh.new()
        vs = [[bm.verts.new(p) for p in l] for l in grade]
        for j in range(NV - 1):
            for i in range(NU - 1):
                bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        ob = B.novo_obj(nome, bm)
        ob.modifiers.new('S', 'SOLIDIFY').thickness = esp
        bv = ob.modifiers.new('B', 'BEVEL'); bv.width, bv.segments = 0.003, 2
        B.finalizar(ob, cor, 'pele', B.TECIDO)
        return grade
    zc = a.lerp(b, 0.55).z
    retalho(f'Cargo.{S}', zc, 0.16, 62, 0.03, 0.012, mul(CALCA, 1.05))
    g = retalho(f'Cargo.aba.{S}', zc + 0.07, 0.05, 66, 0.042, 0.008, mul(CALCA_ESC, 1.1))
    pb, pn = g[1][5], (g[1][5] - V(a.x, a.y, g[1][5].z)).normalized()
    B.esfera(f'Cargo.botão.{S}', pb + pn * 0.008, (0.009, 0.009, 0.005), (0.12, 0.12, 0.1), 'pele', B.METAL,
             rot=pn.to_track_quat('Z', 'Y'), seg=10, aneis=6)
    p, n = B.nas_costas(s * 0.13, 0.66, 0.026)
    B.caixa(f'Bolso.trás.{S}', p, (0.13, 0.14, 0.01), mul(CALCA, 1.08), 'pele', B.TECIDO, rq=n.to_track_quat('Z', 'Y'), bisel=0.004)

# cinto de lona com fivela de metal
B.cinto(CINTO_Z, 0.06, srgb('#1e1e1c'), folga=0.034, mat=B.TECIDO, costura=(0.25, 0.25, 0.22))
fc, fn = B.no_anel((0, 0.02, CINTO_Z), 0, 0.056)
B.caixa('Fivela', fc, (0.075, 0.012, 0.055), (0.55, 0.56, 0.58), 'pele', B.METAL, rq=fn.to_track_quat('Y', 'Z'), bisel=0.006)
# passadores
for ang in (-150, -110, -40, 40, 110, 150):
    c, d = B.no_anel((0, 0.02, CINTO_Z), ang, 0.05)
    B.caixa(f'Passador.{ang}', c, (0.018, 0.012, 0.075), mul(CALCA, 1.1), 'pele', B.TECIDO, rq=Quaternion((0, 0, 1), math.radians(ang)), bisel=0.003)

# ======================================================================
# corrente de ouro, óculos, ponto de rádio
# ======================================================================
# traçado: apoiada no trapézio atrás e caindo no peito na frente (abaixo do queixo). Cada ponto vem de um raio
# horizontal saindo de dentro do pescoço → sempre na superfície do tronco/camiseta, nunca no queixo.
def z_corrente(a):
    frente = max(0.0, math.cos(a))
    return 1.465 - 0.15 * frente ** 1.4

trilha = []
for k in range(96):
    a = 2 * math.pi * k / 96
    d = V(math.sin(a), -math.cos(a), 0)
    z = z_corrente(a)
    c = V(0, 0.05, z)
    loc, nor, _, _ = B.raio_superficie(c, d, 0.8)
    if not loc:
        continue
    trilha.append(loc + (nor + V(0, 0, 0.6)).normalized() * 0.03)   # por cima da camiseta, deitada
for _ in range(3):
    trilha = [(trilha[k - 1] + 2 * trilha[k] + trilha[(k + 1) % len(trilha)]) / 4 for k in range(len(trilha))]

# reamostra por comprimento de arco: elos encadeados (passo menor que o elo → um entra no outro)
cum = [0.0]
for k in range(1, len(trilha) + 1):
    cum.append(cum[-1] + (trilha[k % len(trilha)] - trilha[k - 1]).length)
total, passo = cum[-1], 0.026
n_elos = int(total / passo)
passo = total / n_elos
def em(sx):
    for k in range(len(trilha)):
        if cum[k + 1] >= sx:
            t = (sx - cum[k]) / max(cum[k + 1] - cum[k], 1e-9)
            return trilha[k].lerp(trilha[(k + 1) % len(trilha)], t)
    return trilha[0]
centros = [em(i * passo) for i in range(n_elos)]
elos = []
for k, p in enumerate(centros):
    q, o = centros[(k + 1) % n_elos], centros[k - 1]
    t = (q - o).normalized()
    _, nor = B.mais_perto(p)
    lat = t.cross(nor).normalized()
    ref = (nor if k % 2 == 0 else lat)                  # alterna: um elo deitado, o outro em pé
    pts = [p + ref * math.cos(x) * 0.011 + t * math.sin(x) * 0.019 for x in [math.radians(v) for v in range(0, 361, 24)]]
    elos.append(B.tubo_bm(pts, 0.0055, lados=8, tampa=False))
B.finalizar(B.novo_obj('Corrente', B.juntar_bm(elos)), OURO, 'pele', B.METAL)
# pingente: chifre de ouro pendurado no ponto mais baixo, encostado no peito
pp = min(centros, key=lambda q: q.z)
loc, nor = B.mais_perto(pp + V(0, 0, -0.06))
base_p = pp + V(0, 0, -0.012)
ponta = loc + nor * 0.03
B.tubo('Pingente.argola', [pp + V(-0.008, 0, -0.004), pp + V(0, -0.004, -0.016), pp + V(0.008, 0, -0.004)], 0.004, OURO, 'pele', B.METAL, lados=6)
B.tubo('Pingente', [base_p, base_p.lerp(ponta, 0.5) + nor * 0.006, ponta], [0.016, 0.011, 0.0], OURO, 'pele', B.METAL, lados=10)

# óculos escuros envolventes
lentes = []
for s in (-1, 1):
    c = OLHO[s] + V(s * 0.006, -0.032, 0.004)
    fr = V(s * 0.45, -1, 0.0).normalized()
    B.esfera(f'Óculos.lente.{s}', c, (0.066, 0.014, 0.04), (0.006, 0.006, 0.008), 'cabeca', B.BRILHO,
             rot=Euler((0, 0, s * math.radians(24))).to_quaternion(), seg=24, aneis=12)
    B.esfera(f'Óculos.aro.{s}', c + V(0, 0.003, 0.03), (0.06, 0.01, 0.007), (0.02, 0.02, 0.022), 'cabeca', B.METAL,
             rot=Euler((0, 0, s * math.radians(24))).to_quaternion(), seg=20, aneis=8)
    # haste até a orelha
    h0 = c + V(s * 0.055, 0.025, 0.02)
    alvo = V(s * 0.18, 0.08, 1.77)
    hs = [h0]
    for k in range(1, 9):
        q = h0.lerp(alvo, k / 8)
        loc, nor = B.mais_perto(q)
        hs.append(loc + nor * 0.009)      # haste colada na lateral da cabeça
    B.tubo(f'Óculos.haste.{s}', hs, 0.005, (0.02, 0.02, 0.022), 'cabeca', B.METAL, lados=6)
B.tubo('Óculos.ponte', [OLHO[-1] + V(0.045, -0.06, 0.03), V(0, -0.29, 1.775), OLHO[1] + V(-0.045, -0.06, 0.03)], 0.006,
       (0.02, 0.02, 0.022), 'cabeca', B.METAL, lados=6)
for s in (-1, 1):
    B.evitar(OLHO[s], 0.07)

# ponto de rádio na orelha direita dele (-X) com fio enrolado descendo até a gola
eb = V(-0.17, 0.08, 1.8)
loc, nor = B.mais_perto(eb)
eb = loc + nor * 0.012
B.esfera('Ponto', eb, (0.014, 0.014, 0.012), (0.02, 0.02, 0.022), 'cabeca', B.BORRACHA, seg=12, aneis=8)
fio = []
fim = V(-0.17, 0.2, 1.47)
loc, nor = B.mais_perto(fim)
fim = loc + nor * 0.03
for i in range(80):
    t = i / 79
    c = eb.lerp(fim, t) + V(0, 0.03, 0) * math.sin(math.pi * t)
    loc, nor = B.mais_perto(c)
    c = loc + nor * 0.02
    d = (fim - eb).normalized()
    x_, y_, _ = B.base_ortonormal(d)
    a = t * 2 * math.pi * 14
    fio.append(c + (x_ * math.cos(a) + y_ * math.sin(a)) * 0.007)
B.tubo('Ponto.fio', fio, 0.0022, (0.6, 0.62, 0.65), 'pele', B.BORRACHA, lados=5)

# ======================================================================
# mãos, coturnos, rabinho
# ======================================================================
for s in (-1, 1):
    B.mao(s, CINZA, mul(CINZA, 0.95), dedos=3, largura=1.25, grossura=1.7, unhas=srgb('#4a4440'), comp_dedo=0.065, curva=0.6)
    B.tenis(s, BOTA, cor_sola=(0.02, 0.02, 0.022), cor_detalhe=mul(BOTA, 0.7), cor_cadarco=(0.08, 0.06, 0.04),
            largura=0.19, cano=0.4, cor_cano=BOTA, bico=0.015)

cauda_pts = [V(0, 0.31, 0.77), V(0, 0.4, 0.71), V(0, 0.45, 0.62), V(0, 0.465, 0.53)]
segs_c = B.segs_osso('quadril', 'cauda1', 'cauda2')
B.tubo('Rabo', [p for p, _ in B.catmull(cauda_pts, 10)], [0.03, 0.03, 0.028, 0.026, 0.024, 0.022, 0.02, 0.018, 0.015, 0.012],
       lambda co, n: mul(CINZA_ESC, 0.9 + 0.2 * noise.noise(co * 40)), B.pesos_cadeia(segs_c, 3), B.PELE, lados=10)
# tufo na ponta
for k in range(9):
    a = 2 * math.pi * k / 9
    q = cauda_pts[-1] + V(math.cos(a) * 0.006, math.sin(a) * 0.006, 0)
    B.tubo(f'Rabo.tufo.{k}', [q, q + V(math.cos(a) * 0.012, 0.01 + math.sin(a) * 0.012, -0.06)], [0.006, 0.0], (0.03, 0.028, 0.028),
           B.pesos_cadeia(segs_c, 3), B.PELE, lados=5)

B.montar()
B.animar(andar=dict(amp=26, joelho=64, braco=22, dobra=26, bob=0.045, ginga=0.04, inclina=4, giro_q=8, rola=6, abre=10),
         correr=dict(amp=40, joelho=100, braco=42, dobra=72, bob=0.075, ginga=0.03, inclina=14, rola=5, abre=22),
         parado=dict(abre=6, dobra=14, respira=1.4), pular=dict(abre=35))
B.entregar(altura=2.0)
