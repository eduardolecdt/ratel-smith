import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js'
import { carregarRecursosHub } from './fases/recursosHub'
import { carregarRecursosMenu } from './fases/recursosMenu'
import { texturaCeu } from './fases/texturasNeon'
import { criarKit } from './componentes/kit'
import { coletarAnimacoes } from './componentes/colocar'
import { CATALOGO, CATEGORIAS } from './componentes'

// Vitrine (/componentes): todos os componentes do jogo, cada um numa ilha flutuante,
// agrupados por categoria. É o mesmo código que monta o hub e a tela inicial — mudou o
// componente, muda aqui e em todo mapa que usa ele.

const VAO = 1.6 // espaço entre ilhas
const ENTRE_FILEIRAS = 5

function sprite(texto, { tamanho = 0.5, cor = '#f4f4f4', fonte = '600 64px Rubik, system-ui, sans-serif', fundo = 'rgba(18,19,28,0.78)' } = {}) {
  const c = document.createElement('canvas')
  const ctx = c.getContext('2d')
  ctx.font = fonte
  const w = Math.ceil(ctx.measureText(texto).width) + 48
  c.width = w
  c.height = 96
  ctx.font = fonte
  if (fundo) {
    ctx.fillStyle = fundo
    ctx.beginPath()
    ctx.roundRect(0, 8, w, 80, 20)
    ctx.fill()
  }
  ctx.fillStyle = cor
  ctx.textBaseline = 'middle'
  ctx.fillText(texto, 24, 50)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true, fog: false }))
  s.scale.set((tamanho * w) / 96, tamanho, 1)
  s.renderOrder = 10
  return s
}

// Caixa que envolve só as malhas (sprites de vapor/névoa e luzes ficam de fora:
// antes do 1º quadro eles estão na origem e faziam a peça parecer maior ou flutuar)
function caixaDasMalhas(raiz) {
  const caixa = new THREE.Box3()
  const parcial = new THREE.Box3()
  raiz.updateMatrixWorld(true)
  raiz.traverse((o) => {
    if (!o.isMesh || o.isSprite) return
    if (o.isInstancedMesh) {
      o.computeBoundingBox()
      parcial.copy(o.boundingBox)
    } else {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
      parcial.copy(o.geometry.boundingBox)
    }
    caixa.union(parcial.applyMatrix4(o.matrixWorld))
  })
  return caixa
}

// Desenha as caixas/cilindros de colisão declarados (k.colisor) em arame
function desenharColisores(raiz) {
  const material = new THREE.LineBasicMaterial({ color: 0x4cc9f0, depthTest: false, transparent: true, opacity: 0.9 })
  const linhas = []
  raiz.traverse((o) => {
    for (const c of o.userData.colisores ?? []) {
      const geo = c.tipo === 'cilindro' ? new THREE.CylinderGeometry(c.raio, c.raio, c.altura, 24, 1) : new THREE.BoxGeometry(c.w, c.h, c.d)
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo), material)
      l.position.set(c.x, c.y, c.z)
      l.renderOrder = 20
      l.visible = false
      o.add(l)
      linhas.push(l)
    }
  })
  return linhas
}

export async function criarVitrine(container, aoMudar = () => {}, { somente = null } = {}) {
  await Promise.all([carregarRecursosHub(), carregarRecursosMenu()])

  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
  renderer.setSize(container.clientWidth, container.clientHeight)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.3
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  container.appendChild(renderer.domElement)

  const cena = new THREE.Scene()
  cena.background = texturaCeu()
  cena.fog = new THREE.Fog(0x2e2b55, 40, 140)
  const pmrem = new THREE.PMREMGenerator(renderer)
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  cena.environmentIntensity = 0.25
  cena.add(new THREE.HemisphereLight(0x9a98e8, 0x2a2030, 2.2))
  const lua = new THREE.DirectionalLight(0xa8b6ff, 1.6)
  lua.castShadow = true
  lua.shadow.mapSize.setScalar(2048)
  lua.shadow.camera.left = lua.shadow.camera.bottom = -14
  lua.shadow.camera.right = lua.shadow.camera.top = 14
  lua.shadow.camera.far = 90
  lua.shadow.bias = -0.0005
  cena.add(lua, lua.target)

  const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 400)
  const controles = new OrbitControls(camera, renderer.domElement)
  controles.enableDamping = true
  controles.maxPolarAngle = Math.PI * 0.49
  controles.maxDistance = 160
  controles.minDistance = 1

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }))
  composer.addPass(new RenderPass(cena, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(container.clientWidth, container.clientHeight), 0.34, 0.4, 0.82)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())
  composer.addPass(new FXAAPass())
  composer.setSize(container.clientWidth, container.clientHeight)

  // --- Monta todas as entradas do catálogo (ou só uma: ?so=<chave>, usado nos prints)
  const k = criarKit({ rand: Math.random })
  const itens = []
  const erros = []
  const furos = [] // buracos no chão (portal do chão)
  let zFileira = 0
  const catalogo = somente ? CATALOGO.filter((e) => e.chave === somente) : CATALOGO
  for (const categoria of CATEGORIAS) {
    const doGrupo = catalogo.filter((e) => e.categoria === categoria)
    if (!doGrupo.length) continue
    const criados = []
    for (const entrada of doGrupo) {
      let objeto
      try {
        objeto = k.usar(entrada.componente, entrada.opcoes)
      } catch (erro) {
        console.error(`[vitrine] ${entrada.chave}:`, erro)
        erros.push(`${entrada.nome}: ${erro.message}`)
        continue
      }
      objeto.updateMatrixWorld(true)
      const caixa = caixaDasMalhas(objeto)
      if (caixa.isEmpty()) caixa.set(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5))
      // O portal do chão é um buraco: fica no nível do chão (e o chão ganha um furo).
      // O resto fica todo acima do chão (peças de parede, como a janela, descem até ele).
      const ehBuraco = entrada.componente.id === 'portalChao'
      const elevar = ehBuraco ? 0 : Math.max(0, -caixa.min.y)
      if (ehBuraco) caixa.min.y = 0
      caixa.translate(new THREE.Vector3(0, elevar, 0))
      objeto.position.y = elevar
      criados.push({ entrada, objeto, caixa, elevar, ehBuraco })
    }
    const profundidade = Math.max(...criados.map((c) => c.caixa.max.z - c.caixa.min.z), 2)
    let x = 0
    if (!somente) {
      const titulo = sprite(categoria.toUpperCase(), { tamanho: 1.1, cor: '#b5e48c', fonte: '400 72px Knewave, Impact, sans-serif', fundo: null })
      titulo.center.set(1, 0.5)
      titulo.position.set(-1, 0.8, zFileira)
      cena.add(titulo)
    }
    for (const { entrada, objeto, caixa, elevar, ehBuraco } of criados) {
      const largura = Math.max(caixa.max.x - caixa.min.x, 1.2)
      const suporte = new THREE.Group()
      suporte.position.set(x - caixa.min.x + (largura - (caixa.max.x - caixa.min.x)) / 2, 0, zFileira)
      cena.add(suporte)
      suporte.add(objeto)
      const cx = (caixa.max.x + caixa.min.x) / 2
      if (ehBuraco) furos.push({ x: suporte.position.x, z: suporte.position.z, raio: (entrada.opcoes.raio ?? entrada.componente.opcoes.raio) + 0.02 })
      const rotulo = sprite(entrada.nome, { tamanho: 0.32 })
      rotulo.position.set(cx, 0.22, caixa.max.z + 0.55)
      rotulo.visible = !somente
      suporte.add(rotulo)
      const colisores = desenharColisores(objeto)
      const animacoes = coletarAnimacoes(objeto)
      const centro = caixa.getCenter(new THREE.Vector3()).add(suporte.position)
      const tamanho = caixa.getSize(new THREE.Vector3())
      itens.push({ ...entrada, suporte, objeto, centro, tamanho, colisores, animacoes, rotulo, api: objeto.userData.api ?? null, baseY: elevar })
      x += largura + VAO
    }
    zFileira -= profundidade + ENTRE_FILEIRAS
  }

  // --- Chão liso único embaixo de tudo (com furo onde tem portal no chão)
  {
    const tudo = new THREE.Box3()
    for (const i of itens) tudo.expandByPoint(i.centro.clone().addScaledVector(i.tamanho, 0.5)).expandByPoint(i.centro.clone().addScaledVector(i.tamanho, -0.5))
    const m = 14
    const [x0, x1, z0, z1] = [tudo.min.x - m, tudo.max.x + m, tudo.min.z - m, tudo.max.z + m]
    const forma = new THREE.Shape()
    forma.moveTo(x0, -z1)
    forma.lineTo(x1, -z1)
    forma.lineTo(x1, -z0)
    forma.lineTo(x0, -z0)
    forma.closePath()
    for (const f of furos) {
      const furo = new THREE.Path()
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3
        const px = f.x + Math.cos(a) * f.raio
        const py = -f.z + Math.sin(a) * f.raio
        i ? furo.lineTo(px, py) : furo.moveTo(px, py)
      }
      furo.closePath()
      forma.holes.push(furo)
    }
    const chao = new THREE.Mesh(new THREE.ShapeGeometry(forma), new THREE.MeshStandardMaterial({ color: 0x14131e, roughness: 0.78, metalness: 0, envMapIntensity: 0.15 }))
    chao.rotation.x = -Math.PI / 2
    chao.receiveShadow = true
    cena.add(chao)
    // grade bem sutil, só pra dar noção de escala (1 quadrado = 1 m)
    const grade = new THREE.GridHelper(Math.max(x1 - x0, z1 - z0), Math.round(Math.max(x1 - x0, z1 - z0)), 0x3a3856, 0x2a2940)
    grade.position.set((x0 + x1) / 2, 0.003, (z0 + z1) / 2)
    grade.material.transparent = true
    grade.material.opacity = 0.35
    cena.add(grade)
  }

  const estado = {
    total: itens.length,
    selecionado: null,
    colisores: false,
    flutuar: false,
    girar: false,
    erros
  }
  const publicar = () =>
    aoMudar({
      ...estado,
      itens: itens.map((i) => ({ chave: i.chave, nome: i.nome, categoria: i.categoria, id: i.componente.id, variante: !!i.variante, acao: !!i.api?.alternar }))
    })

  // --- Câmera: voo suave até um alvo
  const voo = { ativo: false, t: 0, de: { pos: new THREE.Vector3(), alvo: new THREE.Vector3() }, para: { pos: new THREE.Vector3(), alvo: new THREE.Vector3() } }
  function voar(pos, alvo) {
    voo.de.pos.copy(camera.position)
    voo.de.alvo.copy(controles.target)
    voo.para.pos.copy(pos)
    voo.para.alvo.copy(alvo)
    voo.t = 0
    voo.ativo = true
  }
  function enquadrar(item) {
    const raio = Math.max(item.tamanho.x, item.tamanho.y, item.tamanho.z, 1)
    const distancia = raio * 1.45 + 0.5
    const alvo = item.centro.clone()
    alvo.y = Math.max(alvo.y, 0.4)
    voar(alvo.clone().add(new THREE.Vector3(distancia * 0.45, distancia * 0.42, distancia)), alvo)
  }

  const limites = new THREE.Box3()
  for (const i of itens) limites.expandByPoint(i.centro)
  function visaoGeral() {
    estado.selecionado = null
    const centro = limites.getCenter(new THREE.Vector3())
    const tamanho = limites.getSize(new THREE.Vector3())
    voar(new THREE.Vector3(centro.x - tamanho.x * 0.15, Math.max(tamanho.x, tamanho.z) * 0.55, limites.max.z + tamanho.z * 0.35 + 18), centro)
    publicar()
  }
  {
    const centro = limites.getCenter(new THREE.Vector3())
    camera.position.set(centro.x, 60, limites.max.z + 50)
    controles.target.copy(centro)
  }

  function focar(chave) {
    const item = itens.find((i) => i.chave === chave)
    if (!item) return
    estado.selecionado = chave
    enquadrar(item)
    publicar()
  }

  // Clique num objeto: seleciona; clique de novo no selecionado: aciona (abre a porta etc.)
  const raio = new THREE.Raycaster()
  const ponteiro = new THREE.Vector2()
  let apertou = null
  const aoApertar = (e) => (apertou = { x: e.clientX, y: e.clientY })
  const aoSoltar = (e) => {
    if (!apertou || Math.hypot(e.clientX - apertou.x, e.clientY - apertou.y) > 5) return
    const r = renderer.domElement.getBoundingClientRect()
    ponteiro.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    raio.setFromCamera(ponteiro, camera)
    const acertos = raio.intersectObjects(itens.map((i) => i.suporte), true)
    for (const a of acertos) {
      const item = itens.find((i) => {
        let o = a.object
        while (o) {
          if (o === i.suporte) return true
          o = o.parent
        }
        return false
      })
      if (!item) continue
      if (estado.selecionado === item.chave) item.api?.alternar?.()
      else focar(item.chave)
      return
    }
  }
  renderer.domElement.addEventListener('pointerdown', aoApertar)
  renderer.domElement.addEventListener('pointerup', aoSoltar)

  function definir(nome, valor) {
    estado[nome] = valor
    if (nome === 'colisores') for (const i of itens) for (const l of i.colisores) l.visible = valor
    if (nome === 'flutuar' && !valor) for (const i of itens) i.objeto.position.y = i.baseY
    if (nome === 'girar' && !valor) for (const i of itens) i.objeto.rotation.y = 0
    publicar()
  }

  function acionar(chave = estado.selecionado) {
    itens.find((i) => i.chave === chave)?.api?.alternar?.()
  }

  // Aquece shaders antes do primeiro quadro (são muitos materiais diferentes)
  await renderer.compileAsync(cena, camera)

  const relogio = new THREE.Timer()
  let tempo = 0
  let rodando = true
  function quadro(agora) {
    if (!rodando) return
    requestAnimationFrame(quadro)
    relogio.update(agora)
    const dt = Math.min(0.1, relogio.getDelta())
    tempo += dt
    if (voo.ativo) {
      voo.t = Math.min(1, voo.t + dt / 0.9)
      const s = voo.t * voo.t * (3 - 2 * voo.t)
      camera.position.lerpVectors(voo.de.pos, voo.para.pos, s)
      controles.target.lerpVectors(voo.de.alvo, voo.para.alvo, s)
      if (voo.t === 1) voo.ativo = false
    }
    controles.update()
    // a sombra acompanha o que a câmera olha
    lua.position.copy(controles.target).add(new THREE.Vector3(10, 22, 8))
    lua.target.position.copy(controles.target)
    for (const [n, i] of itens.entries()) {
      for (const fn of i.animacoes) fn(tempo, dt)
      if (estado.flutuar) i.objeto.position.y = i.baseY + 0.35 + Math.sin(tempo * 1.4 + n) * 0.2
      if (estado.girar && i.chave === estado.selecionado) i.objeto.rotation.y += dt * 0.6
    }
    composer.render()
  }
  quadro()

  const aoRedimensionar = () => {
    const w = container.clientWidth
    const h = container.clientHeight
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    composer.setSize(w, h)
  }
  window.addEventListener('resize', aoRedimensionar)

  if (somente && itens[0]) {
    // modo print: enquadra a peça na hora, de frente e de 3/4
    focar(itens[0].chave)
    camera.position.copy(voo.para.pos)
    controles.target.copy(voo.para.alvo)
    voo.ativo = false
  } else visaoGeral()
  document.documentElement.dataset.vitrinePronta = '1'

  // pros prints: gira a câmera em volta do alvo (ângulo em graus) mantendo a distância
  function orbitar(graus) {
    const d = camera.position.clone().sub(controles.target)
    d.applyAxisAngle(new THREE.Vector3(0, 1, 0), (graus * Math.PI) / 180)
    camera.position.copy(controles.target).add(d)
    controles.update()
  }

  // pros prints automáticos: mostra só uma peça, enquadra na hora e gira a câmera (graus)
  function fotografar(chave, graus = 0) {
    const item = itens.find((i) => i.chave === chave)
    if (!item) return false
    for (const i of itens) i.suporte.visible = i === item
    for (const o of cena.children) if (o.isSprite && !itens.some((i) => i.suporte === o)) o.visible = false // títulos
    item.rotulo.visible = false
    focar(chave)
    camera.position.copy(voo.para.pos)
    controles.target.copy(voo.para.alvo)
    voo.ativo = false
    if (graus) orbitar(graus)
    controles.update()
    return true
  }

  return {
    fotografar,
    chaves: () => itens.map((i) => i.chave),
    orbitar,
    focar,
    visaoGeral,
    definir,
    acionar,
    destruir() {
      rodando = false
      window.removeEventListener('resize', aoRedimensionar)
      renderer.domElement.removeEventListener('pointerdown', aoApertar)
      renderer.domElement.removeEventListener('pointerup', aoSoltar)
      controles.dispose()
      cena.traverse((o) => {
        o.geometry?.dispose()
        const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
        for (const m of ms) m.dispose()
      })
      composer.dispose?.()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }
}
