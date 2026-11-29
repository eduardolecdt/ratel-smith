import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { Controles } from './Controles'
import { Fase } from './Fase'
import { Jogador, GRUPO_JOGADOR, AJUSTES, carregarModeloJogador } from './Jogador'
import { ocultarPersonagensLonge } from './personagens'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js'
import { FASES, montarHub, inicioVoltandoDe, ambienteHub } from './fases'
import { carregarRecursosHub } from './fases/recursosHub'
import { carregarRecursosMenu } from './fases/recursosMenu'
import { montarMenu, ambienteMenu, BURACO, LOGO_PAREDE } from './fases/menu'
import { lerProgresso, concluirFase, faseLiberada } from './progresso'
import { LOJAS } from './componentes/kit'
import { lerAjustes } from './ajustes'
import { trilhaDaFase, LIMITES_MOMENTO, MOMENTOS } from './sons/trilhas'

const PASSO = 1 / 60
const DURACAO_FADE = 0.35
const ZOOM_MAX_FASE = 7 // nas fases a câmera não se afasta mais que isso do Ratel

const COR_CEU = 0xb4b4b4

// Guarda viu o Ratel: true = a fase recomeça do zero (regra do Sly); false = volta pro checkpoint
const REINICIAR_AO_SER_PEGO = true
const DURACAO_PEGO = 1.4 // segundos de "PEGO!" antes de recomeçar
const VIDAS = 3 // corações por fase: perdeu todos, a fase recomeça do zero
const DURACAO_SEM_VIDAS = 1.8 // segundos do aviso "SEM VIDAS" antes de recomeçar
const COR_NOITE = '#12131c' // fade do menu (paleta "Noite" da identidade)

// Tela de início: local próprio (fases/menu.js), o beco da capa em 3D com um buraco no chão.
// O hub nem é montado. Ao clicar em Jogar o Ratel pula no buraco (física de verdade, pulo
// roteirizado), a câmera mergulha atrás dele, um fade escuro troca pro hub e ele chega caindo
// de cima, com a mesma velocidade, até pousar.
const MENU = {
  distancia: 4.8, // câmera → personagem
  altura: 3.2, // altura da câmera acima do centro dele (alta: olha de cima, sem o fim da rua)
  alturaAlvo: -0.5, // pra onde ela olha (bem pra baixo: chão, portal e o logo na parede)
  posicaoNaTela: 0.4, // -1 = borda esquerda, 0 = centro, 1 = borda direita
  forcaPulo: 0.55, // fração da velocidade de andar no salto até o buraco
  fundoDoBuraco: -2.6, // passou daqui (y), começa o fade pro hub
  duracaoMergulho: 0.9, // câmera do menu → em cima do buraco
  alturaChegada: 22, // de quanto acima do ponto de nascer ele chega no hub
  duracaoTransicao: 1.1, // câmera de cima → câmera de jogo, já no hub
  esperaPorta: 0.4, // ao clicar: a escotilha abre e só depois ele pula
  gestoMin: 3, // segundos parado entre um gesto de espera e outro
  gestoMax: 6.5
}

const FOV = 60
const FOV_EM_PE = 76 // celular na vertical
const DISTANCIA_EM_PE = 1.2

// Câmera automática (celular): sem mouse, ficar arrastando a tela pra arrumar a câmera cansa.
// Ela vai sozinha pra trás do Ratel enquanto ele anda ("lazy follow"), sempre com o dedo
// tendo prioridade. Referências: Unreal "Six ingredients for a dynamic third person camera",
// "free move zone" (Game Developer) e a câmera automática das fases de Mario/Crash.
const CAMERA_AUTO = {
  esperaArrasto: 1.4, // s depois de arrastar a câmera até ela voltar a seguir sozinha
  giro: 1.2, // rapidez pra ir pra trás dele (maior = mais grudada)
  giroDeLado: 0.08, // fração do giro quando o joystick está só pro lado (strafe)
  giroNoAr: 0.35, // no ar quase não gira: pulo de precisão não pode ter o chão "fugindo"
  velocidadeMin: 1.2, // abaixo disso (parado/ajeitando) não mexe
  anguloMax: 2.5, // rad: vindo na direção da câmera não dá meia-volta (vira só a 140°+)
  inclinacao: 0.42, // altura padrão pra onde ela volta
  voltaInclinacao: 1.1,
  olharAFrente: 0.22, // s de velocidade que o alvo adianta (mostra mais o que vem pela frente)
  // Nas fases a câmera segue o TRAÇADO da rua (fase.rota.amostras), estilo runner: nas curvas
  // ela vira junto sozinha, sem depender de como o polegar segura o joystick
  giroTrilho: 2.2, // rapidez pra alinhar com a rua (maior = vira mais junto na curva)
  adianteTrilho: 6, // m à frente na rua que ela já mira (começa a virar antes da curva)
  foraDoTrilho: 2.5 // m além da beira da rua: longe disso (praça, atalho) volta pro modo normal
}

// Durante a queda o jogador não controla nada
const SEM_CONTROLES = { eixos: () => ({ x: 0, y: 0 }), segurando: () => false, apertou: () => false }

// Orquestra tudo: renderer, câmera, loop e troca de local (hub ↔ fases).
// Cada local tem sua própria cena e seu próprio mundo de física.
// Não depende do Vue — a página só passa o elemento e recebe o estado pelo callback.
export async function criarJogo(container, aoAtualizarEstado = () => {}, aoSom = () => {}) {
  const [, modeloJogador] = await Promise.all([RAPIER.init(), carregarModeloJogador(), carregarRecursosHub(), carregarRecursosMenu()])

  // --- Render
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setClearColor(0x000000, 0) // transparente no menu; hub e fases têm fundo próprio
  // Retina a 2x com bloom + MSAA custa ~1,8x mais pixels que 1,5x, sem diferença visível no jogo
  let ajustes = lerAjustes()
  // Celular: tela pequena e densa (3x). Em "alto" usa até 2x pra ficar tão nítido quanto o PC
  // (a 1,5x a imagem ficava visivelmente mais borrada que no computador)
  const celular = window.matchMedia('(pointer: coarse)').matches
  // escalaPixels: resolução dinâmica (ajustarResolucao) — baixa quando o FPS não aguenta, nunca abaixo de 1x
  let escalaPixels = 1
  const pixels = () => {
    const teto = Math.min(window.devicePixelRatio, ajustes.graficos === 'leve' ? 1 : celular ? 2 : 1.5)
    return teto <= 1 ? teto : Math.max(1, Math.round(teto * escalaPixels * 100) / 100)
  }
  renderer.setPixelRatio(pixels())
  renderer.setSize(container.clientWidth, container.clientHeight)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.info.autoReset = false // soma o quadro inteiro (sombra + cena + bloom), zerado no loop
  container.appendChild(renderer.domElement)

  const camera = new THREE.PerspectiveCamera(FOV, container.clientWidth / container.clientHeight, 0.1, 200)

  // Pós-processamento (só no hub): bloom faz o neon brilhar
  // Sem MSAA no alvo do composer: o "resolve" do MSAA 4x em HalfFloat custava ~5 ms por quadro
  // (medido com timer query da GPU). O FXAA no fim alisa as bordas por ~0,3 ms.
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }))
  const passeRender = new RenderPass(new THREE.Scene(), camera)
  composer.addPass(passeRender)
  const bloom = new UnrealBloomPass(new THREE.Vector2(container.clientWidth, container.clientHeight), 0.55, 0.45, 0.75)
  // Bloom em meia resolução: o brilho é borrado de qualquer jeito, e custa 1/4 dos pixels
  const tamanhoBloom = bloom.setSize.bind(bloom)
  bloom.setSize = (w, h) => tamanhoBloom(Math.round(w / 2), Math.round(h / 2))
  composer.addPass(bloom)
  composer.addPass(new OutputPass())
  composer.addPass(new FXAAPass())
  composer.setSize(container.clientWidth, container.clientHeight)
  const controles = new Controles(renderer.domElement)
  controles.podeTravar = false // só trava o mouse depois que ele pousa no hub

  // Fade preto entre locais
  const cortina = document.createElement('div')
  Object.assign(cortina.style, {
    position: 'absolute',
    inset: '0',
    background: COR_NOITE,
    opacity: '1',
    pointerEvents: 'none'
  })
  container.appendChild(cortina)

  // --- Estado do local atual
  let cena, mundo, fase, jogador, sol
  let local = 'menu' // 'menu', 'hub' ou número da fase
  let modo = 'menu' // 'menu' → 'caindo' → 'jogando'
  // Música: em fase, o momento (calma → agitada → acelerada) segue o avanço até o portal
  const musica = { momento: 'calma', desde: 0, inicio: null }
  let tempoQueda = 0
  let pulou = false
  const desvioSol = new THREE.Vector3(10, 20, 8) // de onde vem a luz principal, relativo ao jogador
  let cenaMenu = null // { destacarBuraco } enquanto o menu está montado
  let mirando = false // mouse em cima do Jogar: o Ratel encara o buraco e se prepara
  const pontoMenu = new THREE.Vector3() // onde ele estava quando clicou em Jogar
  const camCima = { pos: new THREE.Vector3(), alvo: new THREE.Vector3() }
  const camMenu = { pos: new THREE.Vector3(), alvo: new THREE.Vector3() }
  const camJogo = { pos: new THREE.Vector3(), alvo: new THREE.Vector3() }
  const olharPara = new THREE.Vector3()
  const orbita = { angulo: 0, inclinacao: 0.38, distancia: 8 }
  const alvoCamera = new THREE.Vector3()
  let distanciaAtual = orbita.distancia
  let raioCamera = null
  let usarComposer = true // bloom (menu, hub e fases com neon); sem bloom desenha direto
  let pego = 0 // > 0: o guarda viu (ou acabaram as vidas), contando o tempo do aviso
  let motivoAviso = 'pego' // 'pego' (guarda) ou 'semVidas'
  let vidas = VIDAS
  let resultado = null // fim da fase: { moedas, totalMoedas, caixas, totalCaixas, diamante, recorde }
  let pausado = false // menu de pausa (Esc): física, cronômetro e animações congelados
  let pausouEm = 0
  let tempoFase = 0 // cronômetro da fase atual (segundos de jogo, sem contar a pausa)

  function limparLocal(alvo = { cena, mundo, jogador }) {
    if (!alvo.cena) return
    // O Ratel é um clone que divide materiais, texturas e geometria com o modelo carregado
    // (e com o Ratel do próximo local). Descartar isso aqui obrigava a recompilar e subir tudo
    // de novo no 1º quadro do lugar seguinte: era o travão na tela preta.
    if (alvo.jogador) alvo.cena.remove(alvo.jogador.grupo)
    alvo.cena.traverse((obj) => {
      obj.geometry?.dispose()
      const materiais = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : []
      for (const m of materiais) {
        if (!m.map?.userData.compartilhada) m.map?.dispose() // texturas do hub usadas no menu ficam
        m.bumpMap?.dispose()
        m.roughnessMap?.dispose()
        m.dispose()
      }
    })
    if (alvo.cena.background?.isTexture) alvo.cena.background.dispose()
    alvo.mundo.free()
  }

  // Monta um local (cena, física, cenário e o jogador) sem mexer no que está na tela.
  // Assim o hub pode ser preparado durante o carregamento e a troca vira só uma substituição.
  function construirLocal(destino, voltandoDe = null) {
    const L = { destino, cena: new THREE.Scene(), menu: null }
    let corSol = 0xffffff
    let intensidadeSol = 1.6
    if (destino === 'hub') {
      // Hub: beco neon à noite (céu, neblina e luz ambiente vêm do hub.js)
      ;({ corSol, intensidadeSol } = ambienteHub(L.cena))
      L.render = { toneMapping: THREE.ACESFilmicToneMapping, exposicao: 1.3, bloom: { strength: 0.34, radius: 0.4, threshold: 0.82 } } // neon mais contido no hub
    } else if (destino === 'menu') {
      // Beco da capa: céu, neblina e luzes vêm do menu.js
      ;({ corSol, intensidadeSol } = ambienteMenu(L.cena))
      L.render = { toneMapping: THREE.ACESFilmicToneMapping, exposicao: 1.3, bloom: { strength: 0.55, radius: 0.45, threshold: 0.75 } }
    } else {
      const def = FASES.find((f) => f.numero === destino)
      if (def?.ambiente) {
        // Fase com cenário próprio (céu, luz e bloom vêm do arquivo da fase)
        const amb = def.ambiente(L.cena)
        ;({ corSol, intensidadeSol } = amb)
        L.render = amb.render
        L.desvioFase = amb.desvioSol
      } else {
        L.cena.background = new THREE.Color(COR_CEU)
        L.cena.fog = new THREE.Fog(COR_CEU, 18, 62)
        L.cena.add(new THREE.HemisphereLight(0xffffff, 0x777777, 1.6))
        L.render = { toneMapping: THREE.NoToneMapping, exposicao: 1, bloom: null }
      }
    }
    const luz = new THREE.DirectionalLight(corSol, intensidadeSol)
    luz.castShadow = true
    // Hub é pequeno: área de sombra menor com mapa menor dá a mesma nitidez por metro
    // Menu: cena enquadrada e fixa → área bem justa = sombra nítida
    const areaSombra = destino === 'hub' ? 14 : destino === 'menu' ? 11 : 22
    luz.shadow.mapSize.setScalar(destino === 'hub' ? 1024 : 2048)
    luz.shadow.camera.left = luz.shadow.camera.bottom = -areaSombra
    luz.shadow.camera.right = luz.shadow.camera.top = areaSombra
    luz.shadow.camera.far = 80
    luz.shadow.bias = -0.0005
    luz.shadow.normalBias = destino === 'menu' ? 0.03 : 0
    // No menu a lua vem de cima e da esquerda: as paredes jogam sombra diagonal no chão do beco
    L.desvioSol = destino === 'menu' ? [-7, 16, 5] : (L.desvioFase ?? [10, 20, 8])
    L.cena.add(luz, luz.target)
    L.sol = luz

    L.mundo = new RAPIER.World({ x: 0, y: -20, z: 0 })
    L.mundo.timestep = PASSO
    L.raioCamera = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 })

    L.anguloCamera = 0
    if (destino === 'menu') {
      L.fase = new Fase(RAPIER, L.mundo, L.cena, 1)
      L.menu = montarMenu(L.fase)
      L.inicio = L.menu.inicio
    } else if (destino === 'hub') {
      const progresso = lerProgresso()
      L.fase = new Fase(RAPIER, L.mundo, L.cena, 3)
      const fases = FASES.map((f) => ({
        numero: f.numero,
        liberado: faseLiberada(f.numero, progresso),
        concluido: progresso.concluidas.includes(f.numero)
      }))
      const nascer = voltandoDe ? inicioVoltandoDe(voltandoDe) : montarHub(L.fase, { fases })
      if (voltandoDe) montarHub(L.fase, { fases })
      L.inicio = nascer.inicio
      L.anguloCamera = nascer.anguloCamera
    } else {
      const def = FASES.find((f) => f.numero === destino)
      L.fase = new Fase(RAPIER, L.mundo, L.cena, def.semente)
      const montada = def.montar(L.fase)
      L.inicio = montada?.inicio ?? new THREE.Vector3(0, 1.5, 5)
      L.anguloCamera = montada?.anguloCamera ?? 0
    }
    // o jogador entra junto: os shaders dele dependem das luzes desta cena
    L.jogador = new Jogador(RAPIER, L.mundo, L.cena, L.fase, L.inicio, modeloJogador)
    // chegando no hub ainda caindo do menu, quem faz o som do pouso é o Som.pouso()
    // Morte numa fase gasta um coração; o último recomeça a fase inteira
    L.jogador.aoMorrer = () => {
      if (typeof L.destino !== 'number' || L.destino !== local) return
      vidas = Math.max(0, vidas - 1)
      aoAtualizarEstado({ vidas })
      if (vidas === 0 && !pego) {
        pego = PASSO
        motivoAviso = 'semVidas'
        aoSom('semVidas')
        aoAtualizarEstado({ alerta: 'semVidas' })
      }
    }
    L.jogador.aoSom = (evento, dados) => {
      if (modo === 'caindo' && local !== 'menu') return
      aoSom(evento, dados)
    }
    return L
  }

  // Põe um local construído na tela. chegada: { velocidadeY } quando ele entra no hub ainda caindo.
  function ativarLocal(L, chegada = null) {
    limparLocal()
    local = L.destino
    musica.momento = 'calma'
    musica.desde = tempo
    musica.inicio = L.inicio?.clone?.() ?? null
    cena = L.cena
    mundo = L.mundo
    fase = L.fase
    sol = L.sol
    raioCamera = L.raioCamera
    jogador = L.jogador
    if (L.menu) cenaMenu = L.menu
    renderer.toneMapping = L.render.toneMapping
    renderer.toneMappingExposure = L.render.exposicao
    if (L.render.bloom) Object.assign(bloom, L.render.bloom)
    usarComposer = Boolean(L.render.bloom)
    pego = 0
    tempoFase = 0
    vidas = VIDAS
    aoAtualizarEstado({ alerta: '', vidas }) // aviso não fica preso se saiu da fase no meio dele
    passeRender.scene = cena
    desvioSol.set(...L.desvioSol)

    const inicio = L.inicio
    jogador.angulo = L.anguloCamera + Math.PI
    orbita.angulo = L.anguloCamera
    // pátio compacto: câmera mais perto. No celular em pé a fase usa a mesma do pátio
    // (a 6 com o campo de visão aberto o Ratel ficava pequeno demais na tela)
    orbita.distancia = L.destino === 'hub' || camera.aspect < 1 ? 4.3 : 6
    if (L.destino === 'menu') {
      jogador.angulo = L.anguloCamera // de frente pra câmera do menu
      jogador.limiteQueda = -Infinity // pode cair no buraco sem "morrer"
    }
    if (chegada) {
      // Mesma queda, agora em cima do hub (o checkpoint continua no chão)
      const ceu = { x: inicio.x, y: inicio.y + MENU.alturaChegada, z: inicio.z }
      jogador.corpo.setTranslation(ceu, true)
      jogador.corpo.setNextKinematicTranslation(ceu)
      jogador.velocidade.y = chegada.velocidadeY
      tempoQueda = 0 // recomeça a câmera: agora de cima → posição de jogo
    }
    alvoCamera.set(inicio.x, inicio.y + 1, inicio.z)
    distanciaAtual = orbita.distancia
  }

  function montarLocal(destino, voltandoDe = null, chegada = null) {
    ativarLocal(construirLocal(destino, voltandoDe), chegada)
  }

  // Compila os shaders e sobe texturas/sombras de uma cena desenhando uma vez fora da tela,
  // do mesmo jeito que o composer desenha (num alvo HalfFloat). Evita o travão no 1º quadro.
  const alvoAquecer = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType })
  async function aquecer(L) {
    const cam = camera.clone()
    cam.position.set(L.inicio.x, L.inicio.y + 6, L.inicio.z + 6)
    cam.lookAt(L.inicio.x, L.inicio.y, L.inicio.z)
    L.jogador.sincronizar(0)
    const antes = { tm: renderer.toneMapping, ex: renderer.toneMappingExposure }
    renderer.toneMapping = L.render.toneMapping
    renderer.toneMappingExposure = L.render.exposicao
    renderer.setRenderTarget(alvoAquecer)
    try {
      await renderer.compileAsync(L.cena, cam)
      // compileAsync não sobe texturas: sobe todas agora (inclusive as fora do campo de visão)
      const texturas = new Set()
      if (L.cena.background?.isTexture) texturas.add(L.cena.background)
      L.cena.traverse((obj) => {
        const materiais = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : []
        for (const m of materiais) {
          for (const valor of Object.values(m)) if (valor?.isTexture) texturas.add(valor)
          for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture) texturas.add(u.value)
        }
      })
      for (const t of texturas) renderer.initTexture(t)
      // desenha uma vez sem descartar o que está fora da câmera: sobe a geometria de tudo
      const descartados = []
      L.cena.traverse((obj) => {
        if (obj.frustumCulled) {
          obj.frustumCulled = false
          descartados.push(obj)
        }
      })
      renderer.render(L.cena, cam)
      for (const obj of descartados) obj.frustumCulled = true
    } finally {
      renderer.setRenderTarget(null)
      renderer.toneMapping = antes.tm
      renderer.toneMappingExposure = antes.ex
    }
  }

  // Hub pronto pra entrar (preparado no carregamento); usado uma vez, na 1ª ida ao hub
  let hubPronto = null

  // Troca de local com fade
  let trocando = null // { destino, voltandoDe, caindo, tempo, montou }
  function irPara(destino, voltandoDe = null, { cor = '#111', caindo = false } = {}) {
    if (trocando) return
    cortina.style.background = cor
    trocando = { destino, voltandoDe, caindo, tempo: 0, montou: false }
  }

  function atualizarTroca(dt) {
    if (!trocando) {
      const o = Math.max(0, Number(cortina.style.opacity) - dt / DURACAO_FADE)
      cortina.style.opacity = String(o)
      return
    }
    trocando.tempo += dt
    cortina.style.opacity = String(Math.min(1, trocando.tempo / DURACAO_FADE))
    if (trocando.tempo >= DURACAO_FADE && !trocando.montou && typeof trocando.destino === 'number') {
      trocando.montou = true
      carregarFase(trocando)
      return
    }
    if (trocando.tempo >= DURACAO_FADE && !trocando.montou) {
      trocando.montou = true
      const chegada = trocando.caindo ? { velocidadeY: jogador.velocidade.y } : null
      if (trocando.destino === 'hub' && !trocando.voltandoDe && hubPronto) {
        ativarLocal(hubPronto, chegada)
        hubPronto = null
      } else {
        montarLocal(trocando.destino, trocando.voltandoDe, chegada)
      }
      const destino = trocando.destino
      trocando = null
      if (destino === 'menu') {
        // Saiu pelo menu de pausa: volta pra tela inicial (o Jogar leva de novo ao hub)
        mirando = false
        terminarGesto()
        controles.podeTravar = false
        trocarModo('menu')
        return
      }
      if (modo === 'resultado') {
        resultado = null
        trocarModo('jogando') // saiu da tela de resultado: já está no hub
      }
    }
  }

  // Entrando numa fase: tela de carregamento (pages/index.vue) enquanto a fase monta e os
  // shaders compilam. Antes a montagem travava a tela preta sem dar sinal de vida.
  const TEMPO_MIN_CARREGANDO = 1.1 // s: rápido demais a tela só pisca
  let carregandoAgora = false
  let destruido = false
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms))
  const proximaPintura = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  async function carregarFase(troca) {
    const numero = troca.destino
    carregandoAgora = true
    aoAtualizarEstado({ carregandoFase: { numero, nome: FASES.find((f) => f.numero === numero)?.nome || `Fase ${numero}`, loja: lojaDaFase(numero) } })
    const inicio = performance.now()
    try {
      // deixa a tela de carregamento terminar de abrir antes do trabalho pesado (montar a fase
      // trava o navegador por um instante e congelaria a animação no meio)
      await proximaPintura()
      await esperar(500)
      const L = construirLocal(numero, troca.voltandoDe)
      await aquecer(L)
      const resta = TEMPO_MIN_CARREGANDO * 1000 - (performance.now() - inicio)
      if (resta > 0) await esperar(resta)
      if (destruido) return
      ativarLocal(L, null)
    } catch (erro) {
      console.error('[Ratel] falhou ao carregar a fase', erro)
      montarLocal(numero, troca.voltandoDe)
    }
    carregandoAgora = false
    controles.fimDoPasso()
    anterior = performance.now() // o tempo carregando não vira um "salto" no 1º quadro
    acumulado = 0
    trocando = null
    if (modo === 'resultado') {
      resultado = null
      trocarModo('jogando')
    }
    aoAtualizarEstado({ carregandoFase: null })
  }

  // Porta de loja mais perto do jogador (só no hub, onde cada portal tem porta)
  const RAIO_PORTA = 2.4
  function portaPerto() {
    const p = jogador.posicao
    let melhor = null
    let menor = RAIO_PORTA
    for (const portal of fase.portais) {
      if (!portal.porta || !portal.frente) continue
      const d = Math.hypot(portal.frente.x - p.x, portal.frente.z - p.z)
      if (d < menor) {
        menor = d
        melhor = portal
      }
    }
    return melhor
  }

  // Chegou perto de uma porta liberada: ela abre sozinha (sem botão, no PC e no celular)
  let portalDaDica = null
  function abrirPortaPerto() {
    portalDaDica = local === 'hub' && modo === 'jogando' ? portaPerto() : null
    const portal = portalDaDica
    if (portal?.liberado && !portal.porta.aberta && portal.porta.abrir()) aoSom('abrirPorta')
  }

  function dicaDaPorta() {
    const portal = portalDaDica
    if (!portal || portal.liberado) return ''
    return `Trancada · conclua a fase ${portal.destino - 1} primeiro`
  }

  function verificarPortais() {
    const p = jogador.posicao
    for (const portal of fase.portais) {
      if (!portal.liberado) continue
      if (portal.porta && !portal.porta.aberta) continue // porta ainda fechando/abrindo
      const dx = portal.posicao.x - p.x
      const dz = portal.posicao.z - p.z
      if (Math.hypot(dx, dz) > 1.1 || Math.abs(portal.posicao.y - p.y) > 1.6) continue
      if (portal.destino === 'hub') {
        abrirResultado()
      } else {
        irPara(portal.destino)
      }
      return
    }
  }

  // Contagem da fase: caixa quebrada também vale moeda (por isso entra no total de moedas)
  function contagem() {
    const totalCaixas = fase.caixasQuebraveis
    const c = {
      moedas: jogador.frutas,
      totalMoedas: fase.frutas.length + totalCaixas,
      caixas: fase.caixasQuebradas,
      totalCaixas
    }
    c.diamante = c.totalMoedas > 0 && c.moedas >= c.totalMoedas && c.caixas >= c.totalCaixas
    return c
  }

  // Chegou no portal do fim: congela o Ratel, salva o recorde e mostra o resultado
  function abrirResultado() {
    const c = { ...contagem(), tempo: tempoFase }
    const antes = lerProgresso().recordes[local]?.tempo ?? null
    const progresso = concluirFase(local, c)
    resultado = { ...c, fase: nomeDoLocal(), recorde: progresso.recordes[local], novoRecordeTempo: antes == null || tempoFase < antes }
    aoSom('comemorar')
    aoSom('fimDeFase', { trilha: trilhaDaFase(local), ultima: local === FASES.length })
    trocarModo('resultado')
    aoAtualizarEstado({ resultado })
  }

  // Testa os perigos da fase (machado, garra, carrinho, guarda) depois do passo de física
  function verificarPerigos() {
    if (!fase.perigos.length || pego) return
    const ctx = { mundo, RAPIER, jogador, grupo: GRUPO_JOGADOR }
    for (const perigo of fase.perigos) {
      const r = perigo.testar(jogador.posicao, ctx)
      if (r === 'morte') {
        jogador.morrer()
        return
      }
      if (r === 'pego') {
        pego = PASSO
        motivoAviso = 'pego'
        aoSom('reaparecer')
        aoAtualizarEstado({ alerta: 'pego' })
        return
      }
    }
  }

  function contarPego() {
    if (!pego) return
    pego += PASSO
    if (pego < (motivoAviso === 'semVidas' ? DURACAO_SEM_VIDAS : DURACAO_PEGO)) return
    pego = 0
    aoAtualizarEstado({ alerta: '' })
    if (motivoAviso === 'semVidas' || REINICIAR_AO_SER_PEGO) irPara(local)
    else jogador.morrer()
  }

  // Avanço da fase (0 = onde nasceu, 1 = portal) → momento da trilha, com folga pra não ficar
  // trocando: sobe ao passar do limite, só desce 10% abaixo dele, e no mínimo 6 s entre trocas
  function atualizarMomento() {
    if (typeof local !== 'number' || !musica.inicio) return
    const fim = fase.portais.find((p) => p.destino === 'hub')
    if (!fim) return
    const a = musica.inicio
    const dx = fim.posicao.x - a.x
    const dz = fim.posicao.z - a.z
    const total2 = dx * dx + dz * dz || 1
    const p = jogador.posicao
    const avanco = THREE.MathUtils.clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / total2, 0, 1)
    const atual = MOMENTOS.indexOf(musica.momento)
    let alvo = avanco >= LIMITES_MOMENTO.acelerada ? 2 : avanco >= LIMITES_MOMENTO.agitada ? 1 : 0
    if (alvo < atual && avanco > LIMITES_MOMENTO[MOMENTOS[atual]] - 0.1) alvo = atual
    if (alvo !== atual && tempo - musica.desde > 6) {
      musica.momento = MOMENTOS[alvo]
      musica.desde = tempo
    }
  }

  function trilhaAtual() {
    if (local === 'menu') return { trilha: 'menu', momento: null }
    if (local === 'hub') return { trilha: 'hub', momento: null }
    return { trilha: trilhaDaFase(local), momento: musica.momento }
  }

  function trocarModo(novo) {
    modo = novo
    aoAtualizarEstado({ modo })
  }

  function seguirSol(p) {
    sol.position.set(p.x + desvioSol.x, p.y + desvioSol.y, p.z + desvioSol.z)
    sol.target.position.set(p.x, p.y, p.z)
  }

  // Personagem à direita: a câmera olha pra um ponto à esquerda dele.
  // Tela em pé (celular): centralizado e mais pra baixo, o logo fica em cima.
  function poseMenu(p, saida) {
    // Tela em pé (celular): o logo da parede não cabe ao lado, então ele aparece por cima em
    // HTML (pages/index.vue) e a câmera centraliza o Ratel e o buraco
    const meiaAltura = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * MENU.distancia
    const emPe = camera.aspect < 1
    const desvio = emPe ? 0 : MENU.posicaoNaTela * meiaAltura * camera.aspect
    const subir = emPe ? meiaAltura * 0.3 : 0
    saida.pos.set(p.x, p.y + MENU.altura + subir, p.z + MENU.distancia)
    saida.alvo.set(p.x - desvio, p.y + MENU.alturaAlvo + subir, p.z)
  }

  // Em cima do buraco, olhando lá pra dentro
  function poseBuraco(saida) {
    saida.pos.set(BURACO.x + 0.5, 3.6, BURACO.z + 2.4)
    saida.alvo.set(BURACO.x, -2.5, BURACO.z)
  }

  // Chegando no hub: de cima dele, olhando pra baixo
  function poseCima(p, saida) {
    saida.pos.set(p.x, p.y + 5, p.z + 1.8)
    saida.alvo.set(p.x, p.y - 1, p.z)
  }

  // "Controle" do pulo no buraco: anda até ele, pula uma vez e solta tudo quando já está dentro
  const ROTEIRO_PULO = {
    eixos() {
      const p = jogador.posicao
      const dx = BURACO.x - p.x
      const dz = BURACO.z - p.z
      const d = Math.hypot(dx, dz)
      if (p.y < 0.6 || d < 0.2) return { x: 0, y: 0 }
      // x = direita (+x do mundo), y = frente (-z) — câmera no ângulo 0
      return { x: (dx / d) * MENU.forcaPulo, y: (-dz / d) * MENU.forcaPulo }
    },
    segurando: (...c) => c.includes('Space') && jogador.posicao.y > 0.6,
    apertou(...c) {
      if (!c.includes('Space') || pulou) return false
      pulou = true
      return true
    }
  }

  // Mesma pose da câmera de jogo, sem a colisão (no céu não tem onde bater)
  function poseOrbita(p, saida) {
    saida.alvo.set(p.x, p.y + 1, p.z)
    saida.pos.set(
      Math.sin(orbita.angulo) * Math.cos(orbita.inclinacao),
      Math.sin(orbita.inclinacao),
      Math.cos(orbita.angulo) * Math.cos(orbita.inclinacao)
    )
    saida.pos.multiplyScalar(orbita.distancia).add(saida.alvo)
  }

  // Gestos de espera: de tempos em tempos o Ratel faz alguma coisa, como quem espera alguém clicar
  const GESTOS = ['olharLogo', 'olharPortal', 'pulinho', 'giro', 'impaciente', 'olharLogo', 'pulinho']
  const espera = { gesto: null, t: 0, proximo: 2.5, aterrissou: false }

  function terminarGesto() {
    espera.gesto = null
    espera.t = 0
    espera.proximo = MENU.gestoMin + Math.random() * (MENU.gestoMax - MENU.gestoMin)
    jogador.animacaoForcada = null
    jogador.giro = 0
  }

  // Devolve { angulo, altura } pro quadro (angulo = pra onde ele olha; altura = pulinho)
  function gestoDeEspera(dt, p) {
    const r = { angulo: orbita.angulo, altura: 0 }
    if (mirando) {
      if (espera.gesto) terminarGesto()
      return r
    }
    espera.t += dt
    if (!espera.gesto) {
      if (espera.t > espera.proximo) {
        espera.gesto = GESTOS[Math.floor(Math.random() * GESTOS.length)]
        espera.t = 0
        espera.aterrissou = false
        if (espera.gesto === 'giro') jogador.giro = AJUSTES.duracaoGiro
      }
      return r
    }
    const t = espera.t
    switch (espera.gesto) {
      case 'olharLogo':
        r.angulo = Math.atan2(LOGO_PAREDE.x - p.x, LOGO_PAREDE.centroZ - p.z)
        if (t > 1.9) terminarGesto()
        break
      case 'olharPortal':
        r.angulo = Math.atan2(BURACO.x - p.x, BURACO.z - p.z)
        jogador.esmagar = Math.max(jogador.esmagar, 0.2)
        if (t > 1.6) terminarGesto()
        break
      case 'pulinho': {
        const d = 0.55
        if (t < d) {
          r.altura = Math.sin((Math.PI * t) / d) * 0.4
          jogador.animacaoForcada = t < d / 2 ? 'pular' : 'cair'
        } else {
          if (!espera.aterrissou) jogador.esmagar = 0.8
          espera.aterrissou = true
          jogador.animacaoForcada = null
          if (t > d + 0.25) terminarGesto()
        }
        break
      }
      case 'giro':
        jogador.giro = Math.max(0, jogador.giro - dt)
        if (jogador.giro === 0) terminarGesto()
        break
      case 'impaciente':
        r.angulo = orbita.angulo + Math.sin(t * 7) * 0.45
        if (t > 1.5) terminarGesto()
        break
    }
    return r
  }

  // Balanço lento da câmera do menu (respiração), em vez de parada
  function balancar(saida) {
    saida.pos.x += Math.sin(tempo * 0.23) * 0.28
    saida.pos.y += Math.sin(tempo * 0.31) * 0.12
    saida.pos.z += Math.cos(tempo * 0.19) * 0.22
    saida.alvo.x += Math.sin(tempo * 0.17 + 1) * 0.1
    saida.alvo.y += Math.sin(tempo * 0.27) * 0.05
  }

  function cameraDoMenu(dt) {
    controles.consumirMouse()
    const p = jogador.posicao
    // Encara a câmera (ou faz um gesto); com o mouse no Jogar, vira pro buraco e agacha
    const gesto = gestoDeEspera(dt, p)
    const alvo = mirando ? Math.atan2(BURACO.x - p.x, BURACO.z - p.z) : gesto.angulo
    const delta = Math.atan2(Math.sin(alvo - jogador.angulo), Math.cos(alvo - jogador.angulo))
    jogador.angulo += delta * Math.min(1, dt * 8)
    if (mirando) jogador.esmagar = Math.max(jogador.esmagar, 0.45)
    jogador.grupo.position.y += gesto.altura // o pulinho é só visual (a sombra fica no chão)
    poseMenu(p, camMenu)
    balancar(camMenu)
    camera.position.copy(camMenu.pos)
    camera.lookAt(camMenu.alvo)
    seguirSol(p)
  }

  const suave = (t) => t * t * (3 - 2 * t)

  function cameraDaQueda(dt) {
    controles.consumirMouse()
    tempoQueda += dt
    const p = jogador.posicao
    let k
    if (local === 'menu') {
      // Mergulho: sai do enquadramento do menu e vai pra cima do buraco
      k = suave(Math.min(1, tempoQueda / MENU.duracaoMergulho))
      poseMenu(pontoMenu, camMenu)
      balancar(camMenu)
      poseBuraco(camJogo)
      seguirSol(pontoMenu)
    } else {
      // Já no hub: de cima dele → atrás dele (câmera de jogo)
      k = suave(Math.min(1, tempoQueda / MENU.duracaoTransicao))
      poseCima(p, camMenu)
      poseOrbita(p, camJogo)
      jogador.angulo = orbita.angulo + Math.PI
      seguirSol(p)
    }
    camera.position.lerpVectors(camMenu.pos, camJogo.pos, k)
    camera.lookAt(olharPara.lerpVectors(camMenu.alvo, camJogo.alvo, k))
  }

  function aterrissou() {
    const p = jogador.posicao
    jogador.angulo = orbita.angulo + Math.PI
    alvoCamera.set(p.x, p.y + 1, p.z)
    distanciaAtual = orbita.distancia
    controles.podeTravar = true
    trocarModo('jogando')
  }

  // --- Trecho 2D da fase (fase.lado2D = { z, distancia }): visto de lado, estilo Crash.
  // O controle só anda pros lados e o Ratel fica preso no plano z do trecho.
  function controlesDoPlano(c) {
    if (!fase.lado2D) return c
    return { ...c, eixos: () => ({ x: c.eixos().x, y: 0 }), segurando: (...k) => c.segurando(...k), apertou: (...k) => c.apertou(...k) }
  }
  function prenderNoPlano() {
    const plano = fase.lado2D
    if (!plano || jogador.morrendo > 0) return
    const t = jogador.corpo.translation()
    if (Math.abs(t.z - plano.z) < 0.001) return
    const preso = { x: t.x, y: t.y, z: plano.z }
    jogador.corpo.setTranslation(preso, true)
    jogador.corpo.setNextKinematicTranslation(preso)
    jogador.velocidade.z = 0
  }
  function cameraDeLado(dt, p) {
    const plano = fase.lado2D
    orbita.angulo = 0 // "direita" do controle = +x, que é a direita da tela
    alvoCamera.lerp(new THREE.Vector3(p.x, p.y + 1, plano.z), 1 - Math.exp(-dt * 8))
    camera.position.set(alvoCamera.x, alvoCamera.y + 1.4, plano.z + plano.distancia)
    camera.lookAt(alvoCamera.x, alvoCamera.y + 0.3, plano.z)
    distanciaAtual = orbita.distancia
    seguirSol(p)
  }

  function atualizarCamera(dt) {
    const mouse = controles.consumirMouse()
    const p = jogador.posicao
    if (fase.lado2D) return cameraDeLado(dt, p)
    const sens = ajustes.sensibilidade
    // nas fases o zoom não afasta muito: a câmera fica perto do Ratel (no hub vai até 16)
    const zoomMax = typeof local === 'number' ? ZOOM_MAX_FASE : 16
    orbita.angulo -= mouse.x * 0.0025 * sens
    orbita.inclinacao = THREE.MathUtils.clamp(orbita.inclinacao + mouse.y * 0.002 * sens * (ajustes.inverterY ? -1 : 1), -0.1, 1.2)
    orbita.distancia = THREE.MathUtils.clamp(orbita.distancia + mouse.roda * 0.8, 4, zoomMax)
    if (controles.segurando('KeyQ')) orbita.angulo += dt * 2
    if (controles.segurando('KeyR')) orbita.angulo -= dt * 2
    const automatica = controles.usandoToque && ajustes.cameraAutomatica
    if (automatica) seguirAutomatico(dt)

    // no automático o alvo adianta um pouco na direção do movimento
    const frente = automatica ? CAMERA_AUTO.olharAFrente : 0
    const v = jogador.velocidade
    alvoCamera.lerp(new THREE.Vector3(p.x + v.x * frente, p.y + 1, p.z + v.z * frente), 1 - Math.exp(-dt * 10))

    // Direção da câmera e colisão com o cenário (não atravessa paredão)
    const dir = new THREE.Vector3(
      Math.sin(orbita.angulo) * Math.cos(orbita.inclinacao),
      Math.sin(orbita.inclinacao),
      Math.cos(orbita.angulo) * Math.cos(orbita.inclinacao)
    )
    raioCamera.origin = { x: alvoCamera.x, y: alvoCamera.y, z: alvoCamera.z }
    raioCamera.dir = { x: dir.x, y: dir.y, z: dir.z }
    // celular em pé: um pouco mais longe, pra ver mais chão à frente
    const distancia = orbita.distancia * (camera.aspect < 1 ? DISTANCIA_EM_PE : 1)
    const acerto = mundo.castRay(raioCamera, distancia, true, undefined, GRUPO_JOGADOR, jogador.colisor)
    const limite = acerto ? Math.max(1.5, acerto.timeOfImpact - 0.4) : distancia
    distanciaAtual = limite < distanciaAtual ? limite : THREE.MathUtils.lerp(distanciaAtual, limite, 1 - Math.exp(-dt * 4))
    camera.position.copy(alvoCamera).addScaledVector(dir, distanciaAtual)
    camera.lookAt(alvoCamera)
    seguirSol(p)
  }

  // Direção da rua onde o Ratel está (olhando um pouco adiante) ou null fora dela.
  // Procura perto do último ponto achado; de tempos em tempos (ou se perdeu) varre tudo.
  const trilho = { rota: null, i: 0, quadros: 0 }
  function direcaoDoTrilho(p, v) {
    const amostras = fase.rota?.amostras
    if (!amostras?.length) return null
    if (trilho.rota !== amostras) Object.assign(trilho, { rota: amostras, i: 0, quadros: 0 })
    const perto = (s) => (s.x - p.x) ** 2 + (s.z - p.z) ** 2 + (Math.abs(s.topo - p.y) > 3 ? 400 : 0)
    let melhor = trilho.i
    let dMelhor = perto(amostras[melhor] ?? amostras[0])
    const tudo = ++trilho.quadros % 30 === 0 || dMelhor > 36
    const de = tudo ? 0 : Math.max(0, trilho.i - 40)
    const ate = tudo ? amostras.length : Math.min(amostras.length, trilho.i + 40)
    for (let i = de; i < ate; i++) {
      const d = perto(amostras[i])
      if (d < dMelhor) {
        dMelhor = d
        melhor = i
      }
    }
    trilho.i = melhor
    const s = amostras[melhor]
    if (Math.sqrt(dMelhor) > s.largura / 2 + CAMERA_AUTO.foraDoTrilho) return null
    // sentido: andando pra trás na rua, a "frente" é a oposta
    const [dx, dz] = [Math.sin(s.a), Math.cos(s.a)]
    const sentido = v.x * dx + v.z * dz < 0 ? -1 : 1
    // mira um ponto adiante na mesma rua (amostras de 1 em 1 m): vira antes de entrar na curva
    const adiante = amostras[melhor + sentido * CAMERA_AUTO.adianteTrilho]
    const mesmaRua = adiante && adiante.ramal === s.ramal && Math.hypot(adiante.x - s.x, adiante.z - s.z) < CAMERA_AUTO.adianteTrilho + 2
    if (mesmaRua) return Math.atan2(adiante.x - s.x, adiante.z - s.z)
    return sentido > 0 ? s.a : s.a + Math.PI
  }

  function seguirAutomatico(dt) {
    if (performance.now() - controles.ultimoArrasto < CAMERA_AUTO.esperaArrasto * 1000) return
    const v = jogador.velocidade
    const rapidez = Math.hypot(v.x, v.z)
    if (rapidez < CAMERA_AUTO.velocidadeMin || jogador.morrendo > 0) return
    const noAr = jogador.noChao ? 1 : CAMERA_AUTO.giroNoAr

    // Na rua da fase: fica atrás de quem anda pela rua (a câmera não depende do strafe)
    const rua = typeof local === 'number' ? direcaoDoTrilho(jogador.posicao, v) : null
    if (rua !== null) {
      const atrasDaRua = rua + Math.PI
      const d = Math.atan2(Math.sin(atrasDaRua - orbita.angulo), Math.cos(atrasDaRua - orbita.angulo))
      if (Math.abs(d) <= CAMERA_AUTO.anguloMax) {
        const forca = Math.min(1, rapidez / AJUSTES.velocidadeAndar) * noAr
        orbita.angulo += d * (1 - Math.exp(-dt * CAMERA_AUTO.giroTrilho * forca))
        orbita.inclinacao += (CAMERA_AUTO.inclinacao - orbita.inclinacao) * (1 - Math.exp(-dt * CAMERA_AUTO.voltaInclinacao))
        return
      }
    }

    // câmera no ângulo a fica em (sin a, cos a) do alvo: atrás do movimento = oposto da velocidade
    const atras = Math.atan2(-v.x, -v.z)
    const delta = Math.atan2(Math.sin(atras - orbita.angulo), Math.cos(atras - orbita.angulo))
    if (Math.abs(delta) > CAMERA_AUTO.anguloMax) return
    // andando de lado (joystick pro lado) gira bem menos: senão ele fica rodando em círculo
    const frente = Math.max(0, controles.eixos().y)
    const lado = CAMERA_AUTO.giroDeLado + (1 - CAMERA_AUTO.giroDeLado) * frente
    const forca = Math.min(1, rapidez / AJUSTES.velocidadeCorrer) * lado * (jogador.noChao ? 1 : CAMERA_AUTO.giroNoAr)
    orbita.angulo += delta * (1 - Math.exp(-dt * CAMERA_AUTO.giro * forca))
    orbita.inclinacao += (CAMERA_AUTO.inclinacao - orbita.inclinacao) * (1 - Math.exp(-dt * CAMERA_AUTO.voltaInclinacao))
  }

  function nomeDoLocal() {
    if (local === 'menu') return 'Menu'
    if (local === 'hub') return 'Hub'
    return FASES.find((f) => f.numero === local)?.nome || `Fase ${local}`
  }

  // --- Loop com passo fixo de física
  let acumulado = 0
  let anterior = performance.now()
  let tempo = 0
  let quadros = 0
  let tempoFps = 0
  let idQuadro = 0

  montarLocal('menu')
  // Durante o "Carregando…": aquece o menu e já deixa o hub montado e aquecido.
  // Assim clicar em Jogar não trava na tela preta enquanto o hub monta e compila.
  {
    const menuAtual = { destino: 'menu', cena, inicio: jogador.posicao, jogador, render: { toneMapping: renderer.toneMapping, exposicao: renderer.toneMappingExposure } }
    await aquecer(menuAtual)
    hubPronto = construirLocal('hub')
    await aquecer(hubPronto)
  }

  function loop(agora) {
    idQuadro = requestAnimationFrame(loop)
    const dt = Math.min((agora - anterior) / 1000, 0.1)
    anterior = agora
    if (carregandoAgora) return // a tela de carregamento cobre tudo; a GPU fica com a fase nova
    if (pausado) {
      // Pausa: o mundo fica parado como uma foto, por trás do menu (só redesenha)
      controles.consumirMouse()
      controles.fimDoPasso()
      if (usarComposer && ajustes.graficos !== 'leve') composer.render()
      else renderer.render(cena, camera)
      return
    }
    acumulado += dt
    tempo += dt

    while (acumulado >= PASSO) {
      // na queda a física não para durante o fade (senão ele congela no ar)
      if (!trocando || modo === 'caindo') {
        if (modo === 'jogando') {
          if (controles.apertou('KeyT')) jogador.voltarAoCheckpoint() // não gasta coração
          if (controles.apertou('KeyH') && local !== 'hub') irPara('hub', local)
        }
        fase.atualizar(PASSO)
        const esperandoPorta = modo === 'caindo' && local === 'menu' && tempoQueda < MENU.esperaPorta
        if (modo !== 'menu' && !esperandoPorta) {
          const roteiro = local === 'menu' ? ROTEIRO_PULO : SEM_CONTROLES
          const parado = modo === 'resultado' || pego > 0 // congelado no fim ou pego pelo guarda
          jogador.passo(PASSO, modo === 'caindo' ? roteiro : parado ? SEM_CONTROLES : controlesDoPlano(controles), orbita.angulo)
        }
        mundo.step()
        prenderNoPlano()
        if (modo === 'caindo' && local === 'menu' && (jogador.posicao.y < MENU.fundoDoBuraco || tempoQueda > 3)) {
          irPara('hub', null, { cor: COR_NOITE, caindo: true })
        }
        if (modo === 'caindo' && local !== 'menu' && jogador.noChao) aterrissou()
        else if (modo === 'jogando') {
          if (typeof local === 'number' && !pego) tempoFase += PASSO
          abrirPortaPerto()
          verificarPortais()
          verificarPerigos()
          contarPego()
        }
      }
      controles.fimDoPasso()
      acumulado -= PASSO
    }

    atualizarTroca(dt)
    fase.sincronizar(tempo, dt)
    fase.seguirJogador?.(jogador.posicao)
    ocultarPersonagensLonge(jogador.posicao, cena) // personagem além da neblina não é desenhado
    jogador.sincronizar(dt)
    ajustarFov(dt)
    if (modo === 'menu') cameraDoMenu(dt)
    else if (modo === 'caindo') cameraDaQueda(dt)
    else atualizarCamera(dt)
    renderer.info.reset()
    if (usarComposer && ajustes.graficos !== 'leve') composer.render()
    else renderer.render(cena, camera)

    quadros++
    tempoFps += dt
    if (tempoFps >= 0.25) {
      const fps = Math.round(quadros / tempoFps)
      quadros = 0
      tempoFps = 0
      const p = jogador.posicao
      const v = jogador.velocidade
      const c = typeof local === 'number' ? contagem() : null
      if (c) fase.aoProgresso?.(c.diamante) // diamante do pedestal "acende" quando pegou tudo
      if (modo === 'jogando') atualizarMomento()
      if (modo === 'jogando' && !pausado && !carregandoAgora) ajustarResolucao(fps)
      aoAtualizarEstado({
        modo,
        ...trilhaAtual(),
        local: nomeDoLocal(),
        noHub: local === 'hub',
        concluidas: lerProgresso().concluidas.length,
        totalFases: FASES.length,
        fps,
        moedas: c?.moedas ?? 0,
        totalMoedas: c?.totalMoedas ?? 0,
        caixas: c?.caixas ?? 0,
        totalCaixas: c?.totalCaixas ?? 0,
        mortes: jogador.mortes,
        tempoFase,
        vidas,
        totalVidas: VIDAS,
        diamante: c?.diamante ?? false,
        loja: typeof local === 'number' ? lojaDaFase(local) : null,
        numeroFase: typeof local === 'number' ? local : null,
        recordeDiamante: typeof local === 'number' && Boolean(lerProgresso().recordes[local]?.diamante),
        noChao: jogador.noChao,
        velocidade: Math.hypot(v.x, v.z).toFixed(1),
        posicao: `${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`,
        mouseTravado: controles.travado,
        dica: dicaDaPorta() || fase.dica?.(jogador.posicao) || '', // porta, ou o personagem-desafio mais perto
        desenhos: renderer.info.render.calls,
        triangulos: renderer.info.render.triangles
      })
    }
  }
  idQuadro = requestAnimationFrame(loop)
  if (import.meta.dev) window.__ratel = { renderer, composer, get cena() { return cena }, get jogador() { return jogador }, get fase() { return fase }, orbita, irPara } // só pra medir/testar no navegador

  // Celular em pé: a tela é estreita, então abre o campo de visão (e afasta um pouco a câmera)
  // pra enxergar o caminho à frente, estilo runner. O menu mantém o enquadramento da capa.
  function ajustarFov(dt) {
    const emPe = camera.aspect < 1
    const alvo = emPe && modo !== 'menu' ? FOV_EM_PE : FOV
    if (Math.abs(camera.fov - alvo) < 0.01) return
    camera.fov = THREE.MathUtils.lerp(camera.fov, alvo, 1 - Math.exp(-dt * 3))
    if (Math.abs(camera.fov - alvo) < 0.05) camera.fov = alvo
    camera.updateProjectionMatrix()
  }

  // Resolução dinâmica: FPS abaixo de 48 por 2 s seguidos → menos pixels (até 1x); acima de 58
  // por 6 s → volta a subir. Mexer no tamanho recria os alvos do bloom, por isso devagar.
  let fpsRuim = 0
  let fpsBom = 0
  function ajustarResolucao(fps) {
    if (fps < 48) [fpsRuim, fpsBom] = [fpsRuim + 0.25, 0]
    else if (fps > 58) [fpsRuim, fpsBom] = [0, fpsBom + 0.25]
    else [fpsRuim, fpsBom] = [0, 0]
    const antes = pixels()
    if (fpsRuim >= 2 && escalaPixels > 0.67) [escalaPixels, fpsRuim] = [Math.max(0.67, escalaPixels - 0.12), 0]
    else if (fpsBom >= 6 && escalaPixels < 1) [escalaPixels, fpsBom] = [Math.min(1, escalaPixels + 0.08), 0]
    if (pixels() === antes) return
    renderer.setPixelRatio(pixels())
    composer.setPixelRatio(pixels())
    redimensionar()
  }

  function redimensionar() {
    camera.aspect = container.clientWidth / container.clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(container.clientWidth, container.clientHeight)
    composer.setSize(container.clientWidth, container.clientHeight)
  }
  window.addEventListener('resize', redimensionar)

  // --- Menu de pausa (Esc)
  function lojaDaFase(numero) {
    const loja = LOJAS[(numero - 1) % LOJAS.length]
    return { nome: loja.nome, cor: '#' + new THREE.Color(loja.cor).getHexString(), logo: `/hub/logo-${loja.nome.toLowerCase()}.webp` }
  }

  // Foto do momento pro menu de pausa: tempo, coleta, mortes, recorde e (no hub) o progresso geral
  function resumoDaPausa() {
    const progresso = lerProgresso()
    const r = { noHub: local === 'hub', fases: [] }
    if (typeof local === 'number') {
      const c = contagem()
      Object.assign(r, c, {
        numero: local,
        nome: nomeDoLocal(),
        loja: lojaDaFase(local),
        tempo: tempoFase,
        mortes: jogador.mortes,
        vidas,
        totalVidas: VIDAS,
        recorde: progresso.recordes[local] ?? null
      })
    }
    r.fases = FASES.map((f) => ({
      numero: f.numero,
      nome: f.nome,
      loja: lojaDaFase(f.numero),
      liberada: faseLiberada(f.numero, progresso),
      concluida: progresso.concluidas.includes(f.numero),
      recorde: progresso.recordes[f.numero] ?? null
    }))
    r.concluidas = progresso.concluidas.length
    r.diamantes = Object.values(progresso.recordes).filter((x) => x?.diamante).length
    return r
  }

  function podePausar() {
    return modo === 'jogando' && !trocando && !pego && (local === 'hub' || typeof local === 'number')
  }

  function pausar() {
    if (pausado || !podePausar()) return false
    pausado = true
    pausouEm = performance.now()
    controles.podeTravar = false // clicar no fundo não pode esconder a seta com o menu aberto
    controles.limpar() // tecla (ou dedo) segurada na hora do Esc não "gruda" ao voltar
    if (document.pointerLockElement === renderer.domElement) document.exitPointerLock?.()
    aoAtualizarEstado({ pausado: true, pausa: resumoDaPausa() })
    return true
  }

  function retomar({ travar = true } = {}) {
    if (!pausado) return
    pausado = false
    anterior = performance.now() // o tempo parado não vira um "salto" no próximo quadro
    acumulado = 0
    controles.podeTravar = true
    // Esc não conta como gesto do usuário: voltando pelo teclado, o clique na tela trava o mouse
    if (travar) renderer.domElement.requestPointerLock?.()?.catch?.(() => {})
    aoAtualizarEstado({ pausado: false })
  }

  // Esc com o mouse travado: o navegador solta a trava (e às vezes nem manda o keydown) → pausa
  function aoMudarTrava() {
    if (document.pointerLockElement !== renderer.domElement && !pausado) pausar()
  }
  document.addEventListener('pointerlockchange', aoMudarTrava)

  // Trocou de aba/janela no meio da fase: pausa sozinho
  function aoMudarVisibilidade() {
    if (document.hidden) pausar()
  }
  document.addEventListener('visibilitychange', aoMudarVisibilidade)

  // Ações do menu de pausa: soltam a pausa e já entram no fade (a física fica parada durante a troca)
  function sairDaPausaPara(destino, voltandoDe = null, opcoes) {
    if (!pausado) return
    pausado = false
    anterior = performance.now()
    acumulado = 0
    aoAtualizarEstado({ pausado: false })
    irPara(destino, voltandoDe, opcoes)
  }

  aoAtualizarEstado({ modo })

  return {
    controles, // a tela de toque (celular) escreve direto aqui
    // Mouse entrou/saiu do botão Jogar
    mirar(ligado) {
      if (modo !== 'menu') return
      mirando = ligado
      cenaMenu?.destacarBuraco(ligado)
    },
    // Chamado pelo botão Jogar (é um clique, então já dá pra travar o mouse)
    jogar() {
      if (modo !== 'menu') return
      tempoQueda = 0
      pulou = false
      terminarGesto()
      cenaMenu?.abrirPorta()
      const p = jogador.posicao
      pontoMenu.set(p.x, p.y, p.z)
      trocarModo('caindo')
      renderer.domElement.requestPointerLock?.()?.catch?.(() => {})
    },
    // Tela de resultado: volta pro hub ou joga a fase de novo
    continuar() {
      if (modo === 'resultado') irPara('hub', local)
    },
    repetir() {
      if (modo === 'resultado') irPara(local)
    },
    // Ajustes do jogador (câmera e gráficos); volumes ficam com o Som
    configurar(novos) {
      const pixelsAntes = pixels()
      ajustes = { ...ajustes, ...novos }
      if (pixels() !== pixelsAntes) {
        renderer.setPixelRatio(pixels())
        composer.setPixelRatio(pixels())
        redimensionar()
      }
    },
    // Menu de pausa
    get pausado() {
      return pausado
    },
    pausar,
    retomar,
    // Esc: abre/fecha. Ignora o Esc que acabou de pausar pela perda da trava do mouse
    alternarPausa() {
      if (!pausado) return pausar()
      if (performance.now() - pausouEm < 350) return
      retomar({ travar: false })
    },
    recomecarFase() {
      if (typeof local === 'number') sairDaPausaPara(local)
    },
    voltarAoHub() {
      if (typeof local === 'number') sairDaPausaPara('hub', local)
    },
    sairParaInicio() {
      sairDaPausaPara('menu', null, { cor: COR_NOITE })
    },
    destruir() {
      destruido = true
      cancelAnimationFrame(idQuadro)
      window.removeEventListener('resize', redimensionar)
      document.removeEventListener('pointerlockchange', aoMudarTrava)
      document.removeEventListener('visibilitychange', aoMudarVisibilidade)
      controles.destruir()
      limparLocal()
      if (hubPronto) limparLocal(hubPronto)
      alvoAquecer.dispose()
      composer.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      cortina.remove()
    }
  }
}
