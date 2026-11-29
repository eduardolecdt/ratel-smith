import * as THREE from 'three'

// Texturas procedurais (canvas) do hub "beco neon": tijolo, piso molhado,
// grafite, janelas da cidade, letreiros, grade de ferro e fumaça.

function tela(largura, altura) {
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  return [canvas, canvas.getContext('2d')]
}

function textura(canvas, { cor = true, repetir = true } = {}) {
  const t = new THREE.CanvasTexture(canvas)
  if (cor) t.colorSpace = THREE.SRGBColorSpace
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

export function hex(cor) {
  return '#' + new THREE.Color(cor).getHexString()
}

function ruido(ctx, w, h, quantidade, cores) {
  for (let i = 0; i < quantidade; i++) {
    ctx.fillStyle = cores[i % cores.length]
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2)
  }
}

// Tijolo aparente velho: 512px = 2m. Devolve mapa de cor e de relevo.
export function texturaTijolo() {
  const T = 512
  const [c, ctx] = tela(T, T)
  const [cr, rel] = tela(T, T)
  ctx.fillStyle = '#1c1517'
  ctx.fillRect(0, 0, T, T)
  rel.fillStyle = '#000'
  rel.fillRect(0, 0, T, T)

  const linhas = 20
  const colunas = 8
  const ah = T / linhas
  const aw = T / colunas
  for (let l = 0; l < linhas; l++) {
    const desloc = l % 2 ? aw / 2 : 0
    for (let k = -1; k < colunas; k++) {
      const x = k * aw + desloc + 2
      const y = l * ah + 2
      const queimado = Math.random() < 0.12
      const hue = 4 + Math.random() * 14
      const sat = 28 + Math.random() * 22
      const luz = queimado ? 16 + Math.random() * 6 : 28 + Math.random() * 14
      ctx.fillStyle = `hsl(${hue}, ${sat}%, ${luz}%)`
      ctx.fillRect(x, y, aw - 4, ah - 4)
      ctx.fillStyle = 'rgba(255,255,255,0.05)'
      ctx.fillRect(x, y, aw - 4, 2)
      const g = 120 + Math.random() * 80
      rel.fillStyle = `rgb(${g},${g},${g})`
      rel.fillRect(x, y, aw - 4, ah - 4)
    }
  }
  ruido(ctx, T, T, 9000, ['rgba(0,0,0,0.35)', 'rgba(255,220,200,0.06)', 'rgba(0,0,0,0.2)'])
  ruido(rel, T, T, 6000, ['rgba(0,0,0,0.4)', 'rgba(255,255,255,0.15)'])

  // Escorridos de sujeira
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * T
    const y = Math.random() * T * 0.6
    const g = ctx.createLinearGradient(0, y, 0, y + 120 + Math.random() * 200)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(0.3, 'rgba(0,0,0,0.25)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x, y, 3 + Math.random() * 10, 320)
  }
  return { mapa: textura(c), relevo: textura(cr, { cor: false }) }
}

// Piso de concreto molhado com placas e poças: 512px = 4m.
export function texturaPiso() {
  const T = 512
  const [c, ctx] = tela(T, T)
  const [ca, asp] = tela(T, T)
  ctx.fillStyle = '#2a2c35'
  ctx.fillRect(0, 0, T, T)
  asp.fillStyle = 'rgb(170,170,170)'
  asp.fillRect(0, 0, T, T)

  const placa = T / 4
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const l = 15 + Math.random() * 6
      ctx.fillStyle = `hsl(232, 9%, ${l}%)`
      ctx.fillRect(i * placa + 2, j * placa + 2, placa - 4, placa - 4)
    }
  }
  ruido(ctx, T, T, 14000, ['rgba(0,0,0,0.3)', 'rgba(200,210,255,0.05)'])

  // Poças: mais escuras na cor e quase sem aspereza (brilham com o neon)
  for (let i = 0; i < 9; i++) {
    const x = Math.random() * T
    const y = Math.random() * T
    const r = 30 + Math.random() * 70
    for (const [alvo, cor] of [[ctx, 'rgba(20,20,40,0.12)'], [asp, 'rgba(70,70,70,1)']]) {
      const g = alvo.createRadialGradient(x, y, r * 0.2, x, y, r)
      g.addColorStop(0, cor)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      alvo.fillStyle = g
      alvo.beginPath()
      alvo.ellipse(x, y, r * 1.4, r, Math.random() * 3, 0, Math.PI * 2)
      alvo.fill()
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'
  ctx.lineWidth = 3
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath()
    ctx.moveTo(i * placa, 0)
    ctx.lineTo(i * placa, T)
    ctx.moveTo(0, i * placa)
    ctx.lineTo(T, i * placa)
    ctx.stroke()
  }
  return { mapa: textura(c), aspereza: textura(ca, { cor: false }) }
}

const PALAVRAS = ['RATEL', 'SMITH', 'KAOS', 'NOX', 'BEKO', 'RUA', 'VAPOR', 'ZUM']

// Grafite com contorno, spray e escorrido (fundo transparente)
export function texturaGrafite(cores) {
  const [c, ctx] = tela(512, 256)
  const palavra = PALAVRAS[Math.floor(Math.random() * PALAVRAS.length)]
  const cor = cores[Math.floor(Math.random() * cores.length)]
  ctx.translate(256, 135)
  ctx.rotate((Math.random() - 0.5) * 0.25)
  ctx.font = `italic 900 ${palavra.length > 4 ? 96 : 124}px "Arial Black", Impact, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'

  ctx.shadowColor = cor
  ctx.shadowBlur = 22
  ctx.strokeStyle = '#0c0a10'
  ctx.lineWidth = 20
  ctx.strokeText(palavra, 0, 0)
  ctx.shadowBlur = 0
  ctx.fillStyle = cor
  ctx.globalAlpha = 0.85
  ctx.fillText(palavra, 0, 0)
  ctx.globalAlpha = 0.5
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 3
  ctx.strokeText(palavra, -3, -3)

  ctx.globalAlpha = 0.7
  ctx.fillStyle = cor
  for (let i = 0; i < 10; i++) {
    const x = (Math.random() - 0.5) * 360
    ctx.fillRect(x, 20 + Math.random() * 20, 3, 25 + Math.random() * 60)
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 0.35
  ctx.strokeStyle = '#e8e8f0'
  ctx.lineWidth = 4
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.moveTo(Math.random() * 512, Math.random() * 256)
    ctx.quadraticCurveTo(Math.random() * 512, Math.random() * 256, Math.random() * 512, Math.random() * 256)
    ctx.stroke()
  }
  return textura(c, { repetir: false })
}

// Fachada de prédio ao longe: 256x512 px = 8m x 24m
export function texturaJanelas() {
  const [c, ctx] = tela(256, 512)
  ctx.fillStyle = '#0a0b16'
  ctx.fillRect(0, 0, 256, 512)
  const colunas = 8
  const linhas = 24
  for (let i = 0; i < colunas; i++) {
    for (let j = 0; j < linhas; j++) {
      const sorte = Math.random()
      ctx.fillStyle = sorte < 0.18 ? '#ffc970' : sorte < 0.26 ? '#7fd8ff' : sorte < 0.3 ? '#ff7ae0' : '#131729'
      ctx.globalAlpha = sorte < 0.3 ? 0.55 + Math.random() * 0.45 : 1
      ctx.fillRect(i * 32 + 8, j * (512 / linhas) + 5, 16, 11)
    }
  }
  ctx.globalAlpha = 1
  return textura(c)
}

// Letreiro neon: caixa escura com borda e texto brilhando
export function texturaLetreiro(texto, cor, vertical = false) {
  const letras = vertical ? texto.split('') : [texto]
  const w = vertical ? 128 : 128 + texto.length * 62
  const h = vertical ? 40 + letras.length * 92 : 150
  const [c, ctx] = tela(w, h)
  const css = hex(cor)
  ctx.fillStyle = '#0b0a12'
  ctx.fillRect(0, 0, w, h)
  ctx.shadowColor = css
  ctx.shadowBlur = 16
  ctx.strokeStyle = css
  ctx.lineWidth = 6
  ctx.strokeRect(10, 10, w - 20, h - 20)
  ctx.font = 'bold 84px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const passe of [css, '#ffffff']) {
    ctx.fillStyle = passe
    ctx.shadowBlur = passe === '#ffffff' ? 4 : 24
    ctx.globalAlpha = passe === '#ffffff' ? 0.75 : 1
    if (vertical) letras.forEach((l, i) => ctx.fillText(l, w / 2, 66 + i * 92))
    else ctx.fillText(texto, w / 2, h / 2 + 4)
  }
  return { textura: textura(c, { repetir: false }), proporcao: w / h }
}

// Grade de ferro enferrujada (escada de incêndio), com transparência
export function texturaGrade() {
  const [c, ctx] = tela(128, 128)
  ctx.strokeStyle = '#6a3a22'
  ctx.lineWidth = 5
  for (let x = 4; x < 128; x += 16) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, 128)
    ctx.stroke()
  }
  ctx.lineWidth = 9
  ctx.beginPath()
  ctx.moveTo(0, 5)
  ctx.lineTo(128, 5)
  ctx.stroke()
  ruido(ctx, 128, 128, 300, ['rgba(30,10,5,0.6)', 'rgba(150,80,40,0.5)'])
  return textura(c)
}

// Mancha redonda suave (fumaça, brilho, reflexo de neon)
export function texturaMancha() {
  const [c, ctx] = tela(128, 128)
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.4, 'rgba(255,255,255,0.45)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return textura(c, { repetir: false })
}

// Céu noturno: azul-marinho no alto, roxo enevoado no horizonte
// cores: de cima pra baixo (topo, 45%, 80%, horizonte)
export function texturaCeu(cores = ['#05060f', '#141532', '#2a2850', '#2e2b55']) {
  const [c, ctx] = tela(4, 256)
  const g = ctx.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, cores[0])
  g.addColorStop(0.45, cores[1])
  g.addColorStop(0.8, cores[2])
  g.addColorStop(1, cores[3])
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 4, 256)
  return textura(c, { repetir: false })
}
