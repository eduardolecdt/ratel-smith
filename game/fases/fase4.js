import { PALETA } from '../componentes/kit'
import { marquise, tapete, vasoPlanta, posteLatao } from '../componentes/lojas'
import { cacamba, lataLixo, sacoLixo, pontoDeLixo, manchaOleo, bueiro } from '../componentes/rua'
import { montarCidade, ambienteDoTema, sortearBuracos, coletaveis, escaladas, checkpoints, trecho2D, trechosRetos } from './cidadeRota'
import { policial } from './perigos'
import { loboBando } from './inimigos'

// Fase 4 (HOTEL): bairro dos hotéis baratos num noir de chuva forte. Pouca luz, neblina roxa,
// marquises acesas, caçambas pra se esconder. A porta do lobby tem segurança (vira de costas),
// as ruas têm a ronda dos policiais com lanterna (não deixe o facho te pegar) e, nas avenidas
// retas, o BANDO DO LOBÃO varre a rua de lado a lado: passe pela brecha da fileira.
// Caixa = mala de viagem; moeda = ficha de cassino.

const LARGURA = 7

export const ROTA = [
  ['reta', 14],
  ['curva', -40, 14],
  ['reta', 22],
  ['degraus', 4, 0.3, 1.4],
  ['reta', 8, { sorteio: true }],
  ['curva', 80, 12],
  ['reta', 10, { sorteio: true }],
  ['praca', 7, -60, { ramais: [[70, [['reta', 9], ['vao', 3]], { fim: 'parede' }]] }],
  ['reta', 10],
  // rua lateral que acaba num bueiro: cai nele e vai pro trecho 2D (visto de lado)
  ['ramal', -90, [['reta', 8, { largura: 5 }], ['buraco', 5, { largura: 5, raio: 1.15, portal: true }], ['reta', 3, { largura: 5 }]], { largura: 5, fim: 'parede' }],
  ['portao', 6], // porta do lobby
  ['reta', 10],
  ['curva', -70, 14],
  ['reta', 6, { largura: 3 }],
  ['vao', 2.2],
  ['reta', 6, { largura: 3 }],
  ['reta', 10, { sorteio: true }],
  ['curva', 45, 16],
  ['reta', 24],
  ['ramal', -90, [['reta', 8], ['curva', 40, 8], ['reta', 5]], { fim: 'parede' }],
  ['reta', 10, { sorteio: true }],
  ['degraus', 5, -0.3, 1.4],
  ['reta', 14],
  ['curva', -30, 18],
  ['reta', 10, { sorteio: true }],
  ['praca', 7, 0, { saida: false }] // entrada do Grand Hotel: fim da fase
]

const ROXO = 0xa64dff
const AMBAR = 0xffb347

export const TEMA = {
  largura: LARGURA,
  alturaMuro: 10,
  neon: [ROXO, AMBAR, PALETA.rosa, 0xff3b5c],
  letreiros: ['HOTEL', 'VACANCY', 'NO VACANCY', 'MOTEL', 'LOBBY', 'JAZZ', 'ROOMS', '24H', 'CASINO', 'BAR'],
  bandeiras: ['HOTEL', 'MOTEL', 'JAZZ', 'ROOMS'],
  predio: { altoExtra: 14, chanceJanela: 0.45 },
  fachada: { letreiro: 0.28, bandeira: 0.44, escada: 0.62 },
  calcada: [
    [0.22, (nf, fundo, rua, f) => fundo > 4.5 && nf(cacamba, { grafite: null, tampas: [0, f.rand() * 0.5] }, (f.rand() - 0.5) * (fundo - 3), rua, 0.05)],
    [0.36, (nf, fundo, rua, f) => nf(pontoDeLixo, {}, (f.rand() - 0.5) * (fundo - 1.5), rua, 0.4)],
    [0.46, (nf, fundo, rua, f) => nf(vasoPlanta, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.4)],
    [0.56, (nf, fundo, rua, f) => nf(lataLixo, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.35)],
    [0.64, (nf, fundo, rua, f) => nf(sacoLixo, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.3)]
  ],
  // entrada de hotel: marquise acesa, tapete e os postinhos de latão
  extraFachada: (nf, fundo, rua, alto, f) => {
    if (fundo < 5 || f.rand() > 0.22) return
    nf(marquise, { aceso: true }, 0, rua)
    nf(tapete, { largura: 1.6, comprimento: 1.8, cor: 0x5a1040 }, 0, rua + 0.01, 1)
    for (const lado of [-1, 1]) nf(posteLatao, {}, lado * 1.2, rua, 1.7)
  },
  chaoRua: [manchaOleo, bueiro, bueiro],
  poste: { cada: 17, cor: AMBAR, forca: 48, opcoes: {} },
  fio: { lampadas: 0, cor: AMBAR },
  torres: 52,
  brilhos: [[ROXO, 0.5], [AMBAR, 2.6], [PALETA.rosa, 4.6]],
  abismo: 0x22123a,
  portal: { rotulo: 'FIM', neon: ROXO },
  portaoTexto: 'LOBBY',
  caixa: 'hotel',
  moeda: 'hotel',
  plataforma: ROXO,
  chuva: { quantidade: 1700, velocidade: 19, opacidade: 0.42, cor: 0xb8a8ff }
}

export const ambienteFase4 = ambienteDoTema({
  ceu: ['#04030a', '#0f0a1e', '#1e1434', '#28183e'],
  neblina: [0x1a1230, 12, 52],
  hemisferio: [0x8a78d8, 0x1a1420, 1.6],
  sol: [0x9a8aff, 0.8],
  exposicao: 1.36,
  bloom: { strength: 0.62, radius: 0.5, threshold: 0.72 }
})

export function montarFase4(f) {
  const c = montarCidade(f, sortearBuracos(ROTA, { quantos: 3, largura: LARGURA }), TEMA)


  // Bando do Lobão nas duas retas longas (a fileira vai e volta no meio delas)
  const retas = trechosRetos(c, 20, { depoisDe: 10 })
  // nada de caixa nem fileira de moeda na faixa por onde eles passam (atravessariam a caixa)
  const naFaixa = (s) => retas.slice(0, 2).some((r) => Math.hypot(r.x - s.x, r.z - s.z) < r.comprimento / 2 + 1)
  escaladas(f, c, [0.45], { evitar: naFaixa })
  for (const r of retas.slice(0, 2)) {
    loboBando(f, { x: r.x, z: r.z, a: r.a, chao: r.topo, largura: r.largura, percurso: r.comprimento - 6, quantos: 4 })
  }

  // Ronda dos policiais com lanterna, longe dos bandos (sorteada a cada entrada)
  const vagas = c.sortearVagas(c.retas(30, 4).filter(({ s }) => retas.slice(0, 2).every((r) => Math.hypot(r.x - s.x, r.z - s.z) > r.comprimento / 2 + 6)), 4, 24)
  for (const { s } of vagas) {
    const [x, z] = c.naRua(s, (Math.random() - 0.5) * 2)
    policial(f, { x, z, rotY: s.a, altura: c.alturaDaRua, ronda: 3.5 })
  }

  // caixas e moedas por último: desviam dos personagens já colocados (f.ocupados)
  coletaveis(f, c, { moedasCada: 15, caixasCada: 13, padroes: ['dupla', 'fileira', 'torre', 'pulo', 'ferroEmBaixo'], evitar: naFaixa })

  // trecho 2D: o corredor de serviço do hotel, com um policial de ronda
  trecho2D(f, c, {
    chao: [[-2, 14, 0], [16.4, 22, 0.6], [22, 36, 0.6], [38.4, 46, 0.3]],
    ressaltos: [[26, 30, 3]],
    saida: [48.4, 58],
    placas: [[3, 'STAFF', AMBAR], [24, 'ROOM 404', ROXO], [52, 'EXIT', PALETA.rosa]],
    corBueiro: 0xb8a8ff,
    abismo: 0x22123a,
    coleta: (f, X, Z, moedas) => {
      moedas([[X + 1, 1, Z], [X + 2.2, 1, Z], [X + 3.4, 1, Z], [X + 4.6, 1, Z]])
      f.caixa(X + 8, 0, Z)
      f.pilha(X + 11, 0, Z, ['normal', 'normal'])
      moedas([[X + 15.2, 1.8, Z]])
      f.pilha(X + 24.6, 0.6, Z, ['ferro', 'ferro'])
      f.caixa(X + 27.2, 3, Z)
      f.caixa(X + 28.8, 3, Z)
      moedas([[X + 28, 4.2, Z], [X + 37.2, 1.9, Z]])
      f.caixa(X + 42, 0.3, Z, 'pulo')
      moedas([[X + 42, 3.8, Z], [X + 42, 5, Z]])
    },
    inimigos: (f, X, Z, altura) => policial(f, { x: X + 31, z: Z, rotY: Math.PI / 2, altura, ronda: 3 })
  })

  checkpoints(f, c)
  return c.finalizar()
}
