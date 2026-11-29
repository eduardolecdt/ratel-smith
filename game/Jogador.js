import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as clonarComEsqueleto } from 'three/addons/utils/SkeletonUtils.js'
import { OssosMola } from './OssosMola'

import { asset } from './assets'

const URL_MODELO = '/modelos/ratel.glb'
let promessaModelo = null

// Carrega o Ratel (Blender → .glb) uma vez só. Se falhar, o jogador volta a ser a cápsula.
export function carregarModeloJogador() {
  promessaModelo ??= new GLTFLoader()
    .loadAsync(asset(URL_MODELO))
    .then((gltf) => ({ cena: gltf.scene, animacoes: gltf.animations }))
    .catch((erro) => {
      console.warn('[jogador] modelo não carregou, usando cápsula', erro)
      return null
    })
  return promessaModelo
}

// Ajustes de "sensação" — mexa aqui pra testar o pulo/corrida
export const AJUSTES = {
  velocidadeAndar: 6,
  velocidadeCorrer: 9.5,
  aceleracaoChao: 60,
  aceleracaoAr: 22,
  gravidade: 32,
  gravidadeCaindo: 48, // cai mais rápido do que sobe (pulo mais "firme")
  forcaPulo: 11.5,
  forcaPuloDuplo: 10,
  cortePulo: 0.45, // soltar o espaço cedo = pulo mais baixo
  tempoCoyote: 0.1, // ainda pode pular logo depois de sair da beirada
  bufferPulo: 0.12, // apertar um pouco antes de tocar o chão ainda conta
  quiqueCaixa: 9, // pular em cima de caixa normal
  quiqueCaixaSegurando: 12.5, // ...segurando o espaço
  quiqueCaixaPulo: 17, // caixa de pulo
  duracaoGiro: 0.45,
  esperaGiro: 0.55,
  alcanceGiro: 1.35
}

// Metros que o corpo anda em um ciclo de cada animação (o ritmo do passo segue a velocidade real → pé não patina)
export const PASSADA = { andar: 2.4, correr: 3.2 }
const LOCOMOCAO = new Set(['andar', 'correr'])

// Sons: o Jogador só avisa o que aconteceu (aoSom), quem toca é o Som da página
const SOM = {
  quedaPesada: 4, // velocidade de queda mínima (m/s) pra soar o pouso
  esperaOcioso: 14, // segundos parado até ele resmungar/bocejar
  repetirOcioso: 30,
  esperaDerrapar: 0.5
}

const RAIO = 0.4
const MEIA_ALTURA = 0.5 // cápsula total = 1.8
const ATE_O_PE = MEIA_ALTURA + RAIO
const DURACAO_MORTE = 1.1 // segundos do efeito de morte antes de voltar ao checkpoint

// Grupos de colisão: personagem (bit 3) ignora os pedaços de caixa (bit 2)
export const GRUPO_JOGADOR = (0x0004 << 16) | 0xfffd

export class Jogador {
  constructor(RAPIER, mundo, cena, fase, inicio, modelo = null) {
    this.RAPIER = RAPIER
    this.mundo = mundo
    this.fase = fase
    this.checkpoint = inicio.clone()

    this.velocidade = new THREE.Vector3()
    this.noChao = false
    this.tempoNoAr = 0
    this.tempoBuffer = 0
    this.pulando = false
    this.puloDuploDisponivel = true
    this.cambalhota = 0
    this.giro = 0
    this.animacaoForcada = null // quem controla de fora (ex.: os gestos de espera do menu) escolhe a animação
    this.esperaGiro = 0
    this.angulo = Math.PI
    this.esmagar = 0
    this.frutas = 0
    this.mortes = 0
    this.limiteQueda = -6 // abaixo disso morre (o menu desliga pra ele cair no buraco)
    this.morrendo = 0 // > 0: tocando o efeito de morte (ver morrer())
    this.cena = cena
    this.aoSom = () => {} // (evento, dados) — ver game/SonsPersonagem.js
    this.gritouQueda = false
    this.tempoParado = 0
    this.esperaDerrapar = 0
    this.pes = []

    this.corpo = mundo.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(inicio.x, inicio.y, inicio.z)
    )
    this.colisor = mundo.createCollider(
      RAPIER.ColliderDesc.capsule(MEIA_ALTURA, RAIO).setCollisionGroups(GRUPO_JOGADOR),
      this.corpo
    )

    this.controlador = mundo.createCharacterController(0.02)
    this.controlador.setUp({ x: 0, y: 1, z: 0 })
    this.controlador.setMaxSlopeClimbAngle((50 * Math.PI) / 180)
    this.controlador.setMinSlopeSlideAngle((35 * Math.PI) / 180)
    this.controlador.enableAutostep(0.3, 0.2, false)
    this.controlador.enableSnapToGround(0.3)
    this.controlador.setApplyImpulsesToDynamicBodies(true)

    // Visual: cápsula + "nariz" pra ver a direção
    this.grupo = new THREE.Group()
    this.corpoVisual = new THREE.Group()
    if (modelo) {
      // SkeletonUtils.clone: o clone() comum quebraria o esqueleto (os ossos ficariam ligados ao original)
      const ratel = clonarComEsqueleto(modelo.cena)
      ratel.position.y = -ATE_O_PE // origem do modelo fica nos pés; a do corpo, no centro da cápsula
      ratel.traverse((o) => {
        if (!o.isMesh) return
        o.castShadow = true
        o.frustumCulled = false // a caixa de corte vem da pose de repouso; com braço aberto ele sumiria na borda
        // Pelo é fosco: sem isso o brilho especular dos portais estoura no bloom e ele parece de vidro
        const materiais = Array.isArray(o.material) ? o.material : [o.material]
        o.material = materiais.map((m) => {
          const fosco = m.clone()
          if ('roughness' in fosco) fosco.roughness = Math.max(fosco.roughness ?? 1, 0.92)
          if ('metalness' in fosco) fosco.metalness = 0
          if ('envMapIntensity' in fosco) fosco.envMapIntensity = 0.25
          if ('specularIntensity' in fosco) fosco.specularIntensity = 0.15
          if ('clearcoat' in fosco) fosco.clearcoat = 0
          if ('transmission' in fosco) fosco.transmission = 0
          if ('sheen' in fosco) fosco.sheen = 0
          return fosco
        })
        if (o.material.length === 1) o.material = o.material[0]
      })
      this.corpoVisual.add(ratel)

      this.mixer = new THREE.AnimationMixer(ratel)
      this.acoes = {}
      for (const clipe of modelo.animacoes) this.acoes[clipe.name] = this.mixer.clipAction(clipe)
      if (this.acoes.pular) {
        this.acoes.pular.setLoop(THREE.LoopOnce, 1)
        this.acoes.pular.clampWhenFinished = true
      }
      this.animacaoAtual = null
      this.trocarAnimacao('parado', 0)
      this.molas = new OssosMola(ratel) // cauda e lenço com inércia e gravidade
      // Passos saem do contato do pé com o chão (altura do osso no espaço do modelo)
      this.modelo = ratel
      for (const nome of ['pe.E', 'pe.D']) {
        // o GLTFLoader tira o ponto do nome ('pe.E' → 'peE')
        const osso = ratel.getObjectByName(nome) ?? ratel.getObjectByName(nome.replace('.', ''))
        if (osso) this.pes.push({ osso, min: Infinity, max: -Infinity, armado: false })
      }
    } else {
      const aresta = new THREE.LineBasicMaterial({ color: 0x1c1c1c, transparent: true, opacity: 0.6 })
      const geoCapsula = new THREE.CapsuleGeometry(RAIO, MEIA_ALTURA * 2, 4, 10)
      const capsula = new THREE.Mesh(geoCapsula, new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.7, flatShading: true }))
      capsula.castShadow = true
      capsula.add(new THREE.LineSegments(new THREE.EdgesGeometry(geoCapsula, 30), aresta))
      const nariz = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 0.2, 0.35),
        new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.7 })
      )
      nariz.position.set(0, 0.45, 0.4)
      nariz.castShadow = true
      this.corpoVisual.add(capsula, nariz)
    }

    // Rastro do giro
    this.aura = new THREE.Mesh(
      new THREE.TorusGeometry(AJUSTES.alcanceGiro * 0.85, 0.06, 6, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })
    )
    this.aura.rotation.x = Math.PI / 2
    this.grupo.add(this.corpoVisual, this.aura)
    cena.add(this.grupo)

    this.sombra = new THREE.Mesh(
      new THREE.CircleGeometry(0.45, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })
    )
    this.sombra.rotation.x = -Math.PI / 2
    cena.add(this.sombra)

    this.raio = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 })
  }

  get posicao() {
    return this.corpo.translation()
  }

  lancarRaio(origem, direcaoY, alcance) {
    this.raio.origin = { x: origem.x, y: origem.y, z: origem.z }
    this.raio.dir = { x: 0, y: direcaoY, z: 0 }
    return this.mundo.castRay(this.raio, alcance, true, undefined, GRUPO_JOGADOR, this.colisor)
  }

  // O que está embaixo do pé / em cima da cabeça
  objetoEm(origem, direcaoY) {
    const acerto = this.lancarRaio(origem, direcaoY, ATE_O_PE + 0.15)
    if (!acerto) return {}
    const h = acerto.collider.handle
    return { plataforma: this.fase.colisoresMoveis.get(h), caixa: this.fase.colisoresCaixas.get(h) }
  }

  pular(forca) {
    this.velocidade.y = forca
    this.pulando = true
    this.tempoBuffer = 0
    this.tempoNoAr = AJUSTES.tempoCoyote + 1
  }

  passo(dt, controles, anguloCamera) {
    const A = AJUSTES

    // Morrendo: fica parado no lugar enquanto o efeito roda; no fim volta ao checkpoint
    if (this.morrendo > 0) {
      this.morrendo -= dt
      if (this.morrendo <= 0) {
        this.morrendo = 0
        this.voltarAoCheckpoint()
      }
      return
    }

    // --- Direção relativa à câmera
    const eixos = controles.eixos()
    const frente = new THREE.Vector3(-Math.sin(anguloCamera), 0, -Math.cos(anguloCamera))
    const direita = new THREE.Vector3(Math.cos(anguloCamera), 0, -Math.sin(anguloCamera))
    const desejado = new THREE.Vector3().addScaledVector(frente, eixos.y).addScaledVector(direita, eixos.x)
    const correndo = controles.segurando('ShiftLeft', 'ShiftRight')
    desejado.multiplyScalar(correndo ? A.velocidadeCorrer : A.velocidadeAndar)

    const acel = (this.noChao ? A.aceleracaoChao : A.aceleracaoAr) * dt
    const horizontal = new THREE.Vector3(this.velocidade.x, 0, this.velocidade.z)
    const diff = desejado.clone().sub(horizontal)
    if (diff.length() > acel) diff.setLength(acel)
    horizontal.add(diff)
    this.velocidade.x = horizontal.x
    this.velocidade.z = horizontal.z

    if (desejado.lengthSq() > 0.01) {
      let delta = Math.atan2(desejado.x, desejado.z) - this.angulo
      delta = Math.atan2(Math.sin(delta), Math.cos(delta))
      this.angulo += delta * Math.min(1, dt * 14)
    }

    // --- Pulo, pulo duplo
    if (controles.apertou('Space')) this.tempoBuffer = A.bufferPulo
    else this.tempoBuffer = Math.max(0, this.tempoBuffer - dt)

    this.tempoNoAr = this.noChao ? 0 : this.tempoNoAr + dt
    if (this.tempoBuffer > 0) {
      if (this.tempoNoAr <= A.tempoCoyote) {
        this.pular(A.forcaPulo)
        this.aoSom('pulo')
      } else if (this.puloDuploDisponivel) {
        this.puloDuploDisponivel = false
        this.pular(A.forcaPuloDuplo)
        this.cambalhota = 1
        this.aoSom('puloDuplo')
      }
    }
    if (this.pulando && this.velocidade.y > 0 && !controles.segurando('Space')) {
      this.velocidade.y *= A.cortePulo
      this.pulando = false
    }

    const g = this.velocidade.y > 0 ? A.gravidade : A.gravidadeCaindo
    this.velocidade.y = Math.max(this.velocidade.y - g * dt, -40)

    // --- Giro: quebra caixas em volta
    this.esperaGiro = Math.max(0, this.esperaGiro - dt)
    if (controles.apertou('KeyE', 'KeyF', 'Mouse0') && this.esperaGiro === 0) {
      this.giro = A.duracaoGiro
      this.esperaGiro = A.esperaGiro
      this.aoSom('giro')
    }
    if (this.giro > 0) {
      this.giro = Math.max(0, this.giro - dt)
      this.acertarCaixasComGiro()
    }

    // --- Move
    const p = this.posicao
    const movimento = { x: this.velocidade.x * dt, y: this.velocidade.y * dt, z: this.velocidade.z * dt }
    const embaixo = this.objetoEm(p, -1)
    if (embaixo.plataforma && this.velocidade.y <= 0) {
      movimento.x += embaixo.plataforma.delta.x
      movimento.y += embaixo.plataforma.delta.y
      movimento.z += embaixo.plataforma.delta.z
    }

    this.controlador.computeColliderMovement(this.colisor, movimento, undefined, GRUPO_JOGADOR)
    const real = this.controlador.computedMovement()
    const estavaNoChao = this.noChao
    this.noChao = this.controlador.computedGrounded()
    const nova = { x: p.x + real.x, y: p.y + real.y, z: p.z + real.z }

    // Bateu a cabeça (quebra caixa por baixo)
    if (this.velocidade.y > 0 && real.y < movimento.y * 0.5) {
      const cima = this.objetoEm(nova, 1)
      if (cima.caixa) this.frutas += this.quebrar(cima.caixa)
      this.velocidade.y = 0
    }

    // Pousou
    if (this.noChao && this.velocidade.y <= 0) {
      const caindo = this.velocidade.y
      const pe = this.objetoEm(nova, -1)
      if (pe.caixa && caindo < -1) {
        this.pousarEmCaixa(pe.caixa, controles)
      } else {
        if (!estavaNoChao && caindo < -8) this.esmagar = 1
        if (!estavaNoChao && caindo < -SOM.quedaPesada) this.aoSom('aterrissar', { forca: -caindo })
        this.velocidade.y = -1
        this.pulando = false
        this.puloDuploDisponivel = true
      }
    }

    this.corpo.setNextKinematicTranslation(nova)
    this.verificarColetas(nova)
    this.sonsDeEstado(dt, desejado, correndo, nova)
    if (nova.y < this.limiteQueda) this.morrer()
  }

  // Derrapada, grito de queda e resmungo de quem ficou parado
  sonsDeEstado(dt, desejado, correndo, p) {
    const v = Math.hypot(this.velocidade.x, this.velocidade.z)
    this.esperaDerrapar = Math.max(0, this.esperaDerrapar - dt)
    if (this.noChao && correndo && v > 6 && desejado.lengthSq() > 1 && this.esperaDerrapar === 0) {
      const contra = (desejado.x * this.velocidade.x + desejado.z * this.velocidade.z) / (desejado.length() * v)
      if (contra < -0.5) {
        this.aoSom('derrapar')
        this.esperaDerrapar = SOM.esperaDerrapar
      }
    }

    if (!this.gritouQueda && this.velocidade.y < -10 && p.y < this.limiteQueda + 3) {
      this.gritouQueda = true
      this.aoSom('cair')
    }

    const parado = this.noChao && v < 0.2 && desejado.lengthSq() < 0.01 && this.giro === 0
    this.tempoParado = parado ? this.tempoParado + dt : 0
    if (this.tempoParado > SOM.esperaOcioso) {
      this.tempoParado = SOM.esperaOcioso - SOM.repetirOcioso
      this.aoSom('ocioso')
    }
  }

  // Pé desceu até perto do ponto mais baixo do ciclo = pisou. Faixa adaptativa por pé,
  // então funciona com andar e correr sem calibrar número.
  detectarPassos(nome) {
    const andando = this.noChao && LOCOMOCAO.has(nome)
    const local = this.vetorPe ??= new THREE.Vector3()
    for (const pe of this.pes) {
      pe.osso.getWorldPosition(local)
      const y = this.modelo.worldToLocal(local).y
      pe.min = Math.min(y, pe.min + 0.002)
      pe.max = Math.max(y, pe.max - 0.002)
      const faixa = pe.max - pe.min
      if (!andando || faixa < 0.03) {
        pe.armado = false
        continue
      }
      if (y > pe.min + faixa * 0.5) pe.armado = true
      else if (pe.armado && y < pe.min + faixa * 0.15) {
        pe.armado = false
        // no 1º ciclo a faixa ainda está se formando e os dois pés "pisam" juntos
        const agora = performance.now()
        if (agora - (this.ultimoPasso ?? 0) < 110) continue
        this.ultimoPasso = agora
        this.aoSom('passo', { correndo: nome === 'correr' })
      }
    }
  }

  pousarEmCaixa(caixa, controles) {
    const A = AJUSTES
    const segurando = controles.segurando('Space')
    this.puloDuploDisponivel = true
    this.noChao = false
    if (caixa.tipo === 'normal') {
      this.frutas += this.quebrar(caixa)
      this.pular(segurando ? A.quiqueCaixaSegurando : A.quiqueCaixa)
      this.pulando = false // o quique é da caixa: não corta ao soltar o Espaço
    } else if (caixa.tipo === 'pulo') {
      caixa.mola = 1
      this.pular(segurando ? A.quiqueCaixaPulo : A.quiqueCaixaPulo * 0.8)
      this.pulando = false // quique de caixa não sofre o "corte" de soltar o Espaço: ela lança de qualquer jeito
    } else {
      // ferro: pousa normal
      this.noChao = true
      this.velocidade.y = -1
      this.pulando = false
    }
  }

  // Quebra a caixa pela fase e faz o barulho (0 se não quebrou: ferro, pulo ou já quebrada)
  quebrar(caixa) {
    const ganhou = this.fase.quebrarCaixa(caixa)
    if (ganhou) this.aoSom('caixa')
    return ganhou
  }

  acertarCaixasComGiro() {
    const p = this.posicao
    for (const c of this.fase.caixas) {
      if (c.quebrada || c.tipo !== 'normal') continue // pulo e ferro não quebram
      const m = c.malha.position
      if (Math.hypot(m.x - p.x, m.z - p.z) > AJUSTES.alcanceGiro) continue
      if (Math.abs(m.y - p.y) > 1.2) continue
      this.frutas += this.quebrar(c)
    }
    // Como no Crash: girar em cima da moeda espanta ela pra longe, e ela não conta
    for (const f of this.fase.frutas) {
      if (f.pegou) continue
      const m = f.malha.position
      const dx = m.x - p.x
      const dz = m.z - p.z
      if (Math.hypot(dx, dz) > AJUSTES.alcanceGiro || Math.abs(m.y - p.y) > 1.2) continue
      this.fase.espantarMoeda(f, dx, dz)
      this.aoSom('moedaEspantada')
    }
  }


  verificarColetas(p) {
    const centro = new THREE.Vector3(p.x, p.y, p.z)
    for (const f of this.fase.frutas) {
      if (f.pegou) continue
      if (f.malha.position.distanceTo(centro) < 1) {
        f.pegou = true
        f.malha.visible = false
        this.frutas++
        this.aoSom('moeda')
      }
    }
    for (const c of this.fase.checkpoints) {
      if (c.ativo) continue
      if (Math.hypot(c.posicao.x - p.x, c.posicao.z - p.z) < 2 && Math.abs(c.posicao.y - p.y) < 2) {
        c.ativo = true
        if (c.aoAtivar) {
          c.aoAtivar() // checkpoint com visual próprio (componente) acende do jeito dele
        } else {
          c.malha.material = c.malha.material.clone()
          c.malha.material.color.set(0xe0e0e0)
          c.malha.scale.set(1.6, 1, 1.6)
        }
        this.checkpoint.copy(c.posicao)
      }
    }
  }

  // Morte de verdade (queda, perigo): conta, avisa o jogo (corações) e volta ao checkpoint
  // Antes de voltar: ele trava, gira, encolhe e estoura em estrelinhas (DURACAO_MORTE segundos).
  morrer() {
    if (this.morrendo > 0) return // já está morrendo: o mesmo golpe/queda não conta duas vezes
    this.mortes++
    this.morrendo = DURACAO_MORTE
    this.velocidade.set(0, 0, 0)
    this.giro = 0
    if (!this.gritouQueda) this.aoSom('aterrissar', { forca: 18 }) // pancada (a queda já grita sozinha)
    this.estourar()
    this.aoMorrer?.()
  }

  // Estrelinhas coloridas saindo do corpo (geometria e materiais criados uma vez)
  estourar() {
    if (!this.estrelas) {
      const geo = new THREE.OctahedronGeometry(0.11, 0)
      const cores = [0xf72585, 0x4cc9f0, 0xb5e48c, 0xffd23f, 0xffffff]
      this.estrelas = Array.from({ length: 16 }, (_, i) => {
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cores[i % cores.length], transparent: true }))
        m.visible = false
        this.cena.add(m)
        return { m, vel: new THREE.Vector3() }
      })
    }
    const p = this.posicao
    this.estrelas.forEach((e, i) => {
      const a = (i / this.estrelas.length) * Math.PI * 2
      e.m.position.set(p.x, p.y + 0.2, p.z)
      e.vel.set(Math.cos(a) * (3 + Math.random() * 2), 4 + Math.random() * 4, Math.sin(a) * (3 + Math.random() * 2))
      e.m.visible = true
      e.m.material.opacity = 1
    })
  }

  // Volta ao checkpoint sem contar morte (tecla T)
  voltarAoCheckpoint() {
    this.gritouQueda = false
    this.aoSom('reaparecer')
    this.velocidade.set(0, 0, 0)
    const c = this.checkpoint
    this.corpo.setTranslation({ x: c.x, y: c.y, z: c.z }, true)
    this.corpo.setNextKinematicTranslation({ x: c.x, y: c.y, z: c.z })
    this.molas?.reiniciar()
  }

  escolherAnimacao() {
    if (this.animacaoForcada) return this.animacaoForcada
    if (this.giro > 0) return 'giro'
    // tempoNoAr evita piscar "cair" ao descer degrau ou rampa
    if (!this.noChao && this.tempoNoAr > 0.08) return this.velocidade.y > 0 ? 'pular' : 'cair'
    const v = Math.hypot(this.velocidade.x, this.velocidade.z)
    if (v > (AJUSTES.velocidadeAndar + AJUSTES.velocidadeCorrer) / 2) return 'correr'
    if (v > 0.4) return 'andar'
    return 'parado'
  }

  trocarAnimacao(nome, fade = 0.15) {
    const nova = this.acoes[nome]
    const antiga = this.animacaoAtual
    if (!nova || nova === antiga) return
    nova.reset().setEffectiveTimeScale(1).setEffectiveWeight(1)
    // andar ↔ correr: continua no mesmo ponto do passo (o mesmo pé no chão), sem tranco
    const antigaNome = antiga?.getClip().name
    if (antiga && LOCOMOCAO.has(nome) && LOCOMOCAO.has(antigaNome)) {
      nova.time = (antiga.time / antiga.getClip().duration) * nova.getClip().duration
    }
    nova.fadeIn(fade).play()
    antiga?.fadeOut(fade)
    this.animacaoAtual = nova
  }

  animar(dt) {
    if (!this.mixer) return
    const nome = this.escolherAnimacao()
    // pulo duplo reinicia a pose de pulo
    if (nome === 'pular' && this.cambalhota === 1) this.animacaoAtual = null
    const locomocao = LOCOMOCAO.has(nome) && LOCOMOCAO.has(this.animacaoAtual?.getClip().name)
    this.trocarAnimacao(nome, nome === 'giro' ? 0.06 : locomocao ? 0.25 : 0.15)
    // ciclos por segundo = velocidade / metros por ciclo
    const v = Math.hypot(this.velocidade.x, this.velocidade.z)
    if (LOCOMOCAO.has(nome)) {
      const duracao = this.animacaoAtual.getClip().duration
      this.animacaoAtual.timeScale = THREE.MathUtils.clamp((v / PASSADA[nome]) * duracao, 0.45, 1.9)
    }
    this.mixer.update(dt)
    if (this.pes.length) {
      this.modelo.updateWorldMatrix(true, true)
      this.detectarPassos(nome)
    }
  }

  sincronizar(dt) {
    this.animar(dt)
    const p = this.posicao
    this.grupo.position.set(p.x, p.y, p.z)
    this.grupo.rotation.y = this.angulo

    // Giro
    if (this.giro > 0) this.corpoVisual.rotation.y += dt * 32
    else this.corpoVisual.rotation.y = 0
    this.aura.material.opacity = this.giro > 0 ? 0.5 * (this.giro / AJUSTES.duracaoGiro) : 0
    this.aura.visible = this.giro > 0 // invisível mas desenhada, ela "apagava" vapor e névoa atrás
    this.aura.rotation.z += dt * 20

    // Cambalhota do pulo duplo
    this.cambalhota = Math.max(0, this.cambalhota - dt * 2.8)
    this.corpoVisual.rotation.x = this.cambalhota > 0 ? (1 - this.cambalhota) * Math.PI * 2 : 0

    // Estica no pulo, achata no pouso
    this.esmagar = Math.max(0, this.esmagar - dt * 6)
    const esticar = this.noChao ? 0 : THREE.MathUtils.clamp(this.velocidade.y / 40, -0.1, 0.15)
    const sy = 1 - this.esmagar * 0.25 + esticar
    const sxz = 1 + this.esmagar * 0.2 - esticar * 0.5
    this.corpoVisual.scale.set(sxz, sy, sxz)
    this.corpoVisual.position.y = -(1 - sy) * ATE_O_PE

    // Morte: rodopia, sobe um pouco e some encolhendo; as estrelinhas voam e caem
    if (this.morrendo > 0) {
      const k = 1 - this.morrendo / DURACAO_MORTE // 0 → 1
      this.corpoVisual.rotation.y = k * k * 26 // ângulo absoluto: o giro de cima zera a rotação todo quadro
      const s = Math.max(0.001, 1 - THREE.MathUtils.smoothstep(k, 0.25, 0.7))
      this.corpoVisual.scale.setScalar(s * (1 + Math.sin(k * Math.PI) * 0.25))
      this.corpoVisual.position.y = Math.sin(k * Math.PI) * 0.6
    }
    for (const e of this.estrelas ?? []) {
      if (!e.m.visible) continue
      e.vel.y -= 18 * dt
      e.m.position.addScaledVector(e.vel, dt)
      e.m.rotation.x += dt * 8
      e.m.rotation.y += dt * 11
      e.m.material.opacity -= dt * 1.1
      if (e.m.material.opacity <= 0) e.m.visible = false
    }

    // Cauda e lenço: física depois da pose e da posição final do corpo
    if (this.molas) {
      this.grupo.updateMatrixWorld(true)
      this.molas.atualizar(dt, this.velocidade)
    }

    // Sombra
    const acerto = this.lancarRaio(p, -1, 30)
    if (acerto) {
      const altura = acerto.timeOfImpact
      this.sombra.visible = true
      this.sombra.position.set(p.x, p.y - altura + 0.03, p.z)
      const s = THREE.MathUtils.clamp(1 - (altura - ATE_O_PE) / 8, 0.3, 1)
      this.sombra.scale.set(s, s, s)
    } else {
      this.sombra.visible = false
    }
  }
}
