import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { PERSONAGENS, GRUPOS, criarPersonagem } from './personagens'
import { AJUSTES } from './Jogador'

// Vitrine do elenco (/personagens): todo mundo num palco em arco, cada um no seu pedestal.
// Clique escolhe; o selecionado troca de animação, pula, gira e mostra a ficha.
// Usa o mesmo criarPersonagem() que os mapas usam — mudou o modelo/ficha, muda aqui.

const VAO = 1.9 // metros entre um personagem e outro
const CURVA = 0.035 // as pontas vêm um pouco pra frente (fila em leve meia-lua virada pra câmera)
const EIXO_Y = new THREE.Vector3(0, 1, 0)

function rotulo(texto, sub) {
  const c = document.createElement('canvas')
  const ctx = c.getContext('2d')
  const f1 = '400 64px Knewave, Impact, sans-serif'
  const f2 = '500 34px Rubik, system-ui, sans-serif'
  ctx.font = f1
  const w1 = ctx.measureText(texto).width
  ctx.font = f2
  const w2 = ctx.measureText(sub).width
  const w = Math.ceil(Math.max(w1, w2)) + 60
  c.width = w
  c.height = 140
  ctx.font = f1
  ctx.fillStyle = '#b5e48c'
  ctx.textAlign = 'center'
  ctx.shadowColor = 'rgba(0,0,0,0.6)'
  ctx.shadowBlur = 10
  ctx.fillText(texto, w / 2, 66)
  ctx.font = f2
  ctx.fillStyle = 'rgba(244,244,244,0.75)'
  ctx.fillText(sub, w / 2, 118)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }))
  s.scale.set((0.42 * w) / 140, 0.42, 1)
  return s
}

function pedestal() {
  const g = new THREE.Group()
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.8, 0.14, 6),
    new THREE.MeshStandardMaterial({ color: 0x1e1c2c, roughness: 0.55, metalness: 0.3 })
  )
  base.position.y = -0.07
  base.receiveShadow = true
  g.add(base)
  const anel = new THREE.Mesh(
    new THREE.TorusGeometry(0.74, 0.012, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xb5e48c, transparent: true, opacity: 0.5 })
  )
  anel.rotation.x = Math.PI / 2
  anel.rotation.z = Math.PI / 6
  anel.position.y = 0.002
  g.add(anel)
  return { grupo: g, anel }
}

export async function criarVitrinePersonagens(container, aoMudar = () => {}, { somente = null } = {}) {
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
  cena.fog = new THREE.Fog(0x14121e, 18, 40)
  const pmrem = new THREE.PMREMGenerator(renderer)
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  cena.environmentIntensity = 0.35

  const camera = new THREE.PerspectiveCamera(35, container.clientWidth / container.clientHeight, 0.05, 120)
  const controles = new OrbitControls(camera, renderer.domElement)
  controles.enableDamping = true
  controles.minDistance = 0.8
  controles.maxDistance = 26
  controles.maxPolarAngle = Math.PI * 0.52

  // luz de estúdio (mesma receita do /personagem): principal quente, recortes frio e laranja
  cena.add(new THREE.HemisphereLight(0xb8c4ff, 0x1a1420, 0.9))
  const principal = new THREE.DirectionalLight(0xfff1e0, 2.6)
  principal.position.set(4, 8, 12)
  principal.castShadow = true
  principal.shadow.mapSize.set(4096, 2048)
  principal.shadow.camera.left = -14
  principal.shadow.camera.right = 14
  principal.shadow.camera.top = 8
  principal.shadow.camera.bottom = -8
  principal.shadow.camera.far = 40
  principal.shadow.bias = -0.0004
  principal.shadow.normalBias = 0.02
  principal.target.position.set(0, 0, 0)
  const recorteA = new THREE.DirectionalLight(0x9fd8ff, 2.0)
  recorteA.position.set(-6, 5, -16)
  const recorteB = new THREE.DirectionalLight(0xffb37a, 1.3)
  recorteB.position.set(8, 3, -14)
  const preench = new THREE.DirectionalLight(0x8090ff, 0.6)
  preench.position.set(-8, 2, 6)
  cena.add(principal, principal.target, recorteA, recorteB, preench)

  const piso = new THREE.Mesh(
    new THREE.CircleGeometry(30, 96),
    new THREE.MeshStandardMaterial({ color: 0x15131f, roughness: 0.95 })
  )
  piso.rotation.x = -Math.PI / 2
  piso.receiveShadow = true
  cena.add(piso)

  // --- monta o elenco em arco, na ordem dos grupos
  const lista = somente ? PERSONAGENS.filter((p) => p.id === somente) : [...PERSONAGENS].sort((a, b) => GRUPOS.indexOf(a.grupo) - GRUPOS.indexOf(b.grupo))
  const n = lista.length
  const itens = []
  const erros = []
  await Promise.all(
    lista.map(async (ficha, i) => {
      const x = (i - (n - 1) / 2) * VAO
      const pos = new THREE.Vector3(x, 0, CURVA * x * x)
      const ang = -Math.atan2(x, 15) * 0.7 // vira levemente pro centro da plateia
      const suporte = new THREE.Group()
      suporte.position.copy(pos)
      suporte.rotation.y = ang
      const ped = pedestal()
      suporte.add(ped.grupo)
      const placa = rotulo(ficha.nome, ficha.grupo)
      placa.position.set(0, ficha.altura + 0.45, 0)
      suporte.add(placa)
      cena.add(suporte)
      const item = { ficha, suporte, anel: ped.anel, placa, pers: null, ang, giro: 0, alturaY: 0, velY: 0, noAr: false, rodopio: 0 }
      itens[i] = item
      try {
        const pers = await criarPersonagem(ficha.id)
        pers.objeto.position.y = 0
        suporte.add(pers.objeto)
        item.pers = pers
      } catch (erro) {
        console.warn(`[personagens] ${ficha.id}:`, erro)
        erros.push(`${ficha.nome}: modelo ainda não foi gerado`)
        const vazio = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.3, ficha.altura - 0.6, 4, 12),
          new THREE.MeshStandardMaterial({ color: 0x3a3850, roughness: 0.8, transparent: true, opacity: 0.5 })
        )
        vazio.position.y = ficha.altura / 2
        suporte.add(vazio)
      }
    })
  )

  const estado = { selecionado: null, animacao: 'parado', todos: false, fisica: true, girar: false, velocidadeTempo: 1, erros }
  const publicar = () => {
    const sel = itens.find((i) => i.ficha.id === estado.selecionado)
    aoMudar({
      ...estado,
      itens: itens.map((i) => ({ id: i.ficha.id, nome: i.ficha.nome, grupo: i.ficha.grupo, pronto: !!i.pers })),
      ficha: sel
        ? {
            ...sel.ficha,
            cadeias: undefined,
            colisores: undefined,
            triangulos: sel.pers?.triangulos ?? 0,
            ossos: sel.pers?.ossos ?? 0,
            molas: (sel.ficha.cadeias ?? []).length
          }
        : null
    })
  }

  // --- câmera: voo suave
  const voo = { ativo: false, t: 0, de: { pos: new THREE.Vector3(), alvo: new THREE.Vector3() }, para: { pos: new THREE.Vector3(), alvo: new THREE.Vector3() } }
  function voar(pos, alvo, imediato = false) {
    voo.de.pos.copy(camera.position)
    voo.de.alvo.copy(controles.target)
    voo.para.pos.copy(pos)
    voo.para.alvo.copy(alvo)
    voo.t = 0
    voo.ativo = !imediato
    if (imediato) {
      camera.position.copy(pos)
      controles.target.copy(alvo)
    }
  }
  function visaoGeral(imediato = false) {
    estado.selecionado = null
    // o painel ocupa a direita da tela: o alvo vai pra direita e a fila fica no espaço livre
    const largura = (n - 1) * VAO + 2
    const dist = Math.max(9, (largura / 2 + 1.0) / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * 0.8))
    const desvio = camera.aspect > 1.2 ? dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * 0.19 : 0
    voar(new THREE.Vector3(desvio, dist * 0.2, dist + 0.6), new THREE.Vector3(desvio, 1.0, 0.6), imediato)
    publicar()
  }
  function focar(id, imediato = false) {
    const item = itens.find((i) => i.ficha.id === id)
    if (!item) return
    estado.selecionado = id
    const h = item.ficha.altura
    const frente = new THREE.Vector3(0, 0, 1).applyAxisAngle(EIXO_Y, item.ang)
    const lado = new THREE.Vector3(1, 0, 0).applyAxisAngle(EIXO_Y, item.ang)
    const alvo = item.suporte.position.clone().add(new THREE.Vector3(0, h * 0.52, 0)).addScaledVector(lado, h * 0.3) // personagem um pouco à esquerda (painel à direita)
    const pos = alvo.clone().addScaledVector(frente, h * 2.9 + 0.8).addScaledVector(lado, h * 0.7).add(new THREE.Vector3(0, h * 0.25, 0))
    voar(pos, alvo, imediato)
    publicar()
  }

  function alvos() {
    if (estado.todos || !estado.selecionado) return itens
    return itens.filter((i) => i.ficha.id === estado.selecionado)
  }

  function escolher(nome) {
    for (const item of alvos()) {
      if (!item.pers) continue
      if (nome === 'pular') {
        if (!item.noAr) {
          item.velY = AJUSTES.forcaPulo * 0.62
          item.noAr = true
        }
        continue
      }
      if (nome === 'giro') {
        item.rodopio = AJUSTES.duracaoGiro
        continue
      }
      item.animacao = nome
    }
    if (nome !== 'pular' && nome !== 'giro') estado.animacao = nome
    publicar()
  }

  function definir(chave, valor) {
    estado[chave] = valor
    if (chave === 'fisica')
      for (const i of itens) {
        if (!i.pers) continue
        i.pers.molas.ligado = valor
        i.pers.molas.reiniciar()
      }
    if (chave === 'girar' && !valor) for (const i of itens) i.giro = 0
    publicar()
  }

  // clique: seleciona (o personagem ou o pedestal)
  const raio = new THREE.Raycaster()
  const ponteiro = new THREE.Vector2()
  let apertou = null
  const aoApertar = (e) => (apertou = { x: e.clientX, y: e.clientY })
  const aoSoltar = (e) => {
    if (!apertou || Math.hypot(e.clientX - apertou.x, e.clientY - apertou.y) > 5) return
    const r = renderer.domElement.getBoundingClientRect()
    ponteiro.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    raio.setFromCamera(ponteiro, camera)
    for (const a of raio.intersectObjects(itens.map((i) => i.suporte), true)) {
      const item = itens.find((i) => {
        let o = a.object
        while (o) {
          if (o === i.suporte) return true
          o = o.parent
        }
        return false
      })
      if (item) return focar(item.ficha.id)
    }
  }
  renderer.domElement.addEventListener('pointerdown', aoApertar)
  renderer.domElement.addEventListener('pointerup', aoSoltar)

  for (const i of itens) i.animacao = 'parado'
  if (somente && itens[0]) focar(itens[0].ficha.id, true)
  else visaoGeral(true)

  await renderer.compileAsync(cena, camera)

  const relogio = new THREE.Timer()
  const velocidade = new THREE.Vector3()
  let tempo = 0
  let quadro = 0
  function laco(agora) {
    quadro = requestAnimationFrame(laco)
    relogio.update(agora)
    const dtReal = Math.min(relogio.getDelta(), 0.05)
    const dt = dtReal * estado.velocidadeTempo
    tempo += dt
    if (voo.ativo) {
      voo.t = Math.min(1, voo.t + dtReal / 0.9)
      const s = voo.t * voo.t * (3 - 2 * voo.t)
      camera.position.lerpVectors(voo.de.pos, voo.para.pos, s)
      controles.target.lerpVectors(voo.de.alvo, voo.para.alvo, s)
      if (voo.t === 1) voo.ativo = false
    }
    controles.update()

    for (const item of itens) {
      const sel = item.ficha.id === estado.selecionado
      item.anel.material.opacity = sel ? 0.95 : 0.35 + 0.1 * Math.sin(tempo * 2 + item.ang * 10)
      item.placa.visible = !estado.selecionado
      item.placa.material.opacity = 0.85
      if (!item.pers) continue
      // pulo com gravidade (igual ao jogo)
      if (item.noAr) {
        item.velY -= (item.velY > 0 ? AJUSTES.gravidade : AJUSTES.gravidadeCaindo) * dt
        item.alturaY += item.velY * dt
        if (item.alturaY <= 0) {
          item.alturaY = 0
          item.velY = 0
          item.noAr = false
        }
      }
      item.pers.objeto.position.y = item.alturaY
      item.rodopio = Math.max(0, item.rodopio - dt)
      if (estado.girar && sel) item.giro += dt * 0.7
      item.pers.objeto.rotation.y = item.giro + (item.rodopio > 0 ? (AJUSTES.duracaoGiro - item.rodopio) * 32 : 0)
      const nome = item.rodopio > 0 ? 'giro' : item.noAr ? (item.velY > 0 ? 'pular' : 'cair') : item.animacao
      item.pers.tocar(nome, nome === 'giro' ? 0.06 : 0.25)
      velocidade.set(0, item.velY, 0)
      item.pers.atualizar(dt, velocidade)
    }
    renderer.render(cena, camera)
  }
  laco()
  document.documentElement.dataset.personagensProntos = '1'

  function redimensionar() {
    camera.aspect = container.clientWidth / container.clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(container.clientWidth, container.clientHeight)
  }
  window.addEventListener('resize', redimensionar)

  publicar()
  return {
    focar,
    visaoGeral: () => visaoGeral(),
    escolher,
    definir,
    destruir() {
      cancelAnimationFrame(quadro)
      window.removeEventListener('resize', redimensionar)
      renderer.domElement.removeEventListener('pointerdown', aoApertar)
      renderer.domElement.removeEventListener('pointerup', aoSoltar)
      for (const i of itens) i.pers?.destruir()
      controles.dispose()
      relogio.dispose?.()
      cena.traverse((o) => {
        if (o.isSprite) o.material.map?.dispose()
      })
      pmrem.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }
}
