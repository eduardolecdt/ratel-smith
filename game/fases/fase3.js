import { PALETA } from '../componentes/kit'
import { pilhaPneus, tambor, barril, pilhaBarris, caixaFerramentas } from '../componentes/lojas'
import { cacamba, hidrante, manchaOleo, bueiro, tampaBueiro } from '../componentes/rua'
import { montarCidade, ambienteDoTema, sortearBuracos, coletaveis, escaladas, checkpoints, trecho2D, trechosRetos } from './cidadeRota'
import { tartarugaCasco, rinoInvestida } from './inimigos'

// Fase 3 (GARAGE): oficinas e ferro-velho no fim de tarde poluído. Ruas largas, duas avenidas
// de trânsito pesado, pneus, tambores e barris pela calçada, poste de sódio alaranjado.
// Desafios: CASCO DURO (casco que desliza e quica) e o RINO (investe em linha reta: saia da faixa).
// Caixa = caixote de ferramentas; moeda = porca sextavada.

const LARGURA = 8

export const ROTA = [
  ['reta', 16],
  ['curva', 30, 20],
  ['reta', 14, { sorteio: true }],
  ['avenida', 12, 52],
  ['reta', 20],
  ['curva', -70, 14],
  ['reta', 10, { sorteio: true }],
  ['degraus', 3, 0.4, 1.6],
  ['reta', 14],
  ['praca', 8, 80, { ramais: [[-90, [['reta', 10], ['curva', 30, 10], ['reta', 6]], { fim: 'parede' }]] }],
  ['reta', 10, { sorteio: true }],
  ['vao', 2.6],
  ['reta', 18],
  // rua lateral que acaba num bueiro: cai nele e vai pro trecho 2D (visto de lado)
  ['ramal', 90, [['reta', 8, { largura: 5 }], ['buraco', 5, { largura: 5, raio: 1.15, portal: true }], ['reta', 3, { largura: 5 }]], { largura: 5, fim: 'parede' }],
  ['movel', 8, { velocidade: 0.9 }],
  ['reta', 12, { sorteio: true }],
  ['curva', -50, 18],
  ['avenida', 12, 52],
  ['reta', 18],
  ['reta', 10, { sorteio: true }],
  ['curva', 60, 14],
  ['reta', 20],
  ['ramal', 90, [['reta', 9], ['degraus', 3, 0.3, 1.4], ['reta', 5]], { fim: 'parede' }],
  ['degraus', 4, -0.3, 1.5],
  ['reta', 10],
  ['praca', 8, 0, { saida: false }] // pátio do ferro-velho: fim da fase
]

const SODIO = 0xffad55

export const TEMA = {
  largura: LARGURA,
  alturaMuro: 8,
  neon: [PALETA.lima, 0xffd23f, 0xff8a2b, PALETA.azul],
  letreiros: ['GARAGE', 'OFICINA', 'PNEUS', 'AUTO', 'TURBO', 'FUNILARIA', 'OIL', '24H', 'MOTOR', 'TUNING'],
  bandeiras: ['PNEUS', 'OIL', 'AUTO', 'GARAGE'],
  coresCarro: [0x8a2b1f, 0x3a3a40, 0xd9792b, 0x5a6a3a, 0xc8c8cc, 0x2a4a6a, 0xe0b020],
  predio: { altoExtra: 7, chanceJanela: 0.4 },
  fachada: { letreiro: 0.26, bandeira: 0.4, escada: 0.56 },
  calcada: [
    [0.16, (nf, fundo, rua, f) => nf(pilhaPneus, { quantidade: 3 + Math.floor(f.rand() * 3) }, (f.rand() - 0.5) * (fundo - 1.5), rua, 0.6)],
    [0.3, (nf, fundo, rua, f) => nf(tambor, {}, (f.rand() - 0.5) * (fundo - 1.2), rua, 0.5)],
    [0.4, (nf, fundo, rua, f) => fundo > 4.5 && nf(pilhaBarris, {}, (f.rand() - 0.5) * (fundo - 2.5), rua, 0.7)],
    [0.5, (nf, fundo, rua, f) => nf(caixaFerramentas, {}, (f.rand() - 0.5) * (fundo - 1.2), rua, 0.45)],
    [0.62, (nf, fundo, rua, f) => fundo > 4.5 && nf(cacamba, { grafite: f.rand() < 0.4 ? 'grafiteTags' : null }, (f.rand() - 0.5) * (fundo - 3), rua, 0.05)],
    [0.7, (nf, fundo, rua, f) => nf(barril, { deitado: f.rand() < 0.5 }, (f.rand() - 0.5) * (fundo - 1.2), rua, 0.5)],
    [0.76, (nf, fundo, rua, f) => nf(hidrante, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.5)]
  ],
  chaoRua: [manchaOleo, manchaOleo, bueiro, tampaBueiro],
  poste: { cada: 12, cor: SODIO, forca: 60, opcoes: {} },
  fio: { lampadas: 0, cor: SODIO },
  transito: { velocidade: 14, quantos: [3, 3, 3, 3], viatura: 4, taxi: -1 },
  torres: 34,
  brilhos: [[0xff8a2b, 0.2], [0xffd23f, 1.4], [0xa64dff, 3.6]],
  abismo: 0x4a2a1a,
  pracaNevoa: true,
  portal: { rotulo: 'FIM', neon: PALETA.lima },
  caixa: 'garage',
  moeda: 'garage',
  plataforma: 0xffd23f
}

export const ambienteFase3 = ambienteDoTema({
  ceu: ['#140c1c', '#3a1a2c', '#9a4a36', '#d8834a'],
  neblina: [0x5a3030, 22, 82],
  hemisferio: [0xffc890, 0x302028, 2.3],
  sol: [0xffb070, 1.45],
  exposicao: 1.25,
  bloom: { strength: 0.42, radius: 0.42, threshold: 0.8 }
})

export function montarFase3(f) {
  const c = montarCidade(f, sortearBuracos(ROTA, { quantos: 4, largura: LARGURA }), TEMA)

  escaladas(f, c, [0.35, 0.8])

  // Rinos: plantados no fim das retas longas, olhando pra quem vem
  const retas = trechosRetos(c, 18, { depoisDe: 30 })
  const usados = []
  for (const r of retas.slice(0, 3)) {
    const fimDaReta = c.principal[r.inicio + r.comprimento - 3]
    rinoInvestida(f, { x: fimDaReta.x, z: fimDaReta.z, rotY: r.a + Math.PI, altura: c.alturaDaRua, alcance: Math.min(14, r.comprimento - 4) })
    usados.push(fimDaReta)
  }

  // Cascos Duros pela rua (sorteados a cada entrada), longe dos Rinos
  const vagas = c.sortearVagas(c.retas(30, 3).filter(({ s }) => usados.every((u) => Math.hypot(u.x - s.x, u.z - s.z) > 16)), 4, 26)
  for (const { s } of vagas) {
    const [x, z] = c.naRua(s, (Math.random() - 0.5) * 3)
    tartarugaCasco(f, { x, z, rotY: s.a, altura: c.alturaDaRua })
  }

  // caixas e moedas por último: desviam dos personagens já colocados (f.ocupados)
  coletaveis(f, c, { moedasCada: 15, caixasCada: 11, padroes: ['escada', 'ferroEmBaixo', 'fileira', 'pulo', 'dupla'] })

  // trecho 2D: o fosso da oficina, com elevadores hidráulicos e um Casco Duro quicando
  trecho2D(f, c, {
    chao: [[-2, 9, 0], [15, 24, 0], [30, 44, 0], [48, 53, 0.4]],
    ressaltos: [[36, 40, 2.4]],
    moveis: [[12, 0.6, 1.5, 1.2, 'y'], [27, 0.8, 1.4, 1.1, 'y']],
    saida: [55, 64],
    placas: [[3, 'PIT STOP', 0xffd23f], [20, 'OIL', 0xff8a2b], [58, 'EXIT', PALETA.lima]],
    corBueiro: 0xb0a080,
    abismo: 0x4a2a1a,
    coleta: (f, X, Z, moedas) => {
      moedas([[X + 1, 1, Z], [X + 2.2, 1, Z], [X + 3.4, 1, Z]])
      f.pilha(X + 6, 0, Z, ['normal', 'normal'])
      moedas([[X + 12, 3.2, Z], [X + 27, 3.4, Z]])
      f.caixa(X + 18, 0, Z)
      f.caixa(X + 20, 0, Z, 'pulo')
      moedas([[X + 20, 3.8, Z], [X + 20, 5, Z]])
      f.pilha(X + 34.5, 0, Z, ['ferro', 'ferro'])
      f.caixa(X + 37.2, 2.4, Z)
      f.caixa(X + 38.8, 2.4, Z)
      f.pilha(X + 50, 0.4, Z, ['ferro', 'normal'])
      moedas([[X + 45.4, 1.8, Z], [X + 46.2, 2.2, Z], [X + 54, 1.9, Z]])
    },
    inimigos: (f, X, Z, altura) => tartarugaCasco(f, { x: X + 41, z: Z, rotY: -Math.PI / 2, altura, ronda: 1.5, velocidade: 10 })
  })

  checkpoints(f, c)
  return c.finalizar()
}
