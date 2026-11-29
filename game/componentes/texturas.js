import * as THREE from 'three'
import { hex } from '../fases/texturasNeon'

// Texturas desenhadas em canvas usadas pelos componentes.
// Todas são chamadas pelo kit (k.tex), que guarda uma cópia por cena.

function tela(w, h = w) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return [canvas, canvas.getContext('2d')]
}

function textura(canvas, { anisotropia = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = anisotropia
  return t
}

// Redemoinho dos portais: centro claro e braços em espiral (o material tinge com a cor)
export function vortice() {
  const [c, ctx] = tela(256)
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.25, '#a0a0a0')
  g.addColorStop(0.7, '#383838')
  g.addColorStop(1, '#9a9a9a')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'
  ctx.lineWidth = 7
  for (let braco = 0; braco < 5; braco++) {
    ctx.beginPath()
    for (let k = 0; k < 64; k++) {
      const a = braco * ((Math.PI * 2) / 5) + k * 0.085
      const x = 128 + Math.cos(a) * k * 2
      const y = 128 + Math.sin(a) * k * 2
      k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
    }
    ctx.stroke()
  }
  return textura(c)
}

// Letreiro de loja: número grande (Knewave) + nome (Permanent Marker) em tubo neon
export function letreiroLoja(numero, nome, cor, aceso) {
  const [c, ctx] = tela(1024, 300)
  const css = aceso ? hex(cor) : '#3b3644'
  ctx.fillStyle = '#0c0b12'
  ctx.fillRect(0, 0, 1024, 300)
  ctx.lineJoin = 'round'
  ctx.textBaseline = 'middle'
  const tubo = (desenhar) => {
    if (aceso) {
      ctx.shadowColor = css
      ctx.shadowBlur = 16
      ctx.fillStyle = ctx.strokeStyle = css
      desenhar()
      ctx.shadowBlur = 4
      ctx.globalAlpha = 0.28
      ctx.fillStyle = ctx.strokeStyle = '#ffffff'
      desenhar()
      ctx.globalAlpha = 1
      ctx.shadowBlur = 0
    } else {
      ctx.fillStyle = ctx.strokeStyle = css
      desenhar()
    }
  }
  ctx.lineWidth = 8
  tubo(() => ctx.strokeRect(14, 14, 996, 272))
  ctx.textAlign = 'center'
  ctx.font = '230px Knewave, Impact, sans-serif'
  tubo(() => ctx.fillText(String(numero), 160, 160))
  ctx.font = `${nome.length > 5 ? 120 : 150}px "Permanent Marker", "Arial Black", sans-serif`
  tubo(() => ctx.fillText(nome, 620, 158))
  return textura(c)
}

// Placa "de bandeira" (presa de lado na parede), letras empilhadas
export function placaVertical(texto, cor, aceso) {
  const letras = texto.split('')
  const [c, ctx] = tela(160, 60 + letras.length * 120)
  const css = aceso ? hex(cor) : '#3b3644'
  ctx.fillStyle = '#0c0b12'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '110px Knewave, Impact, sans-serif'
  ctx.lineWidth = 6
  for (const passe of aceso ? [css, '#ffffff'] : [css]) {
    ctx.shadowColor = css
    ctx.shadowBlur = aceso ? (passe === css ? 24 : 4) : 0
    ctx.globalAlpha = passe === '#ffffff' ? 0.75 : 1
    ctx.fillStyle = ctx.strokeStyle = passe
    ctx.strokeRect(10, 10, c.width - 20, c.height - 20)
    letras.forEach((l, i) => ctx.fillText(l, 80, 92 + i * 120))
  }
  const t = textura(c)
  t.userData.proporcao = c.width / c.height
  return t
}

// Selo redondo com um número
export function seloNumero(numero, cor, aceso) {
  const [c, ctx] = tela(256)
  const css = aceso ? hex(cor) : '#3b3644'
  ctx.fillStyle = '#0c0b12'
  ctx.beginPath()
  ctx.arc(128, 128, 120, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = 10
  ctx.strokeStyle = ctx.fillStyle = css
  ctx.shadowColor = css
  ctx.shadowBlur = aceso ? 14 : 0
  ctx.beginPath()
  ctx.arc(128, 128, 104, 0, Math.PI * 2)
  ctx.stroke()
  ctx.font = '170px Knewave, Impact, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(numero), 128, 140)
  return textura(c)
}

// Tela de fliperama: labirinto em pixel art neon
export function telaArcade(cor) {
  const [c, ctx] = tela(96, 80)
  ctx.fillStyle = '#05040a'
  ctx.fillRect(0, 0, 96, 80)
  ctx.fillStyle = hex(cor)
  for (let y = 4; y < 76; y += 8) {
    for (let x = 4; x < 92; x += 8) {
      if (Math.random() < 0.35) ctx.fillRect(x, y, 8, 2)
      if (Math.random() < 0.35) ctx.fillRect(x, y, 2, 8)
    }
  }
  ctx.fillStyle = '#ffd23f'
  ctx.fillRect(44, 36, 6, 6)
  ctx.fillStyle = '#ffffff'
  for (let i = 0; i < 18; i++) ctx.fillRect(4 + Math.floor(Math.random() * 11) * 8 + 3, 4 + Math.floor(Math.random() * 9) * 8 + 3, 2, 2)
  const t = textura(c)
  t.magFilter = THREE.NearestFilter
  return t
}

// Couro capitonê: losangos com botões
export function capitone() {
  const [c, ctx] = tela(256)
  ctx.fillStyle = '#8a8a8a'
  ctx.fillRect(0, 0, 256, 256)
  const passo = 64
  for (let y = -passo; y < 256 + passo; y += passo / 2) {
    for (let x = -passo; x < 256 + passo; x += passo) {
      const cx = x + ((y / (passo / 2)) % 2 ? passo / 2 : 0)
      const g = ctx.createRadialGradient(cx, y, 2, cx, y, passo * 0.55)
      g.addColorStop(0, '#ffffff')
      g.addColorStop(1, '#5a5a5a')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(cx, y - passo / 2)
      ctx.lineTo(cx + passo / 2, y)
      ctx.lineTo(cx, y + passo / 2)
      ctx.lineTo(cx - passo / 2, y)
      ctx.closePath()
      ctx.fill()
    }
  }
  ctx.fillStyle = '#2a2a2a'
  for (let y = 0; y <= 256; y += passo / 2) {
    for (let x = (y / (passo / 2)) % 2 ? 0 : passo / 2; x <= 256; x += passo) {
      ctx.beginPath()
      ctx.arc(x, y, 3.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const t = textura(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1, 2.2)
  return t
}

export function listras(a, b) {
  const [c, ctx] = tela(256, 32)
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? a : b
    ctx.fillRect(i * 32, 0, 32, 32)
  }
  return textura(c)
}

// Faixa zebrada amarela e preta desenhada em anel (casa com o UV do RingGeometry)
export function zebrada() {
  const [c, ctx] = tela(512)
  const n = 56
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? '#e8b923' : '#121216'
    ctx.beginPath()
    ctx.moveTo(256, 256)
    ctx.arc(256, 256, 256, (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2)
    ctx.closePath()
    ctx.fill()
  }
  return textura(c)
}

// Fundo do poço: escuro no meio, vermelho na borda
export function poco() {
  const [c, ctx] = tela(256)
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, '#000000')
  g.addColorStop(0.55, '#14030a')
  g.addColorStop(0.85, '#7a0a22')
  g.addColorStop(1, '#ff2a4a')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  return textura(c)
}

// Cone de luz falso: feixe difuso que abre pra baixo (um plano no lugar de uma SpotLight)
export function cone() {
  const W = 128
  const H = 256
  const [c, ctx] = tela(W, H)
  for (let y = 0; y < H; y++) {
    const t = y / H
    const meia = 6 + t * 58
    const forca = Math.pow(1 - t, 1.6) * Math.min(1, t * 6)
    const g = ctx.createLinearGradient(W / 2 - meia, 0, W / 2 + meia, 0)
    g.addColorStop(0, 'rgba(255,255,255,0)')
    g.addColorStop(0.5, `rgba(255,255,255,${0.9 * forca})`)
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(W / 2 - meia, y, meia * 2, 1)
  }
  return textura(c)
}

// Respingo de spray: mancha central, gotas em volta e névoa de pontinhos
export function respingo(cor) {
  const [c, ctx] = tela(256)
  ctx.fillStyle = cor
  ctx.globalAlpha = 0.85
  ctx.beginPath()
  for (let k = 0; k <= 24; k++) {
    const a = (k / 24) * Math.PI * 2
    const r = 50 + Math.random() * 26
    ctx.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r)
  }
  ctx.fill()
  for (let k = 0; k < 26; k++) {
    const a = Math.random() * Math.PI * 2
    const r = 70 + Math.random() * 50
    ctx.beginPath()
    ctx.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2 + Math.random() * 9, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 0.35
  for (let k = 0; k < 400; k++) ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5)
  return textura(c)
}

// Seta de spray (lima com contorno rosa) apontando pra direita da imagem
export function seta() {
  const [c, ctx] = tela(512, 256)
  const desenho = () => {
    ctx.beginPath()
    ctx.moveTo(40, 100)
    ctx.lineTo(300, 92)
    ctx.lineTo(296, 40)
    ctx.lineTo(470, 128)
    ctx.lineTo(300, 214)
    ctx.lineTo(304, 160)
    ctx.lineTo(44, 156)
    ctx.closePath()
  }
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#f72585'
  ctx.lineWidth = 22
  desenho()
  ctx.stroke()
  ctx.fillStyle = '#b5e48c'
  desenho()
  ctx.fill()
  ctx.strokeStyle = '#12131c'
  ctx.lineWidth = 5
  desenho()
  ctx.stroke()
  ctx.fillStyle = '#ffffff'
  ctx.globalAlpha = 0.5
  ctx.fillRect(70, 108, 200, 8)
  return textura(c)
}

// Escotilha: chapa xadrez de aço, anel de faixas de perigo e um "R" verde no meio
export function escotilha() {
  const [c, ctx] = tela(512)
  ctx.fillStyle = '#2b2d36'
  ctx.fillRect(0, 0, 512, 512)
  for (let y = 0; y < 512; y += 24) {
    for (let x = (y / 24) % 2 ? 12 : 0; x < 512; x += 24) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(Math.PI / 4)
      ctx.fillStyle = '#4a4d5c'
      ctx.fillRect(-7, -2, 14, 4)
      ctx.fillStyle = '#1b1c24'
      ctx.fillRect(-7, 2, 14, 1.5)
      ctx.restore()
    }
  }
  for (let k = 0; k < 900; k++) {
    ctx.fillStyle = `rgba(${Math.random() < 0.3 ? '120,60,30' : '10,10,14'},${Math.random() * 0.35})`
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 5, 2 + Math.random() * 5)
  }
  ctx.save()
  ctx.beginPath()
  ctx.arc(256, 256, 250, 0, Math.PI * 2)
  ctx.arc(256, 256, 205, 0, Math.PI * 2, true)
  ctx.clip()
  for (let k = -512; k < 1024; k += 44) {
    ctx.fillStyle = '#f2c230'
    ctx.beginPath()
    ctx.moveTo(k, 0)
    ctx.lineTo(k + 22, 0)
    ctx.lineTo(k + 22 + 512, 512)
    ctx.lineTo(k + 512, 512)
    ctx.fill()
  }
  ctx.restore()
  ctx.font = 'bold 210px Knewave, Impact, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 18
  ctx.strokeStyle = '#f72585'
  ctx.strokeText('R', 256, 262)
  ctx.fillStyle = '#b5e48c'
  ctx.fillText('R', 256, 262)
  ctx.fillStyle = '#8a8d9c'
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2
    ctx.beginPath()
    ctx.arc(256 + Math.cos(a) * 190, 256 + Math.sin(a) * 190, 7, 0, Math.PI * 2)
    ctx.fill()
  }
  return textura(c)
}

// Tampa de bueiro: ferro com anéis, grade em losango e "RATEL" fundido
export function tampaBueiro() {
  const [c, ctx] = tela(256)
  ctx.fillStyle = '#3a3b46'
  ctx.fillRect(0, 0, 256, 256)
  ctx.save()
  ctx.beginPath()
  ctx.arc(128, 128, 104, 0, Math.PI * 2)
  ctx.clip()
  ctx.strokeStyle = '#5c5e6e'
  ctx.lineWidth = 5
  for (let k = -256; k < 512; k += 22) {
    ctx.beginPath()
    ctx.moveTo(k, 0)
    ctx.lineTo(k + 256, 256)
    ctx.moveTo(k, 256)
    ctx.lineTo(k + 256, 0)
    ctx.stroke()
  }
  ctx.restore()
  ctx.strokeStyle = '#6e7082'
  for (const r of [118, 104, 46]) {
    ctx.lineWidth = r === 104 ? 6 : 9
    ctx.beginPath()
    ctx.arc(128, 128, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.fillStyle = '#2a2b33'
  ctx.beginPath()
  ctx.arc(128, 128, 42, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#7a7c8e'
  ctx.font = 'bold 26px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('RATEL', 128, 129)
  return textura(c)
}

// Faixa de sombra de contato: preto em cima (encostado na parede) sumindo pra baixo
export function contato() {
  const [c, ctx] = tela(4, 128)
  const g = ctx.createLinearGradient(0, 0, 0, 128)
  g.addColorStop(0, 'rgba(0,0,0,0.75)')
  g.addColorStop(0.35, 'rgba(0,0,0,0.3)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 4, 128)
  return new THREE.CanvasTexture(c)
}

// Sombra redonda e suave embaixo de objeto
export function sombra() {
  const [c, ctx] = tela(128)
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(0,0,0,0.7)')
  g.addColorStop(0.5, 'rgba(0,0,0,0.35)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

// Gradiente do fundo do poço do portal do chão
export function gradientePoco() {
  const [c, ctx] = tela(4, 128)
  const g = ctx.createLinearGradient(0, 0, 0, 128)
  g.addColorStop(0, '#1b1c2b')
  g.addColorStop(0.5, '#0a0a12')
  g.addColorStop(1, '#1d6b52')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 4, 128)
  return textura(c)
}

// ---- Porta de cofre do chefão

// Tampo da escotilha: chapa xadrez antiderrapante gasta, com ferrugem nas bordas e marcas de
// pisada no meio. Mapeada pelo UV da tampa do cilindro (o círculo inteiro cabe na imagem).
export function chapaCofre() {
  const S = 1024
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = S
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#5a5e6a'
  ctx.fillRect(0, 0, S, S)
  // ruído de chapa
  for (let i = 0; i < 9000; i++) {
    const v = 70 + Math.random() * 40
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 10},0.25)`
    ctx.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 3, 1 + Math.random() * 2)
  }
  // relevo em gota (padrão xadrez antiderrapante), alternando a direção
  const passo = 30
  for (let y = 0; y < S + passo; y += passo) {
    for (let x = 0; x < S + passo; x += passo) {
      const imp = (x / passo + y / passo) % 2 === 0
      ctx.save()
      ctx.translate(x + (imp ? 0 : passo / 2), y)
      ctx.rotate(imp ? Math.PI / 4 : -Math.PI / 4)
      ctx.fillStyle = 'rgba(160,166,180,0.55)'
      ctx.beginPath()
      ctx.ellipse(0, -1, 11, 3, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(20,20,26,0.5)'
      ctx.beginPath()
      ctx.ellipse(0, 2, 11, 2.5, 0, 0, Math.PI)
      ctx.fill()
      ctx.restore()
    }
  }
  // desgaste no meio (pisada) e ferrugem na borda
  const gasto = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.38)
  gasto.addColorStop(0, 'rgba(150,152,160,0.22)')
  gasto.addColorStop(1, 'rgba(150,152,160,0)')
  ctx.fillStyle = gasto
  ctx.fillRect(0, 0, S, S)
  for (let i = 0; i < 70; i++) {
    const ang = Math.random() * Math.PI * 2
    const raio = S * (0.36 + Math.random() * 0.14)
    const x = S / 2 + Math.cos(ang) * raio
    const y = S / 2 + Math.sin(ang) * raio
    const r = 15 + Math.random() * 55
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgba(${110 + Math.random() * 40},${50 + Math.random() * 20},22,0.55)`)
    g.addColorStop(1, 'rgba(90,40,20,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  // riscos radiais das lâminas abrindo e fechando
  ctx.lineWidth = 1
  for (let i = 0; i < 160; i++) {
    const ang = Math.random() * Math.PI * 2
    const r1 = S * (0.1 + Math.random() * 0.3)
    const r2 = r1 + S * (0.03 + Math.random() * 0.1)
    ctx.strokeStyle = Math.random() < 0.5 ? 'rgba(190,195,205,0.18)' : 'rgba(10,10,14,0.3)'
    ctx.beginPath()
    ctx.moveTo(S / 2 + Math.cos(ang) * r1, S / 2 + Math.sin(ang) * r1)
    ctx.lineTo(S / 2 + Math.cos(ang + 0.02) * r2, S / 2 + Math.sin(ang + 0.02) * r2)
    ctx.stroke()
  }
  // manchas de óleo / sujeira
  for (let i = 0; i < 14; i++) {
    const x = S * (0.2 + Math.random() * 0.6)
    const y = S * (0.2 + Math.random() * 0.6)
    const r = 20 + Math.random() * 60
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, 'rgba(12,12,16,0.35)')
    g.addColorStop(1, 'rgba(12,12,16,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

// Aço usinado: anéis concêntricos finos (marca do torno), pra faixa do meio da porta do cofre
export function usinado() {
  const S = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = S
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#7a7e8a'
  ctx.fillRect(0, 0, S, S)
  for (let r = 2; r < S * 0.72; r += 1.5) {
    const v = 105 + Math.random() * 50
    ctx.strokeStyle = `rgba(${v},${v + 3},${v + 12},${0.25 + Math.random() * 0.3})`
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(S / 2, S / 2, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * S
    const y = Math.random() * S
    const r = 10 + Math.random() * 40
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, 'rgba(20,18,22,0.3)')
    g.addColorStop(1, 'rgba(20,18,22,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

// Mostrador do segredo: marcações e números gravados em latão escuro
export function mostrador() {
  const S = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = S
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S / 2)
  g.addColorStop(0, '#2a2620')
  g.addColorStop(1, '#14120f')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, S, S)
  ctx.translate(S / 2, S / 2)
  for (let i = 0; i < 100; i++) {
    const a = (i / 100) * Math.PI * 2
    const grande = i % 10 === 0
    ctx.strokeStyle = grande ? '#e8d49a' : '#a8946a'
    ctx.lineWidth = grande ? 3 : 1.4
    ctx.beginPath()
    ctx.moveTo(Math.sin(a) * 118, -Math.cos(a) * 118)
    ctx.lineTo(Math.sin(a) * (grande ? 98 : 106), -Math.cos(a) * (grande ? 98 : 106))
    ctx.stroke()
    if (grande) {
      ctx.save()
      ctx.rotate(a)
      ctx.fillStyle = '#e8d49a'
      ctx.font = 'bold 18px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(String(i), 0, -76)
      ctx.restore()
    }
  }
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
