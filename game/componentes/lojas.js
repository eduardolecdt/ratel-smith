import * as THREE from 'three'

// Adereços das lojas: móveis e objetos temáticos. Ficam em pé no y = 0, centrados no pé.
// "aceso": neon ligado (loja liberada) ou apagado (trancada).

// Material próprio dos móveis: um por kit, cacheado em k.extras (prefixo moveis_)
function mat(k, nome, criar) {
  k.extras[nome] ??= criar
  return k.m(nome)
}
function canvas2d(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}
function texCanvas(c) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
const hexCss = (cor) => '#' + new THREE.Color(cor).getHexString()

export const fliperama = {
  id: 'fliperama',
  nome: 'Fliperama',
  categoria: 'Móveis',
  opcoes: { corTela: 0xf72585, aceso: true },
  variantes: [
    { nome: 'Fliperama azul', opcoes: { corTela: 0x4cc9f0 } },
    { nome: 'Fliperama desligado', opcoes: { aceso: false } }
  ],
  criar(k, o) {
    const g = k.grupo()
    const brilho = (c, f = 0.8) => k.brilho(c, f, o.aceso)
    const W = 0.74 // gabinete real: 0,65–0,75 m de largura, ~1,75 m de altura
    const gabinete = mat(k, 'moveis_gabinete', () => new THREE.MeshStandardMaterial({ color: 0x24143a, roughness: 0.55 }))
    const preto = mat(k, 'moveis_painelArcade', () => new THREE.MeshStandardMaterial({ color: 0x15151c, roughness: 0.6 }))
    k.caixa(g, W, 1.75, 0.72, gabinete, 0, 0.875, 0)
    k.caixa(g, W + 0.02, 0.05, 0.74, brilho(o.corTela), 0, 1.76, 0, { sombra: false }) // filete neon no topo
    for (const s of [-1, 1]) k.caixa(g, 0.016, 1.72, 0.02, brilho(o.corTela, 0.6), s * (W / 2), 0.87, 0.355, { sombra: false }) // T-molding
    k.plano(g, W - 0.04, 0.18, brilho(o.corTela, 0.9), 0, 1.64, 0.365) // letreiro (marquee)

    // tela inclinada pra trás dentro de uma moldura que sai da frente do gabinete
    const moldura = k.caixa(g, 0.68, 0.56, 0.06, k.m('escuro'), 0, 1.3, 0.38)
    moldura.rotation.x = -0.18
    const matTela = o.aceso
      ? mat(k, 'moveis_tela_' + o.corTela, () => new THREE.MeshBasicMaterial({ map: k.tex('telaArcade', o.corTela) }))
      : mat(k, 'moveis_telaDesligada', () => new THREE.MeshStandardMaterial({ color: 0x0a0a0e, roughness: 0.15, metalness: 0.2 }))
    k.plano(moldura, 0.6, 0.48, matTela, 0, 0, 0.031)

    // painel de controle inclinado; joystick e botões presos nele (face de cima em y = 0,035 local)
    const painel = k.caixa(g, W, 0.07, 0.34, preto, 0, 0.98, 0.48)
    painel.rotation.x = 0.35
    k.cilindro(painel, 0.04, 0.04, 0.006, k.m('escuro'), -0.15, 0.038, 0.02, 12)
    k.cilindro(painel, 0.008, 0.008, 0.07, k.m('inox'), -0.15, 0.07, 0.02, 6)
    k.malha(painel, new THREE.SphereGeometry(0.035, 10, 8), brilho(0xff3b5c, 1), -0.15, 0.115, 0.02)
    ;[k.PALETA.lima, k.PALETA.azul, 0xffd23f].forEach((c, b) => k.cilindro(painel, 0.025, 0.025, 0.02, brilho(c, 1), 0.04 + b * 0.08, 0.045, 0.04, 10))

    // porta de fichas e rodapé
    k.caixa(g, 0.3, 0.36, 0.015, k.m('metal'), 0, 0.45, 0.368)
    for (const x of [-0.06, 0.06]) k.caixa(g, 0.035, 0.07, 0.01, brilho(0xff3b5c, 0.9), x, 0.53, 0.378, { sombra: false })
    k.caixa(g, W - 0.02, 0.09, 0.012, k.m('escuro'), 0, 0.045, 0.365, { sombra: false })

    k.colisor(g, 0, 0.875, 0, W, 1.75, 0.72)
    k.colisor(g, 0, 0.95, 0.5, W, 0.14, 0.3) // painel que sai da frente
    return g
  }
}

// Toldo listrado inclinado (origem na linha de cima, encostada na parede).
// Lona de 1,1 m a 30° da horizontal: a borda da frente fica em y -0,55, z 0,95.
// sanefa: aba pendurada na frente (desligada por padrão: as lanternas do NOODLES penduram ali)
export const toldo = {
  id: 'toldo',
  nome: 'Toldo listrado',
  categoria: 'Fachada',
  opcoes: { largura: 3.4, corA: '#c8283c', corB: '#efe6d8', sanefa: false },
  variantes: [{ nome: 'Toldo verde', opcoes: { corA: '#1f6f6b', corB: '#efe6d8', sanefa: true } }],
  criar(k, o) {
    const g = k.grupo()
    const angulo = 1.05
    const meio = 0.55
    const dy = meio * Math.cos(angulo) // 0,274
    const dz = meio * Math.sin(angulo) // 0,477
    const material = new THREE.MeshStandardMaterial({ map: k.tex('listras', o.corA, o.corB), side: THREE.DoubleSide, roughness: 0.8 })
    k.plano(g, o.largura, 2 * meio, material, 0, -dy, dz).rotation.x = -angulo
    if (o.sanefa) k.plano(g, o.largura, 0.2, material, 0, -2 * dy - 0.1, 2 * dz)
    // armação: barra da frente e dois braços que saem da parede
    const b = k.barras(g, k.m('aluminio')) // instanciado: material sem triplanar
    b(-o.largura / 2, -2 * dy - 0.01, 2 * dz, o.largura / 2, -2 * dy - 0.01, 2 * dz, 0.035)
    for (const s of [-1, 1]) b(s * (o.largura / 2 - 0.05), -2 * dy - 0.25, 0, s * (o.largura / 2 - 0.05), -2 * dy - 0.01, 2 * dz, 0.03)
    b.fim()
    k.colisor(g, 0, -dy, dz, o.largura, 2 * dy, 2 * dz)
    return g
  }
}

// Lanterna de papel pendurada (origem no ponto de onde ela pende)
export const lanterna = {
  id: 'lanterna',
  nome: 'Lanterna de papel',
  categoria: 'Luz',
  opcoes: { cor: 0xffa040, aceso: true },
  variantes: [{ nome: 'Lanterna vermelha', opcoes: { cor: 0xff5a3a } }],
  criar(k, o) {
    const g = k.grupo()
    // corpo de papel aceso (não faz sombra: é a própria fonte de luz)
    k.malha(g, new THREE.SphereGeometry(0.2, 16, 12), k.brilho(o.cor, 0.75, o.aceso), 0, -0.35, 0, { sombra: false }).scale.y = 1.25
    // gomos de bambu (aros escuros) e as tampas pretas de cima e de baixo, como um chōchin
    const aro = k.basico(0x2a1408)
    for (const dy of [-0.15, 0, 0.15]) {
      const r = 0.2 * Math.sqrt(1 - (dy / 0.25) ** 2) + 0.003
      k.malha(g, new THREE.TorusGeometry(r, 0.006, 4, 24), aro, 0, -0.35 + dy, 0, { sombra: false }).rotation.x = Math.PI / 2
    }
    for (const y of [-0.1, -0.6]) k.cilindro(g, 0.09, 0.09, 0.04, k.m('fio'), 0, y, 0, 14)
    const b = k.barras(g)
    b(0, 0, 0, 0, -0.08, 0, 0.012)
    b.fim()
    return g
  }
}

// Balcão de rua com panela fumegante e tigelas
export const balcaoNoodles = {
  id: 'balcaoNoodles',
  nome: 'Balcão de lámen',
  categoria: 'Móveis',
  // largura: o balcão de lámen de verdade é comprido (1,8–3 m); 1 m cabe ao lado da porta
  opcoes: { largura: 1 },
  criar(k, o) {
    const g = k.grupo()
    const L = o.largura
    const inox = k.m('inox')
    const H = 0.96 // tampo em 1,01 m (banqueta de 0,75–0,78)
    k.caixa(g, L, H, 0.55, k.m('madeiraEscura'), 0, H / 2, -0.05)
    k.caixa(g, L + 0.1, 0.05, 0.75, inox, 0, H + 0.025, 0.05) // tampo com 20 cm de balanço pros joelhos (+z)
    // barra de apoio dos pés
    k.cilindro(g, 0.018, 0.018, L - 0.1, inox, 0, 0.22, 0.32, 10).rotation.z = Math.PI / 2
    const b = k.barras(g, inox)
    for (const x of [-(L / 2 - 0.1), L / 2 - 0.1]) b(x, 0.22, 0.225, x, 0.22, 0.32, 0.02)
    b.fim()

    // panela aberta com caldo e alças
    const topo = H + 0.05
    const xPanela = -L / 2 + 0.3
    const panela = mat(k, 'moveis_panela', () => new THREE.MeshStandardMaterial({ color: 0xc4c8d2, roughness: 0.28, metalness: 0.6, side: THREE.DoubleSide }))
    k.malha(g, new THREE.CylinderGeometry(0.2, 0.19, 0.26, 20, 1, true), panela, xPanela, topo + 0.13, 0)
    k.cilindro(g, 0.19, 0.19, 0.005, inox, xPanela, topo + 0.0025, 0, 20) // fundo
    const caldo = mat(k, 'moveis_caldo', () => new THREE.MeshStandardMaterial({ color: 0xc9893a, roughness: 0.25, emissive: 0x3a1a05 }))
    k.malha(g, new THREE.CircleGeometry(0.195, 20), caldo, xPanela, topo + 0.22, 0).rotation.x = -Math.PI / 2
    for (const s of [-1, 1]) k.malha(g, new THREE.TorusGeometry(0.035, 0.008, 6, 12), inox, xPanela + s * 0.215, topo + 0.21, 0)

    // tigelas empilhadas
    const porcelana = mat(k, 'moveis_porcelana', () => new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.4, side: THREE.DoubleSide }))
    for (let i = 0; i < 3; i++) k.malha(g, new THREE.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), porcelana, L / 2 - 0.2, topo + 0.1 + i * 0.05, 0)
    k.colisor(g, 0, (H + 0.05) / 2, 0.05, L + 0.1, H + 0.05, 0.75)
    return g
  }
}

export const pilhaPneus = {
  id: 'pilhaPneus',
  nome: 'Pilha de pneus',
  categoria: 'Rua',
  opcoes: { quantidade: 4 },
  criar(k, o) {
    const g = k.grupo()
    for (let i = 0; i < o.quantidade; i++) {
      // Pneu de carro: Ø 0,64, aro de Ø 0,40, largura 0,20 (o toro achatado no eixo vira a seção alta)
      const pneu = k.malha(g, new THREE.TorusGeometry(0.26, 0.06, 12, 36), k.m('borracha'), (k.rand() - 0.5) * 0.06, 0.1 + i * 0.2, (k.rand() - 0.5) * 0.06)
      pneu.rotation.set(Math.PI / 2 + (k.rand() - 0.5) * 0.06, (k.rand() - 0.5) * 0.06, 0)
      pneu.scale.z = 1.65
    }
    const h = o.quantidade * 0.2
    k.sombraBlob(g, 0, 0, 1.0)
    k.colisorCilindro(g, 0, h / 2, 0, 0.33, h)
    return g
  }
}

// Tambor de óleo azul com aros
export const tambor = {
  id: 'tambor',
  nome: 'Tambor de óleo',
  categoria: 'Rua',
  opcoes: {},
  criar(k) {
    const g = k.grupo()
    const mt = k.m('metal')
    // Tambor de 200 L: Ø 0,60 × 0,88, cintas de rolamento a 1/3 e 2/3, bordas enroladas e dois bujões
    k.cilindro(g, 0.3, 0.3, 0.88, k.m('tambor'), 0, 0.44, 0, 24)
    for (const y of [0.29, 0.59]) k.malha(g, new THREE.TorusGeometry(0.305, 0.02, 6, 32), mt, 0, y, 0).rotation.x = Math.PI / 2
    for (const y of [0.012, 0.875]) k.malha(g, new THREE.TorusGeometry(0.295, 0.018, 6, 32), mt, 0, y, 0).rotation.x = Math.PI / 2
    k.cilindro(g, 0.035, 0.035, 0.012, mt, 0.17, 0.885, 0, 6)
    k.cilindro(g, 0.02, 0.02, 0.012, mt, -0.19, 0.885, 0.05, 6)
    k.sombraBlob(g, 0, 0, 0.9)
    k.colisorCilindro(g, 0, 0.44, 0, 0.3, 0.88)
    return g
  }
}

export const caixaFerramentas = {
  id: 'caixaFerramentas',
  nome: 'Caixa de ferramentas',
  categoria: 'Rua',
  opcoes: {},
  criar(k) {
    const g = k.grupo()
    // Caixa de ferramentas de metal (~0,50 × 0,25 × 0,24): corpo, tampa, fechos e alça
    const v = k.m('ferramentas')
    const al = k.m('aluminio')
    k.caixa(g, 0.5, 0.17, 0.24, v, 0, 0.085, 0) // corpo
    k.caixa(g, 0.51, 0.05, 0.25, v, 0, 0.195, 0) // tampa (aba de 5 mm)
    k.caixa(g, 0.502, 0.006, 0.242, k.m('escuro'), 0, 0.17, 0, { sombra: false }) // fresta da tampa
    for (const x of [-0.17, 0.17]) k.caixa(g, 0.04, 0.05, 0.012, al, x, 0.17, 0.126) // fechos
    for (const x of [-0.11, 0.11]) k.caixa(g, 0.02, 0.04, 0.02, al, x, 0.24, 0) // suportes da alça
    k.cilindro(g, 0.013, 0.013, 0.26, k.m('borracha'), 0, 0.265, 0, 8).rotation.z = Math.PI / 2 // alça
    k.sombraBlob(g, 0, 0, 0.75, 0.45)
    k.colisor(g, 0, 0.13, 0, 0.51, 0.26, 0.25)
    return g
  }
}

// Marquise de hotel com postes de latão e friso dourado
export const marquise = {
  id: 'marquise',
  nome: 'Marquise de hotel',
  categoria: 'Fachada',
  opcoes: { aceso: true, altura: 3.55 },
  criar(k, o) {
    const g = k.grupo()
    const H = o.altura
    const pano = new THREE.MeshStandardMaterial({ color: o.aceso ? 0x4a1f7a : 0x2a2236, roughness: 0.6 })
    k.caixa(g, 3.1, 0.14, 1.15, pano, 0, H, 0.58)
    k.caixa(g, 3.1, 0.3, 0.06, pano, 0, H - 0.15, 1.15)
    k.caixa(g, 3.12, 0.03, 0.03, k.brilho(0xffd23f, 0.85, o.aceso), 0, H - 0.28, 1.17, { sombra: false })
    // spots embutidos embaixo da laje
    for (const x of [-1, 0, 1]) k.malha(g, new THREE.SphereGeometry(0.05, 10, 6), k.brilho(0xffe2b0, 0.9, o.aceso), x, H - 0.08, 0.6, { sombra: false })
    k.colisor(g, 0, H - 0.05, 0.58, 3.1, 0.4, 1.15) // a câmera não atravessa a marquise
    for (const x of [-1.45, 1.45]) {
      k.cilindro(g, 0.04, 0.04, H - 0.05, k.m('latao'), x, (H - 0.05) / 2, 1.08, 8)
      k.colisor(g, x, (H - 0.05) / 2, 1.08, 0.12, H - 0.05, 0.12)
    }
    return g
  }
}

export const tapete = {
  id: 'tapete',
  nome: 'Tapete',
  categoria: 'Móveis',
  opcoes: { largura: 2.1, comprimento: 2.4, cor: 0x7a1424 },
  criar(k, o) {
    const g = k.grupo()
    const { largura: L, comprimento: C } = o
    const tecido = mat(k, `moveis_tapete_${o.cor}_${L}_${C}`, () => new THREE.MeshStandardMaterial({ map: texturaTapete(o.cor, L, C), roughness: 0.95 }))
    k.caixa(g, L, 0.014, C, tecido, 0, 0.007, 0, { sombra: false }) // 1,4 cm de espessura
    // franja nas pontas
    const franja = mat(k, 'moveis_franja', () => new THREE.MeshStandardMaterial({ map: texturaFranja(), alphaTest: 0.5, color: 0xe8dcc0, roughness: 0.9, side: THREE.DoubleSide }))
    for (const s of [-1, 1]) k.plano(g, L - 0.12, 0.07, franja, 0, 0.004, s * (C / 2 + 0.035)).rotation.x = -Math.PI / 2
    return g
  }
}

// Tapete de hotel: miolo na cor, faixa mais escura e friso dourado a ~12 cm da borda
function texturaTapete(cor, L, C) {
  const px = 128 // pixels por metro
  const [c, ctx] = canvas2d(Math.round(L * px), Math.round(C * px))
  const base = new THREE.Color(cor)
  ctx.fillStyle = hexCss(base.clone().multiplyScalar(0.6))
  ctx.fillRect(0, 0, c.width, c.height)
  const m = 0.12 * px
  ctx.fillStyle = hexCss(base)
  ctx.fillRect(m, m, c.width - 2 * m, c.height - 2 * m)
  ctx.strokeStyle = '#c89b3c'
  ctx.lineWidth = 4
  ctx.strokeRect(m - 5, m - 5, c.width - 2 * m + 10, c.height - 2 * m + 10)
  ctx.lineWidth = 2
  ctx.strokeRect(m + 10, m + 10, c.width - 2 * m - 20, c.height - 2 * m - 20)
  return texCanvas(c)
}

function texturaFranja() {
  const [c, ctx] = canvas2d(128, 8)
  for (let x = 0; x < 128; x += 4) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x, 0, 2, 8)
  }
  const t = texCanvas(c)
  t.wrapS = THREE.RepeatWrapping
  t.repeat.set(3, 1) // ~1 fio a cada 2 cm (mais denso que isso cintila)
  return t
}

export const vasoPlanta = {
  id: 'vasoPlanta',
  nome: 'Vaso com planta',
  categoria: 'Móveis',
  opcoes: {},
  criar(k) {
    const g = k.grupo()
    const latao = k.m('latao')
    k.cilindro(g, 0.26, 0.2, 0.5, latao, 0, 0.25, 0, 16)
    k.malha(g, new THREE.TorusGeometry(0.26, 0.016, 6, 24), latao, 0, 0.5, 0).rotation.x = Math.PI / 2 // borda
    k.cilindro(g, 0.245, 0.245, 0.01, mat(k, 'moveis_terra', () => new THREE.MeshStandardMaterial({ color: 0x1e140e, roughness: 1 })), 0, 0.502, 0, 16)
    // espada-de-são-jorge: folhas compridas e chatas saindo da terra, as de fora mais abertas
    const folhas = [k.m('planta'), mat(k, 'moveis_folhaClara', () => new THREE.MeshStandardMaterial({ color: 0x3d7a3a, roughness: 0.8, flatShading: true }))]
    const N = 9
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + k.rand() * 0.4
      const centro = i < 2
      const inc = centro ? 0.06 : 0.22 + k.rand() * 0.22
      const h = (centro ? 0.85 : 0.55) + k.rand() * 0.25
      const pivo = k.grupo()
      pivo.position.set(0, 0.5, 0)
      pivo.rotation.y = a
      g.add(pivo)
      const folha = k.malha(pivo, new THREE.ConeGeometry(0.055, h, 4), folhas[i % 2], 0, (h / 2) * Math.cos(inc), (centro ? 0.02 : 0.07) + (h / 2) * Math.sin(inc))
      folha.rotation.x = inc
      folha.scale.z = 0.3
    }
    k.colisor(g, 0, 0.65, 0, 0.6, 1.3, 0.6)
    return g
  }
}

// Barril de madeira com cintas de ferro, em pé ou deitado
export const barril = {
  id: 'barril',
  nome: 'Barril',
  categoria: 'Móveis',
  // calcos: os dois tocos de madeira que seguram o barril deitado (só vale com deitado)
  opcoes: { deitado: false, calcos: true },
  variantes: [{ nome: 'Barril deitado', opcoes: { deitado: true } }],
  criar(k, o) {
    const g = k.grupo()
    const H = 0.85
    const y = o.deitado ? 0.34 : H / 2
    // barriga: 0,68 m no meio, 0,56 m nos tampos (barril de ~225 L)
    const raio = (v) => 0.28 + 0.06 * Math.sin(Math.PI * v)
    const corpo = k.grupo()
    corpo.position.y = y
    if (o.deitado) corpo.rotation.z = Math.PI / 2
    g.add(corpo)

    const perfil = []
    for (let i = 0; i <= 12; i++) perfil.push(new THREE.Vector2(raio(i / 12), (i / 12 - 0.5) * H))
    const geo = new THREE.LatheGeometry(perfil, 20)
    // aduelas em pé: o comprimento da tábua da textura segue a altura do barril (~21 aduelas na volta)
    const uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.9, uv.getX(i) * 3.5)
    const aduela = mat(k, 'moveis_aduela', () => {
      const map = k.texUV('madeira')
      return new THREE.MeshStandardMaterial({ map, color: map ? 0x9a7a62 : 0x4a301c, roughness: 0.85, side: THREE.DoubleSide })
    })
    k.malha(corpo, geo, aduela)
    // tampos 2,5 cm pra dentro da borda (o "chanfro" do barril)
    for (const s of [-1, 1]) k.cilindro(corpo, 0.285, 0.285, 0.02, k.m('madeiraEscura'), 0, s * (H / 2 - 0.025), 0, 20)
    // 4 cintas de ferro: duas nas pontas, duas no quarto
    for (const v of [0.05, 0.27, 0.73, 0.95]) {
      k.malha(corpo, new THREE.TorusGeometry(raio(v) + 0.006, 0.014, 6, 24), k.m('metal'), 0, (v - 0.5) * H, 0).rotation.x = Math.PI / 2
    }
    if (o.deitado && o.calcos) for (const s of [-1, 1]) k.caixa(g, 0.3, 0.07, 0.1, k.m('madeiraCaixote'), 0, 0.035, s * 0.26)

    if (o.deitado) k.colisor(g, 0, y, 0, H, 0.68, 0.68)
    else k.colisor(g, 0, y, 0, 0.68, H, 0.68)
    return g
  }
}

// Três barris deitados em pirâmide (dois embaixo calçados, um no vão de cima). Ocupa ~0,85 × 1,38 m (x × z)
export const pilhaBarris = {
  id: 'pilhaBarris',
  nome: 'Pilha de barris',
  categoria: 'Móveis',
  opcoes: {},
  criar(k) {
    const g = k.grupo()
    const d = 0.345 // meio vão entre os de baixo
    k.usar(barril, { deitado: true, calcos: false }, g, { z: -d })
    k.usar(barril, { deitado: true, calcos: false }, g, { z: d })
    for (const z of [-d - 0.24, d + 0.24]) k.caixa(g, 0.3, 0.08, 0.1, k.m('madeiraCaixote'), 0, 0.04, z) // calços de fora
    k.usar(barril, { deitado: true, calcos: false }, g, { y: Math.sqrt(0.68 ** 2 - d ** 2) }) // apoiado nos dois de baixo
    return g
  }
}

// Banqueta de bar (a "cadeira" do beco)
export const banqueta = {
  id: 'banqueta',
  nome: 'Banqueta',
  categoria: 'Móveis',
  opcoes: { altura: 0.78 },
  criar(k, o) {
    const g = k.grupo()
    const cromo = k.m('inox')
    const A = o.altura // centro do assento (topo em A + 0,03)
    k.cilindro(g, 0.2, 0.19, 0.06, k.m('estofado'), 0, A, 0, 24) // assento
    k.malha(g, new THREE.TorusGeometry(0.195, 0.012, 6, 28), cromo, 0, A - 0.028, 0).rotation.x = Math.PI / 2 // aro cromado do assento
    k.cilindro(g, 0.13, 0.11, 0.03, cromo, 0, A - 0.045, 0, 16) // prato sob o assento
    const hHaste = A - 0.09
    k.cilindro(g, 0.022, 0.022, hHaste, cromo, 0, 0.03 + hHaste / 2, 0, 12) // haste redonda
    // anel de apoio dos pés com dois raios em cruz
    const yPe = Math.round(A * 0.37 * 100) / 100
    k.malha(g, new THREE.TorusGeometry(0.16, 0.012, 6, 28), cromo, 0, yPe, 0).rotation.x = Math.PI / 2
    const b = k.barras(g, cromo)
    b(-0.16, yPe, 0, 0.16, yPe, 0, 0.018)
    b(0, yPe, -0.16, 0, yPe, 0.16, 0.018)
    b.fim()
    k.cilindro(g, 0.2, 0.23, 0.03, cromo, 0, 0.015, 0, 28) // base redonda
    k.colisor(g, 0, A / 2 + 0.015, 0, 0.46, A + 0.03, 0.46)
    return g
  }
}

// Lousa de cardápio encostada
export const lousa = {
  id: 'lousa',
  nome: 'Lousa',
  categoria: 'Móveis',
  opcoes: {},
  // Cavalete em "A" de calçada (~0,62 × 1,0 m): duas folhas com moldura de madeira, cardápio a giz dos dois lados
  criar(k) {
    const g = k.grupo()
    const quadro = mat(k, 'moveis_lousa', () => new THREE.MeshStandardMaterial({ map: texturaLousa(), roughness: 0.95 }))
    const abre = 0.17 // meia abertura dos pés
    for (const s of [-1, 1]) {
      const folha = k.grupo()
      folha.position.z = s * abre
      folha.rotation.x = -s * Math.asin(abre / 1.0) // os topos se encontram no meio
      g.add(folha)
      k.caixa(folha, 0.62, 1.0, 0.025, k.m('madeiraEscura'), 0, 0.5, 0)
      const face = k.plano(folha, 0.52, 0.72, quadro, 0, 0.56, s * 0.0135)
      if (s < 0) face.rotation.y = Math.PI
    }
    k.cilindro(g, 0.012, 0.012, 0.6, k.m('metal'), 0, 0.985, 0, 6).rotation.z = Math.PI / 2 // dobradiça
    k.colisor(g, 0, 0.5, 0, 0.64, 1.0, 2 * abre + 0.04)
    return g
  }
}

// Cardápio escrito a giz
function texturaLousa() {
  const [c, ctx] = canvas2d(260, 360)
  ctx.fillStyle = '#1b201c'
  ctx.fillRect(0, 0, 260, 360)
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})` // pó de giz
    ctx.fillRect(Math.random() * 260, Math.random() * 360, 3, 2)
  }
  ctx.fillStyle = '#f2efe6'
  ctx.textAlign = 'center'
  ctx.font = 'bold 50px "Comic Sans MS", "Marker Felt", cursive'
  ctx.fillText('MENU', 130, 64)
  ctx.strokeStyle = '#f2efe6'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(50, 80)
  ctx.lineTo(210, 82)
  ctx.stroke()
  const itens = [['RATEL ALE', '5'], ['CHOPP', '4'], ['DOSE', '6'], ['PORÇÃO', '9']]
  ctx.font = '22px "Comic Sans MS", "Marker Felt", cursive'
  itens.forEach(([nome, preco], i) => {
    const y = 135 + i * 52
    ctx.textAlign = 'left'
    ctx.fillStyle = '#f2efe6'
    ctx.fillText(nome, 24, y)
    ctx.textAlign = 'right'
    ctx.fillStyle = i % 2 ? '#f7a8c4' : '#b5e48c'
    ctx.fillText('$' + preco, 236, y)
  })
  ctx.strokeStyle = '#4cc9f0'
  ctx.lineWidth = 2
  ctx.strokeRect(12, 12, 236, 336)
  return texCanvas(c)
}

export const posteLatao = {
  id: 'posteLatao',
  nome: 'Poste de latão',
  categoria: 'Móveis',
  // colisor: desligado quando o poste faz parte do cordão (o cordão já tem o dele)
  opcoes: { colisor: true },
  criar(k, o) {
    const g = k.grupo()
    const l = k.m('latao')
    k.cilindro(g, 0.035, 0.05, 0.95, l, 0, 0.475, 0, 12)
    k.malha(g, new THREE.SphereGeometry(0.06, 12, 8), l, 0, 0.97, 0)
    k.cilindro(g, 0.14, 0.16, 0.04, l, 0, 0.02, 0, 20)
    if (o.colisor) k.colisorCilindro(g, 0, 0.5, 0, 0.16, 1.0)
    return g
  }
}

// Cordão de isolamento: dois postes de latão e a corda de veludo entre eles
export const cordaoIsolamento = {
  id: 'cordaoIsolamento',
  nome: 'Cordão de isolamento',
  categoria: 'Móveis',
  opcoes: { largura: 1.05, cor: 0x9a0f2e },
  criar(k, o) {
    const g = k.grupo()
    const x = o.largura / 2
    for (const s of [-1, 1]) k.usar(posteLatao, { colisor: false }, g, { x: s * x })
    // corda de veludo (~4 cm) presa por um gancho logo abaixo da bola do poste
    const xg = x - 0.05
    const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-xg, 0.88, 0), new THREE.Vector3(0, 0.66, 0), new THREE.Vector3(xg, 0.88, 0))
    k.tubo(g, curva, 0.02, mat(k, 'moveis_veludo_' + o.cor, () => new THREE.MeshStandardMaterial({ color: o.cor, roughness: 0.7 })), 20, 8)
    for (const s of [-1, 1]) {
      k.cilindro(g, 0.022, 0.022, 0.05, k.m('latao'), s * (x - 0.03), 0.88, 0, 8).rotation.z = Math.PI / 2 // gancho
    }
    k.colisor(g, 0, 0.5, 0, o.largura + 0.1, 1, 0.12)
    return g
  }
}

// Caixa de som com alto-falante e anel neon
export const caixaSom = {
  id: 'caixaSom',
  nome: 'Caixa de som',
  categoria: 'Móveis',
  opcoes: { tamanho: 0.9, cor: 0xff3b5c, aceso: true },
  variantes: [{ nome: 'Caixa de som pequena', opcoes: { tamanho: 0.7 } }],
  criar(k, o) {
    const g = k.grupo()
    const t = o.tamanho
    const P = 0.6 // profundidade; a frente fica em z = 0,3
    k.caixa(g, t, t, P, k.m('borracha'), 0, t / 2, 0)
    const cone = mat(k, 'moveis_coneSom', () => new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.9, side: THREE.DoubleSide }))
    // woofer côncavo: boca larga na frente (z 0,36), fundo na face da caixa, domo no meio
    const yW = t * 0.42
    const rW = t * 0.29
    k.malha(g, new THREE.CylinderGeometry(rW, rW * 0.28, 0.06, 28, 1, true), cone, 0, yW, P / 2 + 0.03).rotation.x = Math.PI / 2
    k.malha(g, new THREE.SphereGeometry(rW * 0.28, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), cone, 0, yW, P / 2 + 0.002).rotation.x = Math.PI / 2
    k.malha(g, new THREE.TorusGeometry(rW + 0.012, 0.015, 6, 32), k.brilho(o.cor, 0.7, o.aceso), 0, yW, P / 2 + 0.06) // anel neon
    // corneta do agudo em cima
    k.caixa(g, t * 0.46, t * 0.11, 0.03, k.m('aluminio'), 0, t * 0.86, P / 2 + 0.015)
    k.caixa(g, t * 0.4, t * 0.07, 0.01, k.m('escuro'), 0, t * 0.86, P / 2 + 0.031, { sombra: false })
    // cantoneiras de metal nos cantos da frente e alças nas laterais
    for (const sx of [-1, 1]) {
      for (const y of [0.03, t - 0.03]) k.caixa(g, 0.07, 0.07, 0.07, k.m('aluminio'), sx * (t / 2 - 0.02), y, P / 2 - 0.02)
      k.caixa(g, 0.012, 0.05, 0.18, k.m('escuro'), sx * (t / 2 + 0.002), t * 0.72, 0, { sombra: false })
    }
    k.colisor(g, 0, t / 2, 0.03, t, t, P + 0.06)
    return g
  }
}

export const pilhaCaixasSom = {
  id: 'pilhaCaixasSom',
  nome: 'Pilha de caixas de som',
  categoria: 'Móveis',
  opcoes: { cor: 0xff3b5c, aceso: true },
  criar(k, o) {
    const g = k.grupo()
    k.usar(caixaSom, { tamanho: 0.9, cor: o.cor, aceso: o.aceso }, g)
    k.usar(caixaSom, { tamanho: 0.7, cor: o.cor, aceso: o.aceso }, g, { x: 0.04, y: 0.9, rotY: 0.07 }) // empilhada à mão, levemente torta
    return g
  }
}
