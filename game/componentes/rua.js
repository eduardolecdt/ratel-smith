import * as THREE from 'three'

// Objetos de chão da rua: ficam em pé no y = 0, centrados no próprio pé.

export const hidrante = {
  id: 'hidrante',
  nome: 'Hidrante',
  categoria: 'Rua',
  opcoes: { sombra: true },
  criar(k, o) {
    const g = k.grupo()
    const v = k.m('tintaVermelha')
    k.cilindro(g, 0.2, 0.22, 0.12, v, 0, 0.06, 0, 14)
    k.cilindro(g, 0.15, 0.15, 0.55, v, 0, 0.38, 0, 14)
    k.malha(g, new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), v, 0, 0.65, 0)
    k.cilindro(g, 0.06, 0.06, 0.42, v, 0, 0.45, 0, 10).rotation.z = Math.PI / 2
    const mt = v // tampas e porca pintadas junto (o 'metal' escuro sumia como borrão preto)
    // Bocal frontal grande (o do bombeiro, virado pra +z) com tampa sextavada
    k.cilindro(g, 0.075, 0.075, 0.12, v, 0, 0.47, 0.17, 14).rotation.x = Math.PI / 2
    k.cilindro(g, 0.08, 0.08, 0.04, mt, 0, 0.47, 0.245, 6).rotation.x = Math.PI / 2
    // Tampas sextavadas dos bocais laterais
    for (const s of [-1, 1]) k.cilindro(g, 0.07, 0.07, 0.035, mt, s * 0.225, 0.45, 0, 6).rotation.z = Math.PI / 2
    // Flange entre o corpo e o capô, e a porca pentagonal do topo
    k.cilindro(g, 0.17, 0.17, 0.03, v, 0, 0.655, 0, 16)
    k.cilindro(g, 0.035, 0.035, 0.05, mt, 0, 0.83, 0, 5)
    if (o.sombra) k.sombraBlob(g, 0, 0, 0.8)
    k.colisorCilindro(g, 0, 0.42, 0, 0.24, 0.84)
    return g
  }
}

// Caçamba de lixo: comprida no x, frente (+z) inclinada com grafite, traseira reta na parede.
// Corpo afunilado (mais largo em cima), aba de reforço na boca, duas tampas de plástico com
// dobradiça atrás, nervuras na frente, encaixes de empilhadeira nas laterais e quatro rodízios.
// tampas: abertura de cada tampa em radianos ([esquerda, direita]; 0 = fechada)
export const cacamba = {
  id: 'cacamba',
  nome: 'Caçamba',
  categoria: 'Rua',
  opcoes: { grafite: 'grafiteTags', tampas: [0, 0], sombra: true },
  variantes: [
    { nome: 'Caçamba lisa', opcoes: { grafite: null } },
    { nome: 'Caçamba entreaberta', opcoes: { tampas: [0, 0.55] } }
  ],
  criar(k, o) {
    const g = k.grupo()
    const corpo = k.m('cacamba')
    const metal = k.m('metal')
    const plastico = k.m('tampaCacamba')
    const C = 2 // comprimento (x)
    const base = 0.18 // altura do fundo (rodízios embaixo)
    const boca = 1.22 // altura da borda de cima
    const tras = -0.52
    const frenteBaixo = 0.42
    const frenteCima = 0.6
    const inclinacao = Math.atan2(frenteCima - frenteBaixo, boca - base)

    // Corpo: perfil lateral extrudado ao longo do x
    const perfil = new THREE.Shape()
    perfil.moveTo(-tras, base) // (forma: x = -z do mundo, y = y)
    perfil.lineTo(-frenteBaixo, base)
    perfil.lineTo(-frenteCima, boca)
    perfil.lineTo(-tras, boca)
    perfil.closePath()
    const geo = new THREE.ExtrudeGeometry(perfil, { depth: C, bevelEnabled: false })
    geo.rotateY(Math.PI / 2)
    geo.translate(-C / 2, 0, 0)
    k.malha(g, geo, corpo)

    // Aba de reforço em volta da boca
    const aba = 0.07
    k.caixa(g, C + 0.08, aba, 0.07, metal, 0, boca - aba / 2, tras - 0.02)
    k.caixa(g, C + 0.08, aba, 0.07, metal, 0, boca - aba / 2, frenteCima + 0.02)
    for (const s of [-1, 1]) k.caixa(g, 0.07, aba, frenteCima - tras + 0.1, metal, s * (C / 2 + 0.02), boca - aba / 2, (frenteCima + tras) / 2)

    // Nervuras na frente (acompanham a inclinação) e atrás
    const zMeioFrente = (frenteBaixo + frenteCima) / 2
    for (const x of [-0.62, 0, 0.62]) {
      const nervura = k.caixa(g, 0.07, (boca - base) / Math.cos(inclinacao) - 0.12, 0.05, corpo, x, (base + boca) / 2, zMeioFrente + 0.02)
      nervura.rotation.x = inclinacao
      k.caixa(g, 0.07, boca - base - 0.12, 0.05, corpo, x, (base + boca) / 2, tras - 0.02)
    }
    // Faixa de reforço horizontal na frente, perto do fundo
    k.caixa(g, C + 0.02, 0.1, 0.06, metal, 0, base + 0.12, frenteBaixo + 0.03).rotation.x = inclinacao

    // Encaixes de empilhadeira nas laterais
    for (const s of [-1, 1]) {
      k.caixa(g, 0.1, 0.16, 0.95, metal, s * (C / 2 + 0.05), 0.78, (tras + frenteCima) / 2 - 0.02)
      // a boca do encaixe fica nas pontas (frente e trás), por onde o garfo entra
      for (const ponta of [-1, 1]) {
        k.caixa(g, 0.07, 0.11, 0.02, k.m('escuro'), s * (C / 2 + 0.05), 0.78, (tras + frenteCima) / 2 - 0.02 + ponta * 0.476, { sombra: false })
      }
    }

    // Fundo, chassi e quatro rodízios
    k.caixa(g, C - 0.1, 0.06, frenteBaixo - tras - 0.06, metal, 0, base - 0.03, (frenteBaixo + tras) / 2)
    for (const x of [-0.82, 0.82]) {
      for (const z of [tras + 0.16, frenteBaixo - 0.14]) {
        k.caixa(g, 0.1, 0.05, 0.1, metal, x, base - 0.07, z) // placa do rodízio
        k.caixa(g, 0.03, 0.09, 0.06, metal, x - 0.04, 0.1, z) // garfo
        k.caixa(g, 0.03, 0.09, 0.06, metal, x + 0.04, 0.1, z)
        k.cilindro(g, 0.065, 0.065, 0.045, k.m('borracha'), x, 0.065, z, 12).rotation.z = Math.PI / 2
      }
    }

    // Tampas: duas metades com dobradiça na borda de trás
    const larguraTampa = C / 2 - 0.02
    const fundoTampa = frenteCima - tras + 0.12
    const yDobradica = boca + 0.03
    o.tampas.forEach((abertura, i) => {
      const s = i === 0 ? -1 : 1
      const x = s * (C / 4)
      const pivo = new THREE.Group()
      pivo.position.set(x, yDobradica, tras - 0.05)
      pivo.rotation.x = -abertura
      g.add(pivo)
      k.caixa(pivo, larguraTampa, 0.05, fundoTampa, plastico, 0, 0, fundoTampa / 2)
      for (const dx of [-0.25, 0.25]) k.caixa(pivo, 0.08, 0.035, fundoTampa - 0.18, plastico, dx, 0.04, fundoTampa / 2) // frisos
      k.caixa(pivo, larguraTampa - 0.1, 0.035, 0.06, plastico, 0, 0.04, fundoTampa - 0.08) // borda da frente
      k.caixa(pivo, 0.3, 0.05, 0.05, plastico, 0, -0.02, fundoTampa + 0.01) // pegador
      // dobradiças
      for (const dx of [-0.32, 0.32]) k.cilindro(g, 0.035, 0.035, 0.16, metal, x + dx, yDobradica, tras - 0.06, 10).rotation.z = Math.PI / 2
      // Tampa aberta: o corpo é maciço, então a boca vira um vão escuro com sacos saindo
      if (abertura > 0) {
        k.caixa(g, larguraTampa - 0.04, 0.004, frenteCima - tras - 0.06, k.m('escuro'), x, boca + 0.003, (tras + frenteCima) / 2, { sombra: false })
        k.usar(sacoLixo, { sombra: false }, g, { x: x - 0.15, y: boca - 0.3, z: 0.05 })
        k.usar(sacoLixo, { tamanho: 0.26, sombra: false }, g, { x: x + 0.22, y: boca - 0.25, z: -0.15 })
        if (abertura > 0.3) k.colisor(g, x, boca + 0.35, tras + 0.3, larguraTampa, 0.7, 0.6)
      }
    })

    // Grafite na frente inclinada
    const mat = o.grafite && k.grafite(o.grafite)
    if (mat) {
      const pintura = k.plano(g, 1.55, 0.72, mat, 0, (base + boca) / 2 + 0.05, zMeioFrente + 0.06)
      pintura.rotation.x = inclinacao
    }

    if (o.sombra) k.sombraBlob(g, 0, 0.04, 2.7, 1.7)
    k.colisor(g, 0, 0.65, 0.04, C + 0.1, 1.3, frenteCima - tras + 0.1)
    return g
  }
}

export const lataLixo = {
  id: 'lataLixo',
  nome: 'Lata de lixo',
  categoria: 'Rua',
  opcoes: { sombra: true },
  criar(k, o) {
    const g = k.grupo()
    const c = k.m('lataLixo')
    const mt = k.m('metal')
    // Lata de metal de rua (~Ø 0,56 × 0,75): corpo afunilado com frisos, tampa abaulada e alças
    k.cilindro(g, 0.28, 0.25, 0.75, c, 0, 0.375, 0, 24)
    for (const [y, r] of [[0.18, 0.258], [0.38, 0.265], [0.58, 0.273]]) {
      k.malha(g, new THREE.TorusGeometry(r, 0.012, 6, 32), c, 0, y, 0).rotation.x = Math.PI / 2
    }
    k.cilindro(g, 0.3, 0.3, 0.04, mt, 0, 0.77, 0, 24) // aba da tampa
    k.cilindro(g, 0.12, 0.29, 0.06, mt, 0, 0.82, 0, 24) // tampa abaulada
    k.caixa(g, 0.14, 0.025, 0.03, mt, 0, 0.875, 0) // pegador
    for (const s of [-1, 1]) k.caixa(g, 0.02, 0.04, 0.02, mt, s * 0.06, 0.855, 0)
    for (const s of [-1, 1]) k.caixa(g, 0.03, 0.03, 0.14, mt, s * 0.29, 0.62, 0) // alças laterais
    if (o.sombra) k.sombraBlob(g, 0, 0, 0.85)
    k.colisorCilindro(g, 0, 0.44, 0, 0.3, 0.88)
    return g
  }
}

export const sacoLixo = {
  id: 'sacoLixo',
  nome: 'Saco de lixo',
  categoria: 'Rua',
  opcoes: { tamanho: 0.32, sombra: true },
  variantes: [{ nome: 'Saco pequeno', opcoes: { tamanho: 0.24 } }],
  criar(k, o) {
    const g = k.grupo()
    const s = o.tamanho
    const mat = k.m('sacoLixo')
    const saco = k.malha(g, new THREE.DodecahedronGeometry(s, 1), mat, 0, s * 0.65, 0)
    // variação com Math.random: o menu depende da sequência exata do k.rand()
    saco.rotation.y = Math.random() * Math.PI * 2
    saco.scale.set(1 + Math.random() * 0.15, 0.75, 0.9 + Math.random() * 0.1)
    // Nó amarrado com as duas orelhas da boca do saco
    const topo = s * 0.65 + s * 0.75
    k.cilindro(g, 0.02, 0.055, 0.09, mat, 0, topo + 0.02, 0, 8)
    for (const sx of [-1, 1]) {
      const orelha = k.malha(g, new THREE.ConeGeometry(0.035, 0.1, 6), mat, sx * 0.035, topo + 0.09, 0)
      orelha.rotation.z = -sx * 0.7
    }
    if (o.sombra) k.sombraBlob(g, 0, 0, s * 2.6)
    return g
  }
}

// Ponto de lixo: duas latas e um saco caído
export const pontoDeLixo = {
  id: 'pontoDeLixo',
  nome: 'Ponto de lixo',
  categoria: 'Rua',
  opcoes: {},
  criar(k) {
    const g = k.grupo()
    for (const s of [-1, 1]) k.usar(lataLixo, {}, g, { x: s * 0.55, rotY: s * 0.5 })
    k.usar(sacoLixo, { sombra: false }, g, { z: 0.6 })
    k.usar(sacoLixo, { tamanho: 0.24, sombra: false }, g, { x: 0.95, z: 0.5 })
    return g
  }
}

export const caixote = {
  id: 'caixote',
  nome: 'Caixote',
  categoria: 'Rua',
  opcoes: { tamanho: 0.75, sombra: true },
  variantes: [{ nome: 'Caixote pequeno', opcoes: { tamanho: 0.6 } }],
  criar(k, o) {
    const g = k.grupo()
    const s = o.tamanho
    k.caixa(g, s, s, s, k.m('madeiraCaixote'), 0, s / 2, 0)
    // Moldura: cantoneiras, travessas em cima/embaixo nas 4 faces e a diagonal na frente e atrás
    const mE = k.m('madeiraEscura')
    const e = 0.06 // largura da ripa
    const f = 0.012 // quanto a ripa sai da face
    const dentro = s / 2 + f - e // onde acaba a cantoneira
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.caixa(g, e, s, e, mE, sx * (s / 2 + f - e / 2), s / 2, sz * (s / 2 + f - e / 2))
    for (const y of [e / 2, s - e / 2]) {
      for (const sz of [-1, 1]) k.caixa(g, 2 * dentro, e, f, mE, 0, y, sz * (s / 2 + f / 2))
      for (const sx of [-1, 1]) k.caixa(g, f, e, 2 * dentro, mE, sx * (s / 2 + f / 2), y, 0)
    }
    const vao = s - 2 * e
    for (const sz of [-1, 1]) {
      const diagonal = k.caixa(g, Math.hypot(vao, vao) - e, e, f * 0.8, mE, 0, s / 2, sz * (s / 2 + f * 0.4))
      diagonal.rotation.z = (Math.PI / 4) * sz
    }
    if (o.sombra) k.sombraBlob(g, 0, 0, s * 1.9)
    k.colisor(g, 0, s / 2, 0, s, s, s)
    return g
  }
}

export const pilhaCaixotes = {
  id: 'pilhaCaixotes',
  nome: 'Pilha de caixotes',
  categoria: 'Rua',
  opcoes: {},
  criar(k) {
    const g = k.grupo()
    k.usar(caixote, { sombra: false }, g, { x: -0.4, rotY: (k.rand() - 0.5) * 0.08 })
    k.usar(caixote, { sombra: false }, g, { x: 0.42, z: 0.1, rotY: (k.rand() - 0.5) * 0.08 })
    k.usar(caixote, { tamanho: 0.7, sombra: false }, g, { y: 0.75, z: 0.05, rotY: 0.4 })
    k.sombraBlob(g, 0, 0, 2.2, 1.4)
    return g
  }
}

// Face de cima da tampa de bueiro (grelha + "RATEL"), uma por kit
function faceTampa(k) {
  k.extras.rua_tampaFace ??= () => new THREE.MeshStandardMaterial({ map: k.tex('tampaBueiro'), color: 0xb0b0c0, roughness: 0.5, metalness: 0.55 })
  return k.m('rua_tampaFace')
}

// Bueiro com vapor subindo: tampa rente ao chão, aro de ferro e o vapor saindo pela fresta
export const bueiro = {
  id: 'bueiro',
  nome: 'Bueiro com vapor',
  categoria: 'Rua',
  opcoes: { particulas: 9, cor: 0x9ea3d6 },
  criar(k, o) {
    const g = k.grupo()
    const ferro = k.m('ferro')
    k.malha(g, new THREE.CylinderGeometry(0.36, 0.36, 0.02, 32), [ferro, faceTampa(k), ferro], 0, 0.01, 0)
    const fresta = k.malha(g, new THREE.RingGeometry(0.36, 0.378, 32), k.m('escuro'), 0, 0.006, 0, { sombra: false })
    fresta.rotation.x = -Math.PI / 2
    const aro = k.malha(g, new THREE.RingGeometry(0.378, 0.44, 32), ferro, 0, 0.007, 0, { sombra: false })
    aro.rotation.x = -Math.PI / 2
    const vapor = []
    for (let n = 0; n < o.particulas; n++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: k.mancha(), color: o.cor, transparent: true, depthWrite: false }))
      s.renderOrder = 2
      g.add(s)
      vapor.push({ s, fase: n / o.particulas, deriva: k.rand() - 0.5 })
    }
    const atualizar = (t) => {
      for (const p of vapor) {
        const vida = (t * 0.3 + p.fase) % 1
        p.s.position.set(p.deriva * vida * 1.5, 0.3 + vida * 3, Math.sin(t + p.fase * 6) * 0.2 * vida)
        p.s.scale.setScalar(0.5 + vida * 1.8)
        p.s.material.opacity = Math.sin(vida * Math.PI) * 0.22
      }
    }
    atualizar(0) // já nasce na posição certa (a caixa do objeto não pega os sprites na origem)
    k.animar(g, atualizar)
    return g
  }
}

// Tampa de bueiro arrancada, largada no chão (Ø ~0,76).
// inclinacao (rad): tomba pra +x com a borda baixa encostando no y = 0 (apoiada na beira de um buraco)
export const tampaBueiro = {
  id: 'tampaBueiro',
  nome: 'Tampa de bueiro',
  categoria: 'Rua',
  opcoes: { sombra: true, inclinacao: 0, raio: 0.38 },
  criar(k, o) {
    const g = k.grupo()
    const R = o.raio
    const h = 0.06
    const ferro = k.m('ferro')
    const tampa = k.malha(g, new THREE.CylinderGeometry(R, R, h, 32), [ferro, faceTampa(k), ferro], 0, 0, 0)
    tampa.rotation.z = -o.inclinacao
    tampa.position.y = R * Math.sin(o.inclinacao) + (h / 2) * Math.cos(o.inclinacao)
    if (o.sombra) k.sombraBlob(g, 0, 0, R * 2.5, R * 2.5, 0.8)
    return g
  }
}

export const lataSpray = {
  id: 'lataSpray',
  nome: 'Lata de spray',
  categoria: 'Rua',
  opcoes: { cor: 0xb5e48c, deitada: false, sombra: true },
  variantes: [
    { nome: 'Spray rosa', opcoes: { cor: 0xf72585 } },
    { nome: 'Spray caído', opcoes: { cor: 0x4cc9f0, deitada: true } }
  ],
  // Lata de spray ~1,5× a real (Ø 10 × 25 cm, a real tem Ø 6,6 × 20) pra ler de longe
  criar(k, o) {
    const g = k.grupo()
    const lata = new THREE.Group()
    const nomeTinta = 'rua_spray_' + new THREE.Color(o.cor).getHexString()
    k.extras[nomeTinta] ??= () => new THREE.MeshStandardMaterial({ color: o.cor, roughness: 0.35, metalness: 0.5 })
    const nomeRotulo = nomeTinta + '_rotulo'
    k.extras[nomeRotulo] ??= () => new THREE.MeshStandardMaterial({ color: new THREE.Color(o.cor).multiplyScalar(0.4), roughness: 0.6 })
    k.extras.rua_plasticoBranco ??= () => new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.4 })
    const tinta = k.m(nomeTinta)
    const al = k.m('aluminio')
    k.malha(lata, new THREE.CylinderGeometry(0.05, 0.05, 0.2, 20), tinta)
    k.malha(lata, new THREE.CylinderGeometry(0.052, 0.052, 0.05, 20), k.m(nomeRotulo), 0, -0.03, 0) // faixa do rótulo
    k.malha(lata, new THREE.TorusGeometry(0.048, 0.005, 6, 20), al, 0, -0.1, 0).rotation.x = Math.PI / 2 // aro do fundo
    const ombro = k.malha(lata, new THREE.SphereGeometry(0.05, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2), tinta, 0, 0.1, 0)
    ombro.scale.y = 0.45
    k.malha(lata, new THREE.TorusGeometry(0.02, 0.006, 6, 16), al, 0, 0.123, 0).rotation.x = Math.PI / 2 // aro do pescoço
    k.malha(lata, new THREE.CylinderGeometry(0.014, 0.014, 0.025, 10), k.m('rua_plasticoBranco'), 0, 0.14, 0) // bico
    k.caixa(lata, 0.006, 0.006, 0.004, k.m('escuro'), 0, 0.145, 0.0145, { sombra: false }) // furo do bico
    lata.position.set(o.deitada ? 0.025 : 0, o.deitada ? 0.05 : 0.1, 0)
    lata.rotation.z = o.deitada ? Math.PI / 2 : 0
    g.add(lata)
    if (o.sombra) k.sombraBlob(g, 0, 0, o.deitada ? 0.34 : 0.2, 0.2)
    return g
  }
}

// Respingo de tinta: mancha de contorno líquido (curvas suaves), pingos em volta e poeira de spray.
// Math.random: o desenho não pode mexer na sequência do k.rand() (o menu depende dela)
function texturaRespingo(cor) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')
  ctx.fillStyle = cor
  ctx.globalAlpha = 0.85
  const N = 40
  const bruto = Array.from({ length: N }, () => 50 + Math.random() * 26)
  const r = bruto.map((v, i) => (bruto[(i + N - 1) % N] + 2 * v + bruto[(i + 1) % N]) / 4)
  const p = r.map((v, i) => [128 + Math.cos((i / N) * Math.PI * 2) * v, 128 + Math.sin((i / N) * Math.PI * 2) * v])
  const meio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  ctx.beginPath()
  ctx.moveTo(...meio(p[N - 1], p[0]))
  for (let i = 0; i < N; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], ...meio(p[i], p[(i + 1) % N]))
  ctx.fill()
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2
    const d = 70 + Math.random() * 50
    ctx.beginPath()
    ctx.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 2 + Math.random() * 9, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 0.35
  for (let i = 0; i < 400; i++) ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

// Respingo de tinta no chão
export const respingo = {
  id: 'respingo',
  nome: 'Respingo de tinta',
  categoria: 'Rua',
  opcoes: { cor: '#f72585', tamanho: 1.1 },
  variantes: [
    { nome: 'Respingo lima', opcoes: { cor: '#b5e48c' } },
    { nome: 'Respingo azul', opcoes: { cor: '#4cc9f0' } }
  ],
  criar(k, o) {
    const g = k.grupo()
    const nome = 'rua_respingo_' + o.cor
    k.extras[nome] ??= () =>
      new THREE.MeshStandardMaterial({ map: texturaRespingo(o.cor), transparent: true, roughness: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    const d = k.plano(g, o.tamanho, o.tamanho, k.m(nome), 0, 0.015, 0)
    d.rotation.set(-Math.PI / 2, 0, k.rand() * Math.PI * 2) // o único k.rand() daqui: manter
    return g
  }
}

// Seta grafitada no chão: aponta pra +x do componente
export const setaGrafite = {
  id: 'setaGrafite',
  nome: 'Seta grafitada',
  categoria: 'Rua',
  opcoes: { largura: 1.9 },
  criar(k, o) {
    const g = k.grupo()
    const mapa = k.tex('seta')
    const seta = k.plano(
      g,
      o.largura,
      o.largura / 2,
      // o brilho vem da própria imagem: lima brilha lima, o contorno rosa brilha rosa
      new THREE.MeshStandardMaterial({ map: mapa, emissiveMap: mapa, emissive: 0xffffff, emissiveIntensity: 0.12, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      0,
      0.016,
      0
    )
    seta.rotation.x = -Math.PI / 2
    return g
  }
}

// Mancha de óleo: contorno irregular, escorridos e pingos (branco com alfa; o material tinge)
function texturaOleo() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')
  ctx.filter = 'blur(5px)'
  const borrao = (x, y, r, a) => {
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, `rgba(255,255,255,${a})`)
    gr.addColorStop(0.7, `rgba(255,255,255,${a * 0.85})`)
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gr
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  borrao(128, 128, 70, 0.9)
  for (let i = 0; i < 7; i++) {
    const a = Math.random() * Math.PI * 2
    const d = 25 + Math.random() * 45
    borrao(128 + Math.cos(a) * d, 128 + Math.sin(a) * d * 0.8, 22 + Math.random() * 30, 0.7 + Math.random() * 0.25)
  }
  ctx.filter = 'blur(1.5px)'
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  for (let i = 0; i < 9; i++) {
    const a = Math.random() * Math.PI * 2
    const d = 95 + Math.random() * 25
    ctx.beginPath()
    ctx.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 2 + Math.random() * 5, 0, Math.PI * 2)
    ctx.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export const manchaOleo = {
  id: 'manchaOleo',
  nome: 'Mancha de óleo',
  categoria: 'Rua',
  opcoes: { largura: 1.6, profundidade: 1.1 },
  criar(k, o) {
    const g = k.grupo()
    // escura e meio brilhante, com o furta-cor do óleo (iridescência) pegando o neon
    k.extras.rua_oleo ??= () =>
      new THREE.MeshPhysicalMaterial({
        color: 0x07070a,
        map: texturaOleo(),
        roughness: 0.4,
        metalness: 0,
        specularIntensity: 0.3,
        iridescence: 0.6,
        iridescenceIOR: 1.4,
        iridescenceThicknessRange: [200, 500],
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1
      })
    const m = k.plano(g, o.largura, o.profundidade, k.m('rua_oleo'), 0, 0.012, 0)
    m.rotation.set(-Math.PI / 2, 0, (Math.random() - 0.5) * 0.6) // gira pouco: mantém largura × profundidade
    return g
  }
}
