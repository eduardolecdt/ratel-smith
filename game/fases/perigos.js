import * as THREE from 'three'
import { colocar, kitDaFase } from '../componentes/colocar'
import { guardaTotem, machadoGigante, garraPelucia, carrinhoBateBate } from '../componentes/arcade'
import { criarPersonagem } from '../personagens'

// Perigos das fases: cada um põe o seu componente na cena, mexe nele pelo tempo da fase
// e responde testar(p, ctx) a cada passo de física:
//   'morte' → volta pro último checkpoint (como cair no abismo)
//   'pego'  → o guarda viu: a fase recomeça (ver Jogo.js)
// p é o centro do Ratel; o pé fica 0,9 m abaixo. ctx = { mundo, RAPIER, jogador, grupo }.

const PE = 0.9

// Som de personagem da fase: mais baixo quanto mais longe do Ratel (some a partir de "alcance" m).
// Os personagens só têm o Ratel (jogador) depois do primeiro testar(), por isso o "j" pode faltar.
function somNpc(j, id, de, alcance = 16, forca = 1) {
  if (!j) return
  const p = j.posicao
  const d = Math.hypot(de.x - p.x, de.z - p.z)
  const volume = Math.max(0, 1 - d / alcance) ** 1.4 * forca
  if (volume > 0.02) j.aoSom('npc', { id, volume })
}

// Relógio de falas/efeitos de um personagem: passos no ritmo do andar e coisas "pra daqui a pouco"
function relogioNpc() {
  let agora = 0
  let passo = 0
  const fila = []
  return {
    tick(dt) {
      agora += dt
      for (let i = fila.length - 1; i >= 0; i--) {
        if (fila[i].em > agora) continue
        fila[i].fn()
        fila.splice(i, 1)
      }
    },
    depois(seg, fn) {
      fila.push({ em: agora + seg, fn })
    },
    // true quando é hora do próximo passo (intervalo em s; 0 = parado)
    passo(intervalo, dt) {
      if (!intervalo) return void (passo = 0)
      passo += dt
      if (passo < intervalo) return false
      passo -= intervalo
      return true
    },
    get agora() {
      return agora
    }
  }
}

function marcarDinamico(g) {
  g.userData.dinamico = true // não entra na mesclagem de estáticos: se mexe
  return g
}

// Machado balançando de um lado pro outro do corredor, pendurado no teto
export function machado(f, { x = 0, z, chao, teto, amplitude = 1.0, velocidade = 1.7, fase = 0, alturaLamina = 1.2 }) {
  const comprimento = teto - 0.3 - (chao + alturaLamina)
  const pivo = teto - 0.3
  const g = colocar(f, machadoGigante, { comprimento }, { x, y: pivo, z })
  const lamina = new THREE.Vector2()
  f.perigos.push({
    atualizar(t) {
      const a = amplitude * Math.sin(t * velocidade + fase)
      g.userData.api.angulo(a)
      lamina.set(x + comprimento * Math.sin(a), pivo - comprimento * Math.cos(a))
    },
    testar(p) {
      if (Math.abs(p.z - z) > 0.75) return null
      const dx = (p.x - lamina.x) / 1.45
      const dy = (p.y - lamina.y) / 1.5
      return dx * dx + dy * dy < 1 ? 'morte' : null
    }
  })
}

// Garra de pelúcia gigante: espera lá em cima, treme e marca o chão de vermelho, despenca e sobe
export function garra(f, { x, z, chao, teto, periodo = 4.4, fase = 0 }) {
  const g = colocar(f, garraPelucia, { descida: 1 }, { x, y: teto, z })
  const descidaMax = teto - chao - 1.45
  const aviso = new THREE.Mesh(
    new THREE.CircleGeometry(1.25, 32),
    new THREE.MeshBasicMaterial({ map: kitDaFase(f).mancha(), color: 0xff2030, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  )
  aviso.rotation.x = -Math.PI / 2
  aviso.position.set(x, chao + 0.03, z)
  aviso.renderOrder = 2
  marcarDinamico(aviso)
  f.cena.add(aviso)
  const suave = (u) => u * u * (3 - 2 * u)
  let d = 1
  f.perigos.push({
    atualizar(t) {
      const u = (t + fase) % periodo
      let aberta = 1
      let tremor = 0
      let luz = 0
      if (u < 1.6) d = 1
      else if (u < 2.3) {
        d = 1
        tremor = 0.06
        luz = (u - 1.6) / 0.7
      } else if (u < 2.6) {
        const k = (u - 2.3) / 0.3
        d = 1 + (descidaMax - 1) * k * k // acelera caindo
        luz = 1
      } else if (u < 3.3) {
        d = descidaMax
        aberta = Math.max(0, 1 - (u - 2.6) * 3) // fecha a garra lá embaixo
        luz = 1 - (u - 2.6) / 0.7
      } else {
        d = descidaMax + (1 - descidaMax) * suave((u - 3.3) / (periodo - 3.3))
        aberta = 0
      }
      g.position.x = x + Math.sin(t * 60) * tremor
      g.userData.api.descer(d, aberta)
      aviso.material.opacity = 0.65 * luz
    },
    testar(p) {
      const fundoGarra = teto - d - 1.4
      if (fundoGarra > p.y + PE) return null
      return Math.hypot(p.x - x, p.z - z) < 1.15 ? 'morte' : null
    }
  })
}

// Faixa de carrinhos de bate-bate cruzando o corredor (entram e saem por túneis na parede)
export function carros(f, { z, chao, de = -7, ate = 7, velocidade = 6, quantos = 2, sentido = 1, cores = [0xf72585, 0x4cc9f0, 0xffd23f], fase = 0 }) {
  const vao = ate - de
  const lista = Array.from({ length: quantos }, (_, i) =>
    marcarDinamico(colocar(f, carrinhoBateBate, { cor: cores[i % cores.length] }, { x: de, y: chao, z, rotY: sentido > 0 ? Math.PI / 2 : -Math.PI / 2 }))
  )
  f.perigos.push({
    atualizar(t) {
      lista.forEach((g, i) => {
        const avanco = (((t + fase) * velocidade + (i * vao) / quantos) % vao + vao) % vao
        g.position.x = sentido > 0 ? de + avanco : ate - avanco
        g.position.y = chao + Math.abs(Math.sin(t * 9 + i)) * 0.04 // sacolejo
      })
    },
    testar(p) {
      if (Math.abs(p.z - z) > 1.2 || p.y - PE > chao + 1.0) return null
      return lista.some((g) => Math.abs(p.x - g.position.x) < 1.05) ? 'morte' : null
    }
  })
}

// Trânsito numa avenida em qualquer direção: eixo a (direção (sin a, cos a)), centro (x, z).
// faixas: [{ lateral, sentido (+1 / -1), velocidade, quantos }]. Cada carro sai de uma ponta e
// some na outra (as pontas ficam dentro dos túneis). Encostou num carro no chão = atropelado.
// criar(n) → grupo do veículo já na cena; veiculo: { comprimento, largura, altura } (medidas dele).
// Espaçamento sorteado a cada vez que a fase monta (Math.random): o ritmo nunca é o mesmo.
export function transito(f, { x, z, a, comprimento, chao, faixas, criar, veiculo = { comprimento: 4.3, largura: 1.8, altura: 1.45 } }) {
  const ux = Math.sin(a)
  const uz = Math.cos(a)
  const rx = -Math.cos(a)
  const rz = Math.sin(a)
  const meia = comprimento / 2
  const lista = []
  let n = 0
  for (const faixa of faixas) {
    // brechas irregulares que somam a volta inteira: nunca carro encavalado em carro, nem na emenda
    const minimo = veiculo.comprimento + 2.5
    const quantos = Math.max(1, Math.min(faixa.quantos, Math.floor(comprimento / minimo)))
    const pesos = Array.from({ length: quantos }, () => 0.3 + Math.random())
    const soma = pesos.reduce((t, p) => t + p, 0)
    const sobra = comprimento - quantos * minimo
    let inicio = Math.random() * comprimento
    for (let i = 0; i < quantos; i++) {
      const g = marcarDinamico(criar(n++))
      g.rotation.y = faixa.sentido > 0 ? a : a + Math.PI
      lista.push({ g, faixa, inicio, s: 0, antes: null })
      inicio += minimo + (sobra * pesos[i]) / soma
    }
  }
  const meiaLargura = veiculo.largura / 2 + 0.3 // carro + corpo do Ratel
  const meioComprimento = veiculo.comprimento / 2 + 0.3
  f.perigos.push({
    atualizar(t) {
      for (const c of lista) {
        const avanco = (((c.inicio + t * c.faixa.velocidade) % comprimento) + comprimento) % comprimento
        c.s = c.faixa.sentido > 0 ? avanco - meia : meia - avanco
        const l = c.faixa.lateral
        c.g.position.set(x + ux * c.s + rx * l, chao, z + uz * c.s + rz * l)
        if (c.antes !== null) c.g.userData.api?.rodar(Math.min(1, Math.abs(c.s - c.antes)))
        c.antes = c.s
      }
    },
    testar(p) {
      if (p.y - PE > chao + veiculo.altura + 0.15) return null // passou por cima (só pulo duplo)
      const dx = p.x - x
      const dz = p.z - z
      const ao = dx * ux + dz * uz
      const lado = dx * rx + dz * rz
      return lista.some((c) => Math.abs(lado - c.faixa.lateral) < meiaLargura && Math.abs(ao - c.s) < meioComprimento) ? 'morte' : null
    }
  })
}

// Policial (Sargento Tonhão): faz a ronda num trecho da rua varrendo a calçada com a lanterna.
// Só vê o Ratel DENTRO do facho (e sem nada no meio): aí para, acende o "!", apita e corre atrás.
// Chegou perto, ele para de novo, acende o "!" e dá o golpe de cassetete (dá tempo de reagir).
// Golpe acertou = morte. Por trás, fora da lanterna, dá pra chegar de fininho: giro encostado
// ou pulo na cabeça derruba o policial (voa longe e sai do jogo).
// altura(x, z) → topo do chão da rua ali, ou null fora dela (ele nunca sai da rua).
// A luz de verdade da lanterna é um SpotLight só, que o mapa dá pro policial mais perto
// (f.lanternas: { origem, alvo, ligada }); o facho no ar todos têm.
export function policial(f, { x, z, rotY = 0, altura, ronda = 4, alcance = 8.5, abertura = 0.36 }) {
  const casa = new THREE.Vector3(x, altura(x, z) ?? 0, z)
  const g = new THREE.Group()
  g.position.copy(casa)
  g.rotation.y = rotY
  marcarDinamico(g)
  f.cena.add(g)
  const aviso = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaAviso(), transparent: true, depthTest: false }))
  aviso.scale.set(0.55, 0.55, 1)
  aviso.position.y = 2.35
  aviso.visible = false
  aviso.renderOrder = 5
  g.add(aviso)

  // Lanterna: o facho sai da altura da mão e mira o chão uns metros à frente
  const k = kitDaFase(f)
  const ALTURA_LANTERNA = 1.15
  const lanterna = new THREE.Group() // gira só no "olhar" (varredura), não no corpo
  lanterna.position.set(0.32, ALTURA_LANTERNA, 0.25)
  g.add(lanterna)
  const facho = new THREE.Group()
  facho.rotation.x = -Math.PI / 2 + Math.atan2(ALTURA_LANTERNA, alcance * 0.7) // deitado pra +z, caindo pro chão
  lanterna.add(facho)
  k.cone(facho, alcance, 0.06, Math.tan(abertura) * alcance, 0xfff1c8, 0.16)
  const corpoLanterna = k.cilindro(lanterna, 0.045, 0.06, 0.22, k.m('borracha'), 0, 0, -0.06, 10)
  corpoLanterna.rotation.x = Math.PI / 2
  k.malha(lanterna, new THREE.CircleGeometry(0.055, 12), k.basico(k.neon(0xfff1c8, 1)), 0, 0, 0.052, { sombra: false })
  const luz = { origem: new THREE.Vector3(), alvo: new THREE.Vector3(), ligada: true }
  ;(f.lanternas ??= []).push(luz)

  let boneco = null
  criarPersonagem('policial', { fosco: true, animacao: 'andar' }).then((p) => {
    boneco = p
    g.add(p.objeto)
  }).catch(() => {
    // sem o modelo (rede): uma cápsula azul no lugar, pra regra continuar valendo
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.9, 4, 10), new THREE.MeshStandardMaterial({ color: 0x1d2d6b }))
    m.position.y = 0.85
    g.add(m)
  })

  const rondaDir = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY))
  const VEL = { ronda: 1.4, corrida: 4.8, golpe: 3.2 }
  let estado = 'ronda'
  let tempo = 0 // no estado atual
  let lado = 1
  let alvo = null // última posição do Ratel
  let morto = false
  let semVer = 0 // segundos perseguindo sem enxergar o Ratel
  let varre = 0 // ângulo da lanterna em relação ao corpo
  const voo = new THREE.Vector3()
  const velocidade = new THREE.Vector3()
  const olho = new THREE.Vector3()
  const giroFacho = new THREE.Quaternion()
  const raio = new (f.RAPIER.Ray)({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 })

  const tocar = (nome) => boneco?.tocar(nome, 0.15)
  const mudar = (novo) => {
    estado = novo
    tempo = 0
  }
  // anda até (tx, tz) sem sair da rua; devolve a distância que sobrou
  const andarAte = (tx, tz, vel, dt) => {
    const dx = tx - g.position.x
    const dz = tz - g.position.z
    const d = Math.hypot(dx, dz)
    if (d < 0.05) return 0
    g.rotation.y = Math.atan2(dx, dz)
    const passo = Math.min(d, vel * dt)
    const nx = g.position.x + (dx / d) * passo
    const nz = g.position.z + (dz / d) * passo
    const y = altura(nx, nz)
    if (y === null || Math.abs(y - g.position.y) > 0.35) return d // beirada, buraco ou degrau alto: não passa
    velocidade.set(((dx / d) * passo) / dt, 0, ((dz / d) * passo) / dt)
    g.position.set(nx, y, nz)
    return d - passo
  }
  // O Ratel está no facho e a lanterna enxerga ele (nada no meio)?
  const noFacho = (p, ctx) => {
    lanterna.getWorldPosition(olho)
    const dx = p.x - olho.x
    const dy = p.y - olho.y
    const dz = p.z - olho.z
    const dist = Math.hypot(dx, dy, dz)
    if (dist > alcance + 0.5 || Math.abs(dy) > 2.6) return false
    const mira = g.rotation.y + varre
    const desvio = Math.atan2(Math.sin(Math.atan2(dx, dz) - mira), Math.cos(Math.atan2(dx, dz) - mira))
    if (Math.abs(desvio) > abertura + Math.atan2(0.35, dist)) return false // + o corpo do Ratel
    const fora = 0.4
    raio.origin = { x: olho.x + (dx / dist) * fora, y: olho.y + (dy / dist) * fora, z: olho.z + (dz / dist) * fora }
    raio.dir = { x: dx / dist, y: dy / dist, z: dz / dist }
    const acerto = ctx.mundo.castRay(raio, dist - fora, true, undefined, ctx.grupo, ctx.jogador.colisor)
    return !(acerto && acerto.timeOfImpact < dist - fora - 0.5)
  }

  g.userData.ia = { estado: () => estado, varre: () => varre } // pra testar no navegador
  // sons: passos, rádio e resmungo na ronda, voz no alerta/golpe/queda/desistência
  let jog = null
  const relogio = relogioNpc()
  let proximaRonda = 6 + Math.random() * 10
  const som = (id, alcance, forca) => somNpc(jog, id, g.position, alcance, forca)
  f.perigos.push({
    atualizar(t, dt) {
      tempo += dt
      velocidade.set(0, 0, 0)
      relogio.tick(dt)
      if (morto) {
        voo.y -= 30 * dt
        g.position.addScaledVector(voo, dt)
        g.rotation.x += dt * 9
        g.rotation.y += dt * 6
        if (tempo > 1.6) g.visible = false
        luz.ligada = false
        boneco?.atualizar(dt)
        return
      }
      // passos no ritmo do andar; rádio e resmungo de vez em quando na ronda
      const ritmo = estado === 'persegue' ? 0.29 : estado === 'ronda' || estado === 'volta' ? 0.52 : 0
      if (relogio.passo(ritmo, dt)) som(estado === 'persegue' ? 'pol-corre' : 'pol-passo', 13, 0.8)
      if (estado === 'ronda' && relogio.agora > proximaRonda) {
        proximaRonda = relogio.agora + 12 + Math.random() * 14
        som(Math.random() < 0.45 ? 'pol-radio' : 'pol-voz-ronda', 12)
      }
      const perto = alvo && Math.abs(alvo.y - PE - g.position.y) < 1.6 ? Math.hypot(alvo.x - g.position.x, alvo.z - g.position.z) : Infinity
      const longeDeCasa = Math.hypot(g.position.x - casa.x, g.position.z - casa.z)
      aviso.visible = (estado === 'prepara' || estado === 'alerta') && Math.sin(t * 30) > -0.3
      // ronda: a lanterna varre de um lado pro outro; caçando: aponta reto pro Ratel
      const alvoVarre = estado === 'ronda' || estado === 'volta' ? Math.sin(t * 1.25 + casa.x) * 0.62 : 0
      varre += (alvoVarre - varre) * Math.min(1, dt * 6)
      lanterna.rotation.y = varre
      if (estado === 'ronda') {
        tocar('andar')
        const px = casa.x + rondaDir.x * ronda * lado
        const pz = casa.z + rondaDir.z * ronda * lado
        const antes = g.position.x + g.position.z
        // chegou na ponta, ou deu na beirada (buraco, vão): vira e volta
        if (andarAte(px, pz, VEL.ronda, dt) < 0.1 || g.position.x + g.position.z === antes) lado = -lado
      } else if (estado === 'alerta') {
        // pegou no facho: vira pro Ratel, "!" e apito; aí sai correndo
        tocar('parado')
        if (alvo) g.rotation.y = Math.atan2(alvo.x - g.position.x, alvo.z - g.position.z)
        if (tempo > 0.45) mudar('persegue')
      } else if (estado === 'persegue') {
        tocar('correr')
        andarAte(alvo.x, alvo.z, VEL.corrida, dt)
        if (perto < 1.7) mudar('prepara')
        else if (perto > alcance * 1.5 || longeDeCasa > 16 || semVer > 1.6) {
          mudar('volta')
          som('pol-voz-desiste', 16)
        }
      } else if (estado === 'prepara') {
        tocar('parado')
        if (alvo) g.rotation.y = Math.atan2(alvo.x - g.position.x, alvo.z - g.position.z)
        if (tempo > 0.5) {
          mudar('golpe')
          tocar('giro')
          som('pol-cassetete', 14)
          if (Math.random() < 0.6) som('pol-voz-golpe', 16)
        }
      } else if (estado === 'golpe') {
        if (alvo) andarAte(alvo.x, alvo.z, VEL.golpe, dt)
        if (tempo > 0.35) mudar('descanso')
      } else if (estado === 'descanso') {
        tocar('parado') // ofegante: a hora de girar nele
        if (tempo > 0.8) mudar(perto < alcance && semVer < 0.5 ? 'persegue' : 'volta')
      } else if (estado === 'volta') {
        tocar('andar')
        if (andarAte(casa.x, casa.z, VEL.ronda * 1.4, dt) < 0.2) mudar('ronda')
      }
      lanterna.getWorldPosition(luz.origem)
      luz.alvo.set(0, -1, 0).applyQuaternion(facho.getWorldQuaternion(giroFacho)).multiplyScalar(alcance).add(luz.origem)
      boneco?.atualizar(dt, velocidade)
    },
    testar(p, ctx) {
      alvo = p
      jog = ctx.jogador
      if (morto) return null
      const j = ctx.jogador
      const dx = p.x - g.position.x
      const dz = p.z - g.position.z
      const d = Math.hypot(dx, dz)
      const pe = p.y - PE // altura do pé do Ratel
      const derrubar = () => {
        morto = true
        tempo = 0
        aviso.visible = false
        voo.set((-dx / (d || 1)) * 9, 8, (-dz / (d || 1)) * 9)
        tocar('cair')
        j.aoSom('aterrissar', { forca: 16 })
        som('pol-queda', 18)
        relogio.depois(0.15, () => som('pol-voz-derrubado', 20))
      }
      // giro encostado: derruba
      if (j.giro > 0 && d < 1.8 && Math.abs(pe - g.position.y) < 1.4) {
        derrubar()
        return null
      }
      // caiu em cima da cabeça: derruba e quica
      if (d < 0.85 && pe > g.position.y + 1.3 && pe < g.position.y + 2.3 && j.velocidade.y < 0) {
        derrubar()
        j.pular(11)
        return null
      }
      const viu = j.morrendo > 0 ? false : noFacho(p, ctx)
      semVer = viu ? 0 : semVer + 1 / 60
      // na ronda ele só percebe pelo facho (ou se o Ratel trombar de frente nele)
      if ((estado === 'ronda' || estado === 'volta') && (viu || (d < 0.9 && Math.abs(pe - g.position.y) < 1.2))) {
        mudar('alerta')
        j.aoSom('apito', { volume: Math.min(1, 6 / Math.max(d, 1)) })
        relogio.depois(0.55, () => som('pol-voz-alerta', 22))
      }
      if (estado === 'golpe' && d < 1.5 && Math.abs(pe - g.position.y) < 1.2) {
        mudar('descanso')
        return 'morte'
      }
      return null
    }
  })
}

// Segurança da porta (Jacaré Bocão): fica do lado de dentro do portão olhando pra porta.
// De tempos em tempos ele vira de costas (mexe no celular) — é a hora de passar. A dica é só
// o corpo dele: virado pra porta = vigiando. Antes de voltar a olhar ele vira devagar.
// Se ele vê o Ratel (na frente dele, sem o muro no meio): "!", vai pra cima e dá a porrada
// (morte). Não sai de perto da porta: longe demais, ele desiste e volta pro posto.
// olhando: ângulo (rotY) quando vigia; distraido: ângulo de costas.
// livre(x, z) → se ele pode pisar ali (o mapa diz: só atravessa o muro pela porta).
export function seguranca(f, { x, z, chao, olhando, distraido, alcance = 7, abertura = 0.7, vigia = [2.6, 3.6], folga = [1.9, 2.5], raioDeCaca = 9, livre = () => true }) {
  const casa = new THREE.Vector3(x, chao, z)
  const g = new THREE.Group()
  g.position.copy(casa)
  g.rotation.y = olhando
  marcarDinamico(g)
  f.cena.add(g)
  const aviso = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaAviso(), transparent: true, depthTest: false }))
  aviso.scale.set(0.6, 0.6, 1)
  aviso.position.y = 2.7
  aviso.visible = false
  aviso.renderOrder = 5
  g.add(aviso)

  let boneco = null
  criarPersonagem('jacare', { fosco: true, animacao: 'parado' }).then((p) => {
    boneco = p
    g.add(p.objeto)
  }).catch(() => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.1, 4, 10), new THREE.MeshStandardMaterial({ color: 0x3c6b2a }))
    m.position.y = 1
    g.add(m)
  })

  const VEL = { corrida: 5.6, volta: 2.2 }
  // sons: passos, rugido/voz no alerta, soco, celular e risadinha distraído, "Hmm? Quem tá aí?" antes de voltar a olhar
  let jog = null
  const relogio = relogioNpc()
  const som = (id, alcance, forca) => somNpc(jog, id, g.position, alcance, forca)
  const sorteio = ([a, b]) => a + Math.random() * (b - a)
  const olho = new THREE.Vector3()
  const raio = new (f.RAPIER.Ray)({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 })
  const velocidade = new THREE.Vector3()
  // posto: vigia → virando de costas → distraído → voltando (vira devagar) → vigia …
  // caça: alerta ("!") → corre → golpe → volta pro posto
  let estado = 'vigia'
  let tempo = 0
  let duracao = sorteio(vigia)
  let alvo = null
  let travado = 0 // segundos empacado no muro
  const giro = (a, b, u) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u
  const suave = (u) => u * u * (3 - 2 * u)
  const mudar = (novo) => {
    estado = novo
    tempo = 0
  }
  const vigiando = () => estado === 'vigia' || (estado === 'voltando' && tempo > 0.5)
  const andarAte = (tx, tz, vel, dt) => {
    const dx = tx - g.position.x
    const dz = tz - g.position.z
    const d = Math.hypot(dx, dz)
    if (d < 0.05) return 0
    g.rotation.y = Math.atan2(dx, dz)
    const passo = Math.min(d, vel * dt)
    const nx = g.position.x + (dx / d) * passo
    const nz = g.position.z + (dz / d) * passo
    if (!livre(nx, nz)) {
      travado += dt
      return d
    }
    travado = 0
    g.position.x = nx
    g.position.z = nz
    velocidade.set(((dx / d) * passo) / dt, 0, ((dz / d) * passo) / dt)
    return d - passo
  }
  // O Ratel está na frente dele (no ângulo de visão) e com a vista livre?
  const enxerga = (p, ctx) => {
    const dx = p.x - g.position.x
    const dz = p.z - g.position.z
    const d = Math.hypot(dx, dz)
    if (d > alcance || Math.abs(p.y - PE - chao) > 2.5) return false
    const desvio = Math.atan2(Math.sin(Math.atan2(dx, dz) - g.rotation.y), Math.cos(Math.atan2(dx, dz) - g.rotation.y))
    if (Math.abs(desvio) > abertura) return false
    olho.set(g.position.x, chao + 1.7, g.position.z)
    const ox = p.x - olho.x
    const oy = p.y - olho.y
    const oz = p.z - olho.z
    const dist = Math.hypot(ox, oy, oz)
    const fora = 0.5
    raio.origin = { x: olho.x + (ox / dist) * fora, y: olho.y + (oy / dist) * fora, z: olho.z + (oz / dist) * fora }
    raio.dir = { x: ox / dist, y: oy / dist, z: oz / dist }
    const acerto = ctx.mundo.castRay(raio, dist - fora, true, undefined, ctx.grupo, ctx.jogador.colisor)
    return !(acerto && acerto.timeOfImpact < dist - fora - 0.4)
  }

  f.perigos.push({
    atualizar(t, dt) {
      tempo += dt
      relogio.tick(dt)
      velocidade.set(0, 0, 0)
      aviso.visible = (estado === 'alerta' || estado === 'prepara') && Math.sin(t * 30) > -0.3
      const ritmo = estado === 'corre' ? 0.34 : estado === 'retorno' ? 0.6 : 0
      if (relogio.passo(ritmo, dt)) som('jac-passo', 14, 0.85)
      const perto = alvo ? Math.hypot(alvo.x - g.position.x, alvo.z - g.position.z) : Infinity
      if (estado === 'vigia') {
        boneco?.tocar('parado')
        g.rotation.y = olhando
        if (tempo > duracao) mudar('virando')
      } else if (estado === 'virando') {
        g.rotation.y = giro(olhando, distraido, suave(Math.min(1, tempo / 0.55)))
        if (tempo > 0.55) {
          ;[estado, tempo, duracao] = ['distraido', 0, sorteio(folga)]
          som('jac-celular', 15)
          if (Math.random() < 0.5) relogio.depois(0.5, () => som('jac-voz-distraido', 15))
        }
      } else if (estado === 'distraido') {
        boneco?.tocar('parado')
        g.rotation.y = distraido + Math.sin(t * 1.7) * 0.06 // mexendo no celular
        if (tempo > duracao) {
          mudar('voltando')
          som('jac-voz-volta', 18) // a dica de ouvido: ele vai virar
        }
      } else if (estado === 'voltando') {
        g.rotation.y = giro(distraido, olhando, suave(Math.min(1, tempo / 0.8)))
        if (tempo > 0.8) [estado, tempo, duracao] = ['vigia', 0, sorteio(vigia)]
      } else if (estado === 'alerta') {
        boneco?.tocar('parado')
        if (alvo) g.rotation.y = Math.atan2(alvo.x - g.position.x, alvo.z - g.position.z)
        if (tempo > 0.35) mudar('corre')
      } else if (estado === 'corre') {
        boneco?.tocar('correr')
        if (alvo) andarAte(alvo.x, alvo.z, VEL.corrida, dt)
        const longe = Math.hypot(g.position.x - casa.x, g.position.z - casa.z)
        if (perto < 1.6) mudar('prepara')
        else if (longe > raioDeCaca || perto > alcance * 1.6 || travado > 0.8) mudar('retorno')
      } else if (estado === 'prepara') {
        boneco?.tocar('parado')
        if (alvo) g.rotation.y = Math.atan2(alvo.x - g.position.x, alvo.z - g.position.z)
        if (tempo > 0.3) {
          mudar('golpe')
          boneco?.tocar('giro')
          som('jac-soco', 16)
        }
      } else if (estado === 'golpe') {
        if (alvo) andarAte(alvo.x, alvo.z, 3, dt)
        if (tempo > 0.4) mudar('retorno')
      } else if (estado === 'retorno') {
        boneco?.tocar('andar')
        if (andarAte(casa.x, casa.z, VEL.volta, dt) < 0.1 || travado > 2) {
          som('jac-mandibula', 14)
          g.position.copy(casa) // empacou do lado de fora: volta pro posto
          ;[estado, tempo, duracao, travado] = ['vigia', 0, sorteio(vigia), 0]
        }
      }
      boneco?.atualizar(dt, velocidade)
    },
    testar(p, ctx) {
      alvo = p
      jog = ctx.jogador
      const j = ctx.jogador
      if (j.morrendo > 0) return null
      const dx = p.x - g.position.x
      const dz = p.z - g.position.z
      const d = Math.hypot(dx, dz)
      const juntos = Math.abs(p.y - PE - g.position.y) < 1.4
      // de posto (ou voltando pra ele): viu na frente dele, ou trombou nele → vai pra cima
      if ((vigiando() || estado === 'retorno') && (enxerga(p, ctx) || (d < 0.9 && juntos))) {
        mudar('alerta')
        som('jac-rugido', 18)
        relogio.depois(0.3, () => som('jac-voz-alerta', 22))
      }
      if (estado === 'golpe' && d < 1.6 && juntos) {
        mudar('retorno')
        if (Math.random() < 0.7) relogio.depois(0.25, () => som('jac-voz-golpe', 22))
        return 'morte'
      }
      return null
    }
  })
}

let avisoTex = null
function texturaAviso() {
  if (avisoTex) return avisoTex
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#ff2b3a'
  ctx.beginPath()
  ctx.arc(64, 64, 56, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 96px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('!', 64, 70)
  avisoTex = new THREE.CanvasTexture(c)
  avisoTex.colorSpace = THREE.SRGBColorSpace
  return avisoTex
}

// Guarda com lanterna: o foco anda pelo chão entre dois pontos. Se o Ratel ficar no foco
// e a lanterna enxergar ele (nada no meio), o guarda vê e a fase recomeça.
// Esconder atrás de fliperama ou caixa funciona: o raio da lanterna bate antes.
export function guarda(f, { x, z, chao, rotY = 0, de, ate, velocidade = 0.55, raio = 1.7, fase = 0 }) {
  const g = colocar(f, guardaTotem, {}, { x, y: chao, z, rotY })
  marcarDinamico(g)
  const foco = new THREE.Vector3()
  const olho = new THREE.Vector3(x, chao + 1.5, z)
  let viu = false
  const raioVisao = new (f.RAPIER.Ray)({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 })
  const luz = { origem: olho, alvo: foco, alerta: false }
  ;(f.focosGuarda ??= []).push(luz)
  f.perigos.push({
    atualizar(t) {
      const k = 0.5 - 0.5 * Math.cos(t * velocidade + fase) // anda e "para" um pouco nas pontas
      foco.set(de[0] + (ate[0] - de[0]) * k, chao, de[1] + (ate[1] - de[1]) * k)
      g.userData.api.mirar(foco, raio, viu)
      luz.alerta = viu
    },
    testar(p, ctx) {
      viu = false
      if (Math.hypot(p.x - foco.x, p.z - foco.z) > raio - 0.15) return null
      if (p.y - PE > chao + 2.5) return null // pulou por cima do feixe
      // tem algo entre a lanterna e ele?
      const dx = p.x - olho.x
      const dy = p.y - olho.y
      const dz = p.z - olho.z
      const dist = Math.hypot(dx, dy, dz)
      const fora = 0.6 // o raio nasce fora do corpo do guarda (senão bate nele mesmo)
      const d = { x: dx / dist, y: dy / dist, z: dz / dist }
      raioVisao.origin = { x: olho.x + d.x * fora, y: olho.y + d.y * fora, z: olho.z + d.z * fora }
      raioVisao.dir = d
      const acerto = ctx.mundo.castRay(raioVisao, dist - fora, true, undefined, ctx.grupo, ctx.jogador.colisor)
      if (acerto && acerto.timeOfImpact < dist - fora - 0.5) return null
      viu = true
      return 'pego'
    }
  })
}
