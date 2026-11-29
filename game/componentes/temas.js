import * as THREE from 'three'

// Coletáveis com a cara de cada fase (caixa e moeda mudam, a regra é a mesma do Fase.js)
// e a chuva das fases molhadas.
//   NOODLES caixa de entrega de lámen · moeda furada (5 ienes)
//   GARAGE  caixote de ferramentas     · porca sextavada
//   HOTEL   mala de viagem             · ficha de cassino
//   BAR     engradado de cerveja       · tampinha de garrafa
//   CLUB    case de som                · mini vinil

export const ESTILOS = ['noodles', 'garage', 'hotel', 'bar', 'club']

const COR = {
  noodles: { fundo: '#e9e1d0', borda: '#b3262e', marca: '#b3262e', ferro: '#5a6070', lasca: 0xe2d6c0 },
  garage: { fundo: '#b8301f', borda: '#2a2a30', marca: '#ffd23f', ferro: '#6a6e7c', lasca: 0xa8301f },
  hotel: { fundo: '#6b3a22', borda: '#c89b3c', marca: '#efe6d8', ferro: '#4a4b58', lasca: 0x6b3a22 },
  bar: { fundo: '#f2c230', borda: '#8a5a10', marca: '#3a2008', ferro: '#5c5d6a', lasca: 0xe0b020 },
  club: { fundo: '#17151f', borda: '#c4c8d2', marca: '#ff3b5c', ferro: '#3d404c', lasca: 0x26232f }
}
export const corLasca = (estilo) => COR[estilo]?.lasca ?? 0x9a6434

function cache(k, chave, criar) {
  const c = (k.temas ??= new Map())
  if (!c.has(chave)) c.set(chave, criar())
  return c.get(chave)
}

function canvas(w, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

function textura(c) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function seta(ctx, cor) {
  ctx.fillStyle = cor
  ctx.beginPath()
  ctx.moveTo(64, 20)
  ctx.lineTo(102, 62)
  ctx.lineTo(77, 62)
  ctx.lineTo(77, 106)
  ctx.lineTo(51, 106)
  ctx.lineTo(51, 62)
  ctx.lineTo(26, 62)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'
  ctx.lineWidth = 4
  ctx.stroke()
}

// Face da caixa (128 px) de um estilo e tipo
function texCaixa(estilo, tipo) {
  const c0 = COR[estilo]
  const [c, ctx] = canvas(128)
  if (tipo === 'ferro') {
    const g = ctx.createLinearGradient(0, 0, 128, 128)
    g.addColorStop(0, c0.ferro)
    g.addColorStop(1, '#25272e')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    ctx.strokeStyle = '#1a1b20'
    ctx.lineWidth = 10
    ctx.strokeRect(5, 5, 118, 118)
    ctx.fillStyle = c0.marca
    ctx.globalAlpha = 0.85
    for (let i = -128; i < 128; i += 28) {
      ctx.beginPath()
      ctx.moveTo(i, 128)
      ctx.lineTo(i + 14, 128)
      ctx.lineTo(i + 142, 0)
      ctx.lineTo(i + 128, 0)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = '#9a9eaa'
    for (const [x, y] of [[14, 14], [114, 14], [14, 114], [114, 114]]) {
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, Math.PI * 2)
      ctx.fill()
    }
    return textura(c)
  }
  ctx.fillStyle = c0.fundo
  ctx.fillRect(0, 0, 128, 128)
  // sujeira e textura do material
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 14, 1 + Math.random() * 2)
  }
  if (estilo === 'noodles') {
    // papelão branco com faixa vermelha e a tigela de lámen
    ctx.fillStyle = c0.borda
    ctx.fillRect(0, 0, 128, 18)
    ctx.fillRect(0, 110, 128, 18)
    if (tipo !== 'pulo') {
      ctx.fillStyle = c0.marca
      ctx.beginPath()
      ctx.arc(64, 62, 30, 0, Math.PI)
      ctx.fill()
      ctx.fillRect(30, 56, 68, 6)
      ctx.strokeStyle = '#3a2008'
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(48, 28)
      ctx.lineTo(76, 54)
      ctx.moveTo(60, 24)
      ctx.lineTo(84, 52)
      ctx.stroke()
    }
  } else if (estilo === 'garage') {
    // caixote vermelho de oficina com alça e listras de aviso
    ctx.strokeStyle = c0.borda
    ctx.lineWidth = 12
    ctx.strokeRect(6, 6, 116, 116)
    ctx.fillStyle = '#1a1a1e'
    ctx.fillRect(40, 16, 48, 10)
    if (tipo !== 'pulo') {
      ctx.fillStyle = c0.marca
      ctx.font = 'bold 44px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.save()
      ctx.translate(64, 70)
      ctx.rotate(-0.5)
      ctx.fillRect(-36, -6, 72, 12) // chave inglesa estilizada
      ctx.beginPath()
      ctx.arc(-36, 0, 13, 0, Math.PI * 2)
      ctx.arc(36, 0, 13, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = c0.fundo
      ctx.fillRect(-46, -5, 12, 10)
      ctx.fillRect(34, -5, 12, 10)
      ctx.restore()
    }
  } else if (estilo === 'hotel') {
    // mala de couro: costura dourada, cantoneiras e etiquetas de viagem
    ctx.strokeStyle = c0.borda
    ctx.setLineDash([6, 5])
    ctx.lineWidth = 3
    ctx.strokeRect(12, 12, 104, 104)
    ctx.setLineDash([])
    ctx.fillStyle = c0.borda
    for (const [x, y] of [[0, 0], [104, 0], [0, 104], [104, 104]]) ctx.fillRect(x, y, 24, 24)
    if (tipo !== 'pulo') {
      for (const [x, y, r, cor] of [[44, 50, -0.3, '#efe6d8'], [80, 78, 0.25, '#4cc9f0'], [56, 86, 0.1, '#f72585']]) {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(r)
        ctx.fillStyle = cor
        ctx.fillRect(-20, -12, 40, 24)
        ctx.fillStyle = 'rgba(0,0,0,0.5)'
        ctx.fillRect(-14, -3, 28, 3)
        ctx.fillRect(-14, 4, 18, 3)
        ctx.restore()
      }
    }
  } else if (estilo === 'bar') {
    // engradado amarelo com os furos das garrafas
    ctx.strokeStyle = c0.borda
    ctx.lineWidth = 10
    ctx.strokeRect(5, 5, 118, 118)
    ctx.fillStyle = 'rgba(40,20,0,0.75)'
    for (const x of [24, 52, 80, 104]) ctx.fillRect(x - 8, 20, 14, 26)
    if (tipo !== 'pulo') {
      ctx.fillStyle = c0.marca
      ctx.font = 'bold 30px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('GELADA', 64, 92)
    }
  } else if (estilo === 'club') {
    // case preto de equipamento: cantoneira de alumínio e o alto-falante
    ctx.strokeStyle = c0.borda
    ctx.lineWidth = 8
    ctx.strokeRect(4, 4, 120, 120)
    if (tipo !== 'pulo') {
      ctx.strokeStyle = c0.marca
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.arc(64, 64, 34, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = '#05050a'
      ctx.beginPath()
      ctx.arc(64, 64, 28, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = c0.marca
      ctx.beginPath()
      ctx.arc(64, 64, 9, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  if (tipo === 'pulo') seta(ctx, '#b5e48c')
  return textura(c)
}

// Caixa da fase: quebra (normal), quica alto (pulo) ou não quebra (ferro). Centrada no meio, 0,9 m.
export const caixaTema = {
  id: 'caixaTema',
  nome: 'Caixa da fase',
  categoria: 'Coletáveis',
  opcoes: { estilo: 'noodles', tipo: 'normal' },
  variantes: ESTILOS.flatMap((estilo, i) =>
    (i === 0 ? ['pulo', 'ferro'] : ['normal', 'pulo', 'ferro']).map((tipo) => ({ nome: `Caixa ${estilo} (${tipo})`, opcoes: { estilo, tipo } }))
  ),
  criar(k, o) {
    const g = k.dinamico(k.grupo())
    const material = cache(k, `caixa:${o.estilo}:${o.tipo}`, () =>
      new THREE.MeshStandardMaterial({ map: texCaixa(o.estilo, o.tipo), roughness: o.tipo === 'ferro' ? 0.45 : 0.8, metalness: o.tipo === 'ferro' ? 0.5 : 0.05 })
    )
    k.caixa(g, 0.9, 0.9, 0.9, material)
    if (o.tipo === 'pulo') k.caixa(g, 0.92, 0.05, 0.92, k.brilho(k.PALETA.lima, 0.8), 0, 0.43, 0, { sombra: false })
    if (o.estilo === 'hotel' && o.tipo !== 'ferro') k.caixa(g, 0.34, 0.08, 0.08, k.m('latao'), 0, 0.49, 0) // alça da mala
    return g
  }
}

// ---------- moedas (de pé, face pra ±z; giram em volta do eixo vertical) ----------

function texTopo(desenhar, tamanho = 128) {
  const [c, ctx] = canvas(tamanho)
  desenhar(ctx, tamanho)
  return textura(c)
}

const MOEDAS = {
  // 5 ienes: anel dourado com furo no meio
  noodles: () => {
    const perfil = [[0.085, 0.03], [0.28, 0.03], [0.3, 0.012], [0.3, -0.012], [0.28, -0.03], [0.085, -0.03], [0.085, 0.03]].map(([r, y]) => new THREE.Vector2(r, y))
    const geo = new THREE.LatheGeometry(perfil, 36).rotateX(Math.PI / 2)
    return [geo, new THREE.MeshStandardMaterial({ color: 0xe8b43a, emissive: 0x5a3a00, roughness: 0.3, metalness: 0.55, side: THREE.DoubleSide })]
  },
  // porca sextavada com o furo da rosca
  garage: () => {
    const forma = new THREE.Shape()
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6
      const [x, y] = [Math.cos(a) * 0.3, Math.sin(a) * 0.3]
      if (i === 0) forma.moveTo(x, y)
      else forma.lineTo(x, y)
    }
    forma.closePath()
    const furo = new THREE.Path()
    furo.absarc(0, 0, 0.12, 0, Math.PI * 2, true)
    forma.holes.push(furo)
    const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1, curveSegments: 16 }).translate(0, 0, -0.06)
    return [geo, new THREE.MeshStandardMaterial({ color: 0xd2d6de, emissive: 0x2a2e38, roughness: 0.28, metalness: 0.7, flatShading: true })]
  },
  // ficha de cassino roxa com as listras na borda
  hotel: () => {
    const geo = new THREE.CylinderGeometry(0.3, 0.3, 0.07, 32).rotateX(Math.PI / 2)
    const borda = texTopo((ctx, T) => {
      ctx.fillStyle = '#7b2fd0'
      ctx.fillRect(0, 0, T, T)
      ctx.fillStyle = '#f4f0ff'
      for (let x = 0; x < T; x += T / 8) ctx.fillRect(x, 0, T / 16, T)
    })
    const face = texTopo((ctx, T) => {
      ctx.fillStyle = '#7b2fd0'
      ctx.fillRect(0, 0, T, T)
      ctx.fillStyle = '#f4f0ff'
      for (let i = 0; i < 8; i++) {
        ctx.save()
        ctx.translate(T / 2, T / 2)
        ctx.rotate((i / 8) * Math.PI * 2)
        ctx.fillRect(-6, -T / 2, 12, 18)
        ctx.restore()
      }
      ctx.strokeStyle = '#ffd23f'
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.arc(T / 2, T / 2, T * 0.3, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = '#ffd23f'
      ctx.font = `bold ${T * 0.3}px system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('R', T / 2, T / 2 + 2)
    })
    const lado = new THREE.MeshStandardMaterial({ map: borda, emissive: 0x2a0a50, roughness: 0.4 })
    const tampa = new THREE.MeshStandardMaterial({ map: face, emissive: 0x2a0a50, emissiveIntensity: 0.6, roughness: 0.4 })
    return [geo, [lado, tampa, tampa]]
  },
  // tampinha de garrafa: borda serrilhada, estrela no topo
  bar: () => {
    const geo = new THREE.CylinderGeometry(0.27, 0.31, 0.09, 21, 1).rotateX(Math.PI / 2)
    const face = texTopo((ctx, T) => {
      ctx.fillStyle = '#c8202a'
      ctx.fillRect(0, 0, T, T)
      ctx.fillStyle = '#ffd23f'
      ctx.beginPath()
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2
        const r = i % 2 ? T * 0.14 : T * 0.32
        ctx.lineTo(T / 2 + Math.cos(a) * r, T / 2 + Math.sin(a) * r)
      }
      ctx.closePath()
      ctx.fill()
    })
    const lado = new THREE.MeshStandardMaterial({ color: 0xc0c4cc, emissive: 0x30303a, roughness: 0.3, metalness: 0.6, flatShading: true })
    const tampa = new THREE.MeshStandardMaterial({ map: face, emissive: 0x401010, emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.3 })
    return [geo, [lado, tampa, tampa]]
  },
  // mini disco de vinil com selo neon
  club: () => {
    const geo = new THREE.CylinderGeometry(0.32, 0.32, 0.035, 36).rotateX(Math.PI / 2)
    const face = texTopo((ctx, T) => {
      ctx.fillStyle = '#0b0b10'
      ctx.fillRect(0, 0, T, T)
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'
      ctx.lineWidth = 1
      for (let r = T * 0.2; r < T / 2; r += 3) {
        ctx.beginPath()
        ctx.arc(T / 2, T / 2, r, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.fillStyle = '#ff3b5c'
      ctx.beginPath()
      ctx.arc(T / 2, T / 2, T * 0.18, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#0b0b10'
      ctx.beginPath()
      ctx.arc(T / 2, T / 2, T * 0.03, 0, Math.PI * 2)
      ctx.fill()
    })
    const lado = new THREE.MeshStandardMaterial({ color: 0x15151c, roughness: 0.2 })
    const tampa = new THREE.MeshStandardMaterial({ map: face, emissive: 0xff3b5c, emissiveIntensity: 0.25, emissiveMap: face, roughness: 0.18, metalness: 0.2 })
    return [geo, [lado, tampa, tampa]]
  }
}

export const moedaTema = {
  id: 'moedaTema',
  nome: 'Moeda da fase',
  categoria: 'Coletáveis',
  opcoes: { estilo: 'noodles' },
  variantes: ESTILOS.slice(1).map((estilo) => ({ nome: `Moeda ${estilo}`, opcoes: { estilo } })),
  criar(k, o) {
    const g = k.dinamico(k.grupo())
    const [geo, material] = cache(k, 'moeda:' + o.estilo, MOEDAS[o.estilo] ?? MOEDAS.noodles)
    k.malha(g, geo, material, 0, 0, 0, { sombra: false })
    return g
  }
}

// ---------- chuva ----------

// Chuva em volta do Ratel: riscos caindo numa caixa que acompanha o jogador
// (o mapa chama g.userData.api.seguir(posição) todo quadro — ver cidadeRota).
export const chuva = {
  id: 'chuva',
  nome: 'Chuva',
  categoria: 'Ambiente',
  opcoes: { quantidade: 1400, cor: 0x9fb4ff, velocidade: 17, area: 26, altura: 16, opacidade: 0.38 },
  variantes: [{ nome: 'Garoa', opcoes: { quantidade: 600, velocidade: 10, opacidade: 0.25 } }],
  criar(k, o) {
    const g = k.dinamico(k.grupo())
    const n = o.quantidade
    const pos = new Float32Array(n * 6)
    const base = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      base[i * 3] = (Math.random() - 0.5) * o.area
      base[i * 3 + 1] = Math.random() * o.altura
      base[i * 3 + 2] = (Math.random() - 0.5) * o.area
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const linhas = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: o.cor, transparent: true, opacity: o.opacidade, depthWrite: false }))
    linhas.frustumCulled = false
    g.add(linhas)
    const centro = new THREE.Vector3()
    const risco = 0.45 * (o.velocidade / 17)
    k.animar(g, (t) => {
      for (let i = 0; i < n; i++) {
        const y = (((base[i * 3 + 1] - t * o.velocidade) % o.altura) + o.altura) % o.altura
        const x = centro.x + base[i * 3]
        const z = centro.z + base[i * 3 + 2]
        const yy = centro.y - 3 + y
        const k = i * 6
        pos[k] = x
        pos[k + 1] = yy
        pos[k + 2] = z
        pos[k + 3] = x + 0.04
        pos[k + 4] = yy + risco
        pos[k + 5] = z + 0.02
      }
      geo.attributes.position.needsUpdate = true
    })
    g.userData.api = { seguir: (p) => centro.set(p.x, p.y, p.z) }
    return g
  }
}
