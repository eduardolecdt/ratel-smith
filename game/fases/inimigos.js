import * as THREE from 'three'
import { colocar } from '../componentes/colocar'
import { lataSpray, respingo } from '../componentes/rua'
import { cascoTartaruga, skate, alvoChao, faixaAviso, estrelasTonto } from '../componentes/inimigos'
import { criarPersonagem } from '../personagens'

// Personagens-desafio das fases 2–6. Cada um tem UMA dinâmica, que o jogador aprende na hora
// (o "!" avisa antes de todo ataque e a dica aparece embaixo quando ele chega perto):
//
//   gatoLadrao     Gatão       NOODLES  dá o bote e ROUBA moedas; corre atrás e gira nele pra recuperar
//   raposaSpray    Raposa      NOODLES  lá do alto joga lata de spray onde você VAI estar (alvo no chão)
//   tartarugaCasco Casco Duro  GARAGE   se fecha no casco e vem deslizando, quicando nas paredes
//   rinoInvestida  Rino        GARAGE   mira e INVESTE em linha reta (faixa vermelha); desvia e ele fica tonto
//   loboBando      Lobão       HOTEL    paredão de lobos varrendo a rua, com UMA brecha que muda
//   coelhaSkate    Zica        BAR      atravessa a rua de skate em zigue-zague, rápida e pulando
//   oncaChefe      Pintada     CLUB     chefona: rodeia, dá bote e salto; só fica vulnerável cansada
//
// Mesmo contrato de perigos.js: f.perigos.push({ atualizar(t, dt), testar(p, ctx) → null | 'morte' }).
// p = centro do Ratel (o pé fica 0,9 m abaixo). Dica: f.dicas.push({ posicao, raio, texto(), ativa() }).

const PE = 0.9

function dinamico(g) {
  g.userData.dinamico = true
  return g
}

// Ícone flutuante (sprite) — "!" vermelho, "?" amarelo, "$" dourado…
const icones = new Map()
function icone(simbolo, fundo) {
  const chave = simbolo + fundo
  if (!icones.has(chave)) {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')
    ctx.fillStyle = fundo
    ctx.beginPath()
    ctx.arc(64, 64, 56, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 92px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(simbolo, 64, 70)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    icones.set(chave, t)
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: icones.get(chave), transparent: true, depthTest: false }))
  s.scale.set(0.55, 0.55, 1)
  s.visible = false
  s.renderOrder = 5
  return s
}

// Grupo do personagem na cena + o modelo 3D (carrega em segundo plano; sem rede vira uma cápsula)
function npc(f, id, { x, y, z, rotY = 0, cor = 0x777777, alturaAviso = 2.4, animacao = 'parado' }) {
  const g = dinamico(new THREE.Group())
  g.position.set(x, y, z)
  g.rotation.y = rotY
  f.cena.add(g)
  const aviso = icone('!', '#ff2b3a')
  aviso.position.y = alturaAviso
  g.add(aviso)
  const corpo = dinamico(new THREE.Group()) // o que gira/encolhe sem mexer no aviso
  g.add(corpo)
  const n = { g, corpo, aviso, boneco: null }
  // um "perigo" só pra saber onde o Ratel está (os personagens longe param de animar)
  if (!f.rastreioJogador) {
    f.rastreioJogador = true
    f.perigos.unshift({ atualizar() {}, testar: (p) => void (f.posJogador = p) ?? null })
  }
  ;(f.ocupados ??= []).push(new THREE.Vector3(x, y, z)) // checkpoint nenhum nasce em cima de personagem
  criarPersonagem(id, { fosco: true, animacao })
    .then((p) => {
      n.boneco = p
      corpo.add(p.objeto)
    })
    .catch(() => {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.9, 4, 10), new THREE.MeshStandardMaterial({ color: cor }))
      m.position.y = 0.85
      corpo.add(m)
    })
  n.tocar = (nome, fade = 0.15) => n.boneco?.tocar(nome, fade)
  n.atualizar = (dt, vel = null) => {
    if (!n.g.visible) return
    const p = f.posJogador
    if (p && Math.hypot(p.x - n.g.position.x, p.z - n.g.position.z) > 45) return
    n.boneco?.atualizar(dt, vel)
  }
  return n
}

// Anda de (g.position) na direção (dx, dz) sem sair da rua: tenta reto e, se bater, desvia.
// Devolve a direção que conseguiu andar (ou null).
const DESVIOS = [0, 0.5, -0.5, 1, -1, 1.6, -1.6]
function andar(g, dx, dz, vel, dt, altura, { degrau = 0.35, desviar = true, girar = true } = {}) {
  const d = Math.hypot(dx, dz) || 1
  const base = Math.atan2(dx / d, dz / d)
  for (const desvio of desviar ? DESVIOS : [0]) {
    const a = base + desvio
    const nx = g.position.x + Math.sin(a) * vel * dt
    const nz = g.position.z + Math.cos(a) * vel * dt
    const y = altura(nx, nz)
    if (y === null || Math.abs(y - g.position.y) > degrau) continue
    g.position.set(nx, y, nz)
    if (girar) g.rotation.y = a
    return [Math.sin(a), Math.cos(a)]
  }
  return null
}

// Voo de quem foi derrotado: sobe girando e some (some = esconde o grupo)
function voar(n, de, dt, estado) {
  if (!n.g.visible) return
  estado.voo.y -= 30 * dt
  n.g.position.addScaledVector(estado.voo, dt)
  n.corpo.rotation.x += dt * 9
  n.corpo.rotation.y += dt * 6
  if ((estado.tempoVoo += dt) > 1.6) n.g.visible = false
}

const pisou = (p, j, x, z, topo, raio = 0.85) => !j.noChao && j.velocidade.y < 0 && Math.hypot(p.x - x, p.z - z) < raio && p.y - PE > topo - 0.45 && p.y - PE < topo + 0.9

function dica(f, posicao, raio, texto, ativa) {
  ;(f.dicas ??= []).push({ posicao, raio, texto: typeof texto === 'function' ? texto : () => texto, ativa })
}

// =====================================================================================
// GATÃO — ladrão de moedas. Fica de tocaia na calçada; o Ratel passou perto, ele dá o bote,
// leva até 5 moedas e foge correndo um pouco mais devagar que o Ratel CORRENDO (Shift).
// Giro ou pulo nele devolve tudo. Se ele sumir (6 s), as moedas vão junto (adeus diamante).
// =====================================================================================
export function gatoLadrao(f, { x, z, rotY = 0, altura, alcance = 4.2, leva = 5 }) {
  const n = npc(f, 'gato', { x, y: altura(x, z) ?? 0, z, rotY, cor: 0xc08a3a, alturaAviso: 2.1 })
  const sacola = dinamico(new THREE.Group()) // moedas roubadas girando em volta dele
  sacola.position.y = 1.1
  n.g.add(sacola)
  const moedas = Array.from({ length: leva }, () => {
    const m = f.visual.moeda ? f.visual.moeda() : new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: 0xffc23a }))
    m.scale.setScalar(0.7)
    m.visible = false
    sacola.add(m)
    return m
  })
  const cifrao = icone('$', '#d99a12')
  cifrao.position.y = 2.1
  n.g.add(cifrao)
  let estado = 'tocaia'
  let tempo = 0
  let roubadas = 0
  let alvo = null
  const voo = { voo: new THREE.Vector3(), tempoVoo: 0 }
  const mudar = (e) => {
    estado = e
    tempo = 0
  }
  const vel = new THREE.Vector3()

  f.perigos.push({
    atualizar(t, dt) {
      tempo += dt
      vel.set(0, 0, 0)
      moedas.forEach((m, i) => {
        m.visible = i < roubadas && estado !== 'fora'
        const a = t * 4 + (i / leva) * Math.PI * 2
        m.position.set(Math.cos(a) * 0.55, Math.sin(t * 6 + i) * 0.1, Math.sin(a) * 0.55)
        m.rotation.y = t * 5
      })
      n.aviso.visible = estado === 'bote'
      cifrao.visible = estado === 'foge' && roubadas > 0 && Math.sin(t * 14) > -0.4
      if (estado === 'derrotado') {
        voar(n, null, dt, voo)
        return n.atualizar(dt)
      }
      if (estado === 'fora') return
      const dx = alvo ? alvo.x - n.g.position.x : 0
      const dz = alvo ? alvo.z - n.g.position.z : 0
      const d = alvo && Math.abs(alvo.y - PE - n.g.position.y) < 1.8 ? Math.hypot(dx, dz) : Infinity
      if (estado === 'tocaia') {
        n.tocar('parado')
        if (d < alcance) {
          mudar('bote')
          n.tocar('correr')
        }
      } else if (estado === 'bote') {
        const ok = andar(n.g, dx, dz, 10.5, dt, altura)
        if (ok) vel.set(ok[0] * 10.5, 0, ok[1] * 10.5)
        if (tempo > 0.9) mudar('foge')
      } else if (estado === 'foge') {
        n.tocar('correr')
        const ok = andar(n.g, -dx || 1, -dz || 0, 8.6, dt, altura)
        if (ok) vel.set(ok[0] * 8.6, 0, ok[1] * 8.6)
        if (tempo > 6) {
          mudar('sumindo')
        }
      } else if (estado === 'sumindo') {
        // escapou: some girando e as moedas vão junto
        n.corpo.rotation.y += dt * 20
        n.g.scale.setScalar(Math.max(0.01, 1 - tempo / 0.5))
        if (tempo > 0.5) {
          n.g.visible = false
          mudar('fora')
        }
      }
      n.atualizar(dt, vel)
    },
    testar(p, ctx) {
      alvo = p
      const j = ctx.jogador
      if (['derrotado', 'fora', 'sumindo'].includes(estado) || j.morrendo > 0) return null
      const d = Math.hypot(p.x - n.g.position.x, p.z - n.g.position.z)
      const perto = Math.abs(p.y - PE - n.g.position.y) < 1.5
      const derrubar = () => {
        if (roubadas) {
          j.frutas += roubadas
          j.aoSom('moeda')
        }
        roubadas = 0
        voo.voo.set((n.g.position.x - p.x) / (d || 1) * 8, 8, (n.g.position.z - p.z) / (d || 1) * 8)
        n.tocar('cair')
        j.aoSom('aterrissar', { forca: 14 })
        mudar('derrotado')
      }
      const pisao = pisou(p, j, n.g.position.x, n.g.position.z, n.g.position.y + 1.5)
      if ((j.giro > 0 && d < 1.7 && perto) || pisao) {
        if (pisao) j.pular(11)
        derrubar()
        return null
      }
      if (estado === 'bote' && d < 0.95 && perto) {
        roubadas = Math.min(leva, j.frutas)
        j.frutas -= roubadas
        j.aoSom('moedaEspantada')
        mudar('foge')
      }
      return null
    }
  })
  dica(f, n.g.position, 9, () => (estado === 'foge' && roubadas ? `O Gatão levou ${roubadas} moedas! Corra (Shift) e gire nele` : 'Gatão: ladrão de moedas. Gire nele antes do bote'), () => !['derrotado', 'fora', 'sumindo'].includes(estado))
}

// =====================================================================================
// RAPOSA — grafiteira lá no alto (sacada, telhado). Mira ONDE o Ratel vai estar e joga a lata
// de spray em arco; o alvo vermelho no chão acende antes. Ficar parado é morte: mude de direção.
// Quem subir até ela e girar (ou pular na cabeça) derruba.
// =====================================================================================
export function raposaSpray(f, { x, y, z, rotY = 0, altura, alcance = 13, cadencia = 2.3, voo = 1.05, cores = [0xf72585, 0xb5e48c, 0x4cc9f0] }) {
  const n = npc(f, 'raposa', { x, y, z, rotY, cor: 0xd8642a })
  const latas = cores.map((cor, i) => {
    const lata = dinamico(colocar(f, lataSpray, { cor, sombra: false }, { x, y, z }))
    lata.visible = false
    const marca = colocar(f, alvoChao, { raio: 1.25 }, { x, y: -50, z })
    const mancha = dinamico(colocar(f, respingo, { cor: '#' + new THREE.Color(cor).getHexString(), tamanho: 2.4 }, { x, y: -50, z }))
    return { lata, marca, mancha, cor, voando: false, t: 0, de: new THREE.Vector3(), ate: new THREE.Vector3(), splash: 0, i }
  })
  let espera = 1
  let alvo = null
  let derrotada = false
  const estadoVoo = { voo: new THREE.Vector3(), tempoVoo: 0 }
  let acabouDeCair = [] // latas que tocaram o chão neste passo

  f.perigos.push({
    atualizar(t, dt) {
      if (derrotada) {
        voar(n, null, dt, estadoVoo)
        n.atualizar(dt)
      }
      for (const l of latas) {
        if (l.voando) {
          l.t += dt / voo
          const k = Math.min(1, l.t)
          l.lata.position.lerpVectors(l.de, l.ate, k)
          l.lata.position.y += Math.sin(k * Math.PI) * 3.2
          l.lata.rotation.x += dt * 14
          l.marca.userData.api.mostrar(0.35 + k * 0.65, 0.7 + k * 0.3)
          if (k >= 1) {
            l.voando = false
            l.lata.visible = false
            l.marca.userData.api.mostrar(0)
            l.mancha.position.set(l.ate.x, l.ate.y + 0.03, l.ate.z)
            l.mancha.rotation.y = Math.random() * 6
            l.mancha.scale.setScalar(1)
            l.splash = 1.6
            acabouDeCair.push(l)
          }
        } else if (l.splash > 0) {
          l.splash -= dt
          if (l.splash <= 0) l.mancha.position.y = -50
        }
      }
      if (derrotada) return
      const d = alvo ? Math.hypot(alvo.x - x, alvo.z - z) : Infinity
      if (alvo && d < alcance + 4) n.g.rotation.y = Math.atan2(alvo.x - x, alvo.z - z)
      n.aviso.visible = espera < 0.45 && d < alcance
      espera = d < alcance ? espera - dt : Math.max(espera - dt, 0.45)
      if (espera <= 0 && d < alcance && alvo.y < y + 1.5) {
        const livre = latas.find((l) => !l.voando && l.splash <= 0.6)
        if (livre) {
          espera = cadencia * (0.85 + Math.random() * 0.3)
          n.tocar('giro')
          // mira na frente: onde ele vai estar quando a lata cair (nem sempre certo: ~70%)
          const v = alvo.velocidade ?? { x: 0, z: 0 }
          const tx = alvo.x + v.x * voo * 0.7
          const tz = alvo.z + v.z * voo * 0.7
          const rua = altura(tx, tz)
          const ty = rua === null ? alvo.y - PE : alvo.noChao ? Math.max(rua, alvo.y - PE) : rua // em cima de caixa, cai na caixa
          livre.de.set(x, y + 1.7, z)
          livre.ate.set(tx, ty, tz)
          livre.t = 0
          livre.voando = true
          livre.lata.visible = true
          livre.marca.position.set(tx, ty + 0.02, tz)
        }
      } else if (espera < cadencia - 0.5) n.tocar('parado')
      n.atualizar(dt)
    },
    testar(p, ctx) {
      const j = ctx.jogador
      alvo = { x: p.x, y: p.y, z: p.z, velocidade: j.velocidade, noChao: j.noChao }
      const caidas = acabouDeCair
      acabouDeCair = []
      if (j.morrendo > 0) return null
      if (!derrotada) {
        const d = Math.hypot(p.x - x, p.z - z)
        const pisouNela = pisou(p, j, x, z, y + 1.7)
        if ((j.giro > 0 && d < 1.7 && Math.abs(p.y - PE - y) < 1.4) || pisouNela) {
          if (pisouNela) j.pular(11)
          derrotada = true
          for (const l of latas) {
            l.voando = false
            l.lata.visible = false
            l.marca.userData.api.mostrar(0)
          }
          estadoVoo.voo.set(Math.sin(n.g.rotation.y) * 6, 7, Math.cos(n.g.rotation.y) * 6)
          n.tocar('cair')
          j.aoSom('aterrissar', { forca: 14 })
          n.aviso.visible = false
        }
      }
      for (const l of caidas) {
        if (Math.hypot(p.x - l.ate.x, p.z - l.ate.z) < 1.35 && Math.abs(p.y - PE - l.ate.y) < 1.4) return 'morte'
      }
      return null
    }
  })
  dica(f, n.g.position, alcance, 'Raposa: não fique parado no alvo vermelho!', () => !derrotada)
}

// =====================================================================================
// CASCO DURO — anda devagar; viu o Ratel, se fecha no casco e vem DESLIZANDO na direção dele,
// quicando nas beiradas da rua (3 quiques). Encostar no casco = morte; girar no casco REBATE
// ele pra longe; pular no casco para o giro. Parado, fica tonto: pule ou gire nele pra derrubar.
// =====================================================================================
export function tartarugaCasco(f, { x, z, rotY = 0, altura, ronda = 3, visao = 9, velocidade = 11 }) {
  const n = npc(f, 'tartaruga', { x, y: altura(x, z) ?? 0, z, rotY, cor: 0x3f7a35, alturaAviso: 1.9, animacao: 'andar' })
  const casco = colocar(f, cascoTartaruga, {}, { pai: n.g })
  casco.visible = false
  const estrelas = colocar(f, estrelasTonto, {}, { pai: n.g, y: 0.95 })
  estrelas.userData.api.ligar(false)
  const casa = n.g.position.clone()
  const rondaDir = [Math.sin(rotY), Math.cos(rotY)]
  let lado = 1
  let estado = 'anda'
  let tempo = 0
  let quiques = 0
  let alvo = null
  const dir = [0, 1]
  let vel = velocidade
  const voo = { voo: new THREE.Vector3(), tempoVoo: 0 }
  const mudar = (e) => {
    estado = e
    tempo = 0
    const fechado = ['recolhe', 'desliza', 'tonto'].includes(e)
    casco.visible = fechado
    n.corpo.visible = !fechado || e === 'derrotado'
    estrelas.userData.api.ligar(e === 'tonto')
  }

  // desliza; bateu em beirada/degrau: quica (tenta espelhar um eixo, depois o outro, depois volta)
  const deslizar = (dt) => {
    const tentativas = [dir, [-dir[0], dir[1]], [dir[0], -dir[1]], [-dir[0], -dir[1]]]
    for (const [i, [dx, dz]] of tentativas.entries()) {
      const nx = n.g.position.x + dx * vel * dt
      const nz = n.g.position.z + dz * vel * dt
      const y = altura(nx, nz)
      if (y === null || Math.abs(y - n.g.position.y) > 0.35) continue
      if (i > 0) {
        quiques++
        dir[0] = dx
        dir[1] = dz
      }
      n.g.position.set(nx, y, nz)
      return
    }
    quiques = 99
  }

  f.perigos.push({
    atualizar(t, dt) {
      tempo += dt
      if (estado === 'derrotado') {
        voar(n, null, dt, voo)
        return n.atualizar(dt)
      }
      const d = alvo && Math.abs(alvo.y - PE - n.g.position.y) < 1.6 ? Math.hypot(alvo.x - n.g.position.x, alvo.z - n.g.position.z) : Infinity
      n.aviso.visible = estado === 'recolhe' && Math.sin(t * 30) > -0.3
      if (estado === 'anda') {
        n.tocar('andar')
        const px = casa.x + rondaDir[0] * ronda * lado - n.g.position.x
        const pz = casa.z + rondaDir[1] * ronda * lado - n.g.position.z
        if (Math.hypot(px, pz) < 0.15 || !andar(n.g, px, pz, 1.2, dt, altura, { desviar: false })) lado = -lado
        if (d < visao) mudar('recolhe')
      } else if (estado === 'recolhe') {
        if (alvo) n.g.rotation.y = Math.atan2(alvo.x - n.g.position.x, alvo.z - n.g.position.z)
        casco.scale.setScalar(0.6 + Math.min(1, tempo / 0.45) * 0.4)
        if (tempo > 0.5) {
          const dx = alvo.x - n.g.position.x
          const dz = alvo.z - n.g.position.z
          const m = Math.hypot(dx, dz) || 1
          dir[0] = dx / m
          dir[1] = dz / m
          quiques = 0
          vel = velocidade
          mudar('desliza')
        }
      } else if (estado === 'desliza') {
        deslizar(dt)
        casco.userData.api.girar(t * 22)
        if (quiques > 3 || tempo > 3.4) mudar('tonto')
      } else if (estado === 'tonto') {
        casco.userData.api.girar(Math.sin(t * 3) * 0.3)
        if (tempo > 2) {
          mudar('anda')
          casa.copy(n.g.position)
        }
      }
      n.atualizar(dt)
    },
    testar(p, ctx) {
      alvo = p
      const j = ctx.jogador
      if (estado === 'derrotado' || j.morrendo > 0) return null
      const d = Math.hypot(p.x - n.g.position.x, p.z - n.g.position.z)
      const pe = p.y - PE
      const y = n.g.position.y
      const derrubar = () => {
        voo.voo.set((n.g.position.x - p.x) / (d || 1) * 8, 8, (n.g.position.z - p.z) / (d || 1) * 8)
        mudar('derrotado')
        n.tocar('cair')
        j.aoSom('aterrissar', { forca: 16 })
      }
      if (estado === 'desliza') {
        if (pisou(p, j, n.g.position.x, n.g.position.z, y + 0.8, 0.95)) {
          j.pular(11)
          j.aoSom('aterrissar', { forca: 12 })
          mudar('tonto')
          return null
        }
        if (d < 1.05 && pe < y + 0.8) {
          if (j.giro > 0) {
            // rebatido: sai mais rápido pra longe do Ratel
            dir[0] = (n.g.position.x - p.x) / (d || 1)
            dir[1] = (n.g.position.z - p.z) / (d || 1)
            vel = velocidade * 1.3
            quiques = 1
            tempo = Math.min(tempo, 1.5)
            j.aoSom('aterrissar', { forca: 10 })
            return null
          }
          return 'morte'
        }
        return null
      }
      const pisaoCasco = pisou(p, j, n.g.position.x, n.g.position.z, y + 0.8, 1)
      if (estado === 'tonto' && ((j.giro > 0 && d < 1.6 && Math.abs(pe - y) < 1.2) || pisaoCasco)) {
        if (pisaoCasco) j.pular(11)
        derrubar()
        return null
      }
      const pisaoCabeca = pisou(p, j, n.g.position.x, n.g.position.z, y + 1.3)
      if (estado === 'anda' && ((j.giro > 0 && d < 1.6 && Math.abs(pe - y) < 1.2) || pisaoCabeca)) {
        if (pisaoCabeca) j.pular(11)
        derrubar()
      }
      return null
    }
  })
  dica(f, n.g.position, visao + 2, 'Casco Duro: gire no casco pra rebater, pule nele quando parar', () => estado !== 'derrotado')
}

// =====================================================================================
// RINO — fica plantado no meio da rua. Ratel na frente dele, na linha: ele bufa, a faixa
// vermelha acende no chão (é por ali que ele vai) e ele INVESTE. Saia da faixa! Se ele bater
// no fim da corrida, fica tonto: aí gire ou pule nele. Encostar nele parado também machuca.
// =====================================================================================
export function rinoInvestida(f, { x, z, rotY = 0, altura, alcance = 14, mira = 0.4, velocidade = 15 }) {
  const n = npc(f, 'rinoceronte', { x, y: altura(x, z) ?? 0, z, rotY, cor: 0x7a7a86, alturaAviso: 2.6 })
  const faixa = colocar(f, faixaAviso, { comprimento: alcance + 2, largura: 2.6 }, { pai: n.g }) // 2 × (1,4 da investida − 0,1)
  const estrelas = colocar(f, estrelasTonto, { raio: 0.5 }, { pai: n.g, y: 2.15 })
  estrelas.userData.api.ligar(false)
  const casa = n.g.position.clone()
  let estado = 'guarda'
  let tempo = 0
  let andou = 0
  let alvo = null
  let vidas = 2
  let carencia = 0 // s depois de apanhar: encostar nele não mata
  const dir = [0, 1]
  const voo = { voo: new THREE.Vector3(), tempoVoo: 0 }
  const mudar = (e) => {
    estado = e
    tempo = 0
    estrelas.userData.api.ligar(e === 'tonto')
  }

  f.perigos.push({
    atualizar(t, dt) {
      tempo += dt
      if (estado === 'derrotado') {
        voar(n, null, dt, voo)
        return n.atualizar(dt)
      }
      carencia = Math.max(0, carencia - dt)
      faixa.userData.api.mostrar(estado === 'mira' ? 0.4 + 0.6 * Math.abs(Math.sin(t * 12)) : estado === 'investe' ? 0.6 : 0)
      n.aviso.visible = estado === 'mira'
      if (estado === 'guarda') {
        n.tocar('parado')
        if (alvo && Math.abs(alvo.y - PE - n.g.position.y) < 1.6) {
          const dx = alvo.x - n.g.position.x
          const dz = alvo.z - n.g.position.z
          const d = Math.hypot(dx, dz)
          let ang = Math.atan2(dx, dz) - n.g.rotation.y
          ang = Math.atan2(Math.sin(ang), Math.cos(ang))
          if (d < alcance && Math.abs(ang) < mira + 0.6) n.g.rotation.y += ang * Math.min(1, dt * 3) // vira devagar pra ele
          if (d < alcance && Math.abs(ang) < mira) mudar('mira')
        }
      } else if (estado === 'mira') {
        n.corpo.position.x = Math.sin(t * 50) * 0.03 // bufando
        if (tempo > 0.85) {
          n.corpo.position.x = 0
          dir[0] = Math.sin(n.g.rotation.y)
          dir[1] = Math.cos(n.g.rotation.y)
          andou = 0
          n.tocar('correr')
          mudar('investe')
        }
      } else if (estado === 'investe') {
        const ok = andar(n.g, dir[0], dir[1], velocidade, dt, altura, { desviar: false, girar: false })
        andou += velocidade * dt
        if (!ok || andou > alcance + 1) {
          n.tocar('cair')
          mudar('tonto') // bateu (ou cansou): tonto
        }
      } else if (estado === 'tonto') {
        if (tempo > 2.4) {
          n.tocar('andar')
          mudar('volta')
        }
      } else if (estado === 'volta') {
        const dx = casa.x - n.g.position.x
        const dz = casa.z - n.g.position.z
        if (Math.hypot(dx, dz) < 0.2 || !andar(n.g, dx, dz, 3, dt, altura)) mudar('guarda')
      }
      n.atualizar(dt)
    },
    testar(p, ctx) {
      alvo = p
      const j = ctx.jogador
      if (estado === 'derrotado' || j.morrendo > 0) return null
      const d = Math.hypot(p.x - n.g.position.x, p.z - n.g.position.z)
      const pe = p.y - PE
      const y = n.g.position.y
      const pisaoRino = pisou(p, j, n.g.position.x, n.g.position.z, y + 2, 1.1)
      if (estado === 'tonto' && ((j.giro > 0 && d < 1.9 && Math.abs(pe - y) < 1.5) || pisaoRino)) {
        if (pisaoRino) j.pular(12)
        carencia = 1.5
        j.aoSom('aterrissar', { forca: 18 })
        vidas--
        if (vidas <= 0) {
          voo.voo.set((n.g.position.x - p.x) / (d || 1) * 6, 9, (n.g.position.z - p.z) / (d || 1) * 6)
          mudar('derrotado')
        } else {
          mudar('volta') // levou uma: acorda bravo
          n.tocar('andar')
        }
        return null
      }
      if (estado !== 'tonto' && carencia <= 0 && d < (estado === 'investe' ? 1.4 : 1.15) && pe < y + 2) return 'morte'
      return null
    }
  })
  dica(f, n.g.position, alcance + 3, 'Rino: saia da faixa vermelha! Tonto, ele apanha (2 vezes)', () => estado !== 'derrotado')
}

// =====================================================================================
// LOBÃO E O BANDO — uma fileira de lobos de lado a lado da rua, indo e voltando. Sempre tem
// UMA brecha na fileira, e ela muda de lugar a cada volta. Passe pela brecha ou pule na cabeça
// de um (só pulando: giro em lobo do bando não adianta). O derrubado abre mais um buraco.
// eixo a: direção (sin a, cos a) da rua; percurso: quantos metros eles andam.
// =====================================================================================
export function loboBando(f, { x, z, a, chao, largura = 7, percurso = 14, quantos = 4, velocidade = 3.3 }) {
  const ux = Math.sin(a)
  const uz = Math.cos(a)
  const rx = -Math.cos(a)
  const rz = Math.sin(a)
  const vagas = quantos + 1
  const esp = largura / vagas
  const lateral = (i) => -largura / 2 + esp * (i + 0.5)
  let brecha = Math.floor(Math.random() * vagas)
  const lobos = Array.from({ length: quantos }, (_, i) => {
    const vaga = i >= brecha ? i + 1 : i
    const n = npc(f, 'lobo', { x, y: chao, z, rotY: a, cor: 0x6a6e7c, alturaAviso: 2.4, animacao: 'andar' })
    return { n, vaga, lat: lateral(vaga), vivo: true, voo: { voo: new THREE.Vector3(), tempoVoo: 0 } }
  })
  let s = -percurso / 2
  let sentido = 1
  let reorganizar = 0
  const vel = new THREE.Vector3()

  const novaBrecha = () => {
    const vivos = lobos.filter((l) => l.vivo)
    let nova = brecha
    while (vagas > 1 && nova === brecha) nova = Math.floor(Math.random() * vagas)
    brecha = nova
    // os vivos ocupam as outras vagas, em ordem (sem cruzar um com o outro)
    const livres = Array.from({ length: vagas }, (_, i) => i).filter((i) => i !== brecha)
    const passo = livres.length / Math.max(1, vivos.length)
    vivos.forEach((l, i) => (l.vaga = livres[Math.min(livres.length - 1, Math.floor(i * passo))]))
    reorganizar = 0.8
  }

  f.perigos.push({
    atualizar(t, dt) {
      s += sentido * velocidade * dt
      if (Math.abs(s) > percurso / 2) {
        s = Math.sign(s) * percurso / 2
        sentido = -sentido
        novaBrecha()
      }
      reorganizar = Math.max(0, reorganizar - dt)
      vel.set(ux * sentido * velocidade, 0, uz * sentido * velocidade)
      for (const l of lobos) {
        if (!l.vivo) {
          voar(l.n, null, dt, l.voo)
          l.n.atualizar(dt)
          continue
        }
        l.lat += (lateral(l.vaga) - l.lat) * Math.min(1, dt * 5)
        l.n.g.position.set(x + ux * s + rx * l.lat, chao, z + uz * s + rz * l.lat)
        l.n.g.rotation.y = sentido > 0 ? a : a + Math.PI
        l.n.aviso.visible = reorganizar > 0 && Math.sin(t * 25) > 0
        l.n.tocar('andar')
        l.n.atualizar(dt, vel)
      }
    },
    testar(p, ctx) {
      const j = ctx.jogador
      if (j.morrendo > 0) return null
      const dx = p.x - x
      const dz = p.z - z
      const ao = dx * ux + dz * uz - s
      const lado = dx * rx + dz * rz
      const pe = p.y - PE
      if (Math.abs(ao) > 1.2 || pe > chao + 2.6 || pe < chao - 1) return null
      for (const l of lobos) {
        if (!l.vivo) continue
        const perto = Math.abs(lado - l.lat) < 0.7 && Math.abs(ao) < 0.7
        if (perto && !j.noChao && j.velocidade.y < 0 && pe > chao + 1.45) {
          l.vivo = false
          l.voo.voo.set(rx * Math.sign(l.lat || 1) * 6, 8, rz * Math.sign(l.lat || 1) * 6)
          l.n.tocar('cair')
          j.pular(11.5)
          j.aoSom('aterrissar', { forca: 14 })
          return null
        }
      }
      for (const l of lobos) if (l.vivo && Math.abs(lado - l.lat) < 0.78 && Math.abs(ao) < 0.6 && pe < chao + 1.75) return 'morte'
      return null
    }
  })
  dica(f, new THREE.Vector3(x, chao, z), percurso / 2 + 6, 'Bando do Lobão: passe pela brecha da fileira (ou pule na cabeça)', () => lobos.some((l) => l.vivo))
}

// =====================================================================================
// ZICA — skatista. Vai e volta pela rua em zigue-zague, rápida, e de vez em quando dá um ollie.
// Encostou = atropelado. Ela é leve: giro na hora certa ou pulo na cabeça derruba do skate.
// =====================================================================================
export function coelhaSkate(f, { x, z, a, chao, comprimento = 20, largura = 7, velocidade = 10, ollie: comOllie = true }) {
  const ux = Math.sin(a)
  const uz = Math.cos(a)
  const rx = -Math.cos(a)
  const rz = Math.sin(a)
  const n = npc(f, 'coelha', { x, y: chao, z, rotY: a, cor: 0x4cc9f0, alturaAviso: 2.7 })
  const prancha = colocar(f, skate, {}, { pai: n.g })
  n.corpo.position.y = 0.14
  let s = (Math.random() - 0.5) * comprimento
  let sentido = 1
  let virando = 0
  let ollie = 0
  let proximoOllie = 1.5 + Math.random() * 2
  let caida = false
  const fase = Math.random() * 6
  const voo = { voo: new THREE.Vector3(), tempoVoo: 0 }
  let lat = 0
  let y = chao
  const vel = new THREE.Vector3()
  let alvoPerto = false

  f.perigos.push({
    atualizar(t, dt) {
      if (caida) {
        voar(n, null, dt, voo)
        prancha.position.y = Math.max(-0.5, prancha.position.y - dt)
        return n.atualizar(dt)
      }
      if (virando > 0) {
        virando -= dt
        n.g.rotation.y += (Math.PI / 0.45) * dt // meia volta no lugar (180)
        if (virando <= 0) n.g.rotation.y = sentido > 0 ? a : a + Math.PI
      } else {
        s += sentido * velocidade * dt
        if (Math.abs(s) > comprimento / 2) {
          s = Math.sign(s) * comprimento / 2
          sentido = -sentido
          virando = 0.45
        }
      }
      lat = Math.sin(t * 1.8 + fase) * (largura / 2 - 1)
      const dLat = Math.cos(t * 1.8 + fase) * 1.8 * (largura / 2 - 1)
      proximoOllie -= dt
      if (comOllie && proximoOllie <= 0 && ollie <= 0) {
        ollie = 0.6
        proximoOllie = 2 + Math.random() * 1.8
      }
      ollie = Math.max(0, ollie - dt)
      y = chao + Math.sin((1 - ollie / 0.6) * Math.PI) * (ollie > 0 ? 1.15 : 0)
      n.g.position.set(x + ux * s + rx * lat, y, z + uz * s + rz * lat)
      if (virando <= 0) n.g.rotation.y = (sentido > 0 ? a : a + Math.PI) + Math.atan2(dLat, velocidade) * -sentido
      n.corpo.rotation.z = dLat * 0.04 * sentido // inclina na curva
      prancha.rotation.x = ollie > 0 ? -0.35 * Math.sin((1 - ollie / 0.6) * Math.PI * 2) : 0
      vel.set(ux * sentido * velocidade, 0, uz * sentido * velocidade)
      n.aviso.visible = alvoPerto && Math.sin(t * 20) > 0
      n.atualizar(dt, vel)
    },
    testar(p, ctx) {
      const j = ctx.jogador
      if (caida || j.morrendo > 0) return null
      const d = Math.hypot(p.x - n.g.position.x, p.z - n.g.position.z)
      alvoPerto = d < 6
      const pe = p.y - PE
      const pisaoZica = pisou(p, j, n.g.position.x, n.g.position.z, y + 1.9, 0.9)
      if (pisaoZica || (j.giro > 0 && d < 1.5 && Math.abs(pe - y) < 1.4)) {
        if (pisaoZica) j.pular(11)
        caida = true
        voo.voo.set(ux * sentido * 6, 7, uz * sentido * 6)
        n.tocar('cair')
        j.aoSom('aterrissar', { forca: 14 })
        return null
      }
      if (d < 0.85 && pe < y + 1.6 && pe > y - 0.4) return 'morte'
      return null
    }
  })
  dica(f, new THREE.Vector3(x, chao, z), comprimento / 2 + 5, 'Zica de skate: gire na hora que ela passar (ou pule na cabeça)', () => !caida)
}

// =====================================================================================
// PINTADA — chefona do CLUB. Acorda quando o Ratel entra na arena e não larga mais:
// rodeia, mira (faixa vermelha) e dá o BOTE; a cada 3 ataques, um SALTO (alvo no chão onde
// ela vai cair). Depois de cada ataque fica cansada ~1,4 s: só aí giro ou pulo machucam.
// Três acertos e ela cai — aoDerrotar() (o mapa destrava o portal).
// =====================================================================================
export function oncaChefe(f, { x, z, raio = 8, chao, altura: alturaRua, vida = 3, aoDerrotar }) {
  // ela não sai da arena (nem correndo, nem no empurrão, nem no salto)
  const altura = (px, pz) => (Math.hypot(px - x, pz - z) < raio - 0.8 ? alturaRua(px, pz) : null)
  const naArena = (p) => p && Math.hypot(p.x - x, p.z - z) < raio + 0.5 && Math.abs(p.y - PE - chao) < 2.5
  const n = npc(f, 'onca', { x, y: chao, z, rotY: Math.PI, cor: 0xd8a03a, alturaAviso: 2.3 })
  const faixa = colocar(f, faixaAviso, { comprimento: 8.4, largura: 2 }, { pai: n.g }) // bote: 14 m/s × 0,6 s; largura 2 × (1,1 − 0,1)
  const marca = colocar(f, alvoChao, { raio: 1.7 }, { x, y: chao + 0.02, z })
  const estrelas = colocar(f, estrelasTonto, {}, { pai: n.g, y: 1.85 })
  estrelas.userData.api.ligar(false)
  let estado = 'espera'
  let tempo = 0
  let duracao = 0
  let ataques = 0
  let rapidez = 1
  let invulneravel = 0
  let alvo = null
  const dir = [0, 1]
  const salto = { de: new THREE.Vector3(), ate: new THREE.Vector3() }
  let acabouDePousar = false
  let sentidoRonda = 1
  const voo = { voo: new THREE.Vector3(), tempoVoo: 0 }
  const vel = new THREE.Vector3()
  const mudar = (e) => {
    estado = e
    tempo = 0
    estrelas.userData.api.ligar(e === 'cansada')
  }
  const olhar = () => {
    if (alvo) n.g.rotation.y = Math.atan2(alvo.x - n.g.position.x, alvo.z - n.g.position.z)
  }

  f.perigos.push({
    atualizar(t, dt) {
      tempo += dt
      invulneravel = Math.max(0, invulneravel - dt)
      vel.set(0, 0, 0)
      n.corpo.visible = invulneravel <= 0 || Math.sin(t * 40) > 0
      if (estado === 'derrotada') {
        voar(n, null, dt, voo)
        return n.atualizar(dt)
      }
      faixa.userData.api.mostrar(estado === 'prepara' ? 0.4 + 0.6 * Math.abs(Math.sin(t * 14)) : 0)
      n.aviso.visible = (estado === 'prepara' || estado === 'agacha') && Math.sin(t * 30) > -0.3
      // o Ratel saiu da arena (morreu, fugiu): ela volta pro meio e espera
      if (estado !== 'espera' && !naArena(alvo) && !['bote', 'salta'].includes(estado)) {
        const dx = x - n.g.position.x
        const dz = z - n.g.position.z
        if (Math.hypot(dx, dz) > 0.5) {
          n.tocar('andar')
          andar(n.g, dx, dz, 3, dt, altura)
          return n.atualizar(dt, vel)
        }
        mudar('espera')
      }
      faixa.scale.z = rapidez // o bote fica mais comprido a cada golpe: a faixa acompanha
      if (estado === 'espera') {
        n.tocar('parado')
        if (alvo && Math.hypot(alvo.x - x, alvo.z - z) < raio - 1 && Math.abs(alvo.y - PE - chao) < 2) mudar('ronda')
        return n.atualizar(dt)
      }
      if (estado === 'ronda') {
        // circula em volta do Ratel a uns 5 m
        n.tocar('correr')
        const dx = n.g.position.x - alvo.x
        const dz = n.g.position.z - alvo.z
        const d = Math.hypot(dx, dz) || 1
        const tx = -dz / d * sentidoRonda + (dx / d) * (5 - d) * 0.6
        const tz = dx / d * sentidoRonda + (dz / d) * (5 - d) * 0.6
        const ok = andar(n.g, tx, tz, 6.5 * rapidez, dt, altura)
        if (ok) vel.set(ok[0] * 6.5, 0, ok[1] * 6.5)
        else sentidoRonda = -sentidoRonda
        if (tempo > (1.6 + Math.random() * 0.02) / rapidez) {
          ataques++
          mudar(ataques % 3 === 0 ? 'agacha' : 'prepara')
          n.tocar('parado')
        }
      } else if (estado === 'prepara') {
        olhar()
        if (tempo > 0.7 / rapidez) {
          dir[0] = Math.sin(n.g.rotation.y)
          dir[1] = Math.cos(n.g.rotation.y)
          duracao = 0.6
          n.tocar('correr')
          mudar('bote')
        }
      } else if (estado === 'bote') {
        const ok = andar(n.g, dir[0], dir[1], 14 * rapidez, dt, altura, { desviar: false, girar: false })
        if (!ok || tempo > duracao) mudar('cansada')
      } else if (estado === 'agacha') {
        // vai saltar: marca onde o Ratel está agora
        olhar()
        if (tempo < 0.05) {
          // pula onde o Ratel está, mas sem sair da arena
          let tx = alvo.x - x
          let tz = alvo.z - z
          const m = Math.hypot(tx, tz)
          if (m > raio - 1.5) {
            tx *= (raio - 1.5) / m
            tz *= (raio - 1.5) / m
          }
          salto.ate.set(x + tx, chao, z + tz)
          marca.position.set(x + tx, chao + 0.02, z + tz)
        }
        marca.userData.api.mostrar(Math.min(1, tempo / 0.6), 0.6 + tempo * 0.5)
        n.corpo.scale.y = 1 - Math.min(0.25, tempo * 0.3)
        if (tempo > 0.85 / rapidez) {
          n.corpo.scale.y = 1
          salto.de.copy(n.g.position)
          n.tocar('pular')
          mudar('salta')
        }
      } else if (estado === 'salta') {
        const k = Math.min(1, tempo / 0.75)
        n.g.position.lerpVectors(salto.de, salto.ate, k)
        n.g.position.y += Math.sin(k * Math.PI) * 4.5
        marca.userData.api.mostrar(1, 1)
        if (k >= 1) {
          marca.userData.api.mostrar(0)
          acabouDePousar = true
          mudar('cansada')
        }
      } else if (estado === 'cansada') {
        n.tocar('parado')
        if (tempo > 1.4) mudar('ronda')
      }
      n.atualizar(dt, vel)
    },
    testar(p, ctx) {
      alvo = p
      const j = ctx.jogador
      const pousou = acabouDePousar
      acabouDePousar = false
      if (estado === 'derrotada' || estado === 'espera' || j.morrendo > 0) return null
      const d = Math.hypot(p.x - n.g.position.x, p.z - n.g.position.z)
      const pe = p.y - PE
      const y = n.g.position.y
      if (pousou && d < 1.7 && pe < y + 1.2) return 'morte'
      if (estado === 'cansada' && invulneravel <= 0 && ((j.giro > 0 && d < 1.8 && Math.abs(pe - y) < 1.4) || pisou(p, j, n.g.position.x, n.g.position.z, y + 1.6, 1))) {
        if (pisou(p, j, n.g.position.x, n.g.position.z, y + 1.6, 1)) j.pular(12)
        j.aoSom('aterrissar', { forca: 18 })
        vida--
        invulneravel = 0.9
        rapidez *= 1.18
        // empurrada pra longe do Ratel
        const ex = (n.g.position.x - p.x) / (d || 1)
        const ez = (n.g.position.z - p.z) / (d || 1)
        for (let i = 0; i < 10; i++) andar(n.g, ex, ez, 20, 0.02, altura, { desviar: false, girar: false })
        if (vida <= 0) {
          voo.voo.set(ex * 6, 10, ez * 6)
          n.tocar('cair')
          mudar('derrotada')
          aoDerrotar?.()
        } else mudar('ronda')
        return null
      }
      if (invulneravel <= 0 && estado !== 'cansada' && estado !== 'salta' && d < (estado === 'bote' ? 1.1 : 0.95) && Math.abs(pe - y) < 1.5) return 'morte'
      return null
    }
  })
  dica(f, new THREE.Vector3(x, chao, z), raio + 6, () => `PINTADA ${'♥'.repeat(Math.max(0, vida))} · só apanha cansada (com as estrelinhas)`, () => estado !== 'derrotada')
}
