import { PALETA } from '../componentes/kit'
import { colocar } from '../componentes/colocar'
import { lanterna, toldo, balcaoNoodles, vasoPlanta, banqueta } from '../componentes/lojas'
import { lataLixo, sacoLixo, pilhaCaixotes, bueiro, manchaOleo } from '../componentes/rua'
import * as THREE from 'three'
import { montarCidade, ambienteDoTema, sortearBuracos, coletaveis, escaladas, checkpoints, trecho2D } from './cidadeRota'
import { gatoLadrao, raposaSpray } from './inimigos'

// Fase 2 (NOODLES): bairro japonês na garoa. Vielas estreitas com escadarias, lanternas vermelhas
// penduradas, balcões de lámen na calçada, passarela com plataforma que vai e vem e um parcour.
// Desafios: o GATÃO (de tocaia na calçada, rouba moedas e foge) e a RAPOSA lá no alto das sacadas,
// jogando lata de spray onde o Ratel vai estar. Caixa = entrega de lámen; moeda = 5 ienes furada.

const LARGURA = 6

export const ROTA = [
  ['reta', 14],
  ['degraus', 5, 0.3, 1.3],
  ['reta', 8, { sorteio: true }],
  ['curva', -60, 12],
  ['reta', 10],
  ['vao', 2.4],
  ['reta', 8, { sorteio: true }],
  ['praca', 7, 60, { ramais: [[-80, [['reta', 8], ['degraus', 3, 0.3, 1.3], ['reta', 4]], { fim: 'parede' }]] }],
  ['reta', 8],
  ['degraus', 6, 0.3, 1.2],
  ['reta', 6, { largura: 3 }], // passarela entre os prédios
  ['movel', 7, { velocidade: 1.1 }],
  ['reta', 6, { largura: 3 }],
  ['vao', 2],
  ['reta', 9, { sorteio: true }],
  ['curva', 70, 14],
  ['reta', 14],
  ['ramal', -90, [['reta', 10], ['vao', 3]], { fim: 'parede' }],
  ['reta', 8, { sorteio: true }],
  ['degraus', 4, -0.3, 1.4],
  ['reta', 12],
  ['parcour', [[2, -1, 1.6], [2.2, 1, 1.4, 0.3], [2.2, -0.5, 1.4, 0.6]], 2.2],
  ['reta', 10, { sorteio: true }],
  ['curva', -45, 16],
  ['reta', 16],
  // rua lateral que acaba num bueiro: cai nele e vai pro trecho 2D (visto de lado)
  ['ramal', 90, [['reta', 8, { largura: 5 }], ['buraco', 5, { largura: 5, raio: 1.15, portal: true }], ['reta', 3, { largura: 5 }]], { largura: 5, fim: 'parede' }],
  ['praca', 7, -70],
  ['reta', 12, { sorteio: true }],
  ['curva', 40, 12],
  ['reta', 10],
  ['praca', 7, 0, { saida: false }] // largo do restaurante: fim da fase
]

const VERMELHO = 0xd8283a

// enfeite que não deve segurar nada (o toldo engolia moeda e checkpoint)
const semColisao = (g) => g.traverse((o) => o.userData.removerColisores?.())

export const TEMA = {
  largura: LARGURA,
  alturaMuro: 8,
  neon: [PALETA.azul, PALETA.rosa, 0xf4f4f4, VERMELHO, 0x7ad8ff],
  letreiros: ['RAMEN', 'ラーメン', 'NOODLES', 'UDON', '居酒屋', 'SUSHI', 'KARAOKE', 'SAKE', '24H', 'OPEN'],
  bandeiras: ['RAMEN', 'SAKE', 'OPEN', 'SUSHI'],
  predio: { altoExtra: 8, chanceJanela: 0.7 },
  fachada: { letreiro: 0.34, bandeira: 0.52, escada: 0.6 },
  calcada: [
    [0.16, (nf, fundo, rua, f) => fundo > 4.5 && nf(balcaoNoodles, { largura: 1 }, (f.rand() - 0.5) * (fundo - 2.5), rua, 0.5)],
    [0.3, (nf, fundo, rua, f) => nf(vasoPlanta, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.4)],
    [0.42, (nf, fundo, rua, f) => nf(pilhaCaixotes, {}, (f.rand() - 0.5) * (fundo - 1.5), rua, 0.5)],
    [0.52, (nf, fundo, rua, f) => nf(banqueta, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.45)],
    [0.62, (nf, fundo, rua, f) => nf(lataLixo, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.35)],
    [0.7, (nf, fundo, rua, f) => nf(sacoLixo, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.3)]
  ],
  // toldo listrado e um par de lanternas de papel na porta das lojas
  extraFachada: (nf, fundo, rua, alto, f, g, neons) => {
    if (f.rand() < 0.45) semColisao(nf(toldo, { largura: Math.min(3.4, fundo - 1), corA: f.rand() < 0.5 ? '#c8283c' : '#1f3f8a', corB: '#efe6d8' }, 0, rua + 2.9))
    if (f.rand() < 0.5) {
      for (const lado of [-1, 1]) {
        const l = nf(lanterna, { cor: 0xff4a3a }, lado * Math.min(1.6, fundo / 2 - 0.6), rua + 2.6, 0.35)
        if (lado > 0) neons.push({ posicao: l.localToWorld(new THREE.Vector3(0, 0, 0.6)), cor: new THREE.Color(0xff5a3a), forca: 9 })
      }
    }
  },
  chaoRua: [manchaOleo, bueiro],
  poste: { cada: 14, cor: 0xfff0d8, forca: 50, opcoes: {} },
  fio: { lampadas: 9, cor: 0xff4a3a }, // varal de lanternas vermelhas
  transito: { velocidade: 11, quantos: [2, 2, 2, 2], viatura: -1, taxi: 1 },
  torres: 40,
  brilhos: [[PALETA.azul, 0.6], [VERMELHO, 2.6], [PALETA.rosa, 4.4]],
  abismo: 0x123050,
  portal: { rotulo: 'FIM', neon: PALETA.azul },
  caixa: 'noodles',
  moeda: 'noodles',
  plataforma: PALETA.azul,
  chuva: { quantidade: 900, velocidade: 12, opacidade: 0.28, cor: 0xa8c8ff }
}

export const ambienteFase2 = ambienteDoTema({
  ceu: ['#040814', '#0e1d38', '#1d3556', '#2e3c5e'],
  neblina: [0x16243e, 16, 66],
  hemisferio: [0x9ab8f0, 0x20202e, 2.1],
  sol: [0x9ec0ff, 1.05],
  exposicao: 1.32,
  bloom: { strength: 0.6, radius: 0.5, threshold: 0.74 }
})

export function montarFase2(f) {
  const c = montarCidade(f, sortearBuracos(ROTA, { quantos: 3, largura: LARGURA }), TEMA)


  // escaladas (3): lá em cima das duas primeiras fica uma Raposa
  const topos = escaladas(f, c, [0.35, 0.6, 0.85], { livres: [0, 1] })
  // (nenhuma Raposa perto de onde o Ratel nasce: ninguém morre parado no começo)
  for (const t of topos.filter((t) => t.livre && Math.hypot(t.x, t.z - 5) > 40)) raposaSpray(f, { ...t, altura: c.alturaDaRua })

  // Gatões de tocaia na beira da calçada, sorteados a cada entrada
  const vagas = c.sortearVagas(c.retas(30, 3), 3, 30)
  for (const { s } of vagas) {
    const lado = Math.random() < 0.5 ? -1 : 1
    const [x, z] = c.naRua(s, lado * (s.largura / 2 - 1.7)) // longe da calçada (balcões, vasos)
    gatoLadrao(f, { x, z, rotY: s.a + Math.PI / 2 * -lado, altura: c.alturaDaRua })
    // isca: moedas logo antes dele
    const [mx, mz] = c.naRua(s, lado * 0.6, -3)
    c.moedas([[mx, s.topo + 1, mz]])
  }

  // caixas e moedas por último: desviam dos personagens já colocados (f.ocupados)
  coletaveis(f, c, { moedasCada: 14, caixasCada: 12, padroes: ['fileira', 'pulo', 'dupla', 'cruz', 'torre'] })

  // trecho 2D: a cozinha do restaurante, com o Gatão lá dentro
  trecho2D(f, c, {
    chao: [[-2, 10, 0], [12.4, 18, 0.6], [23.5, 31, 0], [31, 42, 0], [44.4, 50, 0.3]],
    ressaltos: [[34, 38, 2.4]],
    moveis: [[20.75, 0.35, 1.1, 1.4]],
    saida: [52.6, 62],
    placas: [[3, 'KITCHEN', PALETA.azul], [27, 'ラーメン', PALETA.rosa], [56, 'EXIT', VERMELHO]],
    corBueiro: 0xe8eef8,
    abismo: 0x123050,
    coleta: (f, X, Z, moedas) => {
      moedas([[X + 1, 1, Z], [X + 2.2, 1, Z], [X + 3.4, 1, Z]])
      f.caixa(X + 6, 0, Z)
      f.caixa(X + 8, 0, Z, 'pulo')
      moedas([[X + 8, 3.8, Z], [X + 8, 5, Z], [X + 11.2, 1.8, Z]])
      f.pilha(X + 15, 0.6, Z, ['normal', 'normal'])
      moedas([[X + 20.75, 1.8, Z]])
      f.caixa(X + 33, 0, Z, 'ferro')
      f.caixa(X + 35.2, 2.4, Z)
      f.caixa(X + 36.8, 2.4, Z)
      f.pilha(X + 46, 0.3, Z, ['ferro', 'normal'])
      moedas([[X + 42.6, 1.6, Z], [X + 43.2, 2.1, Z], [X + 51.3, 1.9, Z]])
    },
    inimigos: (f, X, Z, altura) => gatoLadrao(f, { x: X + 28, z: Z, rotY: -Math.PI / 2, altura, alcance: 3.5 })
  })

  checkpoints(f, c)
  return c.finalizar()
}
