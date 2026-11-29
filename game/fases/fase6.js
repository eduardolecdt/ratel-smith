import { PALETA } from '../componentes/kit'
import { caixaSom, pilhaCaixasSom, cordaoIsolamento, posteLatao, tapete } from '../componentes/lojas'
import { lataLixo, sacoLixo, manchaOleo, bueiro, respingo } from '../componentes/rua'
import { montarCidade, ambienteDoTema, sortearBuracos, coletaveis, escaladas, checkpoints, trecho2D, trechosRetos } from './cidadeRota'
import { policial } from './perigos'
import { rinoInvestida, loboBando, coelhaSkate, raposaSpray, tartarugaCasco, gatoLadrao, oncaChefe } from './inimigos'

// Fase 6 (CLUB): a última. Rua da balada às 3 da manhã: fila do VIP com cordão de veludo,
// caixas de som na calçada, neon vermelho e rosa estourando. Volta TODO MUNDO das fases antes
// (Rino, bando do Lobão, Zica, Raposa, Casco Duro, Gatão, policiais, segurança da porta) e,
// na pista do fim, a PINTADA: o portal só abre depois de derrubar a chefona.
// Caixa = case de som; moeda = mini vinil.

const LARGURA = 7

export const ROTA = [
  ['reta', 14],
  ['curva', 45, 14],
  ['reta', 22],
  ['degraus', 4, 0.3, 1.4],
  ['reta', 8, { sorteio: true }],
  ['curva', -80, 12],
  ['reta', 24],
  ['vao', 2.4],
  ['reta', 10, { sorteio: true }],
  ['praca', 7, 70, { ramais: [[-80, [['reta', 8], ['curva', -30, 9], ['reta', 5]], { fim: 'parede' }]] }],
  ['reta', 22],
  ['movel', 7, { velocidade: 1.3 }],
  ['reta', 10, { sorteio: true }],
  ['curva', -50, 16],
  ['reta', 12, { sorteio: true }],
  ['portao', 6], // porta do club
  ['reta', 14],
  // rua lateral que acaba num bueiro: cai nele e vai pro trecho 2D (visto de lado)
  ['ramal', 90, [['reta', 8, { largura: 5 }], ['buraco', 5, { largura: 5, raio: 1.15, portal: true }], ['reta', 3, { largura: 5 }]], { largura: 5, fim: 'parede' }],
  ['parcour', [[2.2, -1, 1.4], [2.4, 1, 1.3, 0.4], [2.4, -0.8, 1.3, 0.8]], 2.2],
  ['reta', 12, { sorteio: true }],
  ['curva', 60, 14],
  ['reta', 10],
  ['praca', 12, 0, { saida: false }] // a pista: arena da Pintada e o portal do fim
]

const VERMELHO = 0xff3b5c

export const TEMA = {
  largura: LARGURA,
  alturaMuro: 10,
  neon: [VERMELHO, PALETA.rosa, 0xa64dff, PALETA.azul, 0xffffff],
  letreiros: ['CLUB', 'VIP', 'DJ', 'LIVE', 'AFTER', 'NIGHT', 'BASS', 'DANCE', 'OPEN', 'TRAP'],
  bandeiras: ['CLUB', 'VIP', 'DJ', 'BASS'],
  predio: { altoExtra: 14, chanceJanela: 0.4 },
  fachada: { letreiro: 0.4, bandeira: 0.58, escada: 0.64 },
  calcada: [
    [0.16, (nf, fundo, rua, f) => nf(caixaSom, { cor: f.rand() < 0.5 ? VERMELHO : PALETA.rosa, tamanho: 0.9 }, (f.rand() - 0.5) * (fundo - 1.2), rua, 0.5)],
    [0.26, (nf, fundo, rua, f) => fundo > 4.5 && nf(pilhaCaixasSom, { cor: VERMELHO }, (f.rand() - 0.5) * (fundo - 2.5), rua, 0.6)],
    [0.4, (nf, fundo, rua, f) => {
      // fila do VIP: postinhos de latão e o cordão de veludo
      if (fundo < 4.5) return
      const x = (f.rand() - 0.5) * (fundo - 3.4)
      nf(posteLatao, {}, x - 1.05, rua, 0.8)
      nf(posteLatao, {}, x, rua, 0.8)
      nf(posteLatao, {}, x + 1.05, rua, 0.8)
      nf(cordaoIsolamento, {}, x - 0.525, rua, 0.8)
      nf(cordaoIsolamento, {}, x + 0.525, rua, 0.8)
    }],
    [0.5, (nf, fundo, rua, f) => nf(respingo, { cor: f.rand() < 0.5 ? '#ff3b5c' : '#a64dff', tamanho: 1.6 }, (f.rand() - 0.5) * (fundo - 1.5), rua, 0.9)],
    [0.58, (nf, fundo, rua, f) => nf(lataLixo, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.35)],
    [0.66, (nf, fundo, rua, f) => nf(sacoLixo, {}, (f.rand() - 0.5) * (fundo - 1), rua, 0.3)]
  ],
  extraFachada: (nf, fundo, rua, alto, f) => {
    if (fundo > 5 && f.rand() < 0.18) nf(tapete, { largura: 1.8, comprimento: 2.2, cor: 0x7a1424 }, 0, rua + 0.01, 1.1)
  },
  chaoRua: [manchaOleo, bueiro],
  poste: { cada: 15, cor: 0xff7a9a, forca: 50, opcoes: {} },
  fio: { lampadas: 11, cor: PALETA.rosa },
  transito: { velocidade: 13, quantos: [2, 2, 2, 2], viatura: 1, taxi: 3 },
  torres: 50,
  brilhos: [[VERMELHO, 0.3], [PALETA.rosa, 2.2], [0xa64dff, 4.2]],
  abismo: 0x3a0a1e,
  portal: { rotulo: 'FIM', neon: VERMELHO },
  portaoTexto: 'VIP',
  caixa: 'club',
  moeda: 'club',
  plataforma: VERMELHO
}

export const ambienteFase6 = ambienteDoTema({
  ceu: ['#07020a', '#1c0618', '#3a0c2a', '#521236'],
  neblina: [0x2a0a22, 14, 60],
  hemisferio: [0xff8ab8, 0x1a0a14, 1.9],
  sol: [0xff9ac0, 0.95],
  exposicao: 1.34,
  bloom: { strength: 0.72, radius: 0.55, threshold: 0.7 }
})

export function montarFase6(f) {
  const c = montarCidade(f, sortearBuracos(ROTA, { quantos: 4, largura: LARGURA }), TEMA)


  // as três retas longas: Rino, o bando do Lobão e a Zica (nessa ordem)
  const retas = trechosRetos(c, 20, { depoisDe: 10 })
  // nada de caixa nem fileira de moeda na faixa por onde eles passam (atravessariam a caixa)
  const naFaixa = (s) => retas.slice(0, 3).some((r) => Math.hypot(r.x - s.x, r.z - s.z) < r.comprimento / 2 + 1)
  const topos = escaladas(f, c, [0.2, 0.62], { evitar: naFaixa, livres: [0, 1] })
  for (const t of topos.filter((t) => t.livre && Math.hypot(t.x, t.z - 5) > 40)) raposaSpray(f, { ...t, altura: c.alturaDaRua, cadencia: 2 })
  const [r1, r2, r3] = retas
  if (r1) {
    const fim = c.principal[r1.inicio + r1.comprimento - 3]
    rinoInvestida(f, { x: fim.x, z: fim.z, rotY: r1.a + Math.PI, altura: c.alturaDaRua, alcance: Math.min(14, r1.comprimento - 4), velocidade: 16 })
  }
  if (r2) loboBando(f, { x: r2.x, z: r2.z, a: r2.a, chao: r2.topo, largura: r2.largura, percurso: r2.comprimento - 6, quantos: 4, velocidade: 3.8 })
  if (r3) coelhaSkate(f, { x: r3.x, z: r3.z, a: r3.a, chao: r3.topo, comprimento: r3.comprimento - 3, largura: r3.largura, velocidade: 11 })

  // policiais, um Casco Duro e um Gatão nos trechos que sobraram (sorteados a cada entrada)
  const longeDasRetas = ({ s }) => retas.slice(0, 3).every((r) => Math.hypot(r.x - s.x, r.z - s.z) > r.comprimento / 2 + 5)
  const vagas = c.sortearVagas(c.retas(20, 4).filter(longeDasRetas), 4, 22)
  vagas.forEach(({ s }, i) => {
    const [x, z] = c.naRua(s, (Math.random() - 0.5) * 2)
    if (i < 2) policial(f, { x, z, rotY: s.a, altura: c.alturaDaRua, ronda: 3.5 })
    else if (i === 2) tartarugaCasco(f, { x, z, rotY: s.a, altura: c.alturaDaRua, velocidade: 12 })
    else gatoLadrao(f, { x, z, rotY: s.a, altura: c.alturaDaRua })
  })

  // caixas e moedas por último: desviam dos personagens já colocados (f.ocupados)
  coletaveis(f, c, { moedasCada: 14, caixasCada: 11, padroes: ['torre', 'escada', 'fileira', 'pulo', 'cruz', 'ferroEmBaixo'], evitar: naFaixa })

  // trecho 2D: o backstage do club. O Rino investe pelo corredor: pule por cima ou suba no ressalto
  trecho2D(f, c, {
    chao: [[-2, 10, 0], [12.4, 34, 0], [36.4, 50, 0.3]],
    ressaltos: [[16, 19, 3.2], [24, 27, 3.2]], // altos: o Rino passa por baixo; sobe com pulo duplo
    saida: [52.4, 62],
    placas: [[3, 'BACKSTAGE', VERMELHO], [22, 'DJ', PALETA.rosa], [56, 'EXIT', 0xa64dff]],
    corBueiro: 0xff9ac0,
    abismo: 0x3a0a1e,
    coleta: (f, X, Z, moedas) => {
      moedas([[X + 1, 1, Z], [X + 2.2, 1, Z], [X + 3.4, 1, Z]])
      f.caixa(X + 6, 0, Z)
      f.caixa(X + 8, 0, Z)
      moedas([[X + 11.2, 1.6, Z]])
      f.pilha(X + 14.8, 0, Z, ['ferro', 'ferro'])
      f.caixa(X + 17.5, 3.2, Z)
      f.caixa(X + 25.5, 3.2, Z)
      moedas([[X + 21.5, 4.6, Z], [X + 35.2, 1.8, Z]])
      f.pilha(X + 40, 0.3, Z, ['normal', 'normal'])
      f.caixa(X + 45, 0.3, Z, 'pulo')
      moedas([[X + 45, 4, Z], [X + 45, 5.2, Z]])
    },
    inimigos: (f, X, Z, altura) => rinoInvestida(f, { x: X + 32, z: Z, rotY: -Math.PI / 2, altura, alcance: 18, mira: 0.6 })
  })

  checkpoints(f, c)
  // checkpoint na boca da pista (perder pra Pintada volta pra cá, não pro meio da fase)
  const arena = c.rota.fim.praca
  const entrada = c.principal.filter((s) => Math.hypot(s.x - arena.x, s.z - arena.z) < arena.raio + 5).at(0)
  if (entrada) f.checkpoint(entrada.x, entrada.topo, entrada.z)

  const pronto = c.finalizar()

  // o portal do fim começa trancado: a Pintada é a dona da pista
  const portal = f.portais.find((p) => p.destino === 'hub')
  portal.liberado = false
  if (portal.superficie) portal.superficie.material.opacity = 0.12
  oncaChefe(f, {
    x: arena.x,
    z: arena.z,
    raio: arena.raio,
    chao: arena.topo,
    altura: c.alturaDaRua,
    vida: 3,
    aoDerrotar: () => {
      portal.liberado = true
    }
  })
  return pronto
}
