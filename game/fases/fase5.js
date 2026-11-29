import { PALETA } from '../componentes/kit'
import { toldo, banqueta, barril, pilhaBarris, lousa, vasoPlanta } from '../componentes/lojas'
import { lataLixo, sacoLixo, pilhaCaixotes, manchaOleo, bueiro } from '../componentes/rua'
import { montarCidade, ambienteDoTema, sortearBuracos, coletaveis, escaladas, checkpoints, trecho2D, trechosRetos } from './cidadeRota'
import { coelhaSkate, gatoLadrao, tartarugaCasco } from './inimigos'

// Fase 5 (BAR): rua de boteco num sábado quente. Toldos, mesas de barril na calçada, lousa do
// cardápio, varal de lâmpadas amarelas por cima da rua e a porta do bar com segurança.
// Desafios: a ZICA descendo a rua de skate em zigue-zague (gire na hora certa), o GATÃO de olho
// nas suas moedas e um CASCO DURO perto do fim. Caixa = engradado; moeda = tampinha.

const LARGURA = 8

export const ROTA = [
  ['reta', 12],
  ['degraus', 3, 0.3, 1.4],
  ['reta', 24],
  ['curva', 60, 14],
  ['reta', 10, { sorteio: true }],
  ['praca', 8, -50, { ramais: [[80, [['reta', 10], ['degraus', 3, 0.3, 1.4], ['reta', 4]], { fim: 'parede' }]] }],
  ['reta', 8, { sorteio: true }],
  ['vao', 2.6],
  ['reta', 10],
  ['portao', 6], // porta do bar
  ['reta', 12],
  ['curva', -80, 14],
  ['reta', 26],
  ['avenida', 11, 46],
  ['reta', 10, { sorteio: true }],
  ['parcour', [[2.2, 1.2, 1.6], [2.2, -1.2, 1.5, 0.3], [2.4, 0.8, 1.4, 0.6], [2.4, -0.6, 1.4, 0.9]], 2.4],
  ['reta', 12, { sorteio: true }],
  ['curva', 50, 16],
  ['reta', 14],
  // rua lateral que acaba num bueiro: cai nele e vai pro trecho 2D (visto de lado)
  ['ramal', -90, [['reta', 8, { largura: 5 }], ['buraco', 5, { largura: 5, raio: 1.15, portal: true }], ['reta', 3, { largura: 5 }]], { largura: 5, fim: 'parede' }],
  ['reta', 10],
  ['praca', 8, 0, { saida: false }] // roda de samba: fim da fase
]

const LARANJA = 0xff8a2b
const LAMPADA = 0xffd27a

// enfeite que não deve segurar nada (o toldo engolia moeda e checkpoint)
const semColisao = (g) => g.traverse((o) => o.userData.removerColisores?.())

export const TEMA = {
  largura: LARGURA,
  alturaMuro: 8,
  neon: [LARANJA, 0xffd23f, PALETA.rosa, PALETA.lima, 0xff3b5c],
  letreiros: ['BAR', 'BOTECO', 'CHOPP', 'SAMBA', 'PETISCOS', 'GELADA', 'SINUCA', 'OPEN', '24H', 'PAGODE'],
  bandeiras: ['BAR', 'CHOPP', 'SAMBA', 'BOTECO'],
  predio: { altoExtra: 6, chanceJanela: 0.65 },
  fachada: { letreiro: 0.3, bandeira: 0.5, escada: 0.56 },
  calcada: [
    // mesa de boteco: barril de mesa e duas banquetas
    [0.24, (nf, fundo, rua, f) => {
      const x = (f.rand() - 0.5) * (fundo - 2.4)
      nf(barril, {}, x, rua, 0.9)
      nf(banqueta, {}, x - 0.75, rua, 0.9)
      nf(banqueta, {}, x + 0.75, rua, 0.9)
    }],
    [0.34, (nf, fundo, rua, f) => nf(lousa, {}, (f.rand() - 0.5) * (fundo - 1.2), rua, 0.4)],
    [0.44, (nf, fundo, rua, f) => fundo > 4.5 && nf(pilhaBarris, {}, (f.rand() - 0.5) * (fundo - 2.5), rua, 0.7)],
    [0.54, (nf, fundo, rua, f) => nf(pilhaCaixotes, {}, (f.rand() - 0.5) * (fundo - 1.5), rua, 0.5)],
    [0.62, (nf, fundo, rua, f) => nf(vasoPlanta, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.4)],
    [0.7, (nf, fundo, rua, f) => nf(lataLixo, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.35)],
    [0.76, (nf, fundo, rua, f) => nf(sacoLixo, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.3)]
  ],
  extraFachada: (nf, fundo, rua, alto, f) => {
    if (f.rand() < 0.55) semColisao(nf(toldo, { largura: Math.min(3.6, fundo - 0.8), corA: ['#e07a1f', '#1f6f3a', '#c8283c'][Math.floor(f.rand() * 3)], corB: '#f2e6c8', sanefa: true }, 0, rua + 2.9))
  },
  chaoRua: [manchaOleo, bueiro],
  poste: { cada: 13, cor: LAMPADA, forca: 55, opcoes: {} },
  fio: { lampadas: 13, cor: LAMPADA }, // varal de lâmpadas da festa
  transito: { velocidade: 12, quantos: [3, 2, 2, 3], viatura: 2, taxi: 5 },
  torres: 40,
  brilhos: [[LARANJA, 0.8], [PALETA.rosa, 2.8], [0xffd23f, 4.6]],
  abismo: 0x3a1a20,
  portal: { rotulo: 'FIM', neon: LARANJA },
  portaoTexto: 'BAR',
  caixa: 'bar',
  moeda: 'bar',
  plataforma: LARANJA
}

export const ambienteFase5 = ambienteDoTema({
  ceu: ['#0b0610', '#26122a', '#552838', '#7a3a38'],
  neblina: [0x3a1e2a, 18, 70],
  hemisferio: [0xffb890, 0x2a1820, 2.2],
  sol: [0xffc08a, 1.2],
  exposicao: 1.3,
  bloom: { strength: 0.55, radius: 0.48, threshold: 0.76 }
})

export function montarFase5(f) {
  const c = montarCidade(f, sortearBuracos(ROTA, { quantos: 4, largura: LARGURA }), TEMA)


  // Zica: as duas ruas compridas são a pista dela
  const pistas = trechosRetos(c, 20, { depoisDe: 5 })
  // nada de caixa nem fileira de moeda na faixa por onde eles passam (atravessariam a caixa)
  const naFaixa = (s) => pistas.slice(0, 2).some((r) => Math.hypot(r.x - s.x, r.z - s.z) < r.comprimento / 2 + 1)
  escaladas(f, c, [0.3, 0.7], { evitar: naFaixa })
  for (const r of pistas.slice(0, 2)) coelhaSkate(f, { x: r.x, z: r.z, a: r.a, chao: r.topo, comprimento: r.comprimento - 3, largura: r.largura, velocidade: 10 })

  const foraDasPistas = ({ s }) => pistas.slice(0, 2).every((r) => Math.hypot(r.x - s.x, r.z - s.z) > r.comprimento / 2 + 5)
  const vagas = c.sortearVagas(c.retas(20, 3).filter(foraDasPistas), 3, 28)
  vagas.forEach(({ s }, i) => {
    if (i < 2) {
      const lado = Math.random() < 0.5 ? -1 : 1
      const [x, z] = c.naRua(s, lado * (s.largura / 2 - 1.7)) // longe da calçada
      gatoLadrao(f, { x, z, rotY: s.a - (Math.PI / 2) * lado, altura: c.alturaDaRua })
    } else {
      const [x, z] = c.naRua(s)
      tartarugaCasco(f, { x, z, rotY: s.a, altura: c.alturaDaRua })
    }
  })

  // caixas e moedas por último: desviam dos personagens já colocados (f.ocupados)
  coletaveis(f, c, { moedasCada: 14, caixasCada: 12, padroes: ['fileira', 'pulo', 'cruz', 'dupla', 'torre'], evitar: naFaixa })

  // trecho 2D: a adega do bar, com a Zica descendo de skate (pule por cima ou suba no ressalto alto)
  trecho2D(f, c, {
    chao: [[-2, 12, 0], [14.4, 40, 0], [43, 50, 0.4]],
    ressaltos: [[20, 23, 3.2], [30, 33, 3.2]], // altos: a Zica passa por baixo; sobe com pulo duplo
    saida: [52.4, 62],
    placas: [[3, 'ADEGA', LARANJA], [26, 'CHOPP', 0xffd23f], [56, 'EXIT', PALETA.rosa]],
    corBueiro: 0xffd8a0,
    abismo: 0x3a1a20,
    coleta: (f, X, Z, moedas) => {
      moedas([[X + 1, 1, Z], [X + 2.2, 1, Z], [X + 3.4, 1, Z]])
      f.pilha(X + 7, 0, Z, ['normal', 'normal', 'normal'])
      moedas([[X + 13.2, 1.6, Z]])
      f.pilha(X + 18.8, 0, Z, ['ferro', 'ferro'])
      f.caixa(X + 21.5, 3.2, Z)
      f.caixa(X + 31.5, 3.2, Z)
      moedas([[X + 21.5, 4.4, Z], [X + 26.5, 4.6, Z], [X + 31.5, 4.4, Z], [X + 41.5, 1.8, Z]])
      f.caixa(X + 46, 0.4, Z, 'pulo')
      moedas([[X + 46, 4.2, Z], [X + 46, 5.4, Z]])
    },
    inimigos: (f, X, Z, altura) => coelhaSkate(f, { x: X + 27, z: Z, a: Math.PI / 2, chao: 0, comprimento: 22, largura: 2.2, velocidade: 8.5, ollie: false })
  })

  checkpoints(f, c)
  return c.finalizar()
}
