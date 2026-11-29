import * as THREE from 'three'
import { texturaLetreiro, texturaGrade } from '../fases/texturasNeon'
import { uvMundo } from './kit'

// Peças de parede e de prédio. A parede é o plano z = 0; a peça sai pra +z.

// Caixas instanciadas num InstancedMesh só: lista de [x, y, z, largura, altura, fundo]
function caixasInstanciadas(pai, material, lista) {
  if (!lista.length) return null
  const malha = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, lista.length)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  lista.forEach(([x, y, z, w, h, d], i) => malha.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, d))))
  malha.castShadow = true
  malha.receiveShadow = true
  malha.computeBoundingSphere()
  pai.add(malha)
  return malha
}

// Trechos de [a, b] que sobram depois de tirar os intervalos de "cortes"
function trechos(a, b, cortes) {
  const saida = []
  let inicio = a
  for (const [ca, cb] of [...cortes].sort((p, q) => p[0] - q[0])) {
    if (ca > inicio) saida.push([inicio, Math.min(ca, b)])
    inicio = Math.max(inicio, cb)
  }
  if (inicio < b) saida.push([inicio, b])
  return saida
}

// Repete a textura de um plano: multiplica as UVs (su × sv repetições)
function uvEscala(malha, su, sv) {
  const uv = malha.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv)
  uv.needsUpdate = true
  return malha
}

// Chapa de piso gradeada (malha quadrada de 12,5 cm por repetição de 25 cm)
function texturaGradePiso() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')
  ctx.strokeStyle = '#6a3a22'
  ctx.lineWidth = 6
  ctx.strokeRect(0, 0, 64, 64)
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(32, 0)
  ctx.lineTo(32, 64)
  ctx.moveTo(0, 32)
  ctx.lineTo(64, 32)
  ctx.stroke()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

function materiaisGrade(k) {
  k.extras.fachada_gradePiso ??= () => new THREE.MeshStandardMaterial({ map: texturaGradePiso(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7, metalness: 0.4 })
  k.extras.fachada_gradeGuarda ??= () => new THREE.MeshStandardMaterial({ map: texturaGrade(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7, metalness: 0.4 })
  return { piso: k.m('fachada_gradePiso'), guarda: k.m('fachada_gradeGuarda') }
}

// Escada de mão de incêndio, paralela à parede: trilhos em x = xe ± 0,2, no plano z = zl
function escadaDeMao(b, xe, zl, base, topo, piso) {
  for (const x of [xe - 0.2, xe + 0.2]) b(x, base, zl, x, topo, zl, 0.04)
  for (let y = base + 0.2; y < piso - 0.05; y += 0.3) b(xe - 0.2, y, zl, xe + 0.2, y, zl, 0.03)
}

// Lance de escada de incêndio: sobe de (xa, y) até (xb, y + subida), faixa z de za a zb.
// Longarinas, degraus chatos (~20 cm de espelho) e corrimão do lado de fora (zb).
function lanceEscada(b, degraus, xa, xb, y, subida, za, zb) {
  const corrida = xa - xb
  const passos = Math.max(2, Math.round(subida / 0.2))
  for (const z of [za, zb]) b(xa, y, z, xb, y + subida, z, 0.05)
  for (let i = 1; i < passos; i++) {
    const t = i / passos
    degraus.push([xa - corrida * t, y + subida * t, (za + zb) / 2, corrida / passos + 0.02, 0.025, zb - za - 0.03])
  }
  const zc = zb + 0.04
  b(xa, y, zc, xa, y + 0.95, zc, 0.03)
  b(xb, y + subida, zc, xb, y + subida + 0.95, zc, 0.03)
  b(xa, y + 0.95, zc, xb, y + subida + 0.95, zc, 0.04)
}

// Moldura do vão no piso do patamar: [x0, x1, z0, z1]
function molduraVao(b, y, [fa, fb, fz0, fz1]) {
  b(fa, y, fz0, fb, y, fz0, 0.05)
  b(fa, y, fz1, fb, y, fz1, 0.05)
  b(fa, y, fz0, fa, y, fz1, 0.05)
  b(fb, y, fz0, fb, y, fz1, 0.05)
}

// Ar-condicionado de janela: caixa de metal, grade de aletas e duas mãos-francesas
export const arCondicionado = {
  id: 'arCondicionado',
  nome: 'Ar-condicionado',
  categoria: 'Fachada',
  opcoes: {},
  criar(k) {
    const g = k.grupo()
    const corpo = k.caixa(g, 0.8, 0.5, 0.55, k.m('plasticoAc'), 0, 0, 0.28)
    corpo.rotation.y = (k.rand() - 0.5) * 0.1
    // grade presa na caixa (gira junto): fundo escuro + aletas
    k.caixa(corpo, 0.66, 0.38, 0.02, k.m('escuro'), 0, 0.02, 0.27, { sombra: false })
    for (let y = -0.14; y < 0.2; y += 0.048) k.caixa(corpo, 0.64, 0.014, 0.03, k.m('plasticoAc'), 0, y, 0.285, { sombra: false })
    const b = k.barras(g)
    for (const x of [-0.3, 0.3]) {
      b(x, -0.27, 0, x, -0.27, 0.5, 0.035)
      b(x, -0.62, 0, x, -0.28, 0.44, 0.03)
    }
    b.fim()
    return g
  }
}

// Janela com peitoril e verga; acesa: null = sorteia
export const janela = {
  id: 'janela',
  nome: 'Janela',
  categoria: 'Fachada',
  opcoes: { acesa: null, chanceAcesa: 0.45, arCondicionado: null, chanceAr: 0.2 },
  variantes: [
    { nome: 'Janela apagada', opcoes: { acesa: false, arCondicionado: false } },
    { nome: 'Janela com ar', opcoes: { acesa: true, arCondicionado: true } }
  ],
  criar(k, o) {
    const g = k.grupo()
    const acesa = o.acesa ?? k.rand() < o.chanceAcesa
    // Só o caixilho da textura (ela traz tijolos e um peitoril pintados em volta):
    // o vidro preenche o vão entre o peitoril e a verga
    const vidro = k.plano(g, 1.12, 1.16, k.m(acesa ? 'janelaAcesa' : 'janelaApagada'), 0, -0.005, 0.02)
    const uv = vidro.geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.11 + uv.getX(i) * 0.78, 0.15 + uv.getY(i) * 0.75)
    k.caixa(g, 1.45, 0.14, 0.32, k.m('concreto'), 0, -0.66, 0.12, { sombra: false }) // peitoril
    k.caixa(g, 1.4, 0.16, 0.14, k.m('concreto'), 0, 0.66, 0.05, { sombra: false }) // verga
    if (o.arCondicionado ?? k.rand() < o.chanceAr) k.usar(arCondicionado, {}, g, { x: 0.15, y: -1 })
    return g
  }
}

// Cano com curvas preso na parede (pontos [x,y,z] no espaço do componente)
export const cano = {
  id: 'cano',
  nome: 'Cano com curvas',
  categoria: 'Fachada',
  opcoes: {
    raio: 0.08,
    pontos: [
      [0, 6, 0.12],
      [0, 4.2, 0.12],
      [0, 3.6, 0.17],
      [-0.6, 3.3, 0.17],
      [-1.6, 3.3, 0.17],
      [-2.1, 2.9, 0.17],
      [-2.1, 0.4, 0.17],
      [-2.1, 0.05, 0.42]
    ]
  },
  criar(k, o) {
    const g = k.grupo()
    const r = o.raio
    // nada abaixo do chão: a boca de saída fica acima do piso
    const pontos = o.pontos.map(([x, y, z]) => new THREE.Vector3(x, Math.max(y, r + 0.04), z))
    const curva = new THREE.CatmullRomCurve3(pontos, false, 'catmullrom', 0.05)
    k.tubo(g, curva, r, k.m('metal'), 64, 8)
    // abraçadeiras: da parede (z = 0) até passar o cano, viradas no sentido do cano
    for (let i = 1; i < pontos.length - 1; i++) {
      const p = pontos[i]
      const dir = pontos[i + 1].clone().sub(pontos[i - 1])
      const fundo = p.z + r * 1.2
      k.caixa(g, r * 3.4, 0.08, fundo, k.m('ferrugem'), p.x, p.y, fundo / 2, { sombra: false }).rotation.z = Math.atan2(-dir.x, dir.y)
    }
    // pontas: boca com anel na saída e fundo escuro nas duas (o tubo é oco e de uma face só)
    const n = pontos.length
    const saida = pontos[n - 1].clone().sub(pontos[n - 2]).normalize()
    const anel = k.malha(g, new THREE.CylinderGeometry(r * 1.18, r * 1.18, 0.07, 10, 1, true), k.m('ferrugem'), 0, 0, 0, { sombra: false })
    anel.position.copy(pontos[n - 1]).addScaledVector(saida, -0.03)
    anel.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), saida)
    const entrada = pontos[0].clone().sub(pontos[1]).normalize()
    for (const [p, d] of [[pontos[n - 1], saida], [pontos[0], entrada]]) {
      const fundo = k.malha(g, new THREE.CircleGeometry(r * 0.98, 10), k.m('escuro'), 0, 0, 0, { sombra: false })
      fundo.position.copy(p).addScaledVector(d, -0.02)
      fundo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d)
    }
    return g
  }
}

// Cano reto de descida, a 2 cm da parede, com abraçadeira a cada 2 m
export const canoReto = {
  id: 'canoReto',
  nome: 'Cano reto',
  categoria: 'Fachada',
  opcoes: { altura: 8 },
  criar(k, o) {
    const g = k.grupo()
    const z = 0.1
    k.cilindro(g, 0.08, 0.08, o.altura, k.m('metal'), 0, o.altura / 2, z, 8)
    for (let y = 1.2; y < o.altura - 0.3; y += 2) k.caixa(g, 0.27, 0.08, z + 0.1, k.m('ferrugem'), 0, y, (z + 0.1) / 2, { sombra: false })
    return g
  }
}

// Escada de incêndio de barras: patamares de grade, corrimão, mãos-francesas e escada entre andares
export const escadaIncendio = {
  id: 'escadaIncendio',
  nome: 'Escada de incêndio',
  categoria: 'Fachada',
  opcoes: { largura: 2.4, andares: [4.1, 6.9, 9.7], escadaDeMao: true },
  criar(k, o) {
    const g = k.grupo()
    const b = k.barras(g)
    const degraus = []
    const x0 = -o.largura / 2
    const x1 = o.largura / 2
    const d = 1.15
    const z0 = 0
    const z1 = d
    // lances paralelos: sobem do lado x1 (embaixo) pro lado x0 (em cima), na faixa z 0,3–0,8
    const xa = x1 - 0.15
    const xb = x0 + 0.15
    const za = 0.3
    const zb = 0.8
    const xe = x0 + 0.4 // escada de mão do primeiro patamar
    o.andares.forEach((y, n) => {
      // vãos no piso: por onde chega o lance de baixo (cabeça livre) ou desce a escada de mão
      const furos = []
      if (n > 0) furos.push([xb, xb + (xa - xb) * 0.7, za - 0.05, zb + 0.05])
      else if (o.escadaDeMao) furos.push([xe - 0.25, xe + 0.25, z1 - 0.38, z1 - 0.05])
      b(x0, y, z1, x1, y, z1, 0.07)
      b(x0, y, z0, x0, y, z1, 0.07)
      b(x1, y, z0, x1, y, z1, 0.07)
      b(x0, y, z0 + 0.03, x1, y, z0 + 0.03, 0.05) // cantoneira presa na parede
      for (let x = x0 + 0.1; x < x1; x += 0.11) {
        const cortes = furos.filter(([fa, fb]) => x > fa && x < fb).map(([, , fz0, fz1]) => [fz0, fz1])
        for (const [ta, tb] of trechos(z0, z1, cortes)) b(x, y, ta, x, y, tb, 0.035) // grade do piso
      }
      for (const furo of furos) molduraVao(b, y, furo)
      for (let x = x0; x <= x1 + 0.01; x += 0.15) b(x, y, z1, x, y + 1, z1, 0.03) // balaústres
      for (let z = z0 + 0.15; z < z1; z += 0.15) {
        b(x0, y, z, x0, y + 1, z, 0.03)
        b(x1, y, z, x1, y + 1, z, 0.03)
      }
      b(x0, y + 1, z1, x1, y + 1, z1, 0.06) // corrimão
      b(x0, y + 1, z0, x0, y + 1, z1, 0.06)
      b(x1, y + 1, z0, x1, y + 1, z1, 0.06)
      for (const x of [x0 + 0.25, x1 - 0.25]) b(x, y - 0.9, z0, x, y, z1 - 0.1, 0.06) // mão-francesa

      const proximo = o.andares[n + 1]
      if (proximo !== undefined) lanceEscada(b, degraus, xa, xb, y, proximo - y, za, zb)
      if (n === 0 && o.escadaDeMao) escadaDeMao(b, xe, z1 - 0.2, 2.1, y + 1, y)
    })
    b.fim()
    caixasInstanciadas(g, k.m('ferrugemLisa'), degraus)
    return g
  }
}

// Escada de incêndio de chapa gradeada (a do beco da tela inicial)
export const escadaIncendioGrade = {
  id: 'escadaIncendioGrade',
  nome: 'Escada de incêndio (grade)',
  categoria: 'Fachada',
  // primeiro/passo: altura do 1º patamar e entre patamares (2,6 = andar do predioBeco, ~60 cm abaixo do peitoril)
  opcoes: { largura: 4, topo: 14, primeiro: 2.6, passo: 2.6, escadaDeMao: true },
  criar(k, o) {
    const g = k.grupo()
    const { piso, guarda } = materiaisGrade(k)
    const b = k.barras(g)
    const degraus = []
    const L = o.largura
    const P = 1.1 // fundo do patamar
    const corrida = Math.min(2.2, L - 0.6)
    const xb = -L / 2 + 0.2 // topo do lance
    const xa = xb + corrida // pé do lance
    const za = 0.3
    const zb = 0.8
    const xe = L / 2 - 0.45 // escada de mão do primeiro patamar
    const andares = []
    for (let y = o.primeiro; y < o.topo - 1.5; y += o.passo) andares.push(y)
    andares.forEach((y, n) => {
      const furo = n > 0 ? [xb, xb + corrida * 0.7, za - 0.05, zb + 0.05] : o.escadaDeMao ? [xe - 0.25, xe + 0.25, P - 0.38, P - 0.05] : null
      // chapa do piso em pedaços em volta do vão
      const pedacos = furo
        ? [[-L / 2, furo[0], 0, P], [furo[1], L / 2, 0, P], [furo[0], furo[1], 0, furo[2]], [furo[0], furo[1], furo[3], P]]
        : [[-L / 2, L / 2, 0, P]]
      for (const [pa, pb, pz0, pz1] of pedacos) {
        const w = pb - pa
        const dd = pz1 - pz0
        if (w < 0.01 || dd < 0.01) continue
        const chapa = uvEscala(k.plano(g, w, dd, piso, (pa + pb) / 2, y, (pz0 + pz1) / 2), w / 0.25, dd / 0.25)
        chapa.rotation.x = -Math.PI / 2
        chapa.castShadow = true
      }
      if (furo) molduraVao(b, y, furo)
      // guarda-corpo na frente e nos lados
      uvEscala(k.plano(g, L, 0.9, guarda, 0, y + 0.45, P), L, 1)
      for (const s of [-1, 1]) uvEscala(k.plano(g, P, 0.9, guarda, (s * L) / 2, y + 0.45, P / 2), P, 1).rotation.y = Math.PI / 2
      // estrutura: quadro do piso, corrimão e mãos-francesas
      b(-L / 2, y, P, L / 2, y, P, 0.06)
      b(-L / 2, y, 0.03, L / 2, y, 0.03, 0.05)
      b(-L / 2, y + 0.9, P, L / 2, y + 0.9, P, 0.06)
      for (const s of [-1, 1]) {
        b((s * L) / 2, y, 0, (s * L) / 2, y, P, 0.06)
        b((s * L) / 2, y + 0.9, 0, (s * L) / 2, y + 0.9, P, 0.05)
        b(s * (L / 2 - 0.3), y - 0.8, 0, s * (L / 2 - 0.3), y, P - 0.1, 0.05)
      }
      const proximo = andares[n + 1]
      if (proximo !== undefined) lanceEscada(b, degraus, xa, xb, y, proximo - y, za, zb)
      if (n === 0 && o.escadaDeMao) escadaDeMao(b, xe, P - 0.2, Math.max(0.9, y - 1.9), y + 0.9, y)
    })
    b.fim()
    caixasInstanciadas(g, k.m('ferrugemLisa'), degraus)
    return g
  }
}

// Grafite da Magnific colado na parede (altura alvo; largura limitada).
// largura: tamanho exato largura × altura (estica a imagem, ignora a proporção e o limite)
export const grafite = {
  id: 'grafite',
  nome: 'Grafite',
  categoria: 'Fachada',
  opcoes: { nome: 'grafiteRua', altura: 1.5, larguraMax: 2.7, largura: null },
  variantes: [
    { nome: 'Grafite tags', opcoes: { nome: 'grafiteTags' } },
    { nome: 'Grafite doodles', opcoes: { nome: 'grafiteDoodles' } },
    { nome: 'Grafite rosto', opcoes: { nome: 'grafiteRosto' } }
  ],
  criar(k, o) {
    const g = k.grupo()
    const mat = k.grafite(o.nome)
    if (!mat) return g
    const img = mat.map.image
    const proporcao = img?.width ? img.width / img.height : 2
    let h = o.altura
    let w = o.largura ?? h * proporcao
    if (!o.largura && w > o.larguraMax) {
      w = o.larguraMax
      h = w / proporcao
    }
    k.plano(g, w, h, mat, 0, 0, 0.015)
    return g
  }
}

// Letreiro neon do beco (texto em canvas). Vertical: sai da parede de perfil, com verso.
export const letreiroNeon = {
  id: 'letreiroNeon',
  nome: 'Letreiro neon',
  categoria: 'Fachada',
  opcoes: { texto: 'OPEN', cor: 0x4cc9f0, vertical: false, pisca: false },
  variantes: [
    { nome: 'Letreiro vertical', opcoes: { texto: 'HOTEL', cor: 0x37ff9b, vertical: true } },
    { nome: 'Letreiro piscando', opcoes: { texto: '24H', cor: 0xff8a2b, pisca: true } }
  ],
  criar(k, o) {
    const g = k.grupo()
    const { textura, proporcao } = texturaLetreiro(o.texto, o.cor, o.vertical)
    const h = o.vertical ? 3 : 0.9
    const w = Math.min(h * proporcao, 2.6)
    const material = new THREE.MeshBasicMaterial({ map: textura })
    const placa = k.plano(g, w, w / proporcao, material)
    const alto = w / proporcao
    if (o.vertical) {
      // placa de perfil: caixa fina com uma face de cada lado e dois braços até a parede
      const zc = w / 2 + 0.15
      placa.position.set(-0.021, 0, zc)
      placa.rotation.y = -Math.PI / 2
      const verso = k.plano(g, w, alto, material, 0.021, 0, zc)
      verso.rotation.y = Math.PI / 2
      k.caixa(g, 0.04, alto + 0.04, w + 0.04, k.m('metal'), 0, 0, zc, { sombra: false })
      const b = k.barras(g)
      for (const y of [alto / 2 - 0.3, -alto / 2 + 0.3]) b(0, y, 0, 0, y, 0.17, 0.05)
      b.fim()
    } else {
      // caixa de fundo presa na parede, letreiro na frente dela
      k.caixa(g, w + 0.08, alto + 0.08, 0.12, k.m('metal'), 0, 0, 0.09, { sombra: false })
      placa.position.z = 0.152
    }
    if (o.pisca) k.animar(g, (t) => material.color.setScalar(Math.sin(t * 23) > 0.6 && Math.sin(t * 1.7) > 0.3 ? 0.25 : 1))
    return g
  }
}

// Logo da loja (imagem da Magnific) ou, sem a imagem, letreiro de tubo neon. Base em y = 0.
export const letreiroLoja = {
  id: 'letreiroLoja',
  nome: 'Letreiro de loja',
  categoria: 'Fachada',
  opcoes: { nome: 'ARCADE', numero: 1, cor: 0xf72585, aceso: true },
  variantes: [
    { nome: 'Letreiro apagado', opcoes: { nome: 'HOTEL', numero: 4, cor: 0xa64dff, aceso: false } },
    { nome: 'Letreiro sem logo', opcoes: { nome: 'LOJA', numero: 7, cor: 0x4cc9f0 } }
  ],
  criar(k, o) {
    const g = k.grupo()
    const logo = k.hub('logo' + o.nome)
    if (logo) {
      const proporcao = logo.image.width / logo.image.height
      let w = 4.3
      let h = w / proporcao
      if (h > 2) {
        h = 2
        w = h * proporcao
      }
      const mat = new THREE.MeshBasicMaterial({ map: logo, transparent: true, alphaTest: 0.03, depthWrite: false, color: o.aceso ? 0xd0d0d0 : 0x2e2d3a })
      k.plano(g, w, h, mat, 0, h / 2, 0.06).renderOrder = 1
    } else {
      k.plano(g, 3.2, 0.94, new THREE.MeshBasicMaterial({ map: k.tex('letreiroLoja', o.numero, o.nome, o.cor, o.aceso) }), 0, 0.53, 0.181)
      k.caixa(g, 3.35, 1.06, 0.16, k.m('metal'), 0, 0.53, 0.1, { sombra: false })
    }
    return g
  }
}

export const seloNumero = {
  id: 'seloNumero',
  nome: 'Selo com número',
  categoria: 'Fachada',
  opcoes: { numero: 1, cor: 0xf72585, aceso: true, tamanho: 0.66 },
  criar(k, o) {
    const g = k.grupo()
    k.plano(g, o.tamanho, o.tamanho, new THREE.MeshBasicMaterial({ map: k.tex('seloNumero', o.numero, o.cor, o.aceso), transparent: true }), 0, 0, 0.03)
    return g
  }
}

// Placa de bandeira: presa de lado na parede, letras empilhadas
export const placaBandeira = {
  id: 'placaBandeira',
  nome: 'Placa de bandeira',
  categoria: 'Fachada',
  // alturaMax: placa mais alta que isso encolhe inteira (mantém a proporção das letras)
  opcoes: { texto: 'BAR', cor: 0xff8a2b, aceso: true, pisca: false, alturaMax: 3.2 },
  variantes: [{ nome: 'Placa piscando', opcoes: { texto: 'CLUB', cor: 0xff3b5c, pisca: true } }],
  criar(k, o) {
    const g = k.grupo()
    const textura = k.tex('placaVertical', o.texto, o.cor, o.aceso)
    const proporcao = textura.userData.proporcao
    const w = Math.min(0.62, o.alturaMax * proporcao)
    const h = w / proporcao
    const zc = 0.34 + w / 2 // a placa começa a 34 cm da parede; os braços vão até 0,4
    // uma face de cada lado (nenhuma espelhada) e uma caixa fina entre elas
    const material = new THREE.MeshBasicMaterial({ map: textura })
    for (const s of [1, -1]) k.plano(g, w, h, material, s * 0.021, 0, zc).rotation.y = (s * Math.PI) / 2
    k.caixa(g, 0.04, h + 0.04, w + 0.04, k.m('metal'), 0, 0, zc, { sombra: false })
    const b = k.barras(g)
    for (const y of [h / 2 - 0.2, -h / 2 + 0.2]) b(0, y, 0, 0, y, 0.4, 0.05)
    b.fim()
    if (o.pisca && o.aceso) {
      k.animar(g, (t) => material.color.setScalar(Math.sin(t * 23) > 0.6 && Math.sin(t * 1.7) > 0.3 ? 0.3 : 1))
    }
    g.userData.altura = h
    return g
  }
}

// Luminária de parede com braço, cúpula e lâmpada (opcional: spot apontando pra parede)
export const arandelaBraco = {
  id: 'arandelaBraco',
  nome: 'Luminária de braço',
  categoria: 'Luz',
  opcoes: { luz: true, alcance: 2.5, corCupula: 0x1f6f6b },
  criar(k, o) {
    const g = k.grupo()
    k.caixa(g, 0.18, 0.18, 0.03, k.m('metal'), 0, 0, 0.015) // chapa de fixação na parede
    k.caixa(g, 0.06, 0.06, 0.9, k.m('metal'), 0, 0, 0.45)
    const cupula = k.malha(g, new THREE.ConeGeometry(0.32, 0.26, 16, 1, true), new THREE.MeshStandardMaterial({ color: o.corCupula, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide }), 0, -0.08, 0.9)
    cupula.castShadow = false
    k.malha(g, new THREE.SphereGeometry(0.1, 12, 8), k.basico(0xfff1c9), 0, -0.2, 0.9, { sombra: false })
    if (o.luz) {
      const luz = new THREE.SpotLight(0xffe2c0, 3, 9, 0.85, 0.55, 1.5)
      luz.position.set(0, -0.2, 0.9)
      luz.target.position.set(0, -o.alcance, 0)
      g.add(luz, luz.target)
    }
    return g
  }
}

// Luminária de grade acesa sobre uma porta, com cone de luz falso e poça no chão. Base no chão.
export const luminariaGrade = {
  id: 'luminariaGrade',
  nome: 'Luminária de grade',
  categoria: 'Luz',
  opcoes: { altura: 3.2, cor: 0xffc070, degrau: 3.3 }, // degrau: largura do degrau embaixo (0 = sem)
  criar(k, o) {
    const g = k.grupo()
    const H = o.altura
    // entre o topo da porta (H) e o letreiro da loja (H + 0,52), encostada na fachada (z 0 a 0,34)
    k.caixa(g, 0.5, 0.06, 0.34, k.m('metal'), 0, H + 0.36, 0.17, { sombra: false })
    k.malha(g, new THREE.SphereGeometry(0.11, 12, 8), k.basico(o.cor), 0, H + 0.22, 0.24, { sombra: false })
    // gaiola: 4 barras e um anel no meio da lâmpada
    const b = k.barras(g)
    for (const [dx, dz] of [[-0.13, 0], [0.13, 0], [0, -0.13], [0, 0.13]]) b(dx, H + 0.33, 0.24 + dz, dx, H + 0.1, 0.24 + dz, 0.015)
    b.fim()
    k.malha(g, new THREE.TorusGeometry(0.13, 0.012, 6, 16), k.m('metal'), 0, H + 0.22, 0.24, { sombra: false }).rotation.x = Math.PI / 2
    const cone = k.plano(
      g,
      2.6,
      H + 0.17,
      new THREE.MeshBasicMaterial({ map: k.tex('cone'), color: 0x6a4826, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }),
      0,
      (H + 0.17) / 2 + 0.05,
      0.36
    )
    cone.renderOrder = 1
    // poça de luz no chão, e a luz em cima do degrau de concreto da porta (senão ele não acende)
    k.reflexo(g, 0, 1.25, 0xffa040, 2.6, 1.4, 0.1)
    if (o.degrau) {
      const luzDegrau = k.reflexo(g, 0, 0.25, 0xffa040, o.degrau, 0.7, 0.2)
      luzDegrau.position.y = 0.125
      luzDegrau.renderOrder = 1
    }
    return g
  }
}

// Coluna de tijolo de esquina, com beiral. base: até onde ela desce (o hub usa o fundo do abismo)
export const colunaTijolo = {
  id: 'colunaTijolo',
  nome: 'Coluna de tijolo',
  categoria: 'Fachada',
  opcoes: { altura: 10, largura: 1.6, base: 0 },
  criar(k, o) {
    const g = k.grupo()
    const sy = o.altura - o.base
    k.caixa(g, o.largura, sy, o.largura, k.m('tijolo2'), 0, o.base + sy / 2, 0, { uv: true })
    k.colisor(g, 0, o.base + sy / 2, 0, o.largura, sy, o.largura)
    k.caixa(g, o.largura + 0.2, 0.35, o.largura + 0.2, k.m('concreto'), 0, o.altura, 0)
    g.userData.topo = new THREE.Vector3(0, o.altura - 0.2, -o.largura / 2 - 0.05)
    return g
  }
}

// Portão de aço de enrolar fechando uma rua, com faixa neon e luz falhando
export const portaoAco = {
  id: 'portaoAco',
  nome: 'Portão de aço',
  categoria: 'Fachada',
  opcoes: { largura: 7.6, altura: 5, cor: 0xf72585, luz: true },
  criar(k, o) {
    const g = k.grupo()
    const tex = k.hub('portaAco', [o.largura / 3, 1.6])
    k.caixa(g, o.largura, o.altura, 0.3, new THREE.MeshStandardMaterial({ color: tex ? 0xb9b9c8 : 0x3a3b46, map: tex, roughness: 0.55, metalness: 0.55 }), 0, o.altura / 2, 0)
    // caixa do rolo em cima, trilhos dos lados e barra de baixo; o neon fica colado na caixa do rolo
    const metal = k.m('metal')
    k.caixa(g, o.largura + 0.3, 0.5, 0.45, metal, 0, o.altura + 0.25, 0.075)
    for (const s of [-1, 1]) k.caixa(g, 0.12, o.altura, 0.36, metal, s * (o.largura / 2 + 0.06), o.altura / 2, 0)
    k.caixa(g, o.largura, 0.1, 0.34, metal, 0, 0.05, 0)
    k.caixa(g, o.largura * 0.8, 0.06, 0.06, k.basico(o.cor), 0, o.altura + 0.25, 0.31, { sombra: false })
    k.colisor(g, 0, o.altura + 0.25, 0.075, o.largura + 0.3, 0.5, 0.45)
    k.reflexo(g, 0, 2.5, o.cor, 6, 4, 0.25)
    if (o.luz) {
      const luz = new THREE.PointLight(o.cor, 10, 9, 2)
      luz.position.set(0, o.altura + 0.6, 1)
      g.add(luz)
      k.animar(g, (t) => (luz.intensity = Math.sin(t * 19) > 0.7 && Math.sin(t * 1.3) > 0.5 ? 3 : 10))
    }
    k.colisor(g, 0, o.altura / 2, 0, o.largura, o.altura, 0.3)
    return g
  }
}

// Porta de aço de enrolar no térreo, com batente, lâmpada e dois degraus
export const portaAcoEnrolar = {
  id: 'portaAcoEnrolar',
  nome: 'Porta de aço de enrolar',
  categoria: 'Portas',
  opcoes: { luz: true },
  criar(k, o) {
    const g = k.grupo()
    const tex = k.hub('portaAco')
    k.caixa(g, 2.2, 2.4, 0.12, new THREE.MeshStandardMaterial({ color: tex ? 0xb9b9c8 : 0x3a3b46, map: tex, roughness: 0.55, metalness: 0.55 }), 0, 1.2, 0.04)
    k.caixa(g, 2.5, 0.22, 0.3, k.m('concreto'), 0, 2.5, 0.1)
    for (const s of [-1, 1]) k.caixa(g, 0.08, 2.4, 0.16, k.m('metal'), s * 1.14, 1.2, 0.04) // guias laterais
    // lâmpada num braço curto saindo da parede, acima da verga
    k.caixa(g, 0.04, 0.04, 0.12, k.m('metal'), 0, 2.85, 0.06)
    k.malha(g, new THREE.SphereGeometry(0.08, 10, 8), k.basico(0xffe2b0), 0, 2.85, 0.14, { sombra: false })
    if (o.luz) {
      const luz = new THREE.PointLight(0xffd29a, 3, 4, 2)
      luz.position.set(0, 2.8, 0.4)
      g.add(luz)
    }
    for (const [i, h] of [[0, 0.32], [1, 0.16]]) {
      const z = 0.22 + i * 0.45
      k.caixa(g, 2.6, h, 0.45, k.m('concreto'), 0, h / 2, z)
      k.colisor(g, 0, h / 2, z, 2.6, h, 0.45)
    }
    k.colisor(g, 0, 1.2, 0.04, 2.2, 2.4, 0.12)
    return g
  }
}

// Entrada de prédio elevada: porta de madeira, patamar, degraus, corrimão e arandela
export const entradaEscada = {
  id: 'entradaEscada',
  nome: 'Entrada com escada',
  categoria: 'Fachada',
  opcoes: { luz: true },
  criar(k, o) {
    const g = k.grupo()
    const c = k.m('concreto')
    k.plano(g, 1.1, 2.1, k.m('madeiraPorta'), 0, 0.8 + 1.05, 0.065) // na frente da laje (frente em z = 0,06)
    k.caixa(g, 1.4, 2.4, 0.12, c, 0, 0.8 + 1.1, 0)
    // batente e maçaneta
    const madeira = k.m('madeiraEscura')
    for (const s of [-1, 1]) k.caixa(g, 0.07, 2.17, 0.05, madeira, s * 0.585, 0.8 + 1.085, 0.075, { sombra: false })
    k.caixa(g, 1.24, 0.07, 0.05, madeira, 0, 0.8 + 2.135, 0.075, { sombra: false })
    k.malha(g, new THREE.SphereGeometry(0.035, 8, 6), k.m('latao'), 0.42, 0.8 + 1.0, 0.1, { sombra: false })
    // patamar e degraus (espelho 20 cm, piso 32 cm): um colisor por peça, o autostep (0,3 m) sobe
    k.caixa(g, 1.8, 0.8, 0.9, c, 0, 0.4, 0.45) // patamar
    k.colisor(g, 0, 0.4, 0.45, 1.8, 0.8, 0.9)
    for (let i = 0; i < 4; i++) {
      const h = 0.8 - (i + 1) * 0.2
      if (h <= 0) break
      const z = 0.9 + 0.16 + i * 0.32
      k.caixa(g, 1.8, h, 0.32, c, 0, h / 2, z)
      k.colisor(g, 0, h / 2, z, 1.8, h, 0.32)
    }
    for (const lado of [-0.85, 0.85]) {
      for (const [d, y] of [[0.2, 0.8], [0.9, 0.8], [1.7, 0.2]]) k.cilindro(g, 0.025, 0.025, 0.9, k.m('ferrugem'), lado, y + 0.45, d, 6)
      const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(lado, 1.7, 0.2), new THREE.Vector3(lado, 1.7, 0.9), new THREE.Vector3(lado, 1.1, 1.7)], false, 'catmullrom', 0.1)
      k.tubo(g, curva, 0.03, k.m('ferrugem'), 12, 6)
    }
    // arandela: suporte no alto da laje e a lâmpada pendurada nele
    k.caixa(g, 0.1, 0.1, 0.2, k.m('metal'), 0, 3.15, 0.1)
    k.malha(g, new THREE.SphereGeometry(0.08, 10, 8), k.basico(0xffe2b0), 0, 3.06, 0.15, { sombra: false })
    if (o.luz) {
      const luz = new THREE.PointLight(0xffd29a, 4, 5, 2)
      luz.position.set(0, 3, 0.8)
      g.add(luz)
    }
    return g
  }
}

// Prédio de tijolo do beco: corpo, beiral, pilastras, cornijas, rodapé e janelas.
// A fachada é o plano z = 0 (o corpo fica atrás, em -z); "fundo" é a largura da fachada.
export const predioBeco = {
  id: 'predioBeco',
  nome: 'Prédio do beco',
  categoria: 'Prédios',
  opcoes: { fundo: 5, alto: 12, largura: 3, tijolo: 0, pilastras: true, rodape: true, janelas: true, semJanelaAte: 0, chanceJanela: 0.6, arCondicionado: false },
  variantes: [{ nome: 'Prédio baixo', opcoes: { fundo: 4, alto: 8, tijolo: 1 } }],
  criar(k, o) {
    const g = k.grupo()
    const { fundo, alto, largura } = o
    const c = k.m('concreto')
    k.malha(g, uvMundo(new THREE.BoxGeometry(fundo, alto, largura), fundo, alto, largura), k.m('tijolo' + (o.tijolo % 3)), 0, alto / 2, -largura / 2)
    k.colisor(g, 0, alto / 2, -largura / 2, fundo, alto, largura)
    k.caixa(g, fundo + 0.2, 0.35, largura + 0.5, c, 0, alto, -largura / 2) // beiral: cobre a frente das pilastras
    if (o.pilastras) for (const px of [-fundo / 2 + 0.16, fundo / 2 - 0.16]) k.caixa(g, 0.32, alto, 0.24, c, px, alto / 2, 0.1)
    for (let y = 5.1; y < alto - 1.5; y += 5.2) k.caixa(g, fundo, 0.2, 0.26, c, 0, y, 0.11) // cornija entre as janelas
    if (o.rodape) k.caixa(g, fundo - 0.6, 0.4, 0.1, c, 0, 0.2, 0.04)
    if (o.janelas) {
      for (let andar = 3.8; andar < alto - 1; andar += 2.6) {
        for (const px of [-fundo / 4, fundo / 4]) {
          if (k.rand() < 1 - o.chanceJanela || andar < o.semJanelaAte) continue
          k.usar(janela, { acesa: k.rand() < 0.35, arCondicionado: o.arCondicionado }, g, { x: px, y: andar })
        }
      }
    }
    return g
  }
}
