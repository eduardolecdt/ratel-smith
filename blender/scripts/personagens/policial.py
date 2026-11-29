"""Sargento Tonhão — buldogue policial gordão (bpy).

Uso: Blender -b -P personagens/policial.py -- [saida.blend] [pasta_render|""] [saida.glb|""]
Farda azul-marinho (casca da pele), quepe, distintivo, rádio, cinto de serviço com coldre,
cassetete e algemas, coturno. Cara de buldogue: bochechas caídas, queixo pra frente com as presas
de baixo aparecendo, máscara preta no focinho e rugas na testa.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base as B
from base import V, Vector, ss, mix, mul, lx, srgb, ruido, lado
import bmesh
from mathutils import Quaternion, Euler

B.iniciar('policial')

# --- cores ---
FAWN = srgb('#c7925a')
FAWN_ESC = srgb('#8a5a32')
BRANCO = srgb('#efe6d8')
MASCARA = srgb('#1d1714')
FARDA = srgb('#1f2d52')
FARDA_ESC = srgb('#141d38')
CALCA = srgb('#18213b')
FAIXA = srgb('#b3202c')
OURO = (1.0, 0.56, 0.10)
PRATA = (0.75, 0.76, 0.8)
PRETO_BRILHO = (0.012, 0.012, 0.014)

# --- landmarks ---
CAB_C = V(0, 0.02, 1.47)
OLHO = {s: V(s * 0.118, -0.172, 1.495) for s in (-1, 1)}
OLHO_R = 0.043
NARIZ_C = V(0, -0.318, 1.432)
CINTO_Z = 0.605
B.definir_esqueleto({
    'QUADRIL_Z': 0.50, 'PEITO_Z': 0.86, 'PESCOCO_Z': 1.24, 'TOPO_Z': 1.68,
    'OMBRO': (0.35, 0.02, 1.13), 'COTOVELO': (0.555, 0.02, 0.9), 'PULSO': (0.615, -0.05, 0.705), 'MAO_PONTA': (0.64, -0.1, 0.535),
    'QUADRIL_P': (0.165, 0.02, 0.50), 'JOELHO': (0.175, -0.03, 0.29), 'TORNOZELO': (0.18, 0.0, 0.11), 'DEDO_PE': (0.185, -0.22, 0.035),
    'ROSTO_Z': 1.44, 'ROSTO_Y': -0.2,
})

# ======================================================================
# corpo
# ======================================================================
B.metaball(0.011)
E, P = B.elip, B.par
# cabeça larga e achatada
E((0, 0.05, 1.50), (0.245, 0.215, 0.17))
E((0, 0.08, 1.42), (0.2, 0.18, 0.15))
E((0, -0.11, 1.555), (0.17, 0.08, 0.055))                 # testa saliente
P((0.095, -0.17, 1.535), (0.07, 0.04, 0.028), (0.0, 0.0, -0.35))  # sobrancelha caída
for s in (-1, 1):
    E(OLHO[s] + V(0, -0.006, 0), (0.04, 0.036, 0.034), neg=True)
P((0.165, -0.11, 1.40), (0.135, 0.13, 0.12))              # bochechas
P((0.165, -0.15, 1.30), (0.1, 0.1, 0.085))                # papada caída
E((0, -0.215, 1.425), (0.15, 0.10, 0.075))                # focinho curto e largo
E((0, -0.27, 1.43), (0.1, 0.06, 0.055))
P((0.085, -0.27, 1.36), (0.075, 0.06, 0.06))              # beiços
E((0, -0.235, 1.305), (0.135, 0.1, 0.055))                # queixo pra frente (prognata)
E((0, -0.27, 1.30), (0.09, 0.05, 0.04))
P((0.2, 0.05, 1.58), (0.06, 0.05, 0.05))                  # base da orelha
# pescoço e tronco gordão
E((0, 0.03, 1.25), (0.23, 0.21, 0.11))
E((0, 0.02, 1.07), (0.33, 0.25, 0.2))                     # peito largo
P((0.27, 0.02, 1.11), (0.14, 0.13, 0.12))                 # ombro
E((0, -0.07, 0.83), (0.375, 0.345, 0.31))                 # barrigão
E((0, -0.13, 0.74), (0.3, 0.27, 0.2))                     # pança caindo por cima do cinto
E((0, 0.05, 0.6), (0.31, 0.25, 0.16))                     # quadril
# pernas curtas e grossas
for s in (-1, 1):
    E((s * 0.165, 0.0, 0.41), (0.16, 0.165, 0.17))
    E((s * 0.178, 0.0, 0.22), (0.12, 0.12, 0.13))
    E((s * 0.18, -0.05, 0.08), (0.1, 0.14, 0.07))
# braços grossos
# braços em metaball separado: não fundem com a barriga (fica o vão entre braço e pança)
BRACOS = B.metaball_separado('Bracos')
for s in (-1, 1):
    B.cadeia_mb([lx(B.L['OMBRO'], s) + V(-s * 0.03, 0, 0.02), lx(B.L['COTOVELO'], s), lx(B.L['PULSO'], s)], [0.125, 0.1, 0.082], mb=BRACOS)

def mascara(co):
    """0..1: máscara preta do focinho/beiço"""
    d = (co - V(0, -0.27, 1.38))
    d.z *= 1.25
    j = ruido(co, 18) * 0.02
    return ss(0.18, 0.135, d.length + j) * ss(-0.06, -0.16, co.y)

def cor_pele(co, n):
    c = FAWN
    # sombreado: mais escuro em cima/atrás, mais claro na barriga
    c = mix(c, FAWN_ESC, 0.35 * ss(1.55, 1.68, co.z) + 0.2 * ss(0.0, 0.2, co.y))
    # faixa branca no meio da testa e peito branco
    if co.z > 1.42 and co.y < -0.05:
        larg = 0.025 + 0.03 * ss(1.55, 1.45, co.z)
        c = mix(c, BRANCO, ss(larg + 0.012, larg, abs(co.x) + ruido(co, 25) * 0.01))
    if co.z < 1.3 and co.y < -0.12:
        c = mix(c, BRANCO, ss(0.12, 0.06, abs(co.x)))
    c = mix(c, MASCARA, mascara(co))
    fio = noise_fio(co)
    c = tuple(x * (0.88 + 0.2 * fio) for x in c)
    if co.z < 0.28:
        c = mix(c, (0.012, 0.012, 0.014), ss(0.26, 0.22, co.z))   # canela/pé: escondidos pela calça e coturno  # o que sobra do pé fica da cor do coturno
    # rugas (sulcos mais escuros)
    c = mul(c, 1 - 0.45 * ruga(co))
    return c

def noise_fio(co):
    from mathutils import noise
    return noise.noise(Vector((co.x * 160, co.y * 160, co.z * 35))) * 0.5 + 0.5

def ruga(co):
    """0..1 onde tem sulco de ruga (testa e em cima do focinho)."""
    r = 0.0
    if co.y < -0.06 and 1.5 < co.z < 1.64:
        faixa = 0.5 + 0.5 * math.cos((co.z - 1.5 + 0.02 * math.cos(co.x * 14)) * 2 * math.pi / 0.034)
        r = max(r, ss(0.75, 1.0, faixa) * ss(0.17, 0.05, abs(co.x)))
    d = (co - V(0, -0.25, 1.47))
    if co.y < -0.18 and d.length < 0.12:
        arco = 0.5 + 0.5 * math.cos(d.length * 2 * math.pi / 0.03)
        r = max(r, ss(0.8, 1.0, arco) * ss(0.12, 0.05, d.length) * ss(0.02, 0.05, abs(co.x) + 0.02))
    return r

B.fechar_corpo(cor_pele, tris=17000, deslocar=lambda co, n: -0.006 * ruga(co))

# ======================================================================
# rosto
# ======================================================================
for s in (-1, 1):
    c = OLHO[s]
    fr = V(s * 0.14, -1, 0.02)
    B.olho(f'Olho.{s}', c, OLHO_R, fr, iris=(srgb('#8a5a2a'), srgb('#5a3415'), srgb('#2a1608')), tam_iris=33, tam_pupila=14)
    # pálpebra de cima pesada (olhar cansado/desconfiado) e de baixo caída
    B.palpebra(f'Pálpebra.{s}', c, OLHO_R, V(-s * 0.4, -0.3, 1), 0.02, mul(FAWN_ESC, 0.8), escala=1.09)
    B.palpebra(f'Pálpebra.baixo.{s}', c, OLHO_R, V(-s * 0.1, -0.2, -1), 0.03, srgb('#6a2a24'), escala=1.05)
    # orelha rosa dobrada pra trás (rose ear)
    oc = V(s * 0.215, 0.04, 1.625)
    rq = Euler((math.radians(-25), s * math.radians(-50), s * math.radians(-30))).to_quaternion()
    bm = B.bm_esfera(oc, (0.07, 0.028, 0.06), rot=rq, seg=20, aneis=12,
                     deformar=lambda v: Vector((v.x, v.y - 0.6 * v.x * v.x, v.z * (0.8 if v.z < 0 else 1.0))))
    B.finalizar(B.novo_obj(f'Orelha.{s}', bm), mul(FAWN_ESC, 0.7), 'cabeca', B.PELE)
    B.esfera(f'Orelha.dentro.{s}', oc + rq @ V(0, -0.016, 0.004), (0.048, 0.012, 0.04), srgb('#7a4a44'), 'cabeca', B.PELE, rot=rq, seg=16, aneis=8)

# nariz grande de buldogue (largo, com narinas fundas)
def forma_nariz(v):
    x, y, z = v
    return Vector((x * (1.0 + 0.25 * z), y, z * (0.85 if z < 0 else 1.0)))
bm = B.bm_esfera(NARIZ_C, (0.078, 0.05, 0.045), rot=(math.radians(-8), 0, 0), seg=40, aneis=24, deformar=forma_nariz)
NARINAS = [NARIZ_C + V(s * 0.034, -0.042, -0.008) for s in (-1, 1)]
for v in bm.verts:
    for nc in NARINAS:
        d = (v.co - nc).length
        if d < 0.025:
            v.co += (nc - v.co).normalized() * 0.012 * (1 - d / 0.025) ** 1.5 + V(0, 0.01, 0) * (1 - d / 0.025)
    rel = v.co - NARIZ_C
    if rel.y < -0.02 and rel.z < 0.0 and abs(rel.x) < 0.009:
        v.co.y += 0.005 * (1 - abs(rel.x) / 0.009)
def cor_nariz(co, n):
    d = min((co - nc).length for nc in NARINAS)
    return mix((0.003, 0.0025, 0.0025), (0.03, 0.026, 0.028), ss(0.009, 0.022, d))
B.finalizar(B.novo_obj('Nariz', bm), cor_nariz, 'cabeca', B.NARIZ)
B.evitar(NARIZ_C, 0.09)

# boca: linha do beiço (desce nos cantos, cara de bravo) + queixo de baixo por fora
boca = []
for i in range(17):
    t = i / 16
    x = -0.115 + 0.23 * t
    u = t * 2 - 1
    z = 1.345 - 0.03 * u * u
    p, _ = B.na_frente(x, z, 0.002)
    boca.append(p)
B.tubo('Boca', boca, [0.006 + 0.004 * math.sin(math.pi * i / 16) for i in range(17)], (0.006, 0.004, 0.005), 'cabeca', B.PELE, lados=8)
filtro = [B.na_frente(0, z, -0.001)[0] for z in (1.392, 1.372, 1.352, 1.34)]
B.tubo('Filtro', filtro, [0.003, 0.003, 0.0035, 0.0035], (0.006, 0.004, 0.005), 'cabeca', B.PELE, lados=6)
# presas de baixo saindo por cima do beiço (prognata)
for s in (-1, 1):
    raiz, nr = B.na_frente(s * 0.068, 1.318, -0.004)
    pts = [raiz, raiz + V(s * 0.003, -0.008, 0.024), raiz + V(s * 0.006, -0.006, 0.046)]
    B.tubo(f'Presa.{s}', pts, [0.014, 0.009, 0.0], srgb('#e8dcc0'), 'cabeca', B.BRILHO, lados=8)
    # dentinhos de baixo entre as presas
B.evitar(V(0, -0.27, 1.33), 0.08)

# ======================================================================
# farda (casca da pele)
# ======================================================================
def u_osso(co, nome_pre):
    n, u, d = B.qual_osso(co)
    return n.startswith(nome_pre), n, u

MANGA_U = 0.6
def braco_nu(co, n):
    """pele do braço abaixo da manga (antebraço, cotovelo, mão)."""
    return B.no_braco(co, n, MANGA_U)

def gola_z(co):
    return 1.235 - 0.04 * ss(0.0, -0.2, co.y)  # gola mais baixa na frente

def na_camisa(co, n):
    if co.z < CINTO_Z - 0.02:
        return False
    if co.z > gola_z(co) and (abs(co.x) < 0.25 or co.z > 1.34):
        return False                  # gola só no pescoço: o topo do ombro/braço fica coberto
    nome, u, d = B.qual_osso(co)
    if nome.startswith('cabeca'):
        return False
    return not braco_nu(co, n)

def na_calca(co, n):
    if braco_nu(co, n):
        return False
    nome, u, d = B.qual_osso(co)
    if nome.startswith(('coxa', 'canela')):
        return co.z < CINTO_Z + 0.02
    if nome.startswith('pe.'):
        return co.z > 0.06           # barra entra no coturno: sem canela aparecendo atrás
    return nome == 'quadril' and co.z < CINTO_Z + 0.02

def rugas_camisa(co, n):
    # repuxado nos botões (barriga) e dobras na manga
    r = 0.003 * math.sin(co.z * 70 + co.x * 20) * ss(0.25, 0.0, abs(co.x)) * ss(0.6, 0.75, co.z)
    return r + 0.004 * max(0.0, math.sin(co.x * 40 + co.z * 25)) * ss(0.25, 0.35, abs(co.x)) * ss(0.95, 1.1, co.z)

def cor_camisa(co, n):
    k = 0.8 + 0.2 * max(0, n.z) + 0.1 * ruido(co, 30)
    c = mul(FARDA, k)
    if co.y < -0.1 and abs(co.x) < 0.018 and co.z < 1.2:
        c = mul(FARDA_ESC, k)  # vista dos botões
    return c

def cor_calca(co, n):
    k = 0.8 + 0.2 * max(0, n.z) + 0.1 * ruido(co, 30)
    c = mul(CALCA, k)
    # faixa vermelha lateral
    if abs(co.x) > 0.1 and co.z < CINTO_Z - 0.03:
        nome, u, d = B.qual_osso(co)
        if nome.startswith(('coxa', 'canela')):
            a, b = B.osso(nome)
            fora = Vector((1 if co.x > 0 else -1, 0, 0))
            rad = co - (a + (b - a) * u)
            rad.z = 0
            if rad.length > 0:
                c = mix(c, FAIXA, ss(0.9, 0.95, rad.normalized().dot(fora)))
    return c

B.casca('Camisa', na_camisa, 0.012, cor_camisa, esp=0.008, rugas=rugas_camisa, suavizar=8)
B.casca('Calça', na_calca, 0.01, cor_calca, esp=0.008, rugas=lambda co, n: 0.004 * max(0.0, math.sin(co.z * 55)) * ss(0.2, 0.45, co.z), suavizar=8)

# barra das mangas (dobra)
for s in (-1, 1):
    S = lado(s)
    a, b = B.osso(f'braco.{S}')
    c = a.lerp(b, MANGA_U - 0.055)
    anel = B.anel_corpo(c, (b - a), 0.022, n=48)
    arco = anel + [anel[0]]
    B.tubo(f'Manga.barra.{S}', arco, 0.017, mul(FARDA, 0.85), 'pele', B.TECIDO, lados=8, tampa=False)
    # sem dragona: a papada do buldogue cobre o ombro e ela ficava flutuando

# gola da camisa (aba virada em volta do pescoço)
gola = B.anel_corpo((0, 0.03, 1.215), (0, 0, 1), 0.03, n=64)
gola = [p - V(0, 0, 0.04 * max(0, -(p.y - 0.03)) / 0.25) for p in gola]
B.tubo('Gola', gola + [gola[0]], 0.016, mul(FARDA, 0.9), 'pele', B.TECIDO, lados=8, tampa=False,
       perfil=lambda a: 1.0 + 0.5 * max(0, math.cos(a)))
# botões (esticados na barriga)
for i, z in enumerate([1.14, 1.04, 0.95, 0.86, 0.77, 0.69]):
    p, n = B.na_frente(0, z, 0.026)
    B.esfera(f'Botão.{i}', p, (0.011, 0.011, 0.005), PRATA, 'pele', B.METAL, rot=n.to_track_quat('Z', 'Y'), seg=12, aneis=6)
# bolsos do peito com lapela
for s in (-1, 1):
    S = lado(s)
    p, n = B.na_frente(s * 0.14, 1.04, 0.024)
    rq = n.to_track_quat('Z', 'Y')
    B.caixa(f'Bolso.{S}', p, (0.1, 0.11, 0.012), mul(FARDA, 1.05), 'pele', B.TECIDO, rq=rq, bisel=0.004)
    pa, na = B.na_frente(s * 0.14, 1.09, 0.036)
    B.caixa(f'Bolso.aba.{S}', pa, (0.106, 0.04, 0.01), mul(FARDA_ESC, 1.1), 'pele', B.TECIDO, rq=na.to_track_quat('Z', 'Y'), bisel=0.004)
    pb_, _ = B.na_frente(s * 0.14, 1.078, 0.044)
    B.esfera(f'Bolso.botão.{S}', pb_, (0.007, 0.007, 0.004), PRATA, 'pele', B.METAL, rot=na.to_track_quat('Z', 'Y'), seg=10, aneis=6)

# distintivo (escudo dourado em cima do bolso esquerdo dele = +X)
p, n = B.na_frente(0.14, 1.15, 0.03)
rq = n.to_track_quat('Z', 'Y')
bm = bmesh.new()
pts = []
for k in range(10):
    a = math.radians(90 + k * 36)
    r = 0.045 if k % 2 == 0 else 0.022
    pts.append(V(math.cos(a) * r, math.sin(a) * r, 0))
centro = bm.verts.new(V(0, 0, 0.004))
anel = [bm.verts.new(q) for q in pts]
for k in range(10):
    bm.faces.new((centro, anel[k], anel[(k + 1) % 10]))
ret = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces))
bmesh.ops.translate(bm, verts=[v for v in ret['geom'] if isinstance(v, bmesh.types.BMVert)], vec=V(0, 0, -0.006))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bmesh.ops.transform(bm, matrix=B.Matrix.Translation(p) @ rq.to_matrix().to_4x4(), verts=bm.verts)
B.finalizar(B.novo_obj('Distintivo', bm), OURO, 'pele', B.METAL, suave=False)
B.esfera('Distintivo.miolo', p + n * 0.005, (0.016, 0.016, 0.004), mix(OURO, (0.5, 0.25, 0.03), 0.4), 'pele', B.METAL,
         rot=rq, seg=16, aneis=6)
# plaqueta de nome (prata) no peito direito
p, n = B.na_frente(-0.14, 1.145, 0.03)
B.caixa('Plaqueta', p, (0.08, 0.02, 0.006), PRATA, 'pele', B.METAL, rq=n.to_track_quat('Z', 'Y'), bisel=0.002)

# rádio no peito direito, preso na alça
p, n = B.na_frente(-0.2, 1.16, 0.06)
rq = n.to_track_quat('Z', 'Y')
B.caixa('Rádio', p, (0.055, 0.085, 0.035), (0.02, 0.02, 0.022), 'pele', B.BORRACHA, rq=rq, bisel=0.008, seg=3)
for k in range(3):
    B.caixa(f'Rádio.grade.{k}', p + n * 0.018 + V(0, 0, -0.01 + k * 0.012), (0.035, 0.004, 0.003), (0.06, 0.06, 0.065), 'pele', B.METAL, rq=rq)
B.tubo('Rádio.antena', [p + V(0.012, 0, 0.04), p + V(0.014, 0.005, 0.13)], [0.006, 0.004], (0.015, 0.015, 0.017), 'pele', B.BORRACHA, lados=8)
B.esfera('Rádio.luz', p + n * 0.019 + V(0.015, 0, 0.03), (0.005,) * 3, (0.7, 0.02, 0.02), 'pele', B.BRILHO, seg=8, aneis=4)
B.tubo('Rádio.fio', [p + V(0, 0.01, -0.04), p + V(0.03, 0.04, -0.08), p + V(0.06, 0.06, -0.06)], 0.004, (0.02, 0.02, 0.022), 'pele', B.BORRACHA, lados=6)

# ======================================================================
# cinto de serviço
# ======================================================================
B.cinto(CINTO_Z, 0.07, PRETO_BRILHO, folga=0.03, costura=(0.12, 0.12, 0.13))
fc, fn = B.no_anel((0, 0.02, CINTO_Z), 0, 0.05)
B.caixa('Fivela', fc, (0.085, 0.012, 0.06), OURO, 'pele', B.METAL, rq=fn.to_track_quat('Y', 'Z'), bisel=0.006)
B.caixa('Fivela.miolo', fc + fn * 0.007, (0.06, 0.006, 0.036), mix(OURO, (0.4, 0.2, 0.03), 0.4), 'pele', B.METAL, rq=fn.to_track_quat('Y', 'Z'), bisel=0.003)
# coldre na direita dele (-X) com a coronha aparecendo
c, d = B.no_anel((0, 0.02, CINTO_Z - 0.04), -112, 0.06)
rq = Quaternion((0, 0, 1), math.radians(-112))
B.caixa('Coldre', c + V(0, 0, -0.04), (0.09, 0.045, 0.17), PRETO_BRILHO, 'pele', B.COURO, rq=rq, bisel=0.015, seg=3, suave=True)
B.caixa('Coldre.aba', c + V(0, 0, 0.04) + d * 0.025, (0.09, 0.012, 0.05), mul(PRETO_BRILHO, 2), 'pele', B.COURO, rq=rq, bisel=0.006)
B.caixa('Coronha', c + V(0, 0.03, 0.075), (0.04, 0.035, 0.07), (0.03, 0.03, 0.033), 'pele', B.BORRACHA, rq=Quaternion((0, 0, 1), math.radians(-112)) @ Quaternion((1, 0, 0), math.radians(-15)), bisel=0.008)
# cassetete do lado esquerdo (+X), pendurado na argola
c, d = B.no_anel((0, 0.02, CINTO_Z), 118, 0.06)
B.tubo('Argola', [c + V(0, -0.025 * math.cos(a), 0.025 * math.sin(a)) for a in [math.radians(v) for v in range(0, 361, 30)]], 0.005, PRATA, 'pele', B.METAL, lados=6, tampa=False)
B.cilindro('Cassetete', c + V(0.015, 0.01, -0.12), (0.08, 0.06, 1), 0.017, 0.42, (0.012, 0.012, 0.014), 'pele', B.BORRACHA, seg=12, bisel=0.006)
B.cilindro('Cassetete.punho', c + V(0.03, 0.03, 0.07), (0.6, 0.8, 0.1), 0.019, 0.13, (0.012, 0.012, 0.014), 'pele', B.BORRACHA, seg=12, bisel=0.005)
# algemas nas costas
c, d = B.no_anel((0, 0.02, CINTO_Z - 0.02), 180, 0.05)
for k, dx in enumerate((-0.04, 0.04)):
    aro = [c + V(dx + 0.032 * math.cos(a), 0.004 * math.sin(a), -0.03 + 0.032 * math.sin(a)) for a in [math.radians(v) for v in range(0, 361, 20)]]
    B.tubo(f'Algema.{k}', aro, 0.0055, PRATA, 'pele', B.METAL, lados=8, tampa=False)
B.tubo('Algema.corrente', [c + V(-0.01, 0, -0.0), c + V(0.01, 0, -0.0)], 0.004, PRATA, 'pele', B.METAL, lados=6)
# porta-carregador e bolsinha
for k, ang in enumerate((40, -40, 130)):
    c, d = B.no_anel((0, 0.02, CINTO_Z - 0.01), ang, 0.055)
    rq = Quaternion((0, 0, 1), math.radians(ang))
    B.caixa(f'Porta.{k}', c, (0.075, 0.04, 0.09), PRETO_BRILHO, 'pele', B.COURO, rq=rq, bisel=0.01, seg=3, suave=True)
    B.esfera(f'Porta.botão.{k}', c + d * 0.022 + V(0, 0, 0.025), (0.008, 0.004, 0.008), PRATA, 'pele', B.METAL, rot=d.to_track_quat('Y', 'Z'), seg=10, aneis=6)

# ======================================================================
# quepe
# ======================================================================
topo, _, _, _ = B.raio_superficie((0, 0.03, 2.5), (0, 0, -1), 2.0)
zq = topo.z - 0.06
inc = Euler((math.radians(-8), 0, 0)).to_quaternion()
ceq = V(0, 0.04, zq)
eixo = inc @ V(0, 0, 1)
B.cilindro('Quepe.faixa', ceq + eixo * 0.03, eixo, 0.205, 0.06, PRETO_BRILHO, 'cabeca', B.COURO, seg=48, bisel=0.006, suave=True)
B.cilindro('Quepe.faixa.ouro', ceq + eixo * 0.03, eixo, 0.208, 0.012, OURO, 'cabeca', B.METAL, seg=48)
bm = B.cilindro_bm(ceq + eixo * 0.1, eixo, 0.21, 0.08, seg=48, raio2=0.25)
for v in bm.verts:
    r = v.co - ceq
    if (r.dot(eixo)) > 0.12:
        v.co += eixo * (-0.012) * (1 - min(1, (r - eixo * r.dot(eixo)).length / 0.25) ** 2)  # topo afundado
ob = B.novo_obj('Quepe.copa', bm)
bv = ob.modifiers.new('B', 'BEVEL'); bv.width, bv.segments = 0.02, 4
B.finalizar(ob, lambda co, n: mul(FARDA, 0.9 + 0.1 * ruido(co, 20)), 'cabeca', B.TECIDO)
# aba (viseira) preta brilhante
ab = B.bm_esfera(ceq + inc @ V(0, -0.19, 0.008), (0.17, 0.11, 0.012), rot=inc @ Euler((math.radians(18), 0, 0)).to_quaternion(), seg=32, aneis=12)
B.finalizar(B.novo_obj('Quepe.aba', ab), PRETO_BRILHO, 'cabeca', B.BRILHO)
# brasão na frente
pb_ = ceq + inc @ V(0, -0.215, 0.085)
B.esfera('Quepe.brasão', pb_, (0.03, 0.006, 0.036), OURO, 'cabeca', B.METAL, rot=inc, seg=16, aneis=8)
B.esfera('Quepe.brasão.miolo', pb_ + inc @ V(0, -0.005, 0), (0.016, 0.004, 0.02), FAIXA, 'cabeca', B.BRILHO, rot=inc, seg=12, aneis=6)
# cordão dourado em cima da aba
cord = [ceq + inc @ V(0.2 * math.sin(a), -0.2 * math.cos(a), 0.065) for a in [math.radians(v) for v in range(-70, 71, 10)]]
B.tubo('Quepe.cordão', cord, 0.005, OURO, 'cabeca', B.METAL, lados=6)
QUEPE_Z = zq

# ======================================================================
# mãos e coturnos
# ======================================================================
for s in (-1, 1):
    B.mao(s, FAWN, FAWN, largura=1.2, grossura=1.45, unhas=(0.04, 0.035, 0.03), comp_dedo=0.062)
    B.tenis(s, PRETO_BRILHO, cor_sola=(0.02, 0.02, 0.022), cor_detalhe=PRETO_BRILHO, cor_cadarco=(0.03, 0.03, 0.03),
            largura=0.15, cano=0.0, cor_cano=PRETO_BRILHO, bico=0.01)  # sem cano: a calça cobre (o cano furava a barra)

# ======================================================================
# pelo curto (só o que fica de fora: cabeça, pescoço, antebraço)
# ======================================================================
def cobertura(co, n, reg):
    if co.z > QUEPE_Z - 0.005:
        return 0.0
    if mascara(co) > 0.5 or co.z < 0.15 or (reg in ('cabeca', 'tronco') and co.z < 1.32):
        # sem pelo no pescoço (virava pontinhos escuros em cima da gola)
        return 0.0
    if reg == 'cabeca' and co.y < -0.2 and co.z < 1.37:
        return 0.0
    return 1.0

B.pelo(9000, {'cabeca': 0.015, 'braco': 0.014, 'tronco': 0.014, 'perna': 0.012}, nariz=NARIZ_C, cobertura=cobertura,
       densidade={'cabeca': 1.5, 'braco': 0.7}, levantar=(2, 6),
       cor=lambda co, n: mul(cor_pele(co, n), 1.3 / max(0.3, 1 - 0.45 * ruga(co))))

B.montar()
B.animar(andar=dict(amp=26, joelho=62, braco=24, dobra=22, bob=0.05, ginga=0.05, inclina=-2, giro_q=7, rola=9, abre=8),
         correr=dict(amp=38, joelho=95, braco=44, dobra=70, bob=0.08, ginga=0.04, inclina=10, rola=7, abre=12),
         parado=dict(abre=6, dobra=10, respira=1.6))
B.entregar(altura=1.72)
