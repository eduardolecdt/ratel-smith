import * as THREE from 'three'
import { GRAFITES } from '../fases/recursosHub'
import { janela, escadaIncendio, cano, grafite, letreiroLoja, seloNumero, placaBandeira, luminariaGrade } from './fachada'
import { fliperama, toldo, lanterna, balcaoNoodles, pilhaPneus, tambor, caixaFerramentas, marquise, tapete, vasoPlanta, pilhaBarris, banqueta, lousa, cordaoIsolamento, pilhaCaixasSom } from './lojas'
import { manchaOleo } from './rua'
import { porta, correnteCadeado } from './portas'
import { portalLoja, cristal } from './portais'

// Fachada de loja do hub: prédio de tijolo com a porta-portal da fase no meio, vizinhos dos
// lados, janelas, escada de incêndio, cano, grafites, letreiro e os adereços do tema.
// Tudo aqui é montado com outros componentes: mudou um deles, muda em todas as lojas.
//
// userData: { portal: { porta, entrada, frente }, luz, topos } — pontos no espaço do componente

export const PORTA = { largura: 2.4, altura: 3.2, fundo: 1.4 }
const PROFUNDIDADE = 3
const DEGRAU = PORTA.largura + 0.4 // largura do degrau da porta (os adereços ficam fora dele)
const ESTILO_PORTA = { ARCADE: 'vidro', NOODLES: 'shoji', GARAGE: 'garagem', HOTEL: 'hotel', BAR: 'bar', CLUB: 'club' }

// Adereços do tema, fora do vão da porta e do degrau (|x| > 1,4). s: lado do cano (+1 ou -1)
const XL = 1.85 // centro dos adereços laterais
function aderecos(k, g, nome, cor, aceso, s) {
  const por = (c, o, pos) => k.usar(c, o, g, pos)
  if (nome === 'ARCADE') {
    por(fliperama, { corTela: k.PALETA.rosa, aceso }, { x: s * XL, z: 0.38 })
    por(fliperama, { corTela: k.PALETA.azul, aceso }, { x: -s * XL, z: 0.38 })
  } else if (nome === 'NOODLES') {
    por(toldo, {}, { y: 3.575 }) // origem do toldo = borda de cima, encostada na parede
    for (let i = 0; i < 4; i++) por(lanterna, { cor: i % 2 ? 0xff5a3a : 0xffa040, aceso }, { x: -1.2 + i * 0.8, y: 3.05, z: 0.9 })
    // 1,2 m de balcão: um pouco mais pra fora que os outros, senão o tampo encosta no batente
    por(balcaoNoodles, { largura: 1.2 }, { x: s * 1.95, z: 0.4 })
  } else if (nome === 'GARAGE') {
    por(pilhaPneus, {}, { x: s * XL, z: 0.42 })
    por(tambor, {}, { x: -s * XL, z: 0.35 })
    por(caixaFerramentas, {}, { x: -s * XL, y: 0.88, z: 0.35 })
    por(manchaOleo, {}, { x: 0.4, z: 1.4 })
  } else if (nome === 'HOTEL') {
    por(marquise, { aceso })
    por(tapete, {}, { z: 1.2 })
    for (const x of [-XL, XL]) por(vasoPlanta, {}, { x, z: 0.4 })
  } else if (nome === 'BAR') {
    por(pilhaBarris, {}, { x: s * XL, z: 0.75 })
    for (const z of [0.5, 1.2]) por(banqueta, {}, { x: -s * XL, z })
    por(lousa, {}, { x: s * 2.5, z: 1.0, rotY: -s * 0.5 })
  } else if (nome === 'CLUB') {
    for (const x of [-1.075, 1.075]) por(cordaoIsolamento, {}, { x, z: 1.55 })
    por(pilhaCaixasSom, { cor, aceso }, { x: s * XL, z: 0.38 })
  }
}

export const fachadaLoja = {
  id: 'fachadaLoja',
  nome: 'Fachada de loja',
  categoria: 'Prédios',
  opcoes: { numero: 1, nome: 'ARCADE', cor: 0xf72585, liberado: true, concluido: false, base: 0, largura: 10.39 },
  variantes: [
    { nome: 'Loja NOODLES', opcoes: { numero: 2, nome: 'NOODLES', cor: 0x4cc9f0, concluido: true } },
    { nome: 'Loja GARAGE', opcoes: { numero: 3, nome: 'GARAGE', cor: 0xb5e48c } },
    { nome: 'Loja HOTEL', opcoes: { numero: 4, nome: 'HOTEL', cor: 0xa64dff } },
    { nome: 'Loja BAR', opcoes: { numero: 5, nome: 'BAR', cor: 0xff8a2b } },
    { nome: 'Loja CLUB (trancada)', opcoes: { numero: 6, nome: 'CLUB', cor: 0xff3b5c, liberado: false } }
  ],
  criar(k, o) {
    const g = k.grupo()
    const i = o.numero - 1
    const { liberado, cor, base } = o
    const tijolo = k.m('tijolo' + (i % 3))
    const tijoloVizinho = k.m('tijolo' + ((i + 1) % 3))
    const concreto = k.m('concreto')
    const metade = o.largura / 2
    const meioCentro = 2.2
    const hCentro = 9 + k.rand() * 3
    const lados = [-1, 1].map((s) => ({ s, h: 7.5 + k.rand() * 6, recuo: -0.35 - k.rand() * 0.3 }))
    const topos = []

    // Bloco central com o vão da porta
    const larguraUmbral = meioCentro - PORTA.largura / 2
    const sy = hCentro - base
    const bloco = (w, h, d, mat, x, y, z) => {
      k.caixa(g, w, h, d, mat, x, y, z, { uv: true })
      k.colisor(g, x, y, z, w, h, d)
    }
    for (const s of [-1, 1]) bloco(larguraUmbral, sy, PROFUNDIDADE, tijolo, s * (PORTA.largura / 2 + larguraUmbral / 2), base + sy / 2, -PROFUNDIDADE / 2)
    const hVerga = hCentro - PORTA.altura
    bloco(PORTA.largura, hVerga, PROFUNDIDADE, tijolo, 0, PORTA.altura + hVerga / 2, -PROFUNDIDADE / 2)
    k.caixa(g, PORTA.largura, PORTA.altura, 0.3, k.m('escuro'), 0, PORTA.altura / 2, -PORTA.fundo - 0.15, { sombra: false })
    k.colisor(g, 0, PORTA.altura / 2, -PORTA.fundo - 0.15, PORTA.largura, PORTA.altura, 0.3)
    // tampa o resto do vão atrás do fundo escuro (senão, por trás, vê-se um nicho preto)
    const atras = PROFUNDIDADE - PORTA.fundo - 0.3
    k.caixa(g, PORTA.largura, PORTA.altura, atras, tijolo, 0, PORTA.altura / 2, -PROFUNDIDADE + atras / 2, { uv: true })
    k.caixa(g, 2 * meioCentro + 0.3, 0.4, 0.45, concreto, 0, hCentro, 0.05) // beiral
    k.caixa(g, DEGRAU, 0.12, 0.7, concreto, 0, 0.06, 0.25, { sombra: false }) // degrau

    // Escada de incêndio de um lado, cano do outro
    const ladoEscada = lados[i % 2]
    const ladoCano = lados[(i + 1) % 2]
    const temEscada = ladoEscada.h > 8

    // Prédios vizinhos (alturas e recuos diferentes)
    for (const lado of lados) {
      const w = metade - meioCentro
      const x = lado.s * (meioCentro + w / 2)
      const sl = lado.h - base
      bloco(w, sl, PROFUNDIDADE, tijoloVizinho, x, base + sl / 2, lado.recuo - PROFUNDIDADE / 2)
      k.caixa(g, w + 0.1, 0.35, 0.4, concreto, x, lado.h, lado.recuo + 0.05)
      lado.x = x
      lado.w = w
      // sem ar-condicionado atrás da escada de incêndio (atravessaria o patamar)
      const semAr = lado === ladoEscada && temEscada
      for (let y = 4.9; y < lado.h - 1.2; y += 2.8) k.usar(janela, semAr ? { arCondicionado: false } : {}, g, { x, y, z: lado.recuo })
      topos.push(new THREE.Vector3(lado.s * metade * 0.9, lado.h - 0.2, lado.recuo + 0.1))
    }
    // a 1ª fileira do meio fica logo acima do letreiro: ar-condicionado ali cobriria o logo
    for (let y = 6.9; y < hCentro - 1.2; y += 2.8) for (const x of [-1.1, 1.1]) k.usar(janela, y < 7.5 ? { arCondicionado: false } : {}, g, { x, y })

    if (temEscada) {
      const andares = []
      for (let y = 4.1; y < ladoEscada.h - 2.2; y += 2.8) andares.push(y)
      k.usar(escadaIncendio, { largura: ladoEscada.w - 0.3, andares }, g, { x: ladoEscada.x, z: ladoEscada.recuo })
    }
    const xc = ladoCano.x + ladoCano.s * (ladoCano.w / 2 - 0.35)
    const zc = ladoCano.recuo + 0.12
    const sc = ladoCano.s
    k.usar(cano, {
      pontos: [
        [xc, ladoCano.h + 0.1, zc - 0.1],
        [xc, ladoCano.h - 0.4, zc],
        [xc, 4.2, zc],
        [xc, 3.6, zc + 0.05],
        [xc - sc * 0.6, 3.3, zc + 0.05],
        [xc - sc * 1.6, 3.3, zc + 0.05],
        [xc - sc * 2.1, 2.9, zc + 0.05],
        [xc - sc * 2.1, 0.4, zc + 0.05],
        [xc - sc * 2.1, 0.05, zc + 0.3]
      ]
    }, g)

    // Grafites: i e i+2 (com i+3 a loja da frente, do outro lado do pátio, repetia o par)
    k.usar(grafite, { nome: GRAFITES[i % GRAFITES.length] }, g, { x: ladoEscada.x, y: 2.05, z: ladoEscada.recuo })
    // o do lado do cano termina antes do cano que desce (|x| 2,745)
    k.usar(grafite, { nome: GRAFITES[(i + 2) % GRAFITES.length], altura: 1.35, larguraMax: 2.1 }, g, { x: ladoCano.x + sc * 0.29, y: 2.15, z: ladoCano.recuo })

    // A porta da loja = portal da fase
    const portal = k.usar(portalLoja, { cor, liberado, ...PORTA, soleira: 0.12 }, g)
    const p = k.usar(porta, { estilo: ESTILO_PORTA[o.nome] ?? 'vidro', cor, liberado, largura: PORTA.largura, altura: PORTA.altura }, g)
    if (!liberado) {
      k.usar(correnteCadeado, {}, g)
      k.usar(luminariaGrade, { altura: PORTA.altura, degrau: DEGRAU }, g)
    }

    // Trancada: o letreiro sobe um pouco pra luminária de cima da porta não cobrir o logo
    const yLetreiro = liberado ? 3.72 : 4.0
    k.usar(letreiroLoja, { nome: o.nome, numero: o.numero, cor, aceso: liberado }, g, { y: yLetreiro })
    k.usar(seloNumero, { numero: o.numero, cor, aceso: liberado }, g, { x: -sc * 1.7, y: 2.55 })
    aderecos(k, g, o.nome, cor, liberado, sc)

    // Placa de bandeira: entre o topo do logo (até 2 m de altura) e o beiral; encolhe se não couber
    const placa = k.usar(placaBandeira, { texto: o.nome, cor, aceso: liberado, pisca: o.nome === 'BAR' }, g, { x: sc * (meioCentro - 0.1) })
    const hPlaca = placa.userData.altura
    const pe = yLetreiro + 2 + 0.2
    const teto = hCentro - 0.35
    const escala = Math.min(1, (teto - pe) / hPlaca)
    placa.scale.setScalar(escala)
    placa.position.y = pe + (hPlaca * escala) / 2

    // Fase concluída: cristal girando acima do telhado
    if (o.concluido) k.usar(cristal, { cor: k.PALETA.lima }, g, { y: hCentro + 1.0, z: 0.1 })

    g.userData.portal = { porta: p.userData.api, entrada: new THREE.Vector3(0, 0.9, -0.5), frente: new THREE.Vector3(0, 0, 1.1) }
    g.userData.luz = portal.userData.luz ?? null
    g.userData.topos = topos
    return g
  }
}
