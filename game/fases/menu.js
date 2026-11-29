import * as THREE from 'three'
import { texturaCeu } from './texturasNeon'
import { texturaHub, GRAFITES } from './recursosHub'
import { colocar, kitDaFase, registrar } from '../componentes/colocar'
import { portalChao } from '../componentes/portais'
import { predioBeco, escadaIncendioGrade, letreiroNeon, portaAcoEnrolar, entradaEscada, canoReto, portaoAco, arandelaBraco, grafite } from '../componentes/fachada'
import { tampaBueiro, lataSpray, respingo, setaGrafite, cacamba, sacoLixo, hidrante, caixote } from '../componentes/rua'
import { torreCidade, fioEletrico } from '../componentes/cidade'
import { chaoBeco, logoParede, sombraContato, paredeTijolo, luzNeon, grafitePalavra } from '../componentes/beco'
import { nevoaBaixa, brilhoCeu } from '../componentes/ambiente'

// Cenário da tela inicial: o beco da capa (Figma "Cenário — Rua") em 3D.
// Câmera em +z olhando pro fundo do beco (-z). O Ratel fica à direita e, do lado dele,
// um buraco no chão com brilho neon: ao clicar em Jogar ele pula ali dentro.
// O chão tem colisão (com um vão quadrado no buraco): se o pulo ficar curto ele pousa na
// borda e o roteiro do pulo leva ele pra dentro. Também é o que faz a sombra dele aparecer.
// As peças vêm de game/componentes; aqui fica a composição (onde cada uma vai).

export const BURACO = new THREE.Vector3(-0.5, 0, -0.9) // centro do buraco, no nível do chão
export const RAIO_BURACO = 1.15 // raio do hexágono (até a ponta)
export const INICIO_MENU = new THREE.Vector3(1.3, 0.92, 0) // centro da cápsula, pés no chão

const LARGURA = 7.6 // entre as paredes (estreito: beco fechado)
const FIM_DO_BECO = -15 // portão de aço fecha o beco aqui
const COMPRIMENTO = 46 // até onde o beco vai (-z)
const NEBLINA = 0x2e2b55
const CORES_GRAFITE = ['#f72585', '#4cc9f0', '#b5e48c', '#ff9a3c', '#b56bff', '#f4f4f4']

// Logo pintado na parede da esquerda (como grafite). Ajuste aqui posição e tamanho.
export const LOGO_PAREDE = {
  url: '/menu/logo.webp',
  x: -LARGURA / 2, // parede da esquerda
  centroZ: 0.7, // ao longo do beco (menor = mais pro fundo; maior = mais perto do botão)
  centroY: 1.7,
  largura: 3.1,
  proporcao: 1 // altura / largura da imagem
}

// Céu, neblina e luz da noite. Devolve a cor/força da "lua".
export function ambienteMenu(cena) {
  cena.background = texturaCeu()
  cena.fog = new THREE.Fog(NEBLINA, 10, 34)
  cena.add(new THREE.HemisphereLight(0x9a98e8, 0x2a2030, 1.8))
  // contorno rosa e azul no personagem, como na key art
  const rosa = new THREE.DirectionalLight(0xf72585, 2.6)
  rosa.position.set(-4, 1.5, -3)
  const azul = new THREE.DirectionalLight(0x4cc9f0, 2.2)
  azul.position.set(4, 2.5, -2.5)
  cena.add(rosa, azul)
  return { corSol: 0xc0c8ff, intensidadeSol: 1.6 }
}

export function montarMenu(f) {
  const { cena } = f
  const rand = f.rand
  const k = kitDaFase(f)
  const proporcaoGrafite = (nome) => {
    const img = k.grafite(nome)?.map.image
    return img?.width ? img.width / img.height : 2
  }
  // Grafites do hub, menos RATEL e SMITH (o logo grande já está na parede)
  const grafites = GRAFITES.filter((nome) => nome !== 'grafiteRatel' && nome !== 'grafiteSmith' && k.grafite(nome))
  let proximoGrafite = 0
  const proximo = () => grafites[proximoGrafite++ % grafites.length]

  // --- Chão do beco com o furo hexagonal do portal (e a colisão em volta do vão)
  colocar(f, chaoBeco, { largura: LARGURA, de: 8, ate: -COMPRIMENTO, buraco: [BURACO.x, BURACO.z], raioBuraco: RAIO_BURACO })

  // --- O portal no chão e a tampa de bueiro arrancada do lado
  const portal = colocar(f, portalChao, { raio: RAIO_BURACO }, { x: BURACO.x, z: BURACO.z })
  colocar(f, tampaBueiro, {}, { x: BURACO.x - 1.75, z: BURACO.z + 0.4, rotY: 0.4 })

  // --- Prédios dos dois lados do beco
  const topos = { esquerda: [], direita: [] }
  const letreiros = [
    ['RATEL', 0xf72585, true, 1],
    ['BAR', 0x4cc9f0, false, -1],
    ['SMITH', 0xffd23f, true, 1],
    ['24H', 0xff8a2b, true, -1],
    ['OPEN', 0x4cc9f0, false, 1],
    ['HOTEL', 0x37ff9b, true, -1],
    ['NOODLES', 0xf72585, false, 1]
  ]
  let luzesNeon = 0 // o menu limita a 4 luzes de letreiro
  // Fachadas desencontradas: uns prédios avançam pro beco, outros recuam.
  // Guardamos onde fica cada parede pra encostar caçamba, lixo e hidrante nela.
  const fachadas = []
  const paredeEm = (lado, z) => {
    const fachada = fachadas.find((p) => p.lado === lado && z <= p.de && z > p.ate)
    return lado * (LARGURA / 2 - (fachada ? fachada.avanco : 0))
  }
  const temPortaAco = !!texturaHub('portaAco')
  let temEntrada = false
  for (const lado of [-1, 1]) {
    let z = 7
    let i = 0
    while (z > FIM_DO_BECO - 3) {
      const fundo = 4 + rand() * 3
      const alto = 8 + rand() * 10
      const largura = 3
      const centroZ = z - fundo / 2
      // Parede onde o logo está pintado: sem janela baixa, placa, grafite ou cano por cima
      const meiaLogo = LOGO_PAREDE.largura / 2 + 0.6
      const naAreaDoLogo = lado < 0 && z > LOGO_PAREDE.centroZ - meiaLogo && z - fundo < LOGO_PAREDE.centroZ + meiaLogo
      const comEscada = lado > 0 && i === 1
      // alterna: um avança bastante, o vizinho fica quase no alinhamento
      const avanco = naAreaDoLogo || comEscada ? 0 : i % 2 === (lado > 0 ? 0 : 1) ? 1.3 + rand() * 0.5 : rand() * 0.2
      fachadas.push({ lado, de: z, ate: z - fundo, avanco })
      ;(lado < 0 ? topos.esquerda : topos.direita).push(new THREE.Vector3(lado * (LARGURA / 2 - avanco + 0.1), alto - 0.4, centroZ + (rand() - 0.5) * 2))

      // a fachada (z = 0 do componente) fica na linha da rua, de frente pro meio do beco
      const predio = k.usar(
        predioBeco,
        {
          fundo,
          alto,
          largura,
          tijolo: i + (lado > 0 ? 1 : 0),
          pilastras: !naAreaDoLogo,
          rodape: !naAreaDoLogo,
          semJanelaAte: naAreaDoLogo ? LOGO_PAREDE.centroY + LOGO_PAREDE.largura * 0.55 : 0
        },
        cena,
        { x: lado * (LARGURA / 2 - avanco), z: centroZ, rotY: lado < 0 ? Math.PI / 2 : -Math.PI / 2 }
      )
      const naFachada = (componente, opcoes, pos) => k.usar(componente, opcoes, predio, pos)

      // Primeiro prédio da direita (atrás do Ratel): escada de incêndio, como na capa
      const pertoDaCamera = centroZ > -6
      if (naAreaDoLogo) {
        // só o logo
      } else if (comEscada) naFachada(escadaIncendioGrade, { largura: fundo * 0.8, topo: alto })
      else if (letreiros.length && letreiros[0][3] === lado && !pertoDaCamera) {
        const [texto, cor, vertical] = letreiros.shift()
        const y = 3.4 + rand() * 2.5
        naFachada(letreiroNeon, { texto, cor, vertical, pisca: texto === 'OPEN' || texto === '24H' }, { y })
        naFachada(luzNeon, { cor, altura: y, luz: luzesNeon < 4 })
        if (luzesNeon < 4) luzesNeon++
      } else if (avanco > 0.6 && temPortaAco) {
        // Prédio que avança: porta de aço de enrolar no térreo
        naFachada(portaAcoEnrolar)
        if (grafites.length && rand() < 0.6) {
          const nome = proximo()
          naFachada(grafite, { nome, altura: 1.1, larguraMax: 99 }, { y: 1.25, z: 0.105 })
        }
      } else if (!temEntrada && centroZ < -3 && centroZ > -11) {
        temEntrada = true
        naFachada(entradaEscada)
      } else if (rand() < 0.7) {
        // grafite do hub (proporção da imagem), ou o procedural se não carregou
        if (grafites.length) {
          const nome = proximo()
          const h = Math.min(1.8, 2.7 / proporcaoGrafite(nome))
          naFachada(grafite, { nome, altura: h, larguraMax: 99 }, { x: (rand() - 0.5) * 0.6, y: 1.1 + h / 2 + rand() * 0.6, z: 0.005 })
        } else {
          naFachada(grafitePalavra, { largura: 3.6, altura: 1.8, cores: CORES_GRAFITE }, { x: (rand() - 0.5) * 0.6, y: 2 + rand() * 0.6 })
        }
      }

      // cano descendo a parede
      if (!naAreaDoLogo && rand() < 0.45) naFachada(canoReto, { altura: alto }, { x: (rand() < 0.5 ? -1 : 1) * (fundo / 2 - 0.5) })

      registrar(f, predio)
      z -= fundo
      i++
    }
  }

  // --- Sombra de contato na base das paredes (frente de cada prédio e as laterais que avançam)
  fachadas.sort((a, b) => b.de - a.de)
  for (const fa of fachadas) {
    const face = fa.lado * (LARGURA / 2 - fa.avanco)
    const comprimento = fa.de - fa.ate
    colocar(f, sombraContato, { comprimento, largura: 0.9 }, { x: face, z: (fa.de + fa.ate) / 2, rotY: fa.lado > 0 ? -Math.PI / 2 : Math.PI / 2 })
    for (const [zLateral, sentido] of [[fa.de, 1], [fa.ate, -1]]) {
      const vizinho = fachadas.find((o) => o !== fa && o.lado === fa.lado && (sentido > 0 ? o.ate === fa.de : o.de === fa.ate))
      const diferenca = fa.avanco - (vizinho ? vizinho.avanco : 0)
      if (diferenca < 0.3) continue
      colocar(f, sombraContato, { comprimento: diferenca, largura: 0.8 }, { x: fa.lado * (LARGURA / 2 - fa.avanco + diferenca / 2), z: zLateral, rotY: sentido > 0 ? 0 : Math.PI })
    }
  }

  // --- Logo grafitado na parede da esquerda: tinta, iluminado pela cena + um pouco de brilho próprio
  colocar(
    f,
    logoParede,
    { url: LOGO_PAREDE.url, largura: LOGO_PAREDE.largura, aoCarregar: (proporcao) => (LOGO_PAREDE.proporcao = proporcao) },
    { x: LOGO_PAREDE.x, y: LOGO_PAREDE.centroY, z: LOGO_PAREDE.centroZ, rotY: Math.PI / 2 } // de frente pro beco (+x); o texto corre pro fundo
  )

  // Luminária de braço em cima do logo, apontando pra ele
  colocar(f, arandelaBraco, { alcance: LOGO_PAREDE.largura * 0.55 + 0.8 }, { x: -LARGURA / 2, y: LOGO_PAREDE.centroY + LOGO_PAREDE.largura * 0.55 + 0.4, z: LOGO_PAREDE.centroZ, rotY: Math.PI / 2 })

  // --- Fios atravessando o beco
  const n = Math.min(topos.esquerda.length, topos.direita.length)
  for (let i = 0; i < n; i++) {
    for (const salto of [0, 1]) {
      const a = topos.esquerda[i]
      const b = topos.direita[Math.min(n - 1, i + salto)]
      if (salto && rand() < 0.5) continue
      colocar(f, fioEletrico, { de: a.toArray(), ate: b.toArray(), queda: 0.5 + rand() * 0.6, lampadas: 0 })
    }
  }

  // --- Portão de aço fechando o fundo do beco (parede de tijolo em cima e grafite)
  colocar(f, portaoAco, { largura: LARGURA }, { z: FIM_DO_BECO })
  colocar(f, paredeTijolo, { largura: LARGURA + 2, altura: 14, espessura: 1, tijolo: 2 }, { z: FIM_DO_BECO - 0.2 })
  if (grafites.length) colocar(f, grafite, { nome: proximo(), altura: 1.6, largura: 3.2 }, { x: -0.6, y: 2.2, z: FIM_DO_BECO + 0.155 })

  // --- Latas de spray do Ratel e respingos de tinta embaixo do logo
  for (const [x, z, cor, deitada] of [
    [-LARGURA / 2 + 0.45, LOGO_PAREDE.centroZ + 1.4, 0xb5e48c, false],
    [-LARGURA / 2 + 0.7, LOGO_PAREDE.centroZ + 1.0, 0xf72585, false],
    [-LARGURA / 2 + 0.9, LOGO_PAREDE.centroZ + 1.7, 0x4cc9f0, true]
  ]) {
    colocar(f, lataSpray, { cor, deitada }, { x, z, rotY: z * 3 })
  }
  for (const [x, z, cor, tamanho] of [
    [-LARGURA / 2 + 0.9, LOGO_PAREDE.centroZ + 1.2, '#b5e48c', 1.3],
    [-LARGURA / 2 + 1.5, LOGO_PAREDE.centroZ + 0.2, '#f72585', 1.1],
    [-LARGURA / 2 + 0.6, LOGO_PAREDE.centroZ - 1.2, '#4cc9f0', 0.9],
    [BURACO.x + 1.9, BURACO.z - 1.6, '#f72585', 0.8]
  ]) {
    colocar(f, respingo, { cor, tamanho }, { x, z })
  }

  // Seta grafitada no chão apontando pro portal
  const deSeta = new THREE.Vector3(BURACO.x - 1.2, 0, BURACO.z + 2.6)
  colocar(f, setaGrafite, {}, { x: deSeta.x, z: deSeta.z, rotY: Math.atan2(-(BURACO.z - deSeta.z), BURACO.x - deSeta.x) })

  // --- Caçamba grafitada, sacos de lixo, hidrante e caixotes encostados nas paredes
  colocar(f, cacamba, { grafite: grafites.length ? proximo() : null }, { x: paredeEm(1, -3.4) - 0.75, z: -3.4, rotY: -Math.PI / 2 })
  for (const [dx, z, s] of [[0.5, -1.9, 0.34], [1.05, -1.6, 0.28], [0.45, -5, 0.3]]) colocar(f, sacoLixo, { tamanho: s }, { x: paredeEm(1, z) - dx, z })
  colocar(f, hidrante, {}, { x: paredeEm(1, 2.4) - 0.4, z: 2.4 })
  for (const [lado, z] of [[-1, -9], [1, -11]]) {
    const tamanho = 0.6 + rand() * 0.2
    colocar(f, caixote, { tamanho }, { x: paredeEm(lado, z) - lado * 0.6, z, rotY: rand() * Math.PI })
  }

  // --- Cidade no fim do beco
  for (let i = 0; i < 9; i++) {
    const largura = 5 + rand() * 6
    const altura = 20 + rand() * 30
    const x = (i - 4) * 7 + (rand() - 0.5) * 3
    const z = -COMPRIMENTO - 6 - rand() * 18
    colocar(f, torreCidade, { largura, altura, luzTopo: rand() < 0.6 }, { x, z })
  }
  for (const [cor, x] of [[0xf72585, -18], [0x4cc9f0, 14]]) {
    colocar(f, brilhoCeu, { cor, opacidade: 0.18, largura: 60, altura: 30 }, { x, y: 16, z: -COMPRIMENTO - 20 })
  }
  colocar(
    f,
    nevoaBaixa,
    { quantidade: 8, cor: 0x6c6aa8, modo: 'deriva', opacidade: 0.07, largura: 10, altura: 3, yMin: 0.8, yMax: 1.6, espacamento: 4.5, larguraFaixa: LARGURA },
    { z: -4 }
  )

  return {
    inicio: INICIO_MENU.clone(),
    anguloCamera: 0,
    // Botão Jogar em foco: o buraco "acorda" (mais luz, anel mais forte, mais vapor)
    destacarBuraco: (ligado) => portal.userData.api.destacar(ligado),
    abrirPorta: () => portal.userData.api.abrir()
  }
}
