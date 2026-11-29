import * as THREE from 'three'
import { asset } from '../assets'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as clonarComEsqueleto } from 'three/addons/utils/SkeletonUtils.js'
import { OssosMola, CADEIAS_RATEL, COLISORES_RATEL } from '../OssosMola'

// Elenco do Ratel Smith: todo personagem 3D do jogo mora aqui (o que aparece em /personagens).
// O modelo sai do Blender por script (Blender/scripts/personagens/<id>.py → public/modelos/personagens/<id>.glb)
// e todos seguem o mesmo contrato do Ratel:
//   - pés em y=0, frente +z, ~1 unidade = 1 m
//   - ossos quadril, peito, cabeca, braco/antebraco/mao, coxa/canela/pe (D/E, sem ponto no three: 'peE')
//   - clipes: parado, andar, correr, pular, cair, giro
//   - cadeias de mola (cauda, orelhas, pano) simuladas pelo OssosMola
// Pra usar num mapa: const npc = await criarPersonagem('policial'); cena.add(npc.objeto); no laço: npc.atualizar(dt)

export const GRUPOS = ['Protagonista', 'Polícia', 'Quebrada', 'Homens', 'Mulheres']

// Cadeia de cauda genérica (o raio é a grossura com o pelo)
const cauda = (raio = [0.1, 0.12, 0.11, 0.08], extra = {}) => ({
  ossos: ['cauda1', 'cauda2', 'cauda3', 'cauda4'],
  ponta: 'cauda5',
  rigidez: [6, 4.8, 3.8, 3.2],
  arrasto: 0.2,
  gravidade: 0.3,
  vento: 0.15,
  raio,
  ...extra
})

// Colisores do tronco em proporção à altura (as caudas/panos não atravessam o corpo)
const tronco = (h, largura = 1) => [
  { osso: 'peito', centro: [0, h * 0.6, 0], raio: 0.27 * largura },
  { osso: 'quadril', centro: [0, h * 0.4, 0], raio: 0.28 * largura },
  { osso: 'cabeca', centro: [0, h * 0.85, 0], raio: 0.2 * largura }
]

export const PERSONAGENS = [
  {
    id: 'ratel',
    nome: 'Ratel Smith',
    grupo: 'Protagonista',
    descricao: 'O texugo-do-mel mais marrento da quebrada. Lenço no pescoço, cinto de ferramentas e zero medo.',
    url: '/modelos/ratel.glb',
    altura: 1.7,
    cadeias: CADEIAS_RATEL,
    colisores: COLISORES_RATEL
  },
  {
    id: 'policial',
    nome: 'Sargento Tonhão',
    grupo: 'Polícia',
    descricao: 'Buldogue gordão da ronda. Quepe, rádio, cassetete e uma paciência do tamanho da pança.',
    url: '/modelos/personagens/policial.glb',
    altura: 1.72,
    cadeias: [],
    colisores: tronco(1.72, 1.3)
  },
  {
    id: 'jacare',
    nome: 'Jacaré Bocão',
    grupo: 'Quebrada',
    descricao: 'Jacarezão de regata encardida, boné pra trás e corrente de ouro. Sorriso cheio de dente nunca é boa notícia.',
    url: '/modelos/personagens/jacare.glb',
    altura: 2.0,
    cadeias: [cauda([0.18, 0.16, 0.13, 0.09], { rigidez: [7, 5.5, 4.5, 3.8], gravidade: 0.25, vento: 0.1 })],
    colisores: [
      { osso: 'peito', centro: [0, 1.3, -0.02], raio: 0.36 },
      { osso: 'quadril', centro: [0, 1.02, 0.04], raio: 0.34 },
      { osso: 'quadril', centro: [0, 0.74, -0.05], raio: 0.32 },
      { osso: 'coxaD', centro: [-0.2, 0.5, 0], raio: 0.17 },
      { osso: 'coxaE', centro: [0.2, 0.5, 0], raio: 0.17 },
      { osso: 'cabeca', centro: [0, 1.8, 0.1], raio: 0.22 }
    ]
  },
  {
    id: 'tartaruga',
    nome: 'Casco Duro',
    grupo: 'Quebrada',
    descricao: 'Tartaruga casca-grossa: bandana neon, soco-inglês e um casco que já levou muita pancada.',
    url: '/modelos/personagens/tartaruga.glb',
    altura: 1.4,
    cadeias: [
      { ossos: ['fitaA1', 'fitaA2', 'fitaA3'], ponta: 'fitaA4', rigidez: [2.4, 1.6, 1.1], arrasto: 0.16, gravidade: 0.75, vento: 1, raio: [0.03] },
      { ossos: ['fitaB1', 'fitaB2', 'fitaB3'], ponta: 'fitaB4', rigidez: [2.2, 1.5, 1.0], arrasto: 0.17, gravidade: 0.8, vento: 1.1, raio: [0.03] }
    ],
    colisores: [
      { osso: 'peito', centro: [0, 0.84, -0.05], raio: 0.38 },
      { osso: 'peito', centro: [0, 1.06, 0], raio: 0.15 },
      { osso: 'cabeca', centro: [0, 1.24, 0.06], raio: 0.17 }
    ]
  },
  {
    id: 'lobo',
    nome: 'Lobão',
    grupo: 'Homens',
    descricao: 'Lobo cinza de moletom e argola na orelha. Fala manso, anda sempre em bando.',
    url: '/modelos/personagens/lobo.glb',
    altura: 1.86,
    cadeias: [cauda([0.1, 0.13, 0.14, 0.1], { vento: 0.2 })],
    colisores: [
      { osso: 'peito', centro: [0, 1.2, -0.02], raio: 0.22 },
      { osso: 'quadril', centro: [0, 0.68, -0.03], raio: 0.2 },
      { osso: 'quadril', centro: [0, 0.5, 0], raio: 0.17 },
      { osso: 'cabeca', centro: [0, 1.6, -0.04], raio: 0.18 }
    ]
  },
  {
    id: 'rinoceronte',
    nome: 'Rino',
    grupo: 'Homens',
    descricao: 'Segurança grandalhão de óculos escuros. Se o Rino tá na porta, ninguém entra.',
    url: '/modelos/personagens/rinoceronte.glb',
    altura: 2.0,
    cadeias: [{ ossos: ['cauda1', 'cauda2'], ponta: 'cauda3', rigidez: [5, 4], arrasto: 0.2, gravidade: 0.4, vento: 0.1, raio: [0.04] }],
    colisores: [
      { osso: 'peito', centro: [0, 1.3, -0.03], raio: 0.38 },
      { osso: 'quadril', centro: [0, 0.72, -0.05], raio: 0.33 },
      { osso: 'cabeca', centro: [0, 1.7, 0.15], raio: 0.22 }
    ]
  },
  {
    id: 'gato',
    nome: 'Gatão',
    grupo: 'Homens',
    descricao: 'Gato malhado de jaqueta bomber. Some com o que você piscar perto dele.',
    url: '/modelos/personagens/gato.glb',
    altura: 1.7,
    cadeias: [cauda([0.05, 0.05, 0.045, 0.04], { rigidez: [5, 4, 3.2, 2.6], arrasto: 0.18, gravidade: 0.25, vento: 0.2 })],
    colisores: [
      { osso: 'peito', centro: [0, 1.1, -0.02], raio: 0.2 },
      { osso: 'quadril', centro: [0, 0.62, -0.03], raio: 0.18 },
      { osso: 'quadril', centro: [0, 0.45, 0], raio: 0.15 },
      { osso: 'cabeca', centro: [0, 1.48, -0.03], raio: 0.17 }
    ]
  },
  {
    id: 'onca',
    nome: 'Pintada',
    grupo: 'Mulheres',
    descricao: 'Onça-pintada lutadora, mão enfaixada e olhar de quem já ganhou a luta.',
    url: '/modelos/personagens/onca.glb',
    altura: 1.7,
    cadeias: [cauda([0.07, 0.06, 0.055, 0.05], { gravidade: 0.35, vento: 0.2 })],
    colisores: [
      { osso: 'peito', centro: [0, 1.12, -0.01], raio: 0.17 },
      { osso: 'quadril', centro: [0, 0.84, -0.03], raio: 0.19 },
      { osso: 'quadril', centro: [0, 0.66, -0.03], raio: 0.15 },
      { osso: 'cabeca', centro: [0, 1.52, -0.02], raio: 0.17 }
    ]
  },
  {
    id: 'coelha',
    nome: 'Zica',
    grupo: 'Mulheres',
    descricao: 'Coelha skatista de corta-vento azul-elétrico e skate debaixo do braço. As orelhas chegam antes dela.',
    url: '/modelos/personagens/coelha.glb',
    altura: 1.95,
    cadeias: [
      { ossos: ['orelhaD1', 'orelhaD2', 'orelhaD3'], ponta: 'orelhaD4', rigidez: [5, 3.5, 2.5], arrasto: 0.18, gravidade: 0.25, vento: 0.4, raio: [0.04] },
      { ossos: ['orelhaE1', 'orelhaE2', 'orelhaE3'], ponta: 'orelhaE4', rigidez: [5, 3.5, 2.5], arrasto: 0.18, gravidade: 0.25, vento: 0.4, raio: [0.04] }
    ],
    colisores: [
      { osso: 'cabeca', centro: [0, 1.41, -0.03], raio: 0.19 },
      { osso: 'peito', centro: [0, 1.02, 0], raio: 0.19 },
      { osso: 'quadril', centro: [0, 0.64, -0.03], raio: 0.2 }
    ]
  },
  {
    id: 'raposa',
    nome: 'Raposa',
    grupo: 'Mulheres',
    descricao: 'Grafiteira de macacão sujo de tinta neon. Deixa a assinatura em todo muro do bairro.',
    url: '/modelos/personagens/raposa.glb',
    altura: 1.8,
    cadeias: [cauda([0.1, 0.15, 0.17, 0.13], { vento: 0.2 })],
    colisores: [
      { osso: 'peito', centro: [0, 1.05, 0], raio: 0.19 },
      { osso: 'quadril', centro: [0, 0.66, -0.03], raio: 0.2 },
      { osso: 'quadril', centro: [0, 0.48, -0.02], raio: 0.17 }
    ]
  }
]

export const PERSONAGEM = Object.fromEntries(PERSONAGENS.map((p) => [p.id, p]))

// --- carregamento (uma vez por modelo) ---
const cache = new Map()
const carregador = new GLTFLoader()

export function carregarModelo(id) {
  const ficha = PERSONAGEM[id]
  if (!ficha) return Promise.reject(new Error(`personagem desconhecido: ${id}`))
  if (!cache.has(id)) {
    cache.set(
      id,
      carregador.loadAsync(asset(ficha.url)).then((gltf) => ({ cena: gltf.scene, animacoes: gltf.animations }))
    )
    cache.get(id).catch(() => cache.delete(id)) // deixa tentar de novo depois
  }
  return cache.get(id)
}

// Deixa a pele/pelo/tecido foscos: o bloom do jogo (limiar ~0.75) faria o pelo "acender"
function foscar(raiz) {
  raiz.traverse((o) => {
    if (!o.isMesh) return
    const ms = Array.isArray(o.material) ? o.material : [o.material]
    const novos = ms.map((m) => {
      if (!['Pelo', 'Pele', 'Tecido', 'Escama'].includes(m.name)) return m
      const f = m.clone()
      if ('roughness' in f) f.roughness = Math.max(f.roughness ?? 1, 0.92)
      if ('metalness' in f) f.metalness = 0
      if ('envMapIntensity' in f) f.envMapIntensity = 0.25
      if ('specularIntensity' in f) f.specularIntensity = 0.15
      if ('sheen' in f) f.sheen = 0
      return f
    })
    o.material = novos.length === 1 ? novos[0] : novos
  })
}

// Componente de personagem: modelo clonado + animações + física de mola.
// Personagens vivos na cena: quem está longe do jogador (além da neblina) não é desenhado nem
// projeta sombra. Cada modelo tem 50–390 mil triângulos (pelo em cards); sem isso uma fase com
// 13 personagens desenhava ~1,3 mi de triângulos (×2 com o mapa de sombra) mesmo a 500 m.
const VIVOS = new Set()
const LONGE = 62 // m: a neblina das fases fecha em ~78 m; um pouco antes já não dá pra ver o bicho

// Chamar uma vez por quadro com a posição do jogador e a cena atual (Jogo.js).
// Quem não está mais nessa cena (trocou de fase) sai da lista: não segura a cena velha na memória.
export function ocultarPersonagensLonge(p, cena) {
  for (const o of VIVOS) {
    let raiz = o
    while (raiz.parent) raiz = raiz.parent
    if (raiz !== cena) {
      if (raiz.isScene || !o.parent) VIVOS.delete(o)
      continue
    }
    const x = o.matrixWorld.elements[12]
    const z = o.matrixWorld.elements[14]
    o.visible = Math.hypot(x - p.x, z - p.z) < LONGE
  }
}

// opcoes: { fosco (pro jogo com bloom), sombra, animacao inicial }
export async function criarPersonagem(id, { fosco = false, sombra = true, animacao = 'parado' } = {}) {
  const ficha = PERSONAGEM[id]
  const modelo = await carregarModelo(id)
  const raiz = clonarComEsqueleto(modelo.cena)
  if (fosco) foscar(raiz)
  let triangulos = 0
  let ossos = 0
  raiz.traverse((o) => {
    if (o.isBone) ossos++
    if (!o.isMesh) return
    o.receiveShadow = sombra
    // pelo (cards finos) quase não muda a sombra e custa um terço dos triângulos: não projeta
    o.castShadow = sombra && o.material?.name !== 'Pelo'
    if (o.material?.name === 'Pelo') o.material.alphaToCoverage = true
    triangulos += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3
    if (!o.isSkinnedMesh) return
    // recorte pela câmera com folga: a esfera vem da pose de repouso, e braço/cauda saem dela
    // quando anima (antes: frustumCulled = false, ou seja, desenhado sempre, até atrás da câmera)
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
    o.boundingSphere = o.geometry.boundingSphere.clone()
    o.boundingSphere.radius *= 1.7
    o.frustumCulled = true
  })
  const objeto = new THREE.Group()
  objeto.name = `personagem:${id}`
  objeto.add(raiz)
  VIVOS.add(objeto)

  const mixer = new THREE.AnimationMixer(raiz)
  const acoes = {}
  for (const clipe of modelo.animacoes) acoes[clipe.name] = mixer.clipAction(clipe)
  if (acoes.pular) {
    acoes.pular.setLoop(THREE.LoopOnce, 1)
    acoes.pular.clampWhenFinished = true
  }

  objeto.updateMatrixWorld(true)
  const molas = new OssosMola(raiz, ficha.cadeias ?? [], ficha.colisores ?? [])
  let atual = null

  function tocar(nome, fade = 0.25) {
    const nova = acoes[nome]
    if (!nova || nova === atual) return
    nova.reset().setEffectiveWeight(1).setEffectiveTimeScale(1)
    if (atual && ['andar', 'correr'].includes(nome) && ['andar', 'correr'].includes(atual.getClip().name)) {
      nova.time = (atual.time / atual.getClip().duration) * nova.getClip().duration
    }
    nova.fadeIn(atual ? fade : 0).play()
    atual?.fadeOut(fade)
    atual = nova
  }
  // começa num ponto aleatório do ciclo pra vários NPCs não respirarem juntos
  tocar(animacao, 0)
  if (atual) atual.time = Math.random() * atual.getClip().duration

  return {
    id,
    ficha,
    objeto,
    raiz,
    mixer,
    acoes,
    molas,
    triangulos: Math.round(triangulos),
    ossos,
    tocar,
    get animacao() {
      return atual?.getClip().name ?? null
    },
    // velocidade: Vector3 no mundo (opcional) — só pra cauda/pano reagirem ao movimento
    atualizar(dt, velocidade = null) {
      mixer.update(dt)
      objeto.updateMatrixWorld(true)
      molas.atualizar(dt, velocidade)
    },
    destruir() {
      mixer.stopAllAction()
      VIVOS.delete(objeto)
      objeto.removeFromParent()
    }
  }
}
