import * as THREE from 'three'
import { FUNDO } from '../Fase'
import { colocar, kitDaFase, mesclarEstaticos } from '../componentes/colocar'
import { PALETA } from '../componentes/kit'
import { pisoArcade, fundoAbismo, caixaArcade, moeda, checkpointArcade, materialLasca } from '../componentes/arcade'
import { chaoBeco, paredeTijolo, grafitePalavra } from '../componentes/beco'
import { chaoPatio, nevoaBaixa, brilhoCeu } from '../componentes/ambiente'
import { predioBeco, letreiroNeon, placaBandeira, escadaIncendioGrade } from '../componentes/fachada'
import { cacamba, pontoDeLixo, pilhaCaixotes, hidrante, lataLixo, sacoLixo, caixote, bueiro, manchaOleo } from '../componentes/rua'
import { torreCidade, fioEletrico, posteRua, carro, sacada, pilarParcour, portaoSeguranca, crateraRua, contornoCratera, tunelAvenida } from '../componentes/cidade'
import { portalChao } from '../componentes/portais'
import { caixaTema, moedaTema, chuva, corLasca } from '../componentes/temas'
import { texturaCeu } from './texturasNeon'
import { transito, seguranca } from './perigos'
import { tracarRota, direcao, direita, folgaDaRota } from './rota'

// A cidade em volta de uma rota (todas as fases de rua usam isto):
// chão com buracos, avenida com trânsito, prédios com fachada enfeitada, muro contínuo atrás,
// fios, praças, postes, torres ao longe e o pool de luzes que segue o Ratel.
// O TEMA muda a cara de cada fase (neon, letreiros, enfeites da calçada, luz dos postes,
// caixas, moedas, céu). O mapa da fase só põe por cima o que é dela: caixas, moedas,
// personagens, checkpoints e os extras.
//
// Uso:
//   const c = montarCidade(f, ROTA, TEMA)   // a cidade + helpers
//   ... caixas, moedas, inimigos, checkpoints (c.naRua, c.livre, c.alturaDaRua ...)
//   return c.finalizar()                    // portal do fim, torres, céu, luzes

const TUNEL = 18 // profundidade do túnel da avenida (os carros dão a volta lá dentro, no escuro)

const PADRAO = {
  largura: 7,
  inicio: [0, 8],
  alturaMuro: 9, // acima da rua: prédio nenhum fica mais baixo que isso (senão o muro aparece por cima)
  neon: [PALETA.rosa, PALETA.azul, PALETA.lima, 0xffd23f, 0xa64dff, 0xff8a2b],
  letreiros: ['ARCADE', 'OPEN', '24H', 'HOTEL', 'NOODLES', 'BAR', 'GAME', 'PLAYER 1', 'HI-SCORE', 'CLUB', 'INSERT COIN', 'GARAGE'],
  bandeiras: ['BAR', 'HOTEL', 'CLUB', 'OPEN'],
  coresCarro: [0x2d6cdf, 0xb3262e, 0xe8e8ee, 0x1f1f26, 0x3c8a4a, 0x8a8f9c, 0xd9792b],
  predio: { altoExtra: 10, chanceJanela: 0.55 },
  // chance de cada enfeite da fachada (acumulada): letreiro, placa bandeira, escada de incêndio
  fachada: { letreiro: 0.3, bandeira: 0.45, escada: 0.55 },
  // enfeites encostados na fachada, na calçada: [chance acumulada, (naFachada, fundo, rua, f) => …]
  calcada: [
    [0.18, (nf, fundo, rua, f) => fundo > 4.5 && nf(cacamba, { grafite: f.rand() < 0.5 ? 'grafiteTags' : null }, (f.rand() - 0.5) * (fundo - 3), rua, 0.05)],
    [0.36, (nf, fundo, rua, f) => nf(pontoDeLixo, {}, (f.rand() - 0.5) * (fundo - 1.5), rua, 0.4)],
    [0.5, (nf, fundo, rua, f) => nf(pilhaCaixotes, {}, (f.rand() - 0.5) * (fundo - 1.5), rua, 0.5)],
    [0.6, (nf, fundo, rua, f) => nf(hidrante, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.5)],
    [0.7, (nf, fundo, rua, f) => nf(lataLixo, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.35)]
  ],
  extraFachada: null, // (naFachada, fundo, rua, alto, f, g) => … enfeite próprio da fase
  chaoRua: [manchaOleo, bueiro], // soltos no asfalto
  poste: { cada: 13, cor: 0xffd9a0, forca: 55, opcoes: {} }, // forca = candela do SpotLight
  fio: { lampadas: 11, cor: 0xffd08a },
  transito: { velocidade: 12, quantos: [3, 2, 2, 3], viatura: 3, taxi: 6 },
  torres: 46,
  brilhos: [[PALETA.rosa, 0.4], [PALETA.azul, 2.4], [0xa64dff, 4.2]],
  abismo: 0x3a2a6a,
  pracaNevoa: true,
  portal: { rotulo: 'FIM', neon: PALETA.rosa },
  caixa: null, // estilo do caixaTema (null = caixa do fliperama)
  moeda: null, // estilo do moedaTema (null = moeda do Ratel)
  lasca: null, // cor dos pedaços da caixa quebrada
  plataforma: PALETA.lima,
  chuva: null // { quantidade, cor, velocidade }
}

// Céu, neblina, luz e pós-processamento de uma fase a partir do tema
// { ceu: [4 cores de cima pra baixo], neblina: [cor, perto, longe], hemisferio: [céu, chão, força],
//   sol: [cor, força], exposicao, bloom: { strength, radius, threshold } }
export function ambienteDoTema(a) {
  return (cena) => {
    cena.background = texturaCeu(a.ceu)
    cena.fog = new THREE.Fog(...a.neblina)
    cena.add(new THREE.HemisphereLight(...a.hemisferio))
    return {
      corSol: a.sol[0],
      intensidadeSol: a.sol[1],
      render: { toneMapping: THREE.ACESFilmicToneMapping, exposicao: a.exposicao ?? 1.3, bloom: a.bloom }
    }
  }
}

// A cada entrada, alguns trechos marcados com { sorteio: true } viram buraco: de lado ou no meio
export function sortearBuracos(rota, { quantos = 3, largura = 7 } = {}) {
  const candidatos = rota.map((c, i) => (c[0] === 'reta' && c[2]?.sorteio ? i : -1)).filter((i) => i >= 0)
  const escolhidos = new Set()
  while (escolhidos.size < Math.min(quantos, candidatos.length)) escolhidos.add(candidatos[Math.floor(Math.random() * candidatos.length)])
  return rota.map((c, i) => {
    if (!escolhidos.has(i)) return c
    const W = c[2]?.largura ?? largura
    const raio = Math.min(1.5 + Math.random() * 0.4, W / 2 - 0.9)
    const lado = Math.random() < 0.25 ? 0 : Math.random() < 0.5 ? -1 : 1
    const lateral = lado * Math.max(0, Math.min(1.5, W / 2 - 0.35 - raio)) * (0.75 + Math.random() * 0.25)
    return ['buraco', c[1], { ...c[2], sorteio: undefined, lateral, raio }]
  })
}

export function montarCidade(f, comandos, temaDaFase = {}) {
  const T = { ...PADRAO, ...temaDaFase }
  const LARGURA = T.largura
  const k = kitDaFase(f)
  const sorteio = (lista) => lista[Math.floor(f.rand() * lista.length)]

  f.visual = {
    caixa: (tipo) => (T.caixa ? k.usar(caixaTema, { tipo, estilo: T.caixa }) : k.usar(caixaArcade, { tipo })),
    moeda: () => (T.moeda ? k.usar(moedaTema, { estilo: T.moeda }) : k.usar(moeda)),
    checkpoint: () => k.usar(checkpointArcade),
    plataforma: (sx, sy, sz) => {
      const g = k.usar(pisoArcade, { largura: sx, comprimento: sz, topo: sy / 2, base: -sy / 2, cor: T.plataforma, frisoFrente: false, frisoTras: false })
      g.userData.dinamico = true // a física dela é da Fase (cinemática), não do componente
      return g
    },
    materialFragmento: T.caixa ? new THREE.MeshStandardMaterial({ color: T.lasca ?? corLasca(T.caixa), roughness: 0.85 }) : materialLasca(k)
  }

  const rota = tracarRota(comandos, { largura: LARGURA, inicio: T.inicio })
  const principal = rota.amostras.filter((s) => !s.ramal && !s.avenida && s.chao !== false)

  // Ponto (lx = lado, lz = frente) no sistema de um bloco → mundo
  const noBloco = (b, lx, lz) => [b.x + Math.cos(b.a) * lx + Math.sin(b.a) * lz, b.z - Math.sin(b.a) * lx + Math.cos(b.a) * lz]
  const furos = rota.blocos.filter((b) => b.buraco).map((b) => {
    const [x, z] = noBloco(b, b.buraco.lateral, 0)
    return { x, z, raio: b.buraco.raio, topo: b.topo, portal: b.buraco.portal, bloco: b }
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

  // Buraco: o piso vira uma moldura em volta de um poço até o fundo. Buraco de rua ganha a tampa
  // do bueiro arrancada e entulho; o do portal ganha o bueiro-portal.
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
    // cratera com rachaduras (componente da fase 1); entulho fora das rachaduras
    const contorno = contornoCratera(r * 0.98)
    asfalto(b, { buraco: [lx, 0], raioBuraco: r, contorno })
    colocar(f, crateraRua, { raio: r, contorno }, { x: hx, y: b.topo + 0.012, z: hz, rotY: b.a })
    const ladoLivre = lx > 0 ? -1 : 1
    const solto = (comp, opcoes, px, pz) => {
      const [x, z] = noBloco(b, px, pz)
      colocar(f, comp, opcoes, { x, y: b.topo + 0.02, z, rotY: Math.random() * 6 })
    }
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
    const V = T.transito.velocidade
    const Q = T.transito.quantos
    let n = 0
    transito(f, {
      x: av.x,
      z: av.z,
      a: av.a,
      comprimento: av.comprimento + 2 * (TUNEL - 4), // dá a volta lá no fundo do túnel, no escuro
      chao: av.topo,
      faixas: [
        { lateral: -faixa * 1.5, sentido: 1, velocidade: V + Math.random() * 3, quantos: Q[0] },
        { lateral: -faixa * 0.5, sentido: 1, velocidade: V + 2 + Math.random() * 3, quantos: Q[1] },
        { lateral: faixa * 0.5, sentido: -1, velocidade: V + 1 + Math.random() * 3, quantos: Q[2] },
        { lateral: faixa * 1.5, sentido: -1, velocidade: V - 1 + Math.random() * 3, quantos: Q[3] }
      ],
      criar: () => {
        const qual = n++
        const opcoes = qual === T.transito.viatura ? { cor: 0xe8e8ee, giroflex: true } : qual === T.transito.taxi ? { cor: 0xf2c230, taxi: true } : { cor: T.coresCarro[Math.floor(Math.random() * T.coresCarro.length)] }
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
      for (const s of [-0.5, -0.33, -0.17, 0, 0.17, 0.33, 0.5]) {
        for (const d of [0, 0.2, 0.4, 0.6, 0.8, 1]) pontos.push([fx + tx * fundo * s - vx * largura * d, fz + tz * fundo * s - vz * largura * d])
      }
      if (pontos.some(([x, z]) => folgaDaRota(rota, x, z) < -0.02)) continue
      const alto = topoRua - FUNDO + T.alturaMuro + 0.5 + f.rand() * T.predio.altoExtra
      const g = colocar(
        f,
        predioBeco,
        { fundo, alto, largura, tijolo: Math.floor(f.rand() * 3), chanceJanela: T.predio.chanceJanela },
        { x: fx, y: FUNDO, z: fz, rotY: Math.atan2(vx, vz) }
      )
      g.userData.mapa = { fundo, rua: topoRua - FUNDO, alto, recuo }
      fachadas.push([fx + (tx * fundo) / 2, fz + (tz * fundo) / 2, fx - (tx * fundo) / 2, fz - (tz * fundo) / 2])
      if (enfeitar) enfeitar(g, fundo, topoRua - FUNDO, alto)
      return g
    }
    return null
  }

  // Fachada que dá pra rua: placa, letreiro, escada de incêndio e o que fica encostado na parede
  const enfeitarFachada = (lado, larguraRua = LARGURA) => (g, fundo, rua, alto) => {
    const naFachada = (comp, opcoes, x, y, z = 0) => colocar(f, comp, opcoes, { pai: g, x, y, z })
    const sorte = f.rand()
    if (sorte < T.fachada.letreiro) {
      const cor = sorteio(T.neon)
      const vertical = f.rand() < 0.4
      const placa = naFachada(letreiroNeon, { texto: T.letreiros[letreiro++ % T.letreiros.length], cor, vertical, pisca: f.rand() < 0.15 }, (f.rand() - 0.5) * (fundo - 2.6), rua + 3.6 + f.rand() * 2)
      neons.push({ posicao: placa.localToWorld(new THREE.Vector3(0, 0, 1.2)), cor: new THREE.Color(cor), forca: 14 })
    } else if (sorte < T.fachada.bandeira) {
      const cor = sorteio(T.neon)
      const placa = naFachada(placaBandeira, { texto: sorteio(T.bandeiras), cor }, fundo / 2 - 0.4, rua + 4.2)
      neons.push({ posicao: placa.localToWorld(new THREE.Vector3(0, 0, 1)), cor: new THREE.Color(cor), forca: 14 })
    } else if (sorte < T.fachada.escada && alto - rua > 9) {
      naFachada(escadaIncendioGrade, { largura: Math.min(4, fundo * 0.75), topo: alto - rua, escadaDeMao: false }, 0, rua)
    }
    const chao = f.rand()
    const enfeite = T.calcada.find(([ate]) => chao < ate)
    if (enfeite) enfeite[1](naFachada, fundo, rua, f)
    if (larguraRua >= LARGURA) T.extraFachada?.(naFachada, fundo, rua, alto, f, g, neons)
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
      const g = predio(px, pz, vx, vz, fundo, s.topo, enfeitarFachada(lado, s.largura))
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
  predio(T.inicio[0], T.inicio[1] + 0.02, 0, -1, LARGURA + 1, 0, enfeitarFachada(1))
  // Ruas sem saída: um prédio fechando a ponta
  for (const beco of rota.becos) {
    const [dx, dz] = direcao(beco.a)
    predio(beco.x + dx * 0.02, beco.z + dz * 0.02, -dx, -dz, beco.largura + 1.5, beco.topo, enfeitarFachada(1, beco.largura))
  }
  // Pontas da avenida: a pista entra num túnel de concreto dos dois lados (os carros somem lá dentro)
  for (const av of rota.avenidas) {
    const [ux, uz] = direcao(av.a)
    for (const ponta of [-1, 1]) {
      const d = av.comprimento / 2 - 0.05
      colocar(f, tunelAvenida, { largura: av.largura - 0.4, profundidade: TUNEL, larguraTotal: av.largura + 10, alturaTotal: T.alturaMuro + 3 }, { x: av.x + ux * ponta * d, y: av.topo, z: av.z + uz * ponta * d, rotY: Math.atan2(-ux * ponta, -uz * ponta) })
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
      colocar(f, paredeTijolo, { largura: comprimento + 0.45, altura: Math.max(t1, t2) - FUNDO + T.alturaMuro, espessura: 1, tijolo: i % 3 }, { x: mx, y: FUNDO, z: mz, rotY: Math.atan2(nx, nz) })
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
    colocar(f, fioEletrico, { de: a.toArray(), ate: b.toArray(), lampadas: n % 4 === 0 ? T.fio.lampadas : 0, corLampada: T.fio.cor })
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
    if (T.pracaNevoa) colocar(f, nevoaBaixa, { modo: 'orbita' }, { x: p.x, y: p.topo, z: p.z })
  }

  // ======================= POSTES =======================
  // Um a cada ~13 m, alternando o lado, na beira da calçada com o braço por cima da rua.
  const poste = (x, z, topo, rotY) => {
    const g = colocar(f, posteRua, { cor: T.poste.cor, ...T.poste.opcoes }, { x, y: topo, z, rotY })
    if (g.userData.luz) postes.push({ posicao: g.localToWorld(g.userData.luz.clone()), cor: new THREE.Color(T.poste.cor), forca: T.poste.forca })
  }
  let ladoPoste = 1
  for (let i = 4; i < principal.length; i += T.poste.cada) {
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
    const comp = sorteio(T.chaoRua)
    const x = s.x + rx * lado * 1.6
    const z = s.z + rz * lado * 1.6
    const rotY = f.rand() * 6
    if (!noFuro(x, z, 0.5)) colocar(f, comp, {}, { x, y: s.topo + 0.03, z, rotY })
  })

  // ======================= HELPERS PRO MAPA =======================
  // Ponto na rua: amostra + lateral (direita +) + frente
  const naRua = (s, lateral = 0, frente = 0) => {
    const [rx, rz] = direita(s.a)
    const [fx, fz] = direcao(s.a)
    return [s.x + rx * lateral + fx * frente, s.z + rz * lateral + fz * frente]
  }
  const livre = (x, z) => !noFuro(x, z) && folgaDaRota(rota, x, z) < -0.4 // (a folga no meio da rua é -0,5)
  const moedas = (pontos) => pontos.forEach(([x, y, z]) => f.fruta(x, y, z))

  // Altura do chão da rua no ponto (null fora dela ou em cima de buraco): personagem não sai da rua
  // grade de células de 2 m com as amostras de chão (cada personagem pergunta isto várias vezes por passo)
  const CELULA = 2
  const grade = new Map()
  const chaveDe = (cx, cz) => cx * 100003 + cz
  for (const s of rota.amostras) {
    if (s.chao === false || s.avenida) continue
    s.fx ??= Math.sin(s.a)
    s.fz ??= Math.cos(s.a)
    const alcance = Math.ceil((s.largura / 2 + 1) / CELULA)
    const cx = Math.floor(s.x / CELULA)
    const cz = Math.floor(s.z / CELULA)
    for (let i = -alcance; i <= alcance; i++) {
      for (let k = -alcance; k <= alcance; k++) {
        const chave = chaveDe(cx + i, cz + k)
        if (!grade.has(chave)) grade.set(chave, [])
        grade.get(chave).push(s)
      }
    }
  }
  const alturaDaRua = (x, z) => {
    if (noFuro(x, z, 0.3)) return null
    for (const p of rota.pracas) if (Math.hypot(x - p.x, z - p.z) < p.raio - 0.3) return p.topo
    let melhor = null
    let menor = Infinity
    for (const s of grade.get(chaveDe(Math.floor(x / CELULA), Math.floor(z / CELULA))) ?? []) {
      const dx = x - s.x
      const dz = z - s.z
      const fx = s.fx
      const fz = s.fz
      const ao = Math.abs(dx * fx + dz * fz)
      const lado = Math.abs(dx * fz - dz * fx)
      if (ao <= 0.55 && lado <= s.largura / 2 - 0.4 && ao + lado < menor) {
        menor = ao + lado
        melhor = s.topo
      }
    }
    return melhor
  }

  // Trechos retos e planos da rua principal (bons pra pôr personagem): índice em `principal`
  const retas = (minimo = 40, folgaFuro = 4, comprimento = 4) =>
    principal
      .map((s, i) => ({ s, i }))
      .filter(({ s, i }) => {
        if (i < minimo || s.largura < LARGURA || noFuro(s.x, s.z, folgaFuro)) return false
        if (rota.avenidas.some((av) => Math.hypot(s.x - av.x, s.z - av.z) < 18)) return false
        if ((rota.portoes ?? []).some((pt) => Math.hypot(s.x - pt.x, s.z - pt.z) < 16)) return false
        const vizinho = principal[i + comprimento]
        return vizinho && Math.abs(vizinho.a - s.a) < 0.05 && vizinho.topo === s.topo
      })
  // Sorteia n vagas espalhadas (Math.random: muda a cada entrada)
  const sortearVagas = (lista, n, distancia = 28) => {
    const escolhidos = []
    for (let tentativa = 0; tentativa < 300 && escolhidos.length < n; tentativa++) {
      const v = lista[Math.floor(Math.random() * lista.length)]
      if (v && escolhidos.every((o) => Math.hypot(o.s.x - v.s.x, o.s.z - v.s.z) > distancia)) escolhidos.push(v)
    }
    return escolhidos
  }

  // Parcour (pilares soltos no abismo) e plataformas que vão e vêm por cima de vãos
  for (const p of rota.pilares ?? []) {
    colocar(f, pilarParcour, { tamanho: p.tamanho, altura: p.topo - FUNDO - 0.3 }, { x: p.x, y: p.topo, z: p.z, rotY: p.a })
    f.fruta(p.x, p.topo + 1.1, p.z)
  }
  for (const m of rota.moveis ?? []) {
    const [dx, dz] = direcao(m.a)
    f.plataformaMovel(m.x, m.topo - 0.25, m.z, 2.4, 0.5, 2.4, [dx, 0, dz], m.comprimento / 2 - 1.7, m.velocidade)
    f.fruta(m.x, m.topo + 1.3, m.z)
  }
  // Portão do segurança (Jacaré Bocão): muro com porta no meio, ele do lado de dentro.
  // Devolve o ponto do checkpoint antes de cada portão (ser pego volta pra lá).
  const marcosPortao = []
  for (const pt of rota.portoes ?? []) {
    const b = { x: pt.x, z: pt.z, a: pt.a }
    colocar(f, portaoSeguranca, { largura: pt.largura + 2.4, texto: T.portaoTexto ?? 'VIP', cor: T.portal.neon }, { x: pt.x, y: pt.topo, z: pt.z, rotY: pt.a + Math.PI })
    const [jx, jz] = noBloco(b, 1.9, 1.3)
    const [rx, rz] = direita(pt.a)
    const [fx, fz] = direcao(pt.a)
    const vx = -1.9 * rx - 1.3 * fx
    const vz = -1.9 * rz - 1.3 * fz
    seguranca(f, { x: jx, z: jz, chao: pt.topo, olhando: Math.atan2(vx, vz), distraido: Math.atan2(-vx, -vz) })
    const [cx, cz] = noBloco(b, -2, -5.5)
    marcosPortao.push([cx, pt.topo, cz])
    const [mx, mz] = noBloco(b, -1.6, 3.5)
    f.pilha(mx, pt.topo, mz, ['normal', 'normal'])
  }

  if (T.chuva) {
    const ch = colocar(f, chuva, T.chuva)
    const antes = f.seguirJogador
    f.seguirJogador = (p) => {
      antes?.(p)
      ch.userData.api.seguir(p)
    }
  }

  // ======================= FIM =======================
  function finalizar({ extrasLuz = [], inicio = new THREE.Vector3(T.inicio[0], 1.5, T.inicio[1] - 3), anguloCamera = 0 } = {}) {
    const fim = rota.fim
    const [dx, dz] = direcao(fim.a)
    f.portal(fim.x + dx * (fim.praca.raio - 2.6), fim.topo + 0.02, fim.z + dz * (fim.praca.raio - 2.6), fim.a + Math.PI, { destino: 'hub', rotulo: T.portal.rotulo, neon: T.portal.neon })
    neons.push({ posicao: new THREE.Vector3(fim.x, fim.topo + 3, fim.z), cor: new THREE.Color(T.portal.neon), forca: 14 })

    // torres da cidade em volta, brilho no céu e o fundo do abismo
    const xs = rota.amostras.map((s) => s.x)
    const zs = rota.amostras.map((s) => s.z)
    const caixa = { x0: Math.min(...xs) - 40, x1: Math.max(...xs) + 40, z0: Math.min(...zs) - 40, z1: Math.max(...zs) + 40 }
    let torres = 0
    for (let tentativa = 0; tentativa < 400 && torres < T.torres; tentativa++) {
      const x = caixa.x0 + f.rand() * (caixa.x1 - caixa.x0)
      const z = caixa.z0 + f.rand() * (caixa.z1 - caixa.z0)
      if (folgaDaRota(rota, x, z) < 22) continue
      colocar(f, torreCidade, { largura: 6 + f.rand() * 6, altura: 26 + f.rand() * 34, luzTopo: f.rand() < 0.4 }, { x, y: FUNDO, z })
      torres++
    }
    const cx = (caixa.x0 + caixa.x1) / 2
    const cz = (caixa.z0 + caixa.z1) / 2
    for (const [cor, a] of T.brilhos) {
      colocar(f, brilhoCeu, { cor, largura: 90, altura: 34 }, { x: cx + Math.sin(a) * 120, y: 22, z: cz + Math.cos(a) * 120, rotY: a + Math.PI })
    }
    colocar(f, fundoAbismo, { largura: caixa.x1 - caixa.x0, comprimento: caixa.z1 - caixa.z0, cor: T.abismo }, { x: cx, y: FUNDO + 0.05, z: cz })

    luzes(f, postes, [...neons, ...extrasLuz])
    // dica do personagem-desafio mais perto (o Jogo mostra embaixo, como a dica da porta)
    f.dica = (p) => {
      let melhor = null
      let menor = Infinity
      for (const d of f.dicas ?? []) {
        if (!d.ativa()) continue
        const dist = Math.hypot(d.posicao.x - p.x, d.posicao.z - p.z)
        if (dist < d.raio && dist < menor && Math.abs(d.posicao.y - p.y) < 6) [melhor, menor] = [d, dist]
      }
      return melhor ? melhor.texto() : ''
    }
    mesclarEstaticos(f.cena)
    f.rota = rota // pra testar o mapa no navegador (buracos, quedas)
    return { inicio, anguloCamera }
  }

  return { T, LARGURA, k, rota, principal, marcosPortao, furos, noBloco, noFuro, naRua, livre, moedas, alturaDaRua, retas, sortearVagas, piso, asfalto, buracoNaRua, escalaveis, neons, postes, sorteio, finalizar }
}

// Pool fixo de luzes que vai pras fontes mais perto do jogador (igual à fase 1; mudar a
// quantidade recompila os shaders, então o número é sempre o mesmo):
// - 3 SpotLights pros postes (de cima pra baixo)  - 2 PointLights pros letreiros/extras
// - 1 SpotLight pra lanterna do policial mais perto (f.lanternas, ver perigos.policial)
export function luzes(f, postes, neons) {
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
  // as n fontes mais perto ganham as n luzes; a escolha é refeita a cada ~0,2 s, a força todo quadro
  const escolhidas = new Map()
  let quadro = 0
  const distribuir = (fontes, pool, p, cheia, longe, aplicar) => {
    if (quadro % 12 === 0 || !escolhidas.has(pool)) {
      const lista = []
      for (const l of fontes) {
        const d = Math.hypot(l.posicao.x - p.x, l.posicao.z - p.z)
        if (lista.length < pool.length || d < lista[lista.length - 1].d) {
          lista.push({ l, d })
          lista.sort((a, b) => a.d - b.d)
          if (lista.length > pool.length) lista.pop()
        }
      }
      escolhidas.set(pool, lista.map((x) => x.l))
    }
    const lista = escolhidas.get(pool)
    pool.forEach((luz, i) => {
      const l = lista[i]
      if (!l) return void (luz.intensity = 0)
      const d = Math.hypot(l.posicao.x - p.x, l.posicao.z - p.z)
      aplicar(luz, l)
      luz.color.copy(l.cor)
      luz.intensity = l.forca * THREE.MathUtils.clamp(1 - (d - cheia) / (longe - cheia), 0, 1)
    })
  }
  const antes = f.seguirJogador
  f.seguirJogador = (p) => {
    antes?.(p)
    quadro++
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

// ======================= COLETÁVEIS (o "jeito" de cada fase vem nas opções) =======================
// moedas: a cada quantas amostras uma fileira (ziguezague); caixas: a cada quantas um grupo;
// padroes: [(s, c) => …] grupos de caixa usados em rodízio (veja PADROES_CAIXA).
export const PADROES_CAIXA = {
  fileira: (s, c, f) => [-1.6, 0, 1.6].forEach((l) => { const [x, z] = c.naRua(s, l); if (c.livre(x, z)) f.caixa(x, s.topo, z) }),
  dupla: (s, c, f) => { const [x, z] = c.naRua(s, -1.5); if (c.livre(x, z)) f.pilha(x, s.topo, z, ['normal', 'normal']) },
  ferroEmBaixo: (s, c, f) => { const [x, z] = c.naRua(s, 1.5); if (c.livre(x, z)) f.pilha(x, s.topo, z, ['ferro', 'normal']) },
  pulo: (s, c, f) => {
    const [x, z] = c.naRua(s, 1.2)
    if (!c.livre(x, z)) return
    f.caixa(x, s.topo, z, 'pulo')
    c.moedas([[x, s.topo + 3.2, z], [x, s.topo + 4.4, z], [x, s.topo + 5.6, z]])
  },
  torre: (s, c, f) => { const [x, z] = c.naRua(s, -1.2); if (c.livre(x, z)) f.pilha(x, s.topo, z, ['normal', 'normal', 'normal']) },
  escada: (s, c, f) => {
    // degraus de ferro subindo até uma caixa lá em cima
    ;[[-1.4, 0, ['ferro']], [-0.5, 0, ['ferro', 'ferro']], [0.4, 0, ['ferro', 'ferro', 'normal']]].forEach(([l, fr, tipos]) => {
      const [x, z] = c.naRua(s, l, fr)
      if (c.livre(x, z)) f.pilha(x, s.topo, z, tipos)
    })
  },
  cruz: (s, c, f) => {
    for (const [l, fr] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
      const [x, z] = c.naRua(s, l, fr)
      if (c.livre(x, z)) f.caixa(x, s.topo, z)
    }
    const [x, z] = c.naRua(s)
    if (c.livre(x, z)) f.caixa(x, s.topo, z, 'pulo')
  }
}

export function coletaveis(f, c, { moedasCada = 22, caixasCada = 24, padroes = ['fileira', 'dupla', 'ferroEmBaixo', 'pulo', 'torre'], evitar = () => false } = {}) {
  const { principal, rota, LARGURA = c.T.largura } = c
  // nada de caixa nem fileira de moeda em cima de quem já está no mapa (personagens, volta do 2D)
  const ocupado = (s) => (f.ocupados ?? []).some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 3.5)
  const evitarTudo = evitar
  evitar = (s) => evitarTudo(s) || ocupado(s)
  let padrao = 0
  for (let i = 18; i < principal.length - 4; i += caixasCada) {
    const s = principal[i]
    if (s.largura < LARGURA || evitar(s)) continue
    // grupo de caixa só em chão plano (perto de degrau a caixa entra no degrau do lado)
    if ([principal[i - 2], principal[i + 2]].some((v) => !v || v.topo !== s.topo)) continue
    PADROES_CAIXA[padroes[padrao++ % padroes.length]](s, c, f)
  }
  // topo da pilha de caixas embaixo de (x, z), ou null
  const topoCaixas = (x, z) => {
    let topo = null
    for (const cx of f.caixas) if (Math.abs(cx.malha.position.x - x) < 0.75 && Math.abs(cx.malha.position.z - z) < 0.75) topo = Math.max(topo ?? -Infinity, cx.malha.position.y + 0.45)
    return topo
  }
  for (let i = 10; i < principal.length - 5; i += moedasCada) {
    const s = principal[i]
    if (evitar(s)) continue
    for (let j = 0; j < 5; j++) {
      const sj = principal[i + j]
      if (!sj || Math.hypot(sj.x - s.x, sj.z - s.z) > 6) break
      const [x, z] = c.naRua(sj, (j % 2 ? 1 : -1) * Math.min(0.9, sj.largura / 2 - 0.6))
      if (c.noFuro(x, z, 0.2)) continue
      const emCima = topoCaixas(x, z)
      f.fruta(x, (emCima ?? sj.topo) + 1, z)
    }
  }
  // ruas estreitas: uma caixa de vez em quando e moedas em arco por cima de cada vão
  const estreitos = principal.filter((s) => s.largura <= 3.5)
  for (let i = 2; i < estreitos.length; i += 5) f.caixa(estreitos[i].x, estreitos[i].topo, estreitos[i].z)
  rota.amostras.forEach((s, i) => {
    if (s.chao !== false || s.ramal || s.parcour || s.avenida) return
    const subida = rota.amostras[i - 1]?.chao === false ? 1.9 : 1.5
    f.fruta(s.x, s.topo + subida, s.z)
  })
  // avenida: caixas no canteiro do meio e moedas ao longo dele
  for (const av of rota.avenidas) {
    const [ux, uz] = direcao(av.a)
    f.caixa(av.x + ux * 9, av.topo, av.z + uz * 9)
    f.caixa(av.x - ux * 9, av.topo, av.z - uz * 9)
    for (const d of [-14, -11, 11, 14]) f.fruta(av.x + ux * d, av.topo + 1, av.z + uz * d)
  }
  for (const h of c.furos) if (!h.portal) c.moedas([[h.x, h.topo + 1.6, h.z], [h.x, h.topo + 2.1, h.z]])
  // ruas sem saída: prêmio no fundo do beco
  for (const beco of rota.becos) {
    const ramais = rota.amostras.filter((s) => s.ramal && s.chao !== false)
    if (!ramais.length) continue
    const ultimo = ramais.reduce((m, s) => (Math.hypot(s.x - beco.x, s.z - beco.z) < Math.hypot(m.x - beco.x, m.z - beco.z) ? s : m))
    if (Math.hypot(ultimo.x - beco.x, ultimo.z - beco.z) > 2) continue
    const [x, z] = c.naRua(ultimo, 0, -1.4)
    if (!c.livre(x, z)) continue
    f.pilha(x, ultimo.topo, z, ['normal', 'normal'])
    for (const l of [-1.5, 1.5]) {
      const [x2, z2] = c.naRua(ultimo, l, -1.4)
      if (c.livre(x2, z2)) f.caixa(x2, ultimo.topo, z2)
    }
    const [x4, z4] = c.naRua(ultimo, 0, -3)
    c.moedas([[x, ultimo.topo + 2.4, z], [x4, ultimo.topo + 1, z4]])
  }
}

// Escalada: prédios largos com sacadas em ziguezague subindo a fachada; lá em cima, o prêmio.
// Devolve o ponto do alto de cada uma (bom pra pôr quem joga coisas lá de cima).
// livres: índices das escaladas cujo topo fica sem as 2 caixas (lá vai ficar alguém, ex.: a Raposa)
// evitar(s): trecho onde não pode ter escalada (ex.: a faixa da fileira de lobos ou da Zica)
export function escaladas(f, c, posicoes = [0.3, 0.72], { passos = [1.5, 3.0, 4.5, 6.0], livres = [], evitar = () => false } = {}) {
  const topos = []
  const boas = c.escalaveis.filter(({ s }) => !evitar(s))
  const lista = posicoes.map((t) => boas[Math.floor(boas.length * t)]).filter(Boolean)
  lista.forEach(({ g }, qual) => {
    const { fundo, rua } = g.userData.mapa
    g.children.filter((o) => o.userData.componente === 'escadaIncendioGrade').forEach((o) => o.removeFromParent())
    passos.forEach((h, i) => {
      const x = (i % 2 ? 1 : -1) * Math.min(1.3, fundo / 2 - 1.2)
      colocar(f, sacada, { largura: 2.2, fundo: 1.3 }, { pai: g, x, y: rua + h, z: 0 })
      const centro = g.localToWorld(new THREE.Vector3(x, rua + h, 0.65))
      if (i < passos.length - 1) f.fruta(centro.x, centro.y + 1, centro.z)
      else if (livres.includes(qual)) topos.push({ x: centro.x, y: centro.y, z: centro.z, rotY: g.rotation.y, livre: true })
      else {
        const a = g.localToWorld(new THREE.Vector3(x - 0.5, rua + h, 0.65))
        const b = g.localToWorld(new THREE.Vector3(x + 0.5, rua + h, 0.65))
        f.caixa(a.x, a.y, a.z)
        f.caixa(b.x, b.y, b.z)
        topos.push({ x: centro.x, y: centro.y, z: centro.z, rotY: g.rotation.y })
      }
    })
    const degrau = g.localToWorld(new THREE.Vector3(-Math.min(1.3, fundo / 2 - 1.2), rua, 2.1))
    if (!c.noFuro(degrau.x, degrau.z, 0.6)) f.caixa(degrau.x, degrau.y, degrau.z, 'ferro') // buraco sorteado ali: sem degrau
  })
  return topos
}

// Checkpoints: praças do meio, antes de cada avenida, depois de ruas estreitas e os extras
export function checkpoints(f, c, extras = []) {
  const { rota, principal } = c
  const marcos = rota.pracas.filter((p) => p !== rota.fim.praca).map((p) => [p.x + 2.2, p.topo, p.z])
  for (const av of rota.avenidas) {
    const travessia = principal.findIndex((s) => Math.hypot(s.x - av.x, s.z - av.z) < av.largura / 2)
    const antes = principal[Math.max(0, travessia - 4)]
    if (antes) marcos.push([antes.x, antes.topo, antes.z])
  }
  for (const m of [...c.marcosPortao, ...extras]) marcos.push(m)
  // e um a cada ~45 m de rua principal onde não tiver nenhum perto
  for (let i = 30; i < principal.length - 15; i += 15) {
    const s = principal[i]
    if (s.largura < c.T.largura || c.noFuro(s.x, s.z, 2.5)) continue
    if (marcos.some((m) => Math.hypot(m[0] - s.x, m[2] - s.z) < 40)) continue
    if ((f.ocupados ?? []).some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 16)) continue
    const [x, z] = c.naRua(s, 1)
    marcos.push([x, s.topo, z])
  }
  const longe = marcos.filter((m, i) => marcos.findIndex((o) => Math.hypot(o[0] - m[0], o[2] - m[2]) < 6) === i)
  const temCaixa = (x, z) => f.caixas.some((cx) => Math.hypot(cx.malha.position.x - x, cx.malha.position.z - z) < 1.4)
  // e nada sólido onde o totem fica e onde o Ratel renasce (mesa, balcão, barril da calçada…)
  if (typeof f.mundo.updateSceneQueries === 'function') f.mundo.updateSceneQueries()
  else f.mundo.step() // ainda não tem nada dinâmico: só atualiza as consultas
  const solido = (x, y, z) => {
    let achou = false
    // a coluna toda do totem e do Ratel renascendo (até 2,8 m), com a grossura da cápsula
    for (const dy of [0.2, 0.8, 1.4, 2.0, 2.6]) {
      for (const [dx, dz] of [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]]) f.mundo.intersectionsWithPoint({ x: x + dx, y: y + dy, z: z + dz }, () => ((achou = true), false))
    }
    return achou
  }
  for (const [x, y, z] of longe) {
    let ponto = [x, z]
    for (const r of [0, 1.5, 3]) {
      const achou = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [x + Math.cos(k * 0.785) * r, z + Math.sin(k * 0.785) * r]).find(([px, pz]) => !temCaixa(px, pz) && !solido(px, y, pz) && c.alturaDaRua(px, pz) !== null && Math.abs(c.alturaDaRua(px, pz) - y) < 0.05)
      if (achou) {
        ponto = achou
        break
      }
    }
    f.checkpoint(ponto[0], y, ponto[1])
  }
}

// Trechos retos e planos da rua principal com pelo menos `minimo` metros (sem buraco):
// { x, z (meio), a, comprimento, largura, topo, inicio (índice em principal) }
export function trechosRetos(c, minimo = 16, { depoisDe = 25 } = {}) {
  const P = c.principal
  const lista = []
  let ini = 0
  for (let i = 1; i <= P.length; i++) {
    const a = P[ini]
    const b = P[i]
    const continua = b && Math.abs(b.a - a.a) < 0.01 && b.topo === a.topo && b.largura === a.largura && Math.hypot(b.x - P[i - 1].x, b.z - P[i - 1].z) < 1.5 && !c.noFuro(b.x, b.z, 1)
    if (continua) continue
    const n = i - ini
    if (n >= minimo && ini >= depoisDe) {
      lista.push({ x: (P[ini].x + P[i - 1].x) / 2, z: (P[ini].z + P[i - 1].z) / 2, a: a.a, comprimento: n, largura: a.largura, topo: a.topo, inicio: ini })
    }
    ini = i
  }
  return lista
}

// ======================= TRECHO 2D (estilo Crash, visto de lado) =======================
// Cai no bueiro-portal do fim de um ramal (['buraco', …, { portal: true }]) → trecho em
// x = X…, z = Z, com a câmera de lado (f.lado2D, ver Jogo.js) → o bueiro do fim devolve na
// rua principal, logo depois da boca desse ramal. O layout é de cada fase:
// { X, Z, chao: [[x1, x2, topo]], ressaltos: [[x1, x2, topo]], moveis: [[x, y, amplitude, vel, eixo]],
//   saida: [x1, x2], fim, placas: [[x, texto, cor]], corBueiro, abismo,
//   coleta(f, X, Z, moedas), inimigos(f, X, Z, altura) }
export function trecho2D(f, c, L) {
  const entrada = c.furos.find((h) => h.portal)
  if (!entrada) return
  const X = L.X ?? 400
  const Z = L.Z ?? 400
  const plano = { z: Z, distancia: 9.5 }
  const bloco = (x1, x2, topo, extra = {}) => ({ x: (x1 + x2) / 2, z: Z, a: Math.PI / 2, comprimento: x2 - x1, largura: 3, topo, ...extra })
  const pisos = [] // [x1, x2, topo] em coordenadas do mundo, pra altura2D
  for (const [x1, x2, topo] of L.chao) {
    const b = bloco(X + x1, X + x2, topo)
    c.piso(b, 0, 0, b.largura, b.comprimento)
    c.asfalto(b)
    pisos.push([X + x1, X + x2, topo])
  }
  for (const [x1, x2, topo] of L.ressaltos ?? []) {
    const b = bloco(X + x1, X + x2, topo)
    colocar(f, pisoArcade, { largura: 3, comprimento: x2 - x1, topo, base: topo - 0.5, frisoFrente: false, frisoTras: false }, { x: b.x, z: Z, rotY: Math.PI / 2 })
    c.asfalto(b)
  }
  for (const [x, y, amplitude, vel, eixo = 'x'] of L.moveis ?? []) {
    f.plataformaMovel(X + x, y, Z, 2.4, 0.5, 2.4, eixo === 'x' ? [1, 0, 0] : [0, 1, 0], amplitude, vel)
  }
  const [s1, s2] = L.saida
  const saida = bloco(X + s1, X + s2, 0, { buraco: { lateral: 0, raio: 1.15, portal: true } })
  c.buracoNaRua(saida)
  pisos.push([X + s1, X + (s1 + s2) / 2 - 1.3, 0], [X + (s1 + s2) / 2 + 1.3, X + s2, 0])
  const fim = L.fim ?? s2 + 2
  const ultimo = bloco(X + s2, X + fim, 0)
  c.piso(ultimo, 0, 0, 3, fim - s2)
  c.asfalto(ultimo)
  pisos.push([X + s2, X + fim, 0])

  // fundo: muro com grafite, letreiros da fase e as paredes das pontas
  for (let x = -4; x < fim + 2; x += 8) colocar(f, paredeTijolo, { largura: 8.2, altura: 22, espessura: 1, tijolo: Math.abs(x) % 3 }, { x: X + x + 4, y: FUNDO, z: Z - 1.8 })
  colocar(f, paredeTijolo, { largura: 6, altura: 22, espessura: 1 }, { x: X - 3.5, y: FUNDO, z: Z, rotY: Math.PI / 2 })
  colocar(f, paredeTijolo, { largura: 6, altura: 22, espessura: 1 }, { x: X + fim + 0.5, y: FUNDO, z: Z, rotY: -Math.PI / 2 })
  colocar(f, grafitePalavra, {}, { x: X + 8, y: 3.2, z: Z - 1.75 })
  colocar(f, grafitePalavra, { largura: 4.4 }, { x: X + fim * 0.62, y: 5.6, z: Z - 1.75 })
  for (const [x, texto, cor] of L.placas ?? []) {
    const placa = colocar(f, letreiroNeon, { texto, cor }, { x: X + x, y: 4.2, z: Z - 1.75 })
    c.neons.push({ posicao: placa.localToWorld(new THREE.Vector3(0, 0, 1.4)), cor: new THREE.Color(cor), forca: 16 })
  }
  for (const x of [6, fim * 0.45, fim * 0.75]) colocar(f, bueiro, { cor: L.corBueiro ?? 0x8ad6a0 }, { x: X + x, y: 0.03, z: Z + 0.6 })
  colocar(f, fundoAbismo, { largura: fim + 16, comprimento: 12, cor: L.abismo ?? 0x1f6f4a }, { x: X + fim / 2, y: FUNDO + 0.05, z: Z })

  // chão do trecho no ponto (os personagens daqui usam isto no lugar da rua)
  const altura2D = (x, z) => {
    if (Math.abs(z - Z) > 1.2) return null
    let topo = null
    for (const [a, b, t] of pisos) if (x >= a + 0.3 && x <= b - 0.3) topo = Math.max(topo ?? -Infinity, t)
    return topo
  }
  L.coleta?.(f, X, Z, c.moedas)
  L.inimigos?.(f, X, Z, altura2D)

  // volta: rua principal, logo depois da boca do ramal que leva ao bueiro
  const boca = c.rota.blocos
    .filter((b) => b.bocas)
    .map((b) => b.bocas.map((bc) => ({ b, bc, p: c.noBloco(b, 0, bc.centro) })))
    .flat()
    .reduce((m, o) => (Math.hypot(o.p[0] - entrada.x, o.p[1] - entrada.z) < Math.hypot(m.p[0] - entrada.x, m.p[1] - entrada.z) ? o : m))
  const [vx, vz] = c.noBloco(boca.b, 0, Math.min(boca.b.comprimento / 2 - 0.5, boca.bc.centro + boca.bc.largura / 2 + 1))
  const volta = new THREE.Vector3(vx, boca.b.topo + 1.5, vz)
  const comeco = new THREE.Vector3(X + 1, 3.5, Z)
  ;(f.ocupados ??= []).push(volta) // sem checkpoint automático em cima da volta

  let checkpointAntes = null
  const levar = (j, destino, lado2D) => {
    j.corpo.setTranslation(destino, true)
    j.corpo.setNextKinematicTranslation(destino)
    j.velocidade.set(0, 0, 0)
    // indo pro 2D: lembra o checkpoint; voltando: o da rua volta a valer (não regride pra boca do ramal)
    if (lado2D) {
      checkpointAntes = j.checkpoint.clone()
      j.checkpoint.set(destino.x, Math.max(destino.y, 1.5), destino.z)
    } else j.checkpoint.copy(checkpointAntes ?? destino)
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
