import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Componentes do fliperama (fase 1): o corredor gigante de jogos e tudo que o jogador
// pega, quebra ou evita nele. Só o desenho mora aqui; a regra (quando mata, quando o
// guarda vê) fica em game/fases/perigos.js, que move as peças pela userData.api.
//
// Exceções de origem ao contrato do kit (anotadas em cada um):
// - caixaArcade e moeda: centradas no próprio meio (a Fase posiciona pelo centro)
// - machadoGigante e garraPelucia: origem no ponto de fixação do teto (pendurados)

const CORES = [0xf72585, 0x4cc9f0, 0xb5e48c, 0xffd23f, 0xa64dff]

// Cache por kit (um por cena): textura e material criados uma vez e divididos entre as peças
function cache(k, chave, criar) {
  const c = (k.arcade ??= new Map())
  if (!c.has(chave)) c.set(chave, criar())
  return c.get(chave)
}

function canvas(w, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

function textura(c, repetir = false) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

const hex = (cor) => '#' + new THREE.Color(cor).getHexString()

// ---------- texturas ----------

// Carpete clássico de fliperama: fundo escuro com formas neon espalhadas (3 m por repetição)
function texCarpete() {
  const [c, ctx] = canvas(512)
  ctx.fillStyle = '#0e0b22'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 9000; i++) {
    const v = 14 + Math.random() * 18
    ctx.fillStyle = `rgba(${v},${v - 4},${v + 26},0.6)`
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2)
  }
  const cores = ['#f72585', '#4cc9f0', '#b5e48c', '#ffd23f', '#a64dff']
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  for (let i = 0; i < 46; i++) {
    const x = Math.random() * 512
    const y = Math.random() * 512
    const r = 10 + Math.random() * 18
    const cor = cores[i % cores.length]
    ctx.strokeStyle = cor
    ctx.fillStyle = cor
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.random() * Math.PI * 2)
    ctx.beginPath()
    switch (i % 5) {
      case 0: // triângulo
        ctx.moveTo(0, -r)
        ctx.lineTo(r * 0.9, r * 0.6)
        ctx.lineTo(-r * 0.9, r * 0.6)
        ctx.closePath()
        ctx.stroke()
        break
      case 1: // anel
        ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2)
        ctx.stroke()
        break
      case 2: // zigue-zague
        ctx.moveTo(-r, 0)
        for (let k = 1; k <= 4; k++) ctx.lineTo(-r + (k * r) / 2, k % 2 ? -r * 0.4 : r * 0.4)
        ctx.stroke()
        break
      case 3: // bolinhas
        for (let k = 0; k < 3; k++) ctx.fillRect(k * 9 - 9, -2, 5, 5)
        break
      default: // risco
        ctx.moveTo(-r, -r * 0.3)
        ctx.quadraticCurveTo(0, r, r, -r * 0.3)
        ctx.stroke()
    }
    ctx.restore()
  }
  return textura(c, true)
}

// Painel escuro de parede (2 m x 4 m por repetição): placas com junta e desgaste
function texPainel() {
  const [c, ctx] = canvas(256, 512)
  const g = ctx.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#1a1534')
  g.addColorStop(1, '#251c45')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 512)
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.25})`
    ctx.fillRect(Math.random() * 256, Math.random() * 512, 2, 2)
  }
  ctx.fillStyle = 'rgba(0,0,0,0.6)'
  ctx.fillRect(0, 0, 4, 512) // junta vertical
  ctx.fillRect(0, 254, 256, 4) // junta horizontal
  ctx.fillStyle = 'rgba(255,255,255,0.05)'
  ctx.fillRect(4, 0, 2, 512)
  for (const y of [40, 300]) for (const x of [24, 232]) {
    ctx.fillStyle = '#3a3358'
    ctx.beginPath()
    ctx.arc(x, y, 4, 0, Math.PI * 2)
    ctx.fill()
  }
  return textura(c, true)
}

// Teto: grade escura com painéis de luz (4 m por repetição)
function texTeto() {
  const [c, ctx] = canvas(256)
  ctx.fillStyle = '#07060e'
  ctx.fillRect(0, 0, 256, 256)
  for (const [x, y] of [[24, 24], [152, 24], [24, 152], [152, 152]]) {
    const g = ctx.createLinearGradient(x, y, x + 80, y + 80)
    g.addColorStop(0, '#c9c3ff')
    g.addColorStop(1, '#8f86e8')
    ctx.fillStyle = g
    ctx.fillRect(x, y, 80, 80)
    ctx.strokeStyle = '#2a2448'
    ctx.lineWidth = 4
    ctx.strokeRect(x, y, 80, 80)
    ctx.beginPath()
    ctx.moveTo(x + 40, y)
    ctx.lineTo(x + 40, y + 80)
    ctx.moveTo(x, y + 40)
    ctx.lineTo(x + 80, y + 40)
    ctx.stroke()
  }
  return textura(c, true)
}

// Fundo do abismo: grade neon sumindo no escuro (2 m por repetição)
function texGrade() {
  const [c, ctx] = canvas(128)
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, 128, 128)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 3
  ctx.strokeRect(0, 0, 128, 128)
  return textura(c, true)
}

// Caixa de madeira com o selo da moeda; de pulo com seta; de ferro com rebites
function texCaixa(tipo) {
  const [c, ctx] = canvas(128)
  if (tipo === 'ferro') {
    const g = ctx.createLinearGradient(0, 0, 128, 128)
    g.addColorStop(0, '#6a6e7c')
    g.addColorStop(1, '#3a3d48')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    ctx.strokeStyle = '#25272e'
    ctx.lineWidth = 8
    ctx.strokeRect(4, 4, 120, 120)
    ctx.beginPath()
    ctx.moveTo(8, 8)
    ctx.lineTo(120, 120)
    ctx.moveTo(120, 8)
    ctx.lineTo(8, 120)
    ctx.lineWidth = 6
    ctx.stroke()
    ctx.fillStyle = '#9a9eaa'
    for (const [x, y] of [[14, 14], [114, 14], [14, 114], [114, 114], [64, 64]]) {
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, Math.PI * 2)
      ctx.fill()
    }
    return textura(c)
  }
  ctx.fillStyle = '#a8703c'
  ctx.fillRect(0, 0, 128, 128)
  for (let y = 0; y < 128; y += 32) {
    ctx.fillStyle = y % 64 ? '#9a6434' : '#b57a42'
    ctx.fillRect(0, y, 128, 30)
    ctx.fillStyle = 'rgba(60,30,10,0.5)'
    ctx.fillRect(0, y + 30, 128, 2)
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(70,35,12,${Math.random() * 0.3})`
      ctx.fillRect(Math.random() * 128, y + Math.random() * 30, 10 + Math.random() * 20, 1)
    }
  }
  ctx.strokeStyle = '#5a3416'
  ctx.lineWidth = 12
  ctx.strokeRect(6, 6, 116, 116)
  ctx.fillStyle = '#3a2008'
  for (const [x, y] of [[12, 12], [116, 12], [12, 116], [116, 116]]) ctx.fillRect(x - 3, y - 3, 6, 6)
  if (tipo === 'pulo') {
    ctx.fillStyle = '#b5e48c'
    ctx.beginPath()
    ctx.moveTo(64, 22)
    ctx.lineTo(100, 62)
    ctx.lineTo(76, 62)
    ctx.lineTo(76, 104)
    ctx.lineTo(52, 104)
    ctx.lineTo(52, 62)
    ctx.lineTo(28, 62)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#2a4a10'
    ctx.lineWidth = 4
    ctx.stroke()
  } else {
    ctx.fillStyle = '#ffd23f'
    ctx.beginPath()
    ctx.arc(64, 64, 26, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#8a5a00'
    ctx.lineWidth = 5
    ctx.stroke()
    ctx.fillStyle = '#8a5a00'
    ctx.font = 'bold 34px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('R', 64, 66)
  }
  return textura(c)
}

// Degradê do feixe de luz: forte na lanterna, some na ponta
function texFeixe() {
  const [c, ctx] = canvas(4, 128)
  const g = ctx.createLinearGradient(0, 0, 0, 128)
  g.addColorStop(0, 'rgba(255,255,255,0.05)')
  g.addColorStop(0.15, 'rgba(255,255,255,0.9)')
  g.addColorStop(1, 'rgba(255,255,255,0.15)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 4, 128)
  return textura(c)
}

// ---------- estrutura do corredor ----------

// Piso do corredor: bloco que desce até o fundo do abismo, carpete em cima e friso neon
// nas beiradas (marca onde acaba o chão). Origem no y = 0 do mundo; topo e base absolutos.
export const pisoArcade = {
  id: 'pisoArcade',
  nome: 'Piso de fliperama',
  categoria: 'Arcade',
  // frisoFrente / frisoTras: friso na ponta +z / -z (desligue onde outro piso encosta)
  opcoes: { largura: 9, comprimento: 6, topo: 0, base: -4, cor: 0xf72585, bordasLaterais: false, frisoFrente: true, frisoTras: true },
  variantes: [{ nome: 'Pilar de fliperama', opcoes: { largura: 3, comprimento: 3, cor: 0x4cc9f0, bordasLaterais: true } }],
  criar(k, o) {
    const g = k.grupo()
    const h = o.topo - o.base
    const carpete = cache(k, 'carpete', texCarpete).clone()
    carpete.repeat.set(o.largura / 3, o.comprimento / 3)
    carpete.needsUpdate = true
    const lado = cache(k, 'ladoPiso', () => new THREE.MeshStandardMaterial({ color: 0x15122a, roughness: 0.8 }))
    const topo = new THREE.MeshStandardMaterial({ map: carpete, roughness: 0.95 })
    k.malha(g, new THREE.BoxGeometry(o.largura, h, o.comprimento), [lado, lado, topo, lado, lado, lado], 0, o.base + h / 2, 0)
    const friso = k.brilho(o.cor, 0.85)
    for (const s of [-1, 1]) {
      if (s > 0 ? o.frisoFrente : o.frisoTras) k.caixa(g, o.largura, 0.06, 0.06, friso, 0, o.topo - 0.02, s * (o.comprimento / 2 + 0.01), { sombra: false })
      if (o.bordasLaterais) k.caixa(g, 0.06, 0.06, o.comprimento, friso, s * (o.largura / 2 + 0.01), o.topo - 0.02, 0, { sombra: false })
    }
    k.colisor(g, 0, o.base + h / 2, 0, o.largura, h, o.comprimento)
    return g
  }
}

// Parede do corredor: painéis escuros com rodapé e faixa neon. A parede é o plano z = 0.
export const paredeArcade = {
  id: 'paredeArcade',
  nome: 'Parede de fliperama',
  categoria: 'Arcade',
  opcoes: { comprimento: 8, altura: 10, base: -4, corBaixo: 0xf72585, corAlto: 0x4cc9f0 },
  criar(k, o) {
    const g = k.grupo()
    const h = o.altura - o.base
    const mapa = cache(k, 'painel', texPainel).clone()
    mapa.repeat.set(o.comprimento / 2, h / 4)
    mapa.needsUpdate = true
    k.caixa(g, o.comprimento, h, 0.5, new THREE.MeshStandardMaterial({ map: mapa, roughness: 0.7 }), 0, o.base + h / 2, -0.25)
    k.caixa(g, o.comprimento, 0.08, 0.05, k.brilho(o.corBaixo, 0.8), 0, 0.3, 0.02, { sombra: false })
    k.caixa(g, o.comprimento, 0.06, 0.05, k.brilho(o.corAlto, 0.75), 0, 4.2, 0.02, { sombra: false })
    k.colisor(g, 0, o.base + h / 2, -0.25, o.comprimento, h, 0.5)
    return g
  }
}

// Teto com painéis de luz (sem colisão: a câmera nunca sobe até ele). Origem no plano do teto.
export const tetoArcade = {
  id: 'tetoArcade',
  nome: 'Teto de painéis',
  categoria: 'Arcade',
  opcoes: { largura: 10, comprimento: 12 },
  criar(k, o) {
    const g = k.grupo()
    const mapa = cache(k, 'teto', texTeto).clone()
    mapa.repeat.set(o.largura / 4, o.comprimento / 4)
    mapa.needsUpdate = true
    const teto = k.plano(g, o.largura, o.comprimento, new THREE.MeshBasicMaterial({ map: mapa, color: 0x8a84b8 }))
    teto.rotation.x = Math.PI / 2 // olha pra baixo
    return g
  }
}

// Fundo do abismo: escuro com grade neon fraca (quem cai vê o "vazio" do jogo)
export const fundoAbismo = {
  id: 'fundoAbismo',
  nome: 'Fundo do abismo',
  categoria: 'Arcade',
  opcoes: { largura: 10, comprimento: 12, cor: 0xa64dff },
  criar(k, o) {
    const g = k.grupo()
    const mapa = cache(k, 'grade', texGrade).clone()
    mapa.repeat.set(o.largura / 2, o.comprimento / 2)
    mapa.needsUpdate = true
    const chao = k.plano(g, o.largura, o.comprimento, new THREE.MeshBasicMaterial({ map: mapa, color: k.neon(o.cor, 0.35) }))
    chao.rotation.x = -Math.PI / 2
    return g
  }
}

// ---------- coisas de jogo ----------

// Caixa que se quebra (normal), quica alto (pulo) ou não quebra (ferro). Centrada no meio, 0,9 m.
export const caixaArcade = {
  id: 'caixaArcade',
  nome: 'Caixa do fliperama',
  categoria: 'Arcade',
  opcoes: { tipo: 'normal' },
  variantes: [
    { nome: 'Caixa de pulo', opcoes: { tipo: 'pulo' } },
    { nome: 'Caixa de ferro', opcoes: { tipo: 'ferro' } }
  ],
  criar(k, o) {
    const g = k.dinamico(k.grupo())
    const material = cache(k, 'caixa:' + o.tipo, () =>
      new THREE.MeshStandardMaterial({ map: texCaixa(o.tipo), roughness: o.tipo === 'ferro' ? 0.45 : 0.85, metalness: o.tipo === 'ferro' ? 0.5 : 0 })
    )
    k.caixa(g, 0.9, 0.9, 0.9, material)
    if (o.tipo === 'pulo') k.caixa(g, 0.92, 0.05, 0.92, k.brilho(k.PALETA.lima, 0.8), 0, 0.43, 0, { sombra: false })
    return g
  }
}

// Material dos pedaços de caixa quebrada
export function materialLasca(k) {
  return cache(k, 'lasca', () => new THREE.MeshStandardMaterial({ color: 0x9a6434, roughness: 0.9 }))
}

// "R" do Ratel em relevo (contorno com o furo da barriga do R), ~26 cm de altura
function formaR() {
  const r = new THREE.Shape()
  r.moveTo(-0.08, -0.13)
  r.lineTo(-0.08, 0.13)
  r.lineTo(0.03, 0.13)
  r.quadraticCurveTo(0.1, 0.13, 0.1, 0.062)
  r.quadraticCurveTo(0.1, 0.005, 0.042, -0.004)
  r.lineTo(0.105, -0.13)
  r.lineTo(0.048, -0.13)
  r.lineTo(-0.008, -0.012)
  r.lineTo(-0.03, -0.012)
  r.lineTo(-0.03, -0.13)
  r.closePath()
  const furo = new THREE.Path()
  furo.moveTo(-0.03, 0.035)
  furo.lineTo(0.025, 0.035)
  furo.quadraticCurveTo(0.05, 0.035, 0.05, 0.062)
  furo.quadraticCurveTo(0.05, 0.09, 0.025, 0.09)
  furo.lineTo(-0.03, 0.09)
  furo.closePath()
  r.holes.push(furo)
  return r
}

// Moeda 3D gordinha: borda boleada e serrilhada, aro saltado, face rebaixada e o R em relevo
// nos dois lados. Uma geometria e um material só = uma draw call por moeda.
function geometriaMoeda() {
  const R = 0.3
  // perfil (raio, altura) do centro da face de cima até o centro da face de baixo
  const cima = [[0, 0.03], [0.19, 0.03], [0.205, 0.036], [0.22, 0.05], [0.262, 0.052], [0.282, 0.048], [0.294, 0.04], [0.3, 0.026]]
  const perfil = [...cima, ...cima.map(([r, y]) => [r, -y]).reverse()]
    .reverse() // de baixo pra cima: faces pra fora
    .map(([r, y]) => new THREE.Vector2(r, y))
  const disco = new THREE.LatheGeometry(perfil, 72)
  // serrilha na borda: o raio de quem está no costado sobe e desce em volta
  const pos = disco.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const r = Math.hypot(x, z)
    if (r < R - 0.007) continue
    const ang = Math.atan2(z, x)
    const f = 1 + 0.022 * Math.cos(ang * 36)
    pos.setX(i, x * f)
    pos.setZ(i, z * f)
  }
  disco.computeVertexNormals()
  disco.rotateX(Math.PI / 2) // de pé, face pra +z
  const plano = disco.toNonIndexed()
  disco.dispose()
  const relevo = () =>
    new THREE.ExtrudeGeometry(formaR(), { depth: 0.024, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.007, bevelSegments: 2, curveSegments: 8 }).scale(1.12, 1.12, 1)
  const frente = relevo().translate(0, 0, 0.022)
  const verso = relevo().translate(0, 0, 0.022).rotateY(Math.PI) // lido certo dos dois lados
  for (const g of [frente, verso]) g.deleteAttribute('uv')
  plano.deleteAttribute('uv')
  return mergeGeometries([plano, frente, verso])
}

// "Matcap" de ouro: a moeda brilha dourada em qualquer luz (o jogo não tem mapa de ambiente,
// e metal de verdade sem ambiente sai marrom). Brilho em cima à esquerda e reflexo quente embaixo.
function matcapOuro() {
  const [c, ctx] = canvas(256)
  const base = ctx.createRadialGradient(118, 112, 8, 128, 128, 128)
  base.addColorStop(0, '#fff6c4')
  base.addColorStop(0.28, '#ffd84a')
  base.addColorStop(0.62, '#f0a81c')
  base.addColorStop(0.86, '#a85e08')
  base.addColorStop(1, '#4a2402')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 256, 256)
  // reflexo quente de baixo (rua molhada) e o estouro de luz de cima
  const baixo = ctx.createRadialGradient(150, 222, 4, 150, 222, 70)
  baixo.addColorStop(0, 'rgba(255,190,90,0.85)')
  baixo.addColorStop(1, 'rgba(255,190,90,0)')
  ctx.fillStyle = baixo
  ctx.fillRect(0, 0, 256, 256)
  const brilho = ctx.createRadialGradient(84, 70, 2, 84, 70, 46)
  brilho.addColorStop(0, 'rgba(255,255,250,1)')
  brilho.addColorStop(0.35, 'rgba(255,250,215,0.75)')
  brilho.addColorStop(1, 'rgba(255,240,180,0)')
  ctx.fillStyle = brilho
  ctx.fillRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// Moeda dourada de pé (gira em volta do eixo vertical). Centrada no meio.
export const moeda = {
  id: 'moeda',
  nome: 'Moeda',
  categoria: 'Arcade',
  opcoes: {},
  criar(k) {
    const g = k.dinamico(k.grupo())
    const geo = cache(k, 'geoMoeda', geometriaMoeda)
    const ouro = cache(k, 'ouroMatcap', () => new THREE.MeshMatcapMaterial({ matcap: matcapOuro() }))
    k.malha(g, geo, ouro, 0, 0, 0, { sombra: false })
    return g
  }
}

// Totem de checkpoint: coluna com tela de "SAVE" e anel que acende (api.ativar)
export const checkpointArcade = {
  id: 'checkpointArcade',
  nome: 'Checkpoint (save)',
  categoria: 'Arcade',
  opcoes: { ativo: false },
  variantes: [{ nome: 'Checkpoint salvo', opcoes: { ativo: true } }],
  criar(k, o) {
    const g = k.dinamico(k.grupo())
    k.cilindro(g, 0.32, 0.38, 0.14, k.m('aco'), 0, 0.07, 0, 20)
    k.cilindro(g, 0.07, 0.07, 1.6, k.m('aluminio'), 0, 0.9, 0, 10)
    k.caixa(g, 0.5, 0.36, 0.14, k.m('plasticoArcade'), 0, 1.75, 0)
    const luz = new THREE.MeshBasicMaterial({ color: k.neon(0xff3b5c, 0.8) })
    const tela = k.plano(g, 0.4, 0.26, luz, 0, 1.75, 0.075)
    const anel = k.malha(g, new THREE.TorusGeometry(0.42, 0.03, 8, 40), luz, 0, 0.16, 0, { sombra: false })
    anel.rotation.x = -Math.PI / 2
    let pulso = 0
    const ativar = () => {
      luz.color.copy(k.neon(k.PALETA.lima, 0.85))
      pulso = 1
    }
    if (o.ativo) ativar()
    k.animar(g, (t, dt) => {
      pulso = Math.max(0, pulso - dt * 2)
      const s = 1 + Math.sin(pulso * Math.PI) * 0.6
      anel.scale.set(s, s, s)
      tela.scale.y = 1 + Math.sin(pulso * Math.PI) * 0.3
      anel.rotation.z = t * 0.8
    })
    g.userData.api = { ativar }
    return g
  }
}

// Pedestal do diamante (100% da fase). api.revelar(true) deixa o diamante sólido e brilhando;
// antes disso ele é só um "fantasma" do que falta.
export const pedestalDiamante = {
  id: 'pedestalDiamante',
  nome: 'Pedestal do diamante',
  categoria: 'Arcade',
  opcoes: { revelado: false },
  variantes: [{ nome: 'Diamante conquistado', opcoes: { revelado: true } }],
  criar(k, o) {
    const g = k.grupo()
    k.cilindro(g, 0.55, 0.7, 0.3, k.m('aco'), 0, 0.15, 0, 24)
    k.cilindro(g, 0.4, 0.45, 0.7, k.m('plasticoArcade'), 0, 0.65, 0, 24)
    const aro = k.malha(g, new THREE.TorusGeometry(0.45, 0.03, 8, 40), k.brilho(0x4cc9f0, 0.85), 0, 1.02, 0, { sombra: false })
    aro.rotation.x = -Math.PI / 2
    const material = new THREE.MeshStandardMaterial({ color: 0xbff6ff, emissive: 0x3ac8f0, emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.2, flatShading: true, transparent: true })
    const pedra = k.dinamico(k.malha(g, new THREE.OctahedronGeometry(0.42, 0), material, 0, 1.9, 0))
    pedra.scale.y = 1.4
    const revelar = (sim) => {
      material.opacity = sim ? 1 : 0.22
      material.emissiveIntensity = sim ? 1.1 : 0.25
      material.depthWrite = sim
    }
    revelar(o.revelado)
    k.animar(g, (t) => {
      pedra.rotation.y = t * 1.4
      pedra.position.y = 1.9 + Math.sin(t * 2) * 0.12
    })
    g.userData.api = { revelar }
    return g
  }
}

// ---------- perigos ----------

// Guarda (totem provisório, até o policial ficar pronto): corpo, quepe com giroflex e uma
// lanterna. api.mirar(alvoMundo, raio, alerta) aponta o feixe e põe o foco no chão.
export const guardaTotem = {
  id: 'guardaTotem',
  nome: 'Guarda com lanterna',
  categoria: 'Arcade',
  opcoes: { cor: 0xfff2c8 },
  criar(k, o) {
    const g = k.grupo()
    const farda = cache(k, 'farda', () => new THREE.MeshStandardMaterial({ color: 0x1c2b5e, roughness: 0.7 }))
    const pele = cache(k, 'peleGuarda', () => new THREE.MeshStandardMaterial({ color: 0x8a8fa8, roughness: 0.6 }))
    k.cilindro(g, 0.45, 0.5, 0.12, k.m('aco'), 0, 0.06, 0, 20)
    k.cilindro(g, 0.34, 0.4, 1.3, farda, 0, 0.77, 0, 16)
    k.cilindro(g, 0.36, 0.36, 0.08, k.m('borracha'), 0, 1.0, 0, 16) // cinto
    const cabeca = k.dinamico(new THREE.Group())
    cabeca.position.y = 1.45
    g.add(cabeca)
    k.malha(cabeca, new THREE.SphereGeometry(0.3, 16, 12), pele, 0, 0.12, 0)
    k.cilindro(cabeca, 0.33, 0.3, 0.16, farda, 0, 0.38, 0, 16) // quepe
    k.caixa(cabeca, 0.42, 0.04, 0.22, k.m('borracha'), 0, 0.31, 0.22) // aba
    k.caixa(cabeca, 0.1, 0.12, 0.03, k.m('latao'), 0, 0.4, 0.32) // distintivo
    k.malha(cabeca, new THREE.BoxGeometry(0.34, 0.06, 0.04), k.basico(0x05050a), 0, 0.16, 0.27) // óculos escuros
    // giroflex em cima do quepe
    const vermelho = new THREE.MeshBasicMaterial({ color: 0xff2030 })
    const azul = new THREE.MeshBasicMaterial({ color: 0x2060ff })
    k.malha(cabeca, new THREE.SphereGeometry(0.07, 10, 8), vermelho, -0.1, 0.5, 0, { sombra: false })
    k.malha(cabeca, new THREE.SphereGeometry(0.07, 10, 8), azul, 0.1, 0.5, 0, { sombra: false })
    // lanterna no ombro
    k.cilindro(cabeca, 0.09, 0.12, 0.3, k.m('aluminio'), 0.38, -0.05, 0.1, 12).rotation.x = Math.PI / 2
    const lente = k.malha(cabeca, new THREE.CircleGeometry(0.1, 16), k.basico(0xfff6d8), 0.38, -0.05, 0.26, { sombra: false })
    void lente

    // feixe (cone com o bico na lanterna) e foco no chão
    const corLuz = new THREE.Color(o.cor)
    const feixeMat = new THREE.MeshBasicMaterial({ color: corLuz.clone().multiplyScalar(0.22), alphaMap: cache(k, 'feixe', texFeixe), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    const geoFeixe = new THREE.ConeGeometry(1, 1, 28, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2)
    const feixe = k.dinamico(new THREE.Mesh(geoFeixe, feixeMat))
    feixe.renderOrder = 2
    g.add(feixe)
    const focoMat = new THREE.MeshBasicMaterial({ map: k.mancha(), color: corLuz.clone().multiplyScalar(0.75), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    const foco = k.dinamico(new THREE.Mesh(new THREE.CircleGeometry(1, 32), focoMat))
    foco.rotation.x = -Math.PI / 2
    foco.renderOrder = 2
    g.add(foco)
    const bordaFoco = k.dinamico(new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 40), new THREE.MeshBasicMaterial({ color: corLuz.clone().multiplyScalar(0.5), transparent: true, opacity: 0.6, depthWrite: false })))
    bordaFoco.rotation.x = -Math.PI / 2
    g.add(bordaFoco)

    k.animar(g, (t) => {
      const lado = Math.sin(t * 8) > 0
      vermelho.color.setHex(lado ? 0xff2030 : 0x300408)
      azul.color.setHex(lado ? 0x081030 : 0x2060ff)
    })

    const local = new THREE.Vector3()
    const origem = new THREE.Vector3()
    const alerta = new THREE.Color(0xff2a2a)
    const mirar = (alvoMundo, raio, emAlerta = false) => {
      local.copy(alvoMundo)
      g.worldToLocal(local)
      cabeca.rotation.y = Math.atan2(local.x, local.z)
      // o feixe sai da lanterna (calculada depois de virar a cabeça)
      cabeca.updateMatrixWorld(true)
      origem.set(0.38, -0.05, 0.3)
      cabeca.localToWorld(origem)
      g.worldToLocal(origem)
      feixe.position.copy(origem)
      const comprimento = origem.distanceTo(local)
      feixe.scale.set(raio, raio, comprimento)
      feixe.lookAt(g.localToWorld(local.clone()))
      foco.position.set(local.x, local.y + 0.03, local.z)
      bordaFoco.position.set(local.x, local.y + 0.035, local.z)
      foco.scale.setScalar(raio)
      bordaFoco.scale.setScalar(raio)
      const cor = emAlerta ? alerta : corLuz
      feixeMat.color.copy(cor).multiplyScalar(0.22)
      focoMat.color.copy(cor).multiplyScalar(0.75)
      bordaFoco.material.color.copy(cor).multiplyScalar(0.5)
    }
    g.userData.api = { mirar }
    k.colisorCilindro(g, 0, 0.9, 0, 0.42, 1.8)
    return g
  }
}

// Machado gigante pendurado no teto. Origem no eixo de fixação; api.angulo(a) balança o braço.
export const machadoGigante = {
  id: 'machadoGigante',
  nome: 'Machado gigante',
  categoria: 'Arcade',
  opcoes: { comprimento: 8 },
  criar(k, o) {
    const g = k.grupo()
    k.caixa(g, 1.4, 0.4, 1, k.m('aco'), 0, 0.25, 0)
    k.cilindro(g, 0.22, 0.22, 1.2, k.m('acoAro'), 0, 0, 0, 16).rotation.x = Math.PI / 2
    const braco = k.dinamico(new THREE.Group())
    g.add(braco)
    k.cilindro(braco, 0.1, 0.1, o.comprimento, k.m('ferro'), 0, -o.comprimento / 2, 0, 10)
    k.cilindro(braco, 0.26, 0.26, 0.5, k.m('acoAro'), 0, -o.comprimento, 0, 16)
    // lâmina dupla (os dois lados cortam: ele balança pros dois)
    const forma = new THREE.Shape()
    forma.moveTo(-0.22, 0.42)
    forma.quadraticCurveTo(-0.75, 0.6, -1.3, 1.05)
    forma.quadraticCurveTo(-0.95, 0, -1.3, -1.05)
    forma.quadraticCurveTo(-0.75, -0.6, -0.22, -0.42)
    forma.lineTo(0.22, -0.42)
    forma.quadraticCurveTo(0.75, -0.6, 1.3, -1.05)
    forma.quadraticCurveTo(0.95, 0, 1.3, 1.05)
    forma.quadraticCurveTo(0.75, 0.6, 0.22, 0.42)
    forma.closePath()
    const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.04, bevelSegments: 2 }).translate(0, 0, -0.06)
    const lamina = cache(k, 'lamina', () => new THREE.MeshStandardMaterial({ color: 0xc4c8d4, roughness: 0.22, metalness: 0.65 }))
    k.malha(braco, geo, lamina, 0, -o.comprimento, 0)
    // fio vermelho no gume (avisa de longe que corta)
    for (const s of [-1, 1]) {
      const gume = k.malha(braco, new THREE.BoxGeometry(0.05, 2.0, 0.16), k.brilho(0xff2a3a, 0.9), s * 1.2, -o.comprimento, 0, { sombra: false })
      gume.scale.y = 0.95
    }
    g.userData.api = { angulo: (a) => (braco.rotation.z = a) }
    return g
  }
}

// Garra de máquina de pelúcia, gigante. Origem no trilho do teto; api.descer(d, aberta)
export const garraPelucia = {
  id: 'garraPelucia',
  nome: 'Garra de pelúcia gigante',
  categoria: 'Arcade',
  opcoes: { descida: 3 },
  criar(k, o) {
    const g = k.grupo()
    k.caixa(g, 0.7, 0.35, 0.7, k.m('aco'), 0, -0.1, 0)
    const cabo = k.dinamico(k.cilindro(g, 0.04, 0.04, 1, k.m('fio'), 0, -0.5, 0, 6))
    const garra = k.dinamico(new THREE.Group())
    g.add(garra)
    const cromado = k.m('inox')
    k.cilindro(garra, 0.32, 0.42, 0.45, cromado, 0, 0, 0, 20)
    k.malha(garra, new THREE.SphereGeometry(0.42, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), cromado, 0, -0.22, 0)
    k.caixa(garra, 0.7, 0.06, 0.06, k.brilho(0xff3b5c, 0.9), 0, 0.12, 0.33, { sombra: false })
    const dedos = []
    for (let i = 0; i < 3; i++) {
      const pivo = new THREE.Group()
      pivo.rotation.y = (i / 3) * Math.PI * 2
      pivo.position.y = -0.3
      garra.add(pivo)
      const dedo = new THREE.Group()
      dedo.position.z = 0.3
      pivo.add(dedo)
      k.caixa(dedo, 0.12, 0.75, 0.1, cromado, 0, -0.35, 0)
      k.caixa(dedo, 0.12, 0.1, 0.4, cromado, 0, -0.72, -0.15)
      dedos.push(dedo)
    }
    const descer = (d, aberta = 1) => {
      cabo.scale.y = Math.max(0.01, d)
      cabo.position.y = -d / 2
      garra.position.y = -d - 0.3
      for (const dedo of dedos) dedo.rotation.x = -0.15 - aberta * 0.45
    }
    descer(o.descida)
    g.userData.api = { descer }
    return g
  }
}

// Carrinho de bate-bate: corpo colorido, para-choque de borracha e a antena com faísca
export const carrinhoBateBate = {
  id: 'carrinhoBateBate',
  nome: 'Carrinho de bate-bate',
  categoria: 'Arcade',
  opcoes: { cor: 0xf72585 },
  variantes: CORES.slice(1, 4).map((cor, i) => ({ nome: `Carrinho ${i + 2}`, opcoes: { cor } })),
  criar(k, o) {
    const g = k.grupo()
    const corpo = new THREE.MeshStandardMaterial({ color: o.cor, roughness: 0.3, metalness: 0.3 })
    k.caixa(g, 1.3, 0.45, 1.7, corpo, 0, 0.42, 0)
    k.caixa(g, 1.1, 0.35, 0.6, corpo, 0, 0.75, 0.45) // capô
    const parachoque = k.malha(g, new THREE.TorusGeometry(0.95, 0.15, 10, 32), k.m('borracha'), 0, 0.25, 0)
    parachoque.rotation.x = Math.PI / 2
    parachoque.scale.set(0.82, 1.08, 1)
    k.caixa(g, 0.9, 0.4, 0.5, k.m('estofado'), 0, 0.85, -0.35) // banco
    const volante = k.malha(g, new THREE.TorusGeometry(0.16, 0.03, 8, 20), k.m('borracha'), 0, 1.02, 0.12)
    volante.rotation.x = -0.9
    for (const s of [-1, 1]) k.malha(g, new THREE.SphereGeometry(0.08, 10, 8), k.basico(0xfff0a0), s * 0.4, 0.55, 0.86, { sombra: false })
    k.cilindro(g, 0.03, 0.03, 1.7, k.m('aluminio'), 0, 1.5, -0.7, 6)
    const faisca = k.malha(g, new THREE.SphereGeometry(0.09, 10, 8), k.basico(0xbff6ff), 0, 2.38, -0.7, { sombra: false })
    k.animar(faisca, (t) => faisca.scale.setScalar(0.7 + Math.abs(Math.sin(t * 23)) * 0.6))
    k.sombraBlob(g, 0, 0, 2, 2.4, 0.8)
    return g
  }
}

// Boca escura na parede por onde os carrinhos entram e saem (a parede continua com colisão)
export const tunelParede = {
  id: 'tunelParede',
  nome: 'Túnel na parede',
  categoria: 'Arcade',
  opcoes: { largura: 2.2, altura: 1.7, cor: 0xffd23f },
  criar(k, o) {
    const g = k.grupo()
    k.plano(g, o.largura, o.altura, k.basico(0x020204), 0, o.altura / 2, 0.03)
    const faixa = k.brilho(o.cor, 0.8)
    k.caixa(g, o.largura + 0.2, 0.1, 0.08, faixa, 0, o.altura + 0.05, 0.05, { sombra: false })
    for (const s of [-1, 1]) k.caixa(g, 0.1, o.altura, 0.08, faixa, s * (o.largura / 2 + 0.05), o.altura / 2, 0.05, { sombra: false })
    return g
  }
}
