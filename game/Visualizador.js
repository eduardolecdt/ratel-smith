import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { clone as clonarComEsqueleto } from 'three/addons/utils/SkeletonUtils.js'
import { carregarModeloJogador, AJUSTES, PASSADA } from './Jogador'
import { OssosMola } from './OssosMola'

// Estúdio pra ver o Ratel em detalhes: órbita livre, animações, câmera lenta,
// passeio em círculo (pra cauda e lenço reagirem ao movimento) e pulo com gravidade.

const CAMERAS = {
  corpo: { pos: [2.2, 1.5, 3.6], alvo: [0, 0.85, 0] },
  rosto: { pos: [0.35, 1.45, 1.05], alvo: [0, 1.38, 0] },
  costas: { pos: [-1.6, 1.4, -3.2], alvo: [0, 0.85, 0] },
  lado: { pos: [3.8, 1.1, 0.2], alvo: [0, 0.8, 0] }
}
const RAIO_PASSEIO = 3.2
const EIXO_Y = new THREE.Vector3(0, 1, 0)

export async function criarVisualizador(container, aoMudar = () => {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(container.clientWidth, container.clientHeight)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  container.appendChild(renderer.domElement)

  const cena = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  cena.environmentIntensity = 0.35

  const camera = new THREE.PerspectiveCamera(35, container.clientWidth / container.clientHeight, 0.05, 100)
  const controles = new OrbitControls(camera, renderer.domElement)
  controles.enableDamping = true
  controles.minDistance = 0.6
  controles.maxDistance = 9
  controles.maxPolarAngle = Math.PI * 0.52
  controles.autoRotateSpeed = 1.2

  // luzes de estúdio: principal quente, preenchimento frio, dois recortes pra desenhar o pelo
  cena.add(new THREE.HemisphereLight(0xb8c4ff, 0x1a1420, 0.9))
  const principal = new THREE.DirectionalLight(0xfff1e0, 2.6)
  principal.position.set(3, 5, 4)
  principal.castShadow = true
  principal.shadow.mapSize.set(2048, 2048)
  principal.shadow.camera.left = principal.shadow.camera.bottom = -2.5
  principal.shadow.camera.right = principal.shadow.camera.top = 2.5
  principal.shadow.bias = -0.0004
  principal.shadow.normalBias = 0.02
  const recorteA = new THREE.DirectionalLight(0x9fd8ff, 2.2)
  recorteA.position.set(-3, 3, -4)
  const recorteB = new THREE.DirectionalLight(0xffb37a, 1.4)
  recorteB.position.set(4, 2, -3)
  const preench = new THREE.DirectionalLight(0x8090ff, 0.6)
  preench.position.set(-4, 1.5, 3)
  const suporte = new THREE.Group() // a luz principal acompanha o personagem no passeio
  suporte.add(principal, principal.target, recorteA, recorteB, preench)
  cena.add(suporte)

  // piso: disco escuro com sombra + anel de passeio
  const piso = new THREE.Mesh(
    new THREE.CircleGeometry(12, 96),
    new THREE.MeshStandardMaterial({ color: 0x15131f, roughness: 0.95, metalness: 0 })
  )
  piso.rotation.x = -Math.PI / 2
  piso.receiveShadow = true
  cena.add(piso)
  const anel = new THREE.Mesh(
    new THREE.RingGeometry(RAIO_PASSEIO - 0.02, RAIO_PASSEIO + 0.02, 128),
    new THREE.MeshBasicMaterial({ color: 0xb5e48c, transparent: true, opacity: 0.12 })
  )
  anel.rotation.x = -Math.PI / 2
  anel.position.y = 0.002
  cena.add(anel)

  const modelo = await carregarModeloJogador()
  if (!modelo) throw new Error('modelo do Ratel não carregou')
  const ratel = clonarComEsqueleto(modelo.cena)
  const corpo = new THREE.Group() // posição/rumo do personagem
  const visual = new THREE.Group() // giro
  visual.add(ratel)
  corpo.add(visual)
  cena.add(corpo)
  let triangulos = 0
  ratel.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = true
    o.receiveShadow = true
    o.frustumCulled = false
    // pelo: borda dos fios suavizada pelo MSAA (o canvas daqui tem antialias)
    if (o.material?.name === 'Pelo') o.material.alphaToCoverage = true
    triangulos += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3
  })

  const mixer = new THREE.AnimationMixer(ratel)
  const acoes = {}
  for (const clipe of modelo.animacoes) acoes[clipe.name] = mixer.clipAction(clipe)
  acoes.pular.setLoop(THREE.LoopOnce, 1)
  acoes.pular.clampWhenFinished = true

  const esqueleto = new THREE.SkeletonHelper(ratel)
  esqueleto.visible = false
  cena.add(esqueleto)

  corpo.updateMatrixWorld(true)
  const molas = new OssosMola(ratel)
  let ossos = 0
  ratel.traverse((o) => o.isBone && ossos++)

  const estado = {
    animacao: 'parado',
    passear: false,
    fisica: true,
    esqueleto: false,
    girar: false,
    velocidadeTempo: 1,
    camera: 'corpo',
    triangulos: Math.round(triangulos),
    ossos
  }

  let atual = null
  function tocar(nome, fade = 0.2) {
    const nova = acoes[nome]
    if (!nova || nova === atual) return
    nova.reset().setEffectiveWeight(1).setEffectiveTimeScale(1)
    const nomeAntigo = atual?.getClip().name
    if (atual && ['andar', 'correr'].includes(nome) && ['andar', 'correr'].includes(nomeAntigo)) {
      nova.time = (atual.time / atual.getClip().duration) * nova.getClip().duration
    }
    nova.fadeIn(fade).play()
    atual?.fadeOut(fade)
    atual = nova
  }
  tocar('parado', 0)

  // câmera com transição suave
  const camAlvo = { pos: new THREE.Vector3(), alvo: new THREE.Vector3(), t: 1 }
  const camIni = { pos: new THREE.Vector3(), alvo: new THREE.Vector3() }
  function irPara(nome, imediato = false) {
    const c = CAMERAS[nome]
    estado.camera = nome
    camIni.pos.copy(camera.position)
    camIni.alvo.copy(controles.target)
    // presets relativos ao rumo do personagem
    camAlvo.pos.set(...c.pos).applyAxisAngle(EIXO_Y, corpo.rotation.y).add(corpo.position)
    camAlvo.alvo.set(...c.alvo).applyAxisAngle(EIXO_Y, corpo.rotation.y).add(corpo.position)
    camAlvo.t = imediato ? 1 : 0
    if (imediato) {
      camera.position.copy(camAlvo.pos)
      controles.target.copy(camAlvo.alvo)
    }
  }
  irPara('corpo', true)

  // movimento: passeio em círculo, pulo com gravidade, giro
  let angulo = 0 // posição no círculo
  let rapidez = 0
  let alturaY = 0
  let velY = 0
  let noAr = false
  let giro = 0
  const velocidade = new THREE.Vector3()
  const anterior = new THREE.Vector3()

  function animacaoDoMovimento() {
    if (giro > 0) return 'giro'
    if (noAr) return velY > 0 ? 'pular' : 'cair'
    return estado.animacao === 'pular' || estado.animacao === 'giro' ? 'parado' : estado.animacao
  }

  function escolher(nome) {
    if (nome === 'pular') {
      if (!noAr) {
        velY = AJUSTES.forcaPulo * 0.75
        noAr = true
      }
      return
    }
    if (nome === 'giro') {
      giro = AJUSTES.duracaoGiro
      return
    }
    estado.animacao = nome
    if ((nome === 'andar' || nome === 'correr') && !estado.passear) estado.passear = true
    aoMudar({ ...estado })
  }

  function definir(chave, valor) {
    estado[chave] = valor
    if (chave === 'esqueleto') esqueleto.visible = valor
    if (chave === 'girar') controles.autoRotate = valor
    if (chave === 'fisica') {
      molas.ligado = valor
      molas.reiniciar()
    }
    if (chave === 'camera') irPara(valor)
    aoMudar({ ...estado })
  }

  const relogio = new THREE.Timer()
  let quadro = 0
  function laco() {
    quadro = requestAnimationFrame(laco)
    relogio.update()
    const dtReal = Math.min(relogio.getDelta(), 0.05)
    const dt = dtReal * estado.velocidadeTempo

    // rapidez desejada: anda/corre só passeando
    const locomocao = estado.animacao === 'andar' || estado.animacao === 'correr'
    const alvoRapidez = estado.passear && locomocao ? (estado.animacao === 'correr' ? AJUSTES.velocidadeCorrer : AJUSTES.velocidadeAndar) * 0.55 : 0
    rapidez += THREE.MathUtils.clamp(alvoRapidez - rapidez, -14 * dt, 14 * dt)
    anterior.copy(corpo.position)
    const rumoAnterior = corpo.rotation.y
    if (rapidez > 0.01) {
      angulo += (rapidez / RAIO_PASSEIO) * dt
      corpo.position.set(Math.sin(angulo) * RAIO_PASSEIO, 0, Math.cos(angulo) * RAIO_PASSEIO - RAIO_PASSEIO)
      corpo.rotation.y = angulo + Math.PI / 2
    }
    if (noAr) {
      velY -= (velY > 0 ? AJUSTES.gravidade : AJUSTES.gravidadeCaindo) * dt
      alturaY += velY * dt
      if (alturaY <= 0) {
        alturaY = 0
        velY = 0
        noAr = false
      }
    }
    corpo.position.y = alturaY
    if (dt > 0) velocidade.subVectors(corpo.position, anterior).divideScalar(dt)

    giro = Math.max(0, giro - dt)
    visual.rotation.y = giro > 0 ? visual.rotation.y + dt * 32 : 0

    const nome = animacaoDoMovimento()
    tocar(nome, nome === 'giro' ? 0.06 : 0.2)
    if (nome === 'andar' || nome === 'correr') {
      const ritmo = rapidez > 0.3 ? (rapidez / (PASSADA[nome] * 0.55)) * atual.getClip().duration : 1
      atual.timeScale = THREE.MathUtils.clamp(ritmo, 0.45, 1.9)
    }
    mixer.update(dt)
    corpo.updateMatrixWorld(true)
    molas.atualizar(dt, velocidade)

    // câmera e luz acompanham
    suporte.position.set(corpo.position.x, 0, corpo.position.z)
    if (camAlvo.t < 1) {
      camAlvo.t = Math.min(1, camAlvo.t + dtReal * 2.2)
      const k = 1 - Math.pow(1 - camAlvo.t, 3)
      camera.position.lerpVectors(camIni.pos, camAlvo.pos, k)
      controles.target.lerpVectors(camIni.alvo, camAlvo.alvo, k)
    } else if (rapidez > 0.01) {
      // câmera acompanha: anda junto e gira em volta dele no mesmo tanto que ele virou
      const delta = new THREE.Vector3().subVectors(corpo.position, anterior)
      delta.y = 0
      camera.position.add(delta)
      controles.target.add(delta)
      const giroRumo = corpo.rotation.y - rumoAnterior
      const rel = camera.position.clone().sub(controles.target).applyAxisAngle(EIXO_Y, giroRumo)
      const relAlvo = controles.target.clone().sub(corpo.position).applyAxisAngle(EIXO_Y, giroRumo)
      controles.target.copy(corpo.position).add(relAlvo)
      camera.position.copy(controles.target).add(rel)
    }
    controles.update()
    renderer.render(cena, camera)
  }
  laco()

  function redimensionar() {
    camera.aspect = container.clientWidth / container.clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(container.clientWidth, container.clientHeight)
  }
  window.addEventListener('resize', redimensionar)

  aoMudar({ ...estado })
  return {
    escolher,
    definir,
    centralizar() {
      estado.passear = false
      rapidez = 0
      angulo = 0
      corpo.position.set(0, 0, 0)
      corpo.rotation.y = 0
      molas.reiniciar()
      irPara(estado.camera)
      aoMudar({ ...estado })
    },
    destruir() {
      cancelAnimationFrame(quadro)
      window.removeEventListener('resize', redimensionar)
      controles.dispose()
      relogio.dispose?.()
      pmrem.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }
}
