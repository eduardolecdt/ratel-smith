import * as THREE from 'three'
import { FUNDO } from '../Fase'
import { colocar, kitDaFase, mesclarEstaticos } from '../componentes/colocar'
import { PALETA } from '../componentes/kit'
import { pisoArcade, fundoAbismo, caixaArcade, moeda, checkpointArcade, materialLasca } from '../componentes/arcade'
import { chaoBeco, paredeTijolo, grafitePalavra } from '../componentes/beco'
import { chaoPatio, nevoaBaixa, brilhoCeu } from '../componentes/ambiente'
import { predioBeco, letreiroNeon, placaBandeira, escadaIncendioGrade } from '../componentes/fachada'
import { cacamba, pontoDeLixo, pilhaCaixotes, hidrante, lataLixo, sacoLixo, caixote, bueiro, manchaOleo } from '../componentes/rua'
import { torreCidade, fioEletrico, posteRua, sacada, carro, pilarParcour, portaoSeguranca, crateraRua, contornoCratera, tunelAvenida } from '../componentes/cidade'
import { portalChao } from '../componentes/portais'
import { texturaCeu } from './texturasNeon'
import { transito, policial, seguranca } from './perigos'
import { tracarRota, direcao, direita, folgaDaRota } from './rota'

// Fase 1 (Fliperama): a corrida pela cidade até o fliperama.
// A rua serpenteia como no Crash: curvas pros dois lados, degraus, vãos pra pular, passarela
// estreita, parcour em pilares soltos no abismo, plataforma que vai e vem, buracos no asfalto,
// uma avenida com trânsito, policiais de lanterna na ronda, o portão do segurança (Jacaré Bocão),
// caixas e moedas (algumas lá no alto, subindo pelas sacadas dos prédios) e um bueiro que leva
// pro esgoto visto de lado (trecho 2D) e devolve na rua. Nada de rua sem saída: todo desvio
// leva a algum lugar.
// A cidade (prédios, muros, enfeites) sai da semente fixa da fase: é sempre a mesma.
// Buracos, policiais e o ritmo do trânsito são sorteados a cada vez que a fase monta.
// Este arquivo só DISTRIBUI componentes; o traçado sai de fases/rota.js e as regras de perigos.js.

const LARGURA = 7
const CORES_NEON = [PALETA.rosa, PALETA.azul, PALETA.lima, 0xffd23f, 0xa64dff, 0xff8a2b]
const LETREIROS = ['ARCADE', 'OPEN', '24H', 'HOTEL', 'NOODLES', 'BAR', 'GAME', 'PLAYER 1', 'HI-SCORE', 'CLUB', 'INSERT COIN', 'GARAGE']
const CORES_CARRO = [0x2d6cdf, 0xb3262e, 0xe8e8ee, 0x1f1f26, 0x3c8a4a, 0x8a8f9c, 0xd9792b]
const BURACOS = 3 // quantos trechos sorteados viram buraco a cada entrada
const POLICIAIS = 4
const ALTURA_MURO = 9 // acima da rua: prédio nenhum fica mais baixo que isso (senão o muro aparece por cima)
const FORCA_POSTE = 55 // candela da lâmpada do poste (SpotLight do pool)
const TUNEL = 18 // profundidade do túnel da avenida

// O caminho, em ordem. Curva positiva = esquerda. Veja os comandos em rota.js.
// { sorteio: true }: trecho que pode virar buraco (sorteado a cada entrada).
export const ROTA = [
  ['reta', 16],
  ['curva', 40, 16],
  ['reta', 8, { sorteio: true }],
  ['degraus', 4, 0.3, 1.4],
  ['reta', 6],
  ['curva', -75, 12],
  ['reta', 10, { sorteio: true }],
  ['vao', 2.2],
  ['reta', 9, { largura: 5 }],
  ['praca', 7, 70],
  ['reta', 5],
  // parcour 1 (aquecimento): três pilares largos, cada um pra um lado
  ['parcour', [[2, -1, 1.6], [2.1, 0.9, 1.5], [2.1, -0.3, 1.5]], 2],
  ['reta', 6],
  ['avenida', 11, 46], // 4 faixas de carro: os carros saem de um túnel e entram no outro
  ['reta', 8, { sorteio: true }],
  ['curva', -35, 20],
  ['degraus', 5, -0.3, 1.4],
  ['reta', 12],
  // rua lateral que sobe uma escadinha e acaba num bueiro: cai nele e vai pro esgoto (2D)
  ['ramal', 90, [['reta', 9, { largura: 5 }], ['degraus', 3, 0.3, 1.4, { largura: 5 }], ['buraco', 5, { largura: 5, raio: 1.15, portal: true }], ['reta', 3, { largura: 5 }]], { largura: 5, fim: 'parede' }],
  ['reta', 3],
  ['curva', -80, 11],
  ['reta', 6, { largura: 3 }], // passarela estreita entre os prédios, com vãos
  ['vao', 2],
  ['reta', 5, { largura: 3 }],
  ['vao', 2],
  ['reta', 10, { sorteio: true }],
  ['curva', 50, 14],
  ['degraus', 8, 0.3, 1.3],
  ['reta', 7],
  // parcour 2 (pra valer): ziguezague, um pilar estreito e um mais alto no meio
  ['parcour', [[2.1, -1.1, 1.3], [2.2, 0.9, 1.2], [2.1, -0.5, 1.1, 0.9], [2.3, 1, 1.2, 0.3], [2.2, -0.3, 1.4]], 2.2],
  ['reta', 7, { sorteio: true }],
  ['curva', 55, 18],
  ['reta', 9],
  ['portao', 6], // muro com a porta do Jacaré Bocão: espera ele virar de costas pra passar
  ['reta', 10, { sorteio: true }],
  ['praca', 8, -90],
  ['reta', 5],
  ['movel', 7.5, { velocidade: 1.15 }], // plataforma que vai e vem por cima do vão
  ['reta', 4],
  ['parcour', [[2.2, 1.1, 1.2], [2.3, -1, 1.2, 0.4], [2.2, 0.2, 1.3]], 2.2],
  ['reta', 10, { sorteio: true }],
  ['curva', -40, 12],
  ['reta', 12, { sorteio: true }],
  ['praca', 7, 0, { saida: false }] // largo do fliperama: fim da fase
]

// A cada entrada, alguns trechos marcados viram buraco: de lado (passa pelo outro) ou no meio
function sortearBuracos(rota) {
  const candidatos = rota.map((c, i) => (c[0] === 'reta' && c[2]?.sorteio ? i : -1)).filter((i) => i >= 0)
  const escolhidos = new Set()
  while (escolhidos.size < Math.min(BURACOS, candidatos.length)) escolhidos.add(candidatos[Math.floor(Math.random() * candidatos.length)])
  return rota.map((c, i) => {
    if (!escolhidos.has(i)) return c
    const raio = 1.5 + Math.random() * 0.4
    const lado = Math.random() < 0.25 ? 0 : Math.random() < 0.5 ? -1 : 1
    const lateral = lado * Math.min(1.5, LARGURA / 2 - 0.35 - raio) * (0.75 + Math.random() * 0.25)
    return ['buraco', c[1], { lateral, raio }]
  })
}

export function ambienteFase1(cena) {
  cena.background = texturaCeu()
  cena.fog = new THREE.Fog(0x1c1838, 20, 78)
  cena.add(new THREE.HemisphereLight(0xa4a2f0, 0x2a2030, 2.2))
  return {
    corSol: 0xa8b6ff,
    intensidadeSol: 1.15,
    render: { toneMapping: THREE.ACESFilmicToneMapping, exposicao: 1.3, bloom: { strength: 0.5, radius: 0.45, threshold: 0.78 } }
  }
}

export function montarFase1(f) {
  const k = kitDaFase(f)
  const sorteio = (lista) => lista[Math.floor(f.rand() * lista.length)]

  f.visual = {
    caixa: (tipo) => k.usar(caixaArcade, { tipo }),
    moeda: () => k.usar(moeda),
    checkpoint: () => k.usar(checkpointArcade),
    plataforma: (sx, sy, sz) => {
      const g = k.usar(pisoArcade, { largura: sx, comprimento: sz, topo: sy / 2, base: -sy / 2, cor: PALETA.lima, frisoFrente: false, frisoTras: false })
      g.userData.dinamico = true // a física dela é da Fase (cinemática), não do componente
      return g
    },
    materialFragmento: materialLasca(k)
  }

  const rota = tracarRota(sortearBuracos(ROTA), { largura: LARGURA, inicio: [0, 8] })
  const principal = rota.amostras.filter((s) => !s.ramal && !s.avenida && s.chao !== false)

  // Ponto (lx = lado, lz = frente) no sistema de um bloco → mundo
  const noBloco = (b, lx, lz) => [b.x + Math.cos(b.a) * lx + Math.sin(b.a) * lz, b.z - Math.sin(b.a) * lx + Math.cos(b.a) * lz]
  const furos = rota.blocos.filter((b) => b.buraco).map((b) => {
    const [x, z] = noBloco(b, b.buraco.lateral, 0)
    return { x, z, raio: b.buraco.raio, topo: b.topo, portal: b.buraco.portal }
  })
  const noFuro = (x, z, folga = 0.9) => furos.some((h) => Math.hypot(x - h.x, z - h.z) < h.raio + folga)

  // ======================= CHÃO =======================
  // Bloco: piso até o fundo + asfalto molhado em cima. Sem friso neon (o chão não brilha).
  let camada = 0
  const asfalto = (b, opcoes = {}) => {
    const meio = b.comprimento / 2
    // alterna a altura de leve: onde os blocos se sobrepõem (curvas) o asfalto não pisca
    const y = b.topo + 0.01 + (camada++ % 2) * 0.006
    colocar(f, chaoBeco, { largura: b.largura, de: meio, ate: -meio, buraco: [0, 0], raioBuraco: 0.002, ...opcoes }, { x: b.x, y, z: b.z, rotY: b.a })
  }
  const piso = (b, lx, lz, largura, comprimento) => {
    if (largura < 0.05 || comprimento < 0.05) return
    const [x, z] = noBloco(b, lx, lz)
    colocar(f, pisoArcade, { largura, comprimento, topo: b.topo, base: FUNDO, bordasLaterais: false, frisoFrente: false, frisoTras: false }, { x, z, rotY: b.a })
  }

  // Buraco: o piso vira uma moldura em volta de um poço até o fundo. Buraco de rua vira cratera
  // (borda irregular, asfalto quebrado, terra descendo até o escuro) com entulho em volta;
  // o do portal ganha o bueiro-portal que leva pro esgoto.
  const buracoNaRua = (b) => {
    const { lateral: lx, raio: r, portal } = b.buraco
    const W = b.largura
    const L = b.comprimento
    piso(b, 0, -(L / 2 + r) / 2, W, L / 2 - r)
    piso(b, 0, (L / 2 + r) / 2, W, L / 2 - r)
    piso(b, (-W / 2 + lx - r) / 2, 0, lx - r + W / 2, 2 * r)
    piso(b, (lx + r + W / 2) / 2, 0, W / 2 - lx - r, 2 * r)
    const [hx, hz] = noBloco(b, lx, 0)
    if (portal) {
      asfalto(b, { buraco: [lx, 0], raioBuraco: r })
      colocar(f, portalChao, { raio: r, luz: false }, { x: hx, y: b.topo + 0.02, z: hz, rotY: b.a })
      return
    }
    const contorno = contornoCratera(r * 0.98)
    asfalto(b, { buraco: [lx, 0], raioBuraco: r, contorno })
    colocar(f, crateraRua, { raio: r, contorno }, { x: hx, y: b.topo + 0.012, z: hz, rotY: b.a })
    // entulho (sorteado: o buraco muda de lugar a cada entrada, a cidade não)
    const ladoLivre = lx > 0 ? -1 : 1
    const solto = (comp, opcoes, px, pz) => {
      const [x, z] = noBloco(b, px, pz)
      colocar(f, comp, opcoes, { x, y: b.topo + 0.02, z, rotY: Math.random() * 6 })
    }
    // entulho fora das rachaduras: saco de lixo e um caixote largados, poça de óleo mais longe
    solto(manchaOleo, { largura: 2.2, profundidade: 1.6 }, lx, r * 2 + 1)
    solto(sacoLixo, {}, lx + ladoLivre * (r * 0.4), r + 0.5)
    solto(caixote, { tamanho: 0.6 }, lx + ladoLivre * 0.5, -r - 1.2)
  }

  for (const b of rota.blocos) {
    if (b.cruzamento) continue // o chão é a avenida
    if (b.buraco) buracoNaRua(b)
    else {
      piso(b, 0, 0, b.largura, b.comprimento)
      asfalto(b)
    }
  }
  for (const p of rota.pracas) colocar(f, chaoPatio, { raio: p.raio, profundidade: p.topo - FUNDO }, { x: p.x, y: p.topo + 0.022, z: p.z })

  // ======================= AVENIDA =======================
  // 4 faixas (2 pra cada lado), carros de verdade, rápidos e em brechas sorteadas.
  for (const av of rota.avenidas) {
    const b = { x: av.x, z: av.z, a: av.a, comprimento: av.comprimento, largura: av.largura, topo: av.topo }
    piso(b, 0, 0, av.largura, av.comprimento)
    asfalto(b)
    const faixa = av.largura / 4
    let n = 0
    transito(f, {
      x: av.x,
      z: av.z,
      a: av.a,
      comprimento: av.comprimento + 2 * (TUNEL - 4), // dá a volta lá no fundo do túnel, no escuro
      chao: av.topo,
      faixas: [
        { lateral: -faixa * 1.5, sentido: 1, velocidade: 12 + Math.random() * 3, quantos: 3 },
        { lateral: -faixa * 0.5, sentido: 1, velocidade: 14 + Math.random() * 3, quantos: 2 },
        { lateral: faixa * 0.5, sentido: -1, velocidade: 13 + Math.random() * 3, quantos: 2 },
        { lateral: faixa * 1.5, sentido: -1, velocidade: 11 + Math.random() * 3, quantos: 3 }
      ],
      criar: () => {
        const qual = n++
        const opcoes = qual === 3 ? { cor: 0xe8e8ee, giroflex: true } : qual === 6 ? { cor: 0xf2c230, taxi: true } : { cor: CORES_CARRO[Math.floor(Math.random() * CORES_CARRO.length)] }
        return colocar(f, carro, opcoes, { x: av.x, y: av.topo, z: av.z })
      }
    })
  }

  // ======================= PRÉDIOS =======================
  const neons = []
  const postes = [] // posição da lâmpada de cada poste (pro pool de luzes)
  const topos = { [-1]: [], [1]: [] } // pontas de fio no alto das fachadas, por lado
  const fachadas = [] // [x1, z1, x2, z2] de cada fachada (pra achar fresta entre prédios)
  const escalaveis = [] // prédios largos em reta, bons pra subir pelas sacadas
  let letreiro = 0

  // Tenta pôr um prédio com a fachada no ponto (px, pz) olhando pra direção (vx, vz).
  // Recua até não invadir nenhuma rua da rota; se não couber, desiste.
  const predio = (px, pz, vx, vz, fundo, topoRua, enfeitar) => {
    const largura = 5 + f.rand() * 4 // profundidade do prédio
    const tx = -vz
    const tz = vx
    for (let recuo = 0; recuo <= 2; recuo += 0.4) {
      const fx = px - vx * recuo
      const fz = pz - vz * recuo
      const pontos = []
      for (const s of [-0.5, -0.25, 0, 0.25, 0.5]) {
        for (const d of [0, 0.5, 1]) pontos.push([fx + tx * fundo * s - vx * largura * d, fz + tz * fundo * s - vz * largura * d])
      }
      if (pontos.some(([x, z]) => folgaDaRota(rota, x, z) < -0.02)) continue
      const alto = topoRua - FUNDO + ALTURA_MURO + 0.5 + f.rand() * 10
      const g = colocar(
        f,
        predioBeco,
        { fundo, alto, largura, tijolo: Math.floor(f.rand() * 3), chanceJanela: 0.55 },
        { x: fx, y: FUNDO, z: fz, rotY: Math.atan2(vx, vz) }
      )
      g.userData.mapa = { fundo, rua: topoRua - FUNDO, alto, recuo }
      fachadas.push([fx + (tx * fundo) / 2, fz + (tz * fundo) / 2, fx - (tx * fundo) / 2, fz - (tz * fundo) / 2])
      if (enfeitar) enfeitar(g, fundo, topoRua - FUNDO, alto)
      return g
    }
    return null
  }

  // Fachada que dá pra rua: placa, letreiro, escada de incêndio e o lixo encostado na parede
  const enfeitarFachada = (lado) => (g, fundo, rua, alto) => {
    const naFachada = (comp, opcoes, x, y, z = 0) => colocar(f, comp, opcoes, { pai: g, x, y, z })
    const sorte = f.rand()
    if (sorte < 0.3) {
      const cor = sorteio(CORES_NEON)
      const vertical = f.rand() < 0.4
      const placa = naFachada(letreiroNeon, { texto: LETREIROS[letreiro++ % LETREIROS.length], cor, vertical, pisca: f.rand() < 0.15 }, (f.rand() - 0.5) * (fundo - 2.6), rua + 3.6 + f.rand() * 2)
      neons.push({ posicao: placa.localToWorld(new THREE.Vector3(0, 0, 1.2)), cor: new THREE.Color(cor), forca: 14 })
    } else if (sorte < 0.45) {
      const cor = sorteio(CORES_NEON)
      const placa = naFachada(placaBandeira, { texto: sorteio(['BAR', 'HOTEL', 'CLUB', 'OPEN']), cor }, fundo / 2 - 0.4, rua + 4.2)
      neons.push({ posicao: placa.localToWorld(new THREE.Vector3(0, 0, 1)), cor: new THREE.Color(cor), forca: 14 })
    } else if (sorte < 0.55 && alto - rua > 9) {
      naFachada(escadaIncendioGrade, { largura: Math.min(4, fundo * 0.75), topo: alto - rua, escadaDeMao: false }, 0, rua)
    }
    const chao = f.rand()
    if (chao < 0.18 && fundo > 4.5) naFachada(cacamba, { grafite: f.rand() < 0.5 ? 'grafiteTags' : null }, (f.rand() - 0.5) * (fundo - 3), rua, 0.05)
    else if (chao < 0.36) naFachada(pontoDeLixo, {}, (f.rand() - 0.5) * (fundo - 1.5), rua, 0.4)
    else if (chao < 0.5) naFachada(pilhaCaixotes, {}, (f.rand() - 0.5) * (fundo - 1.5), rua, 0.5)
    else if (chao < 0.6) naFachada(hidrante, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.5)
    else if (chao < 0.7) naFachada(lataLixo, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.35)
    topos[lado].push(g.localToWorld(new THREE.Vector3((f.rand() - 0.5) * fundo * 0.6, rua + 5.6 + f.rand() * 1.5, 0.05)))
  }

  const ladoPermitido = (s, lado) => s.predios === 'ambos' || s.predios === (lado < 0 ? 'esq' : 'dir')
  const beira = (s, lado) => {
    const [rx, rz] = direita(s.a)
    const d = lado * (s.largura / 2 + 0.02)
    return [s.x + rx * d, s.z + rz * d, -rx * lado, -rz * lado]
  }
  for (const lado of [-1, 1]) {
    let proximo = 0
    rota.amostras.forEach((s, i) => {
      if (i < proximo || !ladoPermitido(s, lado)) return
      const fundo = 4 + f.rand() * 3
      const [px, pz, vx, vz] = beira(s, lado)
      const g = predio(px, pz, vx, vz, fundo, s.topo, enfeitarFachada(lado))
      if (g && fundo > 5.4 && !s.ramal && !s.avenida && s.chao !== false && s.largura === LARGURA && g.userData.mapa.recuo === 0) escalaveis.push({ g, s })
      proximo = i + (g ? Math.round(fundo) : 2)
    })
  }
  // Segunda passada: fecha as frestas que sobraram (lado de fora das curvas), com prédios estreitos
  const distSegmento = (px, pz, [x1, z1, x2, z2]) => {
    const dx = x2 - x1
    const dz = z2 - z1
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / (dx * dx + dz * dz)))
    return Math.hypot(px - x1 - dx * t, pz - z1 - dz * t)
  }
  for (const lado of [-1, 1]) {
    for (const s of rota.amostras) {
      if (!ladoPermitido(s, lado)) continue
      const [px, pz, vx, vz] = beira(s, lado)
      if (fachadas.some((seg) => distSegmento(px, pz, seg) < 1.1)) continue
      predio(px, pz, vx, vz, 3.2, s.topo, null)
    }
  }

  // Começo da rua fechado por um prédio de frente pro caminho (atrás de onde o Ratel nasce)
  predio(0, 8.02, 0, -1, LARGURA + 1, 0, enfeitarFachada(1))
  // Ruas sem saída: um prédio fechando a ponta
  for (const beco of rota.becos) {
    const [dx, dz] = direcao(beco.a)
    predio(beco.x + dx * 0.02, beco.z + dz * 0.02, -dx, -dz, beco.largura + 1.5, beco.topo, enfeitarFachada(1))
  }
  // Pontas da avenida: a pista entra num túnel de concreto dos dois lados (os carros somem lá dentro)
  for (const av of rota.avenidas) {
    const [ux, uz] = direcao(av.a)
    for (const ponta of [-1, 1]) {
      const d = av.comprimento / 2 - 0.05
      colocar(f, tunelAvenida, { largura: av.largura - 0.4, profundidade: TUNEL, larguraTotal: av.largura + 10, alturaTotal: ALTURA_MURO + 3 }, { x: av.x + ux * ponta * d, y: av.topo, z: av.z + uz * ponta * d, rotY: Math.atan2(-ux * ponta, -uz * ponta) })
    }
  }

  // Muro contínuo atrás das fachadas, dos dois lados de toda a rota (e em volta das praças):
  // onde sobra fresta entre dois prédios aparece tijolo, nunca o resto do mapa.
  const muro = (pontos, normal) => {
    for (let i = 0; i < pontos.length - 1; i++) {
      const [x1, z1, t1] = pontos[i]
      const [x2, z2, t2] = pontos[i + 1]
      const comprimento = Math.hypot(x2 - x1, z2 - z1)
      if (comprimento > 3) continue // pulou de trecho
      const mx = (x1 + x2) / 2
      const mz = (z1 + z2) / 2
      // não fecha boca de rua lateral, travessia da avenida nem entrada de praça
      if ([[x1, z1], [mx, mz], [x2, z2]].some(([x, z]) => folgaDaRota(rota, x, z) < 0.05)) continue
      const [nx, nz] = normal(i)
      colocar(f, paredeTijolo, { largura: comprimento + 0.45, altura: Math.max(t1, t2) - FUNDO + ALTURA_MURO, espessura: 1, tijolo: i % 3 }, { x: mx, y: FUNDO, z: mz, rotY: Math.atan2(nx, nz) })
    }
  }
  for (const lado of [-1, 1]) {
    const pontos = []
    const normais = []
    for (const s of rota.amostras) {
      const [rx, rz] = direita(s.a)
      const d = lado * (s.largura / 2 + 0.6)
      pontos.push([s.x + rx * d, s.z + rz * d, s.topo])
      normais.push([-rx * lado, -rz * lado])
    }
    muro(pontos, (i) => normais[i])
  }
  for (const p of rota.pracas) {
    const pontos = []
    const n = Math.ceil((2 * Math.PI * (p.raio + 0.6)) / 1.2)
    for (let i = 0; i <= n; i++) {
      const [vx, vz] = direcao((i / n) * Math.PI * 2)
      pontos.push([p.x + vx * (p.raio + 0.6), p.z + vz * (p.raio + 0.6), p.topo])
    }
    muro(pontos, (i) => {
      const [vx, vz] = direcao(((i + 0.5) / n) * Math.PI * 2)
      return [-vx, -vz]
    })
  }

  // Fios cruzando a rua de uma fachada à outra (os mais perto entre si), uns com lâmpadas
  topos[-1].forEach((a, n) => {
    if (n % 2) return
    const b = topos[1].reduce((m, p) => (p.distanceTo(a) < m.distanceTo(a) ? p : m), new THREE.Vector3(1e9, 0, 0))
    if (a.distanceTo(b) > LARGURA + 6) return
    if (folgaDaRota(rota, (a.x + b.x) / 2, (a.z + b.z) / 2) > 0) return // o fio tem que passar por cima da rua
    colocar(f, fioEletrico, { de: a.toArray(), ate: b.toArray(), lampadas: n % 4 === 0 ? 11 : 0 })
  })

  // --- Praças: prédios em volta (menos onde a rua entra e sai), bueiro no meio
  for (const p of rota.pracas) {
    for (let ang = 0; ang < Math.PI * 2; ang += 0.62) {
      const aberta = p.aberturas.some((ab) => Math.abs(Math.atan2(Math.sin(ang - ab), Math.cos(ang - ab))) < 0.75)
      if (aberta) continue
      const [vx, vz] = direcao(ang)
      // largo o bastante pra encostar no vizinho (sem fresta entre um e outro)
      predio(p.x + vx * (p.raio + 0.05), p.z + vz * (p.raio + 0.05), -vx, -vz, 2 * (p.raio + 0.05) * Math.sin(0.31) + 0.8, p.topo, null)
    }
    colocar(f, bueiro, {}, { x: p.x + 1.2, y: p.topo + 0.03, z: p.z - 0.8 })
    colocar(f, nevoaBaixa, { modo: 'orbita' }, { x: p.x, y: p.topo, z: p.z })
  }

  // ======================= POSTES =======================
  // Um a cada ~13 m, alternando o lado, na beira da calçada com o braço por cima da rua.
  const poste = (x, z, topo, rotY) => {
    const g = colocar(f, posteRua, {}, { x, y: topo, z, rotY })
    if (g.userData.luz) postes.push({ posicao: g.localToWorld(g.userData.luz.clone()), cor: new THREE.Color(0xffd9a0), forca: FORCA_POSTE })
  }
  let ladoPoste = 1
  for (let i = 4; i < principal.length; i += 13) {
    const s = principal[i]
    if (s.largura < LARGURA) continue
    const [rx, rz] = direita(s.a)
    const d = ladoPoste * (s.largura / 2 - 0.4)
    const x = s.x + rx * d
    const z = s.z + rz * d
    // nada de poste na boca de ramal (a calçada some ali), em cima de buraco ou fora do chão
    const bx = s.x + rx * ladoPoste * (s.largura / 2 + 1.2)
    const bz = s.z + rz * ladoPoste * (s.largura / 2 + 1.2)
    if (folgaDaRota(rota, bx, bz) < 0.3 || noFuro(x, z, 0.6)) continue
    poste(x, z, s.topo, Math.atan2(-rx * ladoPoste, -rz * ladoPoste))
    ladoPoste = -ladoPoste
  }
  for (const p of rota.pracas) {
    for (const ang of [0.9, 3, 5.1]) {
      const [vx, vz] = direcao(ang)
      const x = p.x + vx * (p.raio - 0.5)
      const z = p.z + vz * (p.raio - 0.5)
      if (p.aberturas.some((ab) => Math.abs(Math.atan2(Math.sin(ang - ab), Math.cos(ang - ab))) < 0.8)) continue
      poste(x, z, p.topo, Math.atan2(-vx, -vz))
    }
  }

  // --- Chão da rua: manchas de óleo e bueiros soltos (nada de neon no chão), fora dos buracos
  principal.forEach((s, i) => {
    if (s.largura < LARGURA || i % 23 !== 7) return
    const [rx, rz] = direita(s.a)
    const lado = f.rand() < 0.5 ? -1 : 1
    const comp = sorteio([manchaOleo, bueiro])
    const x = s.x + rx * lado * 1.6
    const z = s.z + rz * lado * 1.6
    const rotY = f.rand() * 6
    if (!noFuro(x, z, 0.5)) colocar(f, comp, {}, { x, y: s.topo + 0.03, z, rotY })
  })

  // ======================= CAIXAS E MOEDAS =======================
  // Ponto na rua: sample + lateral (direita +) + frente
  const naRua = (s, lateral = 0, frente = 0) => {
    const [rx, rz] = direita(s.a)
    const [fx, fz] = direcao(s.a)
    return [s.x + rx * lateral + fx * frente, s.z + rz * lateral + fz * frente]
  }
  // dentro da rua com folga da beira (a folga nunca passa de -0,5: é a metade de uma amostra de 1 m)
  const livre = (x, z) => !noFuro(x, z) && folgaDaRota(rota, x, z) < -0.45
  const moedas = (pontos) => pontos.forEach(([x, y, z]) => f.fruta(x, y, z))

  // Fileiras de moedas pelas retas (ziguezague leve), uma a cada ~22 m
  for (let i = 10; i < principal.length - 5; i += 22) {
    const s = principal[i]
    for (let j = 0; j < 5; j++) {
      const sj = principal[i + j]
      if (!sj || Math.hypot(sj.x - s.x, sj.z - s.z) > 6) break
      const [x, z] = naRua(sj, (j % 2 ? 1 : -1) * 0.9)
      if (!noFuro(x, z, 0.2)) f.fruta(x, sj.topo + 1, z)
    }
  }
  // Grupos de caixas pela rota, cada um de um jeito
  const padroes = [
    (s) => [-1.6, 0, 1.6].forEach((l) => { const [x, z] = naRua(s, l); if (livre(x, z)) f.caixa(x, s.topo, z) }),
    (s) => { const [x, z] = naRua(s, -1.5); if (livre(x, z)) f.pilha(x, s.topo, z, ['normal', 'normal']) },
    (s) => { const [x, z] = naRua(s, 1.5); if (livre(x, z)) f.pilha(x, s.topo, z, ['ferro', 'normal']) }, // sobe no ferro pra pegar a de cima
    (s) => {
      // caixa de pulo: quica e pega a coluna de moedas lá em cima
      const [x, z] = naRua(s, 1.2)
      if (!livre(x, z)) return
      f.caixa(x, s.topo, z, 'pulo')
      moedas([[x, s.topo + 3.2, z], [x, s.topo + 4.4, z], [x, s.topo + 5.6, z]])
    },
    (s) => { const [x, z] = naRua(s, -1.2); if (livre(x, z)) f.pilha(x, s.topo, z, ['normal', 'normal', 'normal']) }
  ]
  padroes.push(
    // fileira atravessada: normal, ferro no meio (não quebra), normal
    (s) => [[-1.7, 'normal'], [0, 'ferro'], [1.7, 'normal']].forEach(([l, tipo]) => { const [x, z] = naRua(s, l); if (livre(x, z)) f.caixa(x, s.topo, z, tipo) }),
    // escadinha: 1, 2 e 3 caixas (sobe quebrando de cima pra baixo)
    (s) => [1, 2, 3].forEach((n, i) => { const [x, z] = naRua(s, -1.4 + i * 1.1, i * 0.3); if (livre(x, z)) f.pilha(x, s.topo, z, Array(n).fill('normal')) }),
    // caixa de pulo pra alcançar uma de cima, sozinha num ferro
    (s) => {
      const [x, z] = naRua(s, -1.3)
      const [x2, z2] = naRua(s, 1.3)
      if (!livre(x, z) || !livre(x2, z2)) return
      f.caixa(x, s.topo, z, 'pulo')
      f.pilha(x2, s.topo, z2, ['ferro', 'ferro', 'normal'])
    }
  )
  let padrao = 0
  for (let i = 12; i < principal.length - 4; i += 10) {
    const s = principal[i]
    if (s.largura < LARGURA) continue
    if (rota.portoes.some((pt) => Math.hypot(s.x - pt.x, s.z - pt.z) < 7)) continue // o portão fica livre
    padroes[padrao++ % padroes.length](s)
  }

  // Passarela: uma caixa em cada pedaço estreito e moedas em arco por cima de cada vão
  const estreitos = principal.filter((s) => s.largura === 3)
  for (let i = 2; i < estreitos.length; i += 5) f.caixa(estreitos[i].x, estreitos[i].topo, estreitos[i].z)
  rota.amostras.forEach((s, i) => {
    if (s.chao !== false || s.ramal || s.largura !== 3) return
    const subida = rota.amostras[i - 1]?.chao === false ? 1.9 : 1.5
    f.fruta(s.x, s.topo + subida, s.z)
  })

  // Avenida: caixa no canteiro do meio (entre as faixas) e moedas ao longo dele — prêmio de quem arrisca
  for (const av of rota.avenidas) {
    const [ux, uz] = direcao(av.a)
    f.caixa(av.x + ux * 9, av.topo, av.z + uz * 9)
    f.caixa(av.x - ux * 9, av.topo, av.z - uz * 9)
    for (const d of [-14, -11, 11, 14]) f.fruta(av.x + ux * d, av.topo + 1, av.z + uz * d)
  }

  // Buracos: moedas em arco por cima (pular pegando)
  for (const h of furos) {
    if (h.portal) continue
    moedas([[h.x, h.topo + 1.6, h.z], [h.x, h.topo + 2.1, h.z]])
  }

  // Ruas sem saída: quem explora ganha caixas e moedas no fundo do beco
  for (const beco of rota.becos) {
    const ultimo = rota.amostras.filter((s) => s.ramal && s.chao !== false).reduce((m, s) => (Math.hypot(s.x - beco.x, s.z - beco.z) < Math.hypot(m.x - beco.x, m.z - beco.z) ? s : m))
    if (Math.hypot(ultimo.x - beco.x, ultimo.z - beco.z) > 2) continue // acaba num poço: o prêmio fica na beira
    const [x, z] = naRua(ultimo, 0, -1.4)
    if (!livre(x, z)) continue
    f.pilha(x, ultimo.topo, z, ['normal', 'normal'])
    const [x2, z2] = naRua(ultimo, -1.5, -1.4)
    const [x3, z3] = naRua(ultimo, 1.5, -1.4)
    if (livre(x2, z2)) f.caixa(x2, ultimo.topo, z2)
    if (livre(x3, z3)) f.caixa(x3, ultimo.topo, z3)
    const [x4, z4] = naRua(ultimo, 0, -3)
    moedas([[x, ultimo.topo + 2.4, z], [x4, ultimo.topo + 1, z4]])
  }
  // Escalada: dois prédios largos com sacadas em ziguezague subindo a fachada; lá em cima, o prêmio
  const escaladas = [escalaveis[Math.floor(escalaveis.length * 0.3)], escalaveis[Math.floor(escalaveis.length * 0.72)]].filter(Boolean)
  for (const { g } of escaladas) {
    const { fundo, rua } = g.userData.mapa
    // escada de incêndio é só enfeite (não dá pra pisar): num prédio de escalada ela confundiria
    g.children.filter((o) => o.userData.componente === 'escadaIncendioGrade').forEach((o) => o.removeFromParent())
    const passos = [1.5, 3.0, 4.5, 6.0]
    passos.forEach((h, i) => {
      const x = (i % 2 ? 1 : -1) * Math.min(1.3, fundo / 2 - 1.2)
      colocar(f, sacada, { largura: 2.2, fundo: 1.3 }, { pai: g, x, y: rua + h, z: 0 })
      const centro = g.localToWorld(new THREE.Vector3(x, rua + h, 0.65))
      if (i < passos.length - 1) f.fruta(centro.x, centro.y + 1, centro.z)
      else {
        // topo: duas caixas difíceis
        const a = g.localToWorld(new THREE.Vector3(x - 0.5, rua + h, 0.65))
        const b = g.localToWorld(new THREE.Vector3(x + 0.5, rua + h, 0.65))
        f.caixa(a.x, a.y, a.z)
        f.caixa(b.x, b.y, b.z)
      }
    })
    // a primeira sacada é alta demais de pé: um caixote de ferro de degrau na calçada
    const degrau = g.localToWorld(new THREE.Vector3(-Math.min(1.3, fundo / 2 - 1.2), rua, 2.1))
    f.caixa(degrau.x, degrau.y, degrau.z, 'ferro')
  }

  // ======================= PARCOUR =======================
  // Pilares soltos no abismo: moeda em cima de cada um, e um arco de moedas no pulo mais longo
  for (const p of rota.pilares) {
    colocar(f, pilarParcour, { tamanho: p.tamanho, altura: p.topo - FUNDO - 0.3 }, { x: p.x, y: p.topo, z: p.z, rotY: p.a })
    f.fruta(p.x, p.topo + 1.1, p.z)
  }
  rota.pilares.forEach((p, i) => {
    const q = rota.pilares[i + 1]
    if (!q || Math.hypot(q.x - p.x, q.z - p.z) > 4.5) return
    f.fruta((p.x + q.x) / 2, Math.max(p.topo, q.topo) + 2, (p.z + q.z) / 2) // no alto do pulo
  })
  // Plataforma que vai e vem por cima do vão (pra lá e pra cá ao longo da rua)
  for (const m of rota.moveis) {
    const [dx, dz] = direcao(m.a)
    const amplitude = m.comprimento / 2 - 1.2 - 0.5
    f.plataformaMovel(m.x, m.topo - 0.25, m.z, 2.4, 0.5, 2.4, [dx, 0, dz], amplitude, m.velocidade)
    f.fruta(m.x, m.topo + 1.3, m.z)
  }

  // ======================= PORTÃO DO SEGURANÇA =======================
  // Muro atravessando a rua com a porta no meio; o Jacaré Bocão fica do lado de dentro, à
  // esquerda, olhando pra porta. Checkpoint logo antes (ser pego volta pra cá).
  const marcosExtras = []
  for (const pt of rota.portoes) {
    const b = { x: pt.x, z: pt.z, a: pt.a }
    colocar(f, portaoSeguranca, { largura: pt.largura + 2.4 }, { x: pt.x, y: pt.topo, z: pt.z, rotY: pt.a + Math.PI })
    const [jx, jz] = noBloco(b, 1.9, 1.3)
    // olhando pra porta (o meio do muro); distraído = de costas pra ela
    const vx = pt.x - jx
    const vz = pt.z - jz
    // pode pisar: na rua, perto do portão, e só cruza a linha do muro pelo vão da porta
    const [fx, fz] = direcao(pt.a)
    const livre = (px, pz) => {
      const lz = (px - pt.x) * fx + (pz - pt.z) * fz
      const lx = (px - pt.x) * fz - (pz - pt.z) * fx
      if (Math.abs(lx) > pt.largura / 2 - 0.5 || Math.abs(lz) > 9) return false
      if (noFuro(px, pz, 0.3)) return false
      return Math.abs(lz) > 0.55 || Math.abs(lx) < 0.75
    }
    seguranca(f, { x: jx, z: jz, chao: pt.topo, olhando: Math.atan2(vx, vz), distraido: Math.atan2(-vx, -vz), livre })
    const [cx, cz] = noBloco(b, -2, -5.5)
    marcosExtras.push([cx - 2.2, pt.topo, cz]) // o checkpoint soma 2,2 em x (ver CHECKPOINTS)
    // do lado de dentro, o prêmio de quem passou
    const [mx, mz] = noBloco(b, -1.6, 3.5)
    f.pilha(mx, pt.topo, mz, ['normal', 'normal'])
  }

  // ======================= POLICIAIS =======================
  // Altura do chão da rua no ponto (null fora dela ou em cima de buraco): o policial não sai da rua
  const alturaDaRua = (x, z) => {
    if (noFuro(x, z, 0.3)) return null
    for (const p of rota.pracas) if (Math.hypot(x - p.x, z - p.z) < p.raio - 0.3) return p.topo
    let melhor = null
    let menor = Infinity
    for (const s of rota.amostras) {
      if (s.chao === false || s.avenida) continue
      const dx = x - s.x
      const dz = z - s.z
      const [fx, fz] = direcao(s.a)
      const ao = Math.abs(dx * fx + dz * fz)
      const lado = Math.abs(dx * fz - dz * fx)
      if (ao <= 0.55 && lado <= s.largura / 2 - 0.4 && ao + lado < menor) {
        menor = ao + lado
        melhor = s.topo
      }
    }
    return melhor
  }
  // sorteados a cada entrada: em retas largas, longe do começo, da avenida, dos buracos e uns dos outros
  const vagas = principal.filter((s, i) => {
    if (i < 40 || s.largura < LARGURA || noFuro(s.x, s.z, 4)) return false
    if (rota.avenidas.some((av) => Math.hypot(s.x - av.x, s.z - av.z) < 18)) return false
    if (rota.portoes.some((pt) => Math.hypot(s.x - pt.x, s.z - pt.z) < 16)) return false
    const vizinho = principal[i + 4]
    return vizinho && Math.abs(vizinho.a - s.a) < 0.05 && vizinho.topo === s.topo
  })
  const escolhidos = []
  for (let tentativa = 0; tentativa < 200 && escolhidos.length < POLICIAIS; tentativa++) {
    const s = vagas[Math.floor(Math.random() * vagas.length)]
    if (s && escolhidos.every((o) => Math.hypot(o.x - s.x, o.z - s.z) > 28)) escolhidos.push(s)
  }
  for (const s of escolhidos) {
    const [x, z] = naRua(s, (Math.random() - 0.5) * 2)
    policial(f, { x, z, rotY: s.a, altura: alturaDaRua, ronda: 3.5 })
  }

  // ======================= CHECKPOINTS =======================
  const marcos = rota.pracas.slice(0, -1).map((p) => [p.x, p.topo, p.z])
  for (const av of rota.avenidas) {
    const travessia = principal.findIndex((s) => Math.hypot(s.x - av.x, s.z - av.z) < av.largura / 2)
    const antes = principal[Math.max(0, travessia - 4)] // na calçada, uns metros antes da avenida
    marcos.push([antes.x, antes.topo, antes.z])
  }
  const depoisPassarela = principal.find((s, i) => i > 0 && principal[i - 1].largura === 3 && s.largura === LARGURA)
  if (depoisPassarela) marcos.push([depoisPassarela.x, depoisPassarela.topo, depoisPassarela.z])
  // depois do parcour 2 (o difícil)
  const depoisDoDificil = principal.find((s) => rota.pilares[7] && Math.hypot(s.x - rota.pilares[7].x, s.z - rota.pilares[7].z) < 4.5 && s.topo === rota.pilares[7].topo && !noFuro(s.x, s.z, 0.6))
  if (depoisDoDificil) marcos.push([depoisDoDificil.x - 2.2, depoisDoDificil.topo, depoisDoDificil.z]) // no meio da rua
  marcos.push(...marcosExtras)
  for (const [x, y, z] of marcos) f.checkpoint(x + 2.2, y, z)

  // ======================= ESGOTO (TRECHO 2D) =======================
  // Cai no bueiro do fim do ramal → esgoto visto de lado (câmera fixa, só anda pros lados).
  // O bueiro do fim do esgoto devolve na rua principal, logo depois da boca do ramal.
  const entrada = furos.find((h) => h.portal)
  if (entrada) montarEsgoto(entrada)

  function montarEsgoto(entrada) {
    const X = 400
    const Z = 400
    const plano = { z: Z, distancia: 9.5 }
    // pseudo-bloco ao longo de +x (a = π/2: "frente" do bloco = +x)
    const bloco = (x1, x2, topo, extra = {}) => ({ x: (x1 + x2) / 2, z: Z, a: Math.PI / 2, comprimento: x2 - x1, largura: 3, topo, ...extra })
    const chao = (x1, x2, topo) => {
      const b = bloco(X + x1, X + x2, topo)
      piso(b, 0, 0, b.largura, b.comprimento)
      asfalto(b)
    }
    // trechos: [início, fim, altura]
    chao(-2, 12, 0)
    chao(14.4, 20, 0.6)
    chao(25.5, 33, 0)
    chao(33, 44, 0)
    chao(46.4, 52, 0.3)
    // saída: chão com o bueiro-portal no meio
    const saida = bloco(X + 54.6, X + 64, 0, { buraco: { lateral: 0, raio: 1.15, portal: true } })
    buracoNaRua(saida)
    chao(64, 66, 0)
    // ressalto alto pra pegar as caixas de cima
    const ressalto = bloco(X + 36, X + 40, 2.4)
    colocar(f, pisoArcade, { largura: 3, comprimento: 4, topo: 2.4, base: 1.9, frisoFrente: false, frisoTras: false }, { x: ressalto.x, z: Z, rotY: Math.PI / 2 })
    asfalto(ressalto)
    f.plataformaMovel(X + 22.75, 0.35, Z, 2.4, 0.5, 2.4, [1, 0, 0], 1.1, 1.4)

    // fundo: muro de tijolo com grafite e letreiro; teto escuro do túnel lá em cima
    for (let x = -4; x < 68; x += 8) colocar(f, paredeTijolo, { largura: 8.2, altura: 22, espessura: 1, tijolo: Math.abs(x) % 3 }, { x: X + x + 4, y: FUNDO, z: Z - 1.8 })
    colocar(f, paredeTijolo, { largura: 6, altura: 22, espessura: 1 }, { x: X - 3.5, y: FUNDO, z: Z, rotY: Math.PI / 2 })
    colocar(f, paredeTijolo, { largura: 6, altura: 22, espessura: 1 }, { x: X + 66.5, y: FUNDO, z: Z, rotY: -Math.PI / 2 })
    colocar(f, grafitePalavra, {}, { x: X + 8, y: 3.2, z: Z - 1.75 })
    colocar(f, grafitePalavra, { largura: 4.4 }, { x: X + 41, y: 5.6, z: Z - 1.75 })
    for (const [x, texto, cor] of [[3, 'BONUS', PALETA.lima], [29, 'SEWER', PALETA.azul], [58, 'EXIT', PALETA.rosa]]) {
      const placa = colocar(f, letreiroNeon, { texto, cor }, { x: X + x, y: 4.2, z: Z - 1.75 })
      neons.push({ posicao: placa.localToWorld(new THREE.Vector3(0, 0, 1.4)), cor: new THREE.Color(cor), forca: 16 })
    }
    for (const x of [6, 30, 49]) colocar(f, bueiro, { cor: 0x8ad6a0 }, { x: X + x, y: 0.03, z: Z + 0.6 })
    colocar(f, fundoAbismo, { largura: 80, comprimento: 12, cor: 0x1f6f4a }, { x: X + 32, y: FUNDO + 0.05, z: Z })

    // caixas e moedas do esgoto
    moedas([[X + 1, 1, Z], [X + 2.2, 1, Z], [X + 3.4, 1, Z], [X + 4.6, 1, Z]])
    f.caixa(X + 7, 0, Z)
    f.caixa(X + 9, 0, Z)
    moedas([[X + 12.6, 1.6, Z], [X + 13.2, 2.1, Z], [X + 13.8, 1.6, Z]]) // por cima do vão
    f.pilha(X + 16.5, 0.6, Z, ['normal', 'normal'])
    f.caixa(X + 18.8, 0.6, Z, 'pulo')
    moedas([[X + 18.8, 3.8, Z], [X + 18.8, 5, Z], [X + 18.8, 6.2, Z]])
    moedas([[X + 22.75, 1.8, Z]]) // em cima da plataforma que anda
    for (const x of [27, 28, 29]) f.caixa(X + x, 0, Z)
    f.caixa(X + 34, 0, Z, 'ferro')
    f.pilha(X + 34.9, 0, Z, ['ferro', 'ferro']) // escadinha de ferro até o ressalto
    f.caixa(X + 37.2, 2.4, Z)
    f.caixa(X + 38.6, 2.4, Z)
    moedas([[X + 37.9, 3.6, Z]])
    f.pilha(X + 42, 0, Z, ['normal', 'normal', 'normal'])
    f.pilha(X + 49, 0.3, Z, ['ferro', 'normal'])
    moedas([[X + 44.8, 1.6, Z], [X + 45.4, 2.1, Z], [X + 46, 1.6, Z], [X + 53, 1.6, Z], [X + 53.6, 2.1, Z]])

    // pra onde o bueiro do esgoto devolve: rua principal, logo depois da boca do ramal
    const boca = rota.blocos
      .filter((b) => b.bocas)
      .map((b) => b.bocas.map((bc) => ({ b, bc, p: noBloco(b, 0, bc.centro) })))
      .flat()
      .reduce((m, o) => (Math.hypot(o.p[0] - entrada.x, o.p[1] - entrada.z) < Math.hypot(m.p[0] - entrada.x, m.p[1] - entrada.z) ? o : m))
    const [vx, vz] = noBloco(boca.b, 0, Math.min(boca.b.comprimento / 2 - 0.5, boca.bc.centro + boca.bc.largura / 2 + 1))
    const volta = new THREE.Vector3(vx, boca.b.topo + 1.5, vz)
    const comeco = new THREE.Vector3(X + 1, 3.5, Z)

    const levar = (j, destino, lado2D) => {
      j.corpo.setTranslation(destino, true)
      j.corpo.setNextKinematicTranslation(destino)
      j.velocidade.set(0, 0, 0)
      j.checkpoint.set(destino.x, Math.max(destino.y, 1.5), destino.z)
      j.aoSom('reaparecer')
      f.lado2D = lado2D
    }
    const caiuNo = (p, h, topo) => Math.hypot(p.x - h.x, p.z - h.z) < h.raio + 0.3 && p.y < topo - 0.6
    f.perigos.push({
      atualizar() {},
      testar(p, ctx) {
        const j = ctx.jogador
        if (j.morrendo > 0) return null
        if (!f.lado2D && caiuNo(p, entrada, entrada.topo)) levar(j, comeco, plano)
        else if (f.lado2D && caiuNo(p, { x: saida.x, z: Z, raio: 1.15 }, 0)) levar(j, volta, null)
        return null
      }
    })
  }

  // ======================= FIM E LONGE =======================
  const fim = rota.fim
  const [dx, dz] = direcao(fim.a)
  f.portal(fim.x + dx * (fim.praca.raio - 2.6), fim.topo + 0.02, fim.z + dz * (fim.praca.raio - 2.6), fim.a + Math.PI, { destino: 'hub', rotulo: 'FIM', neon: PALETA.rosa })
  neons.push({ posicao: new THREE.Vector3(fim.x, fim.topo + 3, fim.z), cor: new THREE.Color(PALETA.rosa), forca: 14 })

  // torres da cidade em volta, brilho no céu e o fundo do abismo
  const xs = rota.amostras.map((s) => s.x)
  const zs = rota.amostras.map((s) => s.z)
  const caixa = { x0: Math.min(...xs) - 40, x1: Math.max(...xs) + 40, z0: Math.min(...zs) - 40, z1: Math.max(...zs) + 40 }
  let torres = 0
  for (let tentativa = 0; tentativa < 400 && torres < 46; tentativa++) {
    const x = caixa.x0 + f.rand() * (caixa.x1 - caixa.x0)
    const z = caixa.z0 + f.rand() * (caixa.z1 - caixa.z0)
    if (folgaDaRota(rota, x, z) < 22) continue
    colocar(f, torreCidade, { largura: 6 + f.rand() * 6, altura: 26 + f.rand() * 34, luzTopo: f.rand() < 0.4 }, { x, y: FUNDO, z })
    torres++
  }
  const cx = (caixa.x0 + caixa.x1) / 2
  const cz = (caixa.z0 + caixa.z1) / 2
  for (const [cor, a] of [[PALETA.rosa, 0.4], [PALETA.azul, 2.4], [0xa64dff, 4.2]]) {
    colocar(f, brilhoCeu, { cor, largura: 90, altura: 34 }, { x: cx + Math.sin(a) * 120, y: 22, z: cz + Math.cos(a) * 120, rotY: a + Math.PI })
  }
  colocar(f, fundoAbismo, { largura: caixa.x1 - caixa.x0, comprimento: caixa.z1 - caixa.z0, cor: 0x3a2a6a }, { x: cx, y: FUNDO + 0.05, z: cz })

  luzes(f, postes, neons)
  mesclarEstaticos(f.cena)
  f.rota = rota // pra testar o mapa no navegador (buracos, quedas)

  return { inicio: new THREE.Vector3(0, 1.5, 5), anguloCamera: 0 }
}

// Pool fixo de luzes que vai pras fontes mais perto do jogador (cada luz pesa em todo pixel;
// mudar a quantidade recompila os shaders, então o número é sempre o mesmo):
// - 3 SpotLights pros postes: luz de verdade de cima pra baixo (cai dentro do buraco, pinta o Ratel)
// - 2 PointLights pros letreiros neon
// - 1 SpotLight pra lanterna do policial mais perto (os outros só têm o facho no ar)
function luzes(f, postes, neons) {
  const spots = [0, 1, 2].map(() => {
    const luz = new THREE.SpotLight(0xffd9a0, 0, 14, 0.78, 0.85, 2)
    f.cena.add(luz, luz.target)
    return luz
  })
  const pontos = [0, 1].map(() => {
    const luz = new THREE.PointLight(0xffffff, 0, 12, 2)
    f.cena.add(luz)
    return luz
  })
  const lanterna = new THREE.SpotLight(0xfff1c8, 0, 13, 0.4, 0.55, 1.4)
  f.cena.add(lanterna, lanterna.target)

  // as n fontes mais perto ganham as n luzes, apagando devagar entre "cheia" e "longe"
  const distribuir = (fontes, pool, p, cheia, longe, aplicar) => {
    const perto = fontes.map((l) => ({ l, d: Math.hypot(l.posicao.x - p.x, l.posicao.z - p.z) })).sort((a, b) => a.d - b.d)
    pool.forEach((luz, i) => {
      const alvo = perto[i]
      if (!alvo) return void (luz.intensity = 0)
      aplicar(luz, alvo.l)
      luz.color.copy(alvo.l.cor)
      luz.intensity = alvo.l.forca * THREE.MathUtils.clamp(1 - (alvo.d - cheia) / (longe - cheia), 0, 1)
    })
  }
  f.seguirJogador = (p) => {
    distribuir(postes, spots, p, 12, 21, (luz, l) => {
      luz.position.copy(l.posicao)
      luz.target.position.set(l.posicao.x, l.posicao.y - 6, l.posicao.z)
    })
    distribuir(neons, pontos, p, 7, 16, (luz, l) => luz.position.copy(l.posicao))
    let melhor = null
    let menor = 24
    for (const l of f.lanternas ?? []) {
      const d = l.ligada ? Math.hypot(l.origem.x - p.x, l.origem.z - p.z) : Infinity
      if (d < menor) [melhor, menor] = [l, d]
    }
    lanterna.intensity = melhor ? 40 * THREE.MathUtils.clamp(1 - (menor - 16) / 8, 0, 1) : 0
    if (melhor) {
      lanterna.position.copy(melhor.origem)
      lanterna.target.position.copy(melhor.alvo)
    }
  }
}
