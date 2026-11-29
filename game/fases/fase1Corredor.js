import * as THREE from 'three'
import { FUNDO, LARGURA, METADE } from '../Fase'
import { colocar, kitDaFase, mesclarEstaticos } from '../componentes/colocar'
import { PALETA } from '../componentes/kit'
import { fliperama } from '../componentes/lojas'
import { letreiroNeon } from '../componentes/fachada'
import {
  pisoArcade,
  paredeArcade,
  tetoArcade,
  fundoAbismo,
  caixaArcade,
  moeda,
  checkpointArcade,
  pedestalDiamante,
  tunelParede,
  materialLasca
} from '../componentes/arcade'
import { machado, garra, carros, guarda } from './perigos'

// Fase 1 — Fliperama: um corredor gigante de jogos, de ponta a ponta (z = 10 → -340).
// Moedas e caixas pelo caminho (caixa quebrada também dá moeda); 100% de tudo = diamante.
// Perigos no estilo Crash/Sly: guardas com lanterna (se vê, a fase recomeça), machados,
// garras de pelúcia gigantes, plataformas sobre o abismo e uma pista de bate-bate.
// Este arquivo só DISTRIBUI: o desenho está em game/componentes, a regra em ./perigos.js.

const TETO = 10
const FIM = -340
const CORES_TELA = [PALETA.rosa, PALETA.azul, PALETA.lima, 0xffd23f, 0xa64dff]

export function ambienteFase1(cena) {
  cena.background = new THREE.Color(0x0a0816)
  cena.fog = new THREE.Fog(0x0a0816, 16, 52)
  cena.add(new THREE.HemisphereLight(0x8a80ff, 0x241a3a, 1.5))
  return {
    corSol: 0xc8b8ff,
    intensidadeSol: 0.9,
    desvioSol: [1, 20, 4], // de cima: as paredes altas não cobrem o corredor de sombra
    render: { toneMapping: THREE.ACESFilmicToneMapping, exposicao: 1.25, bloom: { strength: 0.5, radius: 0.45, threshold: 0.78 } }
  }
}

export function montarFase1(f) {
  const k = kitDaFase(f)

  // --- Visual das coisas de jogo (a Fase cria e controla; aqui só o desenho)
  f.visual = {
    caixa: (tipo) => k.usar(caixaArcade, { tipo }),
    moeda: () => k.usar(moeda),
    checkpoint: () => k.usar(checkpointArcade),
    plataforma: (sx, sy, sz) => {
      const g = k.usar(pisoArcade, { largura: sx, comprimento: sz, topo: sy / 2, base: -sy / 2, cor: PALETA.lima, bordasLaterais: true })
      g.userData.dinamico = true // a física dela é da Fase (cinemática), não do componente
      return g
    },
    materialFragmento: materialLasca(k)
  }

  // --- Atalhos de montagem
  // Pisos só são assentados no fim (assentarPisos): aí dá pra saber onde um encosta no outro
  // e tirar o friso dessa emenda — o friso marca só beirada de buraco e degrau.
  const pisos = []
  const piso = (z1, z2, topo, { x = 0, largura = LARGURA, cor = PALETA.rosa } = {}) => pisos.push({ z1, z2, topo, x, largura, cor })
  const assentarPisos = () => {
    const emenda = (a, z) => pisos.some((b) => b !== a && b.topo === a.topo && b.x === a.x && (Math.abs(b.z1 - z) < 0.01 || Math.abs(b.z2 - z) < 0.01))
    for (const p of pisos) {
      colocar(
        f,
        pisoArcade,
        { largura: p.largura, comprimento: p.z1 - p.z2, topo: p.topo, base: FUNDO, cor: p.cor, bordasLaterais: p.largura < LARGURA, frisoFrente: !emenda(p, p.z1), frisoTras: !emenda(p, p.z2) },
        { x: p.x, z: (p.z1 + p.z2) / 2 }
      )
    }
  }
  const pilar = (x, z, topo) => piso(z + 1.5, z - 1.5, topo, { x, largura: 3, cor: PALETA.azul })
  const moedas = (pontos) => pontos.forEach(([x, y, z]) => f.fruta(x, y, z))
  // fileira de fliperamas encostados numa parede (lado -1 = esquerda, 1 = direita), em grupos de 3
  const fliperamas = (lado, z1, z2) => {
    for (let z = z1; z > z2; z -= 3.6) {
      for (let i = 0; i < 3 && z - i * 0.88 > z2; i++) {
        const cor = CORES_TELA[Math.floor(f.rand() * CORES_TELA.length)]
        colocar(f, fliperama, { corTela: cor, aceso: f.rand() > 0.12 }, { x: lado * (METADE - 0.42), y: f.topoEm(z), z: z - i * 0.88, rotY: -lado * Math.PI / 2 })
      }
    }
  }
  // fliperama solto no meio do caminho (vira esconderijo do guarda)
  const ilha = (x, z, topo, rotY = 0) => {
    colocar(f, fliperama, { corTela: CORES_TELA[Math.floor(f.rand() * 5)] }, { x, y: topo, z, rotY })
    colocar(f, fliperama, { corTela: CORES_TELA[Math.floor(f.rand() * 5)] }, { x, y: topo, z: z - 0.74, rotY: rotY + Math.PI })
  }
  const neons = [] // cada letreiro também "acende" o corredor em volta (ver luzes())
  const letreiro = (lado, z, texto, cor) => {
    colocar(f, letreiroNeon, { texto, cor }, { x: lado * (METADE - 0.02), y: 5.4, z, rotY: -lado * Math.PI / 2 })
    neons.push({ posicao: new THREE.Vector3(lado * (METADE - 1.2), 3.8, z), cor: new THREE.Color(cor) })
  }

  // perfil do chão (z, altura): usado pra pôr os fliperamas na altura certa
  f.perfil = [[11, 0], [-100, 0], [-121.9, 1.3], [-306, 1.3], [-313.2, 3], [FIM, 3]]

  // ============ 1. Entrada (topo 0) ============
  piso(11, -18, 0)
  moedas([[0, 1, -2], [0, 1, -4], [0, 1, -6], [0, 1, -8], [0, 1, -10]])
  f.caixa(-2, 0, -7)
  f.caixa(2, 0, -7)
  f.caixa(-2.5, 0, -14, 'pulo') // ensina a caixa de pulo: moedas lá no alto
  moedas([[-2.5, 3, -14], [-2.5, 4.2, -14], [-2.5, 5.4, -14], [1.5, 1, -12], [1.5, 1, -14.5], [1.5, 1, -17]])
  fliperamas(-1, 8, -17)
  fliperamas(1, 8, -17)
  letreiro(-1, -4, 'ARCADE', PALETA.rosa)
  letreiro(1, -11, 'INSERT COIN', 0xffd23f)

  // ============ 2. Corredor dos fliperamas (topo 0) ============
  piso(-18, -60, 0)
  for (let i = 0; i < 10; i++) f.fruta(i % 2 ? 1.8 : -1.8, 1, -20 - i * 2.6)
  f.pilha(-2, 0, -26, ['normal', 'normal'])
  for (const x of [-1.8, -0.9, 0, 0.9, 1.8]) f.caixa(x, 0, -33)
  f.pilha(0, 0, -41, ['ferro', 'normal']) // sobe no ferro pra quebrar a de cima
  f.fruta(0, 3.2, -41)
  ilha(0, -47, 0)
  moedas([[-1.4, 1, -46], [1.4, 1, -46], [-1.4, 1, -48.5], [1.4, 1, -48.5]])
  f.pilha(2.5, 0, -53, ['normal', 'normal', 'normal'])
  f.checkpoint(3, 0, -57)
  fliperamas(-1, -20, -58)
  fliperamas(1, -20, -55)
  letreiro(1, -30, 'HI-SCORE', PALETA.azul)
  letreiro(-1, -44, 'PLAYER 1', PALETA.lima)

  // ============ 3. Primeiro guarda (topo 0) ============
  // O foco anda em diagonal; os fliperamas soltos escondem o Ratel da lanterna.
  piso(-60, -100, 0)
  guarda(f, { x: 0, z: -97, chao: 0, rotY: 0, de: [-3, -70], ate: [3, -86], velocidade: 0.6 })
  ilha(-2, -73, 0)
  ilha(2, -80, 0, 0.3)
  ilha(-1.6, -88, 0, -0.2)
  f.caixa(-2, 0, -71.6)
  f.caixa(2, 0, -78.6)
  f.caixa(-1.6, 0, -86.6)
  for (let z = -64; z >= -92; z -= 4.6) f.fruta(0.6, 1, z)
  fliperamas(-1, -62, -98)
  fliperamas(1, -62, -98)
  letreiro(-1, -66, 'GAME OVER', 0xff3b5c)

  // ============ 4. Abismo com pilares ============
  pilar(0, -104, 0.3)
  pilar(2.2, -109, 0.8)
  pilar(-1.5, -114, 1.3)
  pilar(1, -119, 1.3)
  moedas([[0, 1.6, -104], [2.2, 2.1, -109], [-1.5, 2.6, -114], [1, 2.6, -119], [1.1, 2.8, -106.5], [0.35, 3.3, -111.5], [-0.25, 3.6, -116.5]])
  f.caixa(-1.5, 1.3, -114)
  letreiro(1, -110, 'JUMP!', PALETA.lima)

  // ============ 5. Patamar (topo 1,3) ============
  piso(-121.9, -134, 1.3)
  f.checkpoint(-3, 1.3, -125)
  f.pilha(-0.9, 1.3, -130, ['normal'])
  f.pilha(0, 1.3, -130, ['normal', 'normal'])
  f.pilha(0.9, 1.3, -130, ['normal'])
  moedas([[-1.5, 2.3, -127], [0, 2.3, -127], [1.5, 2.3, -127]])
  fliperamas(-1, -123, -133)
  fliperamas(1, -123, -133)

  // ============ 6. Machados (topo 1,3) ============
  piso(-134, -168, 1.3)
  machado(f, { z: -142, chao: 1.3, teto: TETO, amplitude: 0.55, velocidade: 1.7, fase: 0 })
  machado(f, { z: -151, chao: 1.3, teto: TETO, amplitude: 0.55, velocidade: 1.7, fase: 2.1 })
  machado(f, { z: -160, chao: 1.3, teto: TETO, amplitude: 0.55, velocidade: 1.9, fase: 4.2 })
  for (const z of [-142, -151, -160]) moedas([[-2, 2.2, z], [0, 2.2, z], [2, 2.2, z]])
  f.caixa(-3, 1.3, -146.5)
  f.caixa(3, 1.3, -155.5)
  f.caixa(0, 1.3, -164.5)
  letreiro(-1, -138, 'DANGER', 0xff3b5c)

  // ============ 7. Garras de pelúcia (topo 1,3) ============
  piso(-168, -204, 1.3)
  const garras = [[-2, -173, 0], [2, -178, 1.1], [0, -184, 2.2], [-2.3, -190, 3.3], [2, -195, 0.5]]
  for (const [x, z, fase] of garras) {
    garra(f, { x, z, chao: 1.3, teto: TETO, fase })
    f.fruta(x, 2.3, z)
  }
  moedas([[3, 2.3, -170], [-3, 2.3, -181], [3, 2.3, -188]])
  f.caixa(3, 1.3, -174)
  f.caixa(-3, 1.3, -186)
  f.caixa(0, 1.3, -197)
  f.checkpoint(-3, 1.3, -200)
  letreiro(1, -176, 'CLAW', 0xa64dff)

  // ============ 8. Plataformas sobre o abismo ============
  f.plataformaMovel(0, 1.05, -208, 3, 0.5, 3, [1, 0, 0], 2.2, 1.2)
  f.plataformaMovel(0, 1.05, -214, 3, 0.5, 3, [0, 1, 0], 1.0, 1.5)
  f.plataformaMovel(0, 1.05, -220, 3, 0.5, 3, [1, 0, 0], 2.2, 1.6)
  pilar(1.5, -226, 1.3)
  moedas([[0, 2.6, -208], [0, 3.4, -214], [0, 2.6, -220], [1.5, 2.6, -226]])

  // ============ 9. Pista de bate-bate (topo 1,3) ============
  piso(-229.5, -270, 1.3)
  f.checkpoint(3, 1.3, -232)
  const faixas = [[-238, 1, 5], [-243, -1, 6.5], [-248, 1, 5.5], [-253, -1, 7], [-258, 1, 6]]
  faixas.forEach(([z, sentido, velocidade], i) => {
    carros(f, { z, chao: 1.3, sentido, velocidade, fase: i * 0.7 })
    for (const lado of [-1, 1]) colocar(f, tunelParede, { cor: i % 2 ? PALETA.azul : 0xffd23f }, { x: lado * METADE, y: 1.3, z, rotY: -lado * Math.PI / 2 })
  })
  for (const z of [-240.5, -245.5, -250.5, -255.5]) moedas([[-1, 2.3, z], [1, 2.3, z]])
  f.caixa(-3, 1.3, -245.5)
  f.caixa(3, 1.3, -250.5)
  letreiro(-1, -234, 'BUMPER CARS', 0xffd23f)

  // ============ 10. Segundo guarda + machado (topo 1,3) ============
  piso(-270, -306, 1.3)
  f.checkpoint(-3, 1.3, -272)
  guarda(f, { x: 3, z: -300, chao: 1.3, rotY: -0.3, de: [-3, -278], ate: [3, -294], velocidade: 0.75, raio: 1.8, fase: 1 })
  f.pilha(-2, 1.3, -282, ['ferro', 'ferro'])
  ilha(1.5, -287, 1.3)
  f.caixa(-1, 1.3, -293, 'ferro')
  f.caixa(-2, 1.3, -280.6)
  f.caixa(1.5, 1.3, -285.6)
  moedas([[0, 2.3, -276], [0, 2.3, -280], [0, 2.3, -284], [-0.4, 2.3, -289], [0, 2.3, -293], [0, 2.3, -297]])
  machado(f, { z: -303, chao: 1.3, teto: TETO, amplitude: 0.55, velocidade: 1.8, fase: 1 })
  fliperamas(-1, -273, -298)
  letreiro(1, -275, 'STAGE 1', PALETA.rosa)

  // ============ 11. Escada e final (topo 3) ============
  for (let i = 0; i < 6; i++) piso(-306 - i * 1.2, -306 - (i + 1) * 1.2, 1.3 + ((i + 1) * 1.7) / 6)
  piso(-313.2, FIM, 3)
  const zp = -320
  ;[[-1.8, 1], [-0.9, 2], [0, 3], [0.9, 2], [1.8, 1]].forEach(([x, n]) => f.pilha(x, 3, zp, Array(n).fill('normal')))
  moedas([[-2, 4, -325], [-1, 4, -325], [0, 4, -325], [1, 4, -325], [2, 4, -325]])
  fliperamas(-1, -315, -330)
  fliperamas(1, -315, -330)
  letreiro(-1, -318, 'YOU WIN', PALETA.lima)
  const diamante = colocar(f, pedestalDiamante, {}, { x: 2.8, y: 3, z: -333 })
  f.aoProgresso = (completo) => diamante.userData.api.revelar(completo)
  f.portal(0, 3, FIM + 2.5, 0, { destino: 'hub', rotulo: 'FIM', neon: PALETA.rosa })

  assentarPisos()

  // ============ Casca: paredes, teto, fundo do abismo ============
  for (let z = 11; z > FIM; z -= 8) {
    const c = Math.min(8, z - FIM)
    for (const lado of [-1, 1]) colocar(f, paredeArcade, { comprimento: c, altura: TETO, base: FUNDO }, { x: lado * METADE, z: z - c / 2, rotY: -lado * Math.PI / 2 })
    colocar(f, tetoArcade, { largura: LARGURA + 1, comprimento: c }, { y: TETO, z: z - c / 2 })
  }
  colocar(f, paredeArcade, { comprimento: LARGURA + 1, altura: TETO, base: FUNDO }, { z: 11, rotY: Math.PI })
  colocar(f, paredeArcade, { comprimento: LARGURA + 1, altura: TETO, base: FUNDO }, { z: FIM })
  colocar(f, fundoAbismo, { largura: LARGURA, comprimento: 11 - FIM }, { y: FUNDO + 0.05, z: (11 + FIM) / 2 })

  luzes(f, neons)
  mesclarEstaticos(f.cena)
  return { inicio: new THREE.Vector3(0, 1.5, 6) }
}

// Luz que acompanha o jogador: 2 pontos de neon (os letreiros mais perto) e 1 foco de
// lanterna (o guarda mais perto). Quantidade fixa: mudar o número de luzes recompila shaders.
function luzes(f, neons) {
  const pool = [0, 1].map(() => {
    const luz = new THREE.PointLight(0xffffff, 0, 11, 2)
    f.cena.add(luz)
    return luz
  })
  const lanterna = new THREE.SpotLight(0xfff2c8, 0, 30, 0.32, 0.5, 1.2)
  f.cena.add(lanterna, lanterna.target)
  f.seguirJogador = (p) => {
    const perto = neons.map((l) => ({ l, d: Math.hypot(l.posicao.x - p.x, l.posicao.z - p.z) })).sort((a, b) => a.d - b.d)
    pool.forEach((luz, i) => {
      const alvo = perto[i]
      if (!alvo) return void (luz.intensity = 0)
      luz.position.copy(alvo.l.posicao)
      luz.color.copy(alvo.l.cor)
      luz.intensity = 14 * THREE.MathUtils.clamp(1 - (alvo.d - 6) / 8, 0, 1)
    })
    const foco = (f.focosGuarda ?? []).map((g) => ({ g, d: Math.abs(g.alvo.z - p.z) })).sort((a, b) => a.d - b.d)[0]
    if (!foco) return
    lanterna.position.copy(foco.g.origem)
    lanterna.target.position.copy(foco.g.alvo)
    lanterna.color.setHex(foco.g.alerta ? 0xff3030 : 0xfff2c8)
    lanterna.intensity = 60 * THREE.MathUtils.clamp(1 - (foco.d - 12) / 10, 0, 1)
  }
}
