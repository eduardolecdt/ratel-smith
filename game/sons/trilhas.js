// Trilhas do jogo: uma por lugar (início, hub e cada fase). As fases têm 3 momentos
// (calma → agitada → acelerada) que trocam conforme o Ratel avança até o portal.
// Arquivos em public/musica/ (gerados na ElevenLabs Music; plano e scripts em ferramentas/musica/).
// Tempos dos loops (início/duração em segundos, compassos) vêm de musica.json, gerado pelo recortador.
//
// Por momento dá pra ajustar: volume (0–1) e filtro (Hz de passa-baixa; null = aberto).
// O filtro deixa o som "abafado", como se viesse de longe — usado onde a geração saiu com pouco contraste.

import TEMPOS from './musica.json'

export const PASTA_MUSICA = '/musica/'
export const MOMENTOS = ['calma', 'agitada', 'acelerada']

// Progresso da fase (0 = início, 1 = portal) em que cada momento começa
export const LIMITES_MOMENTO = { agitada: 0.4, acelerada: 0.8 }

export const TRILHAS = [
  {
    id: 'menu', nome: 'Início', lugar: 'Tela inicial',
    genero: 'Lo-fi noturno: Rhodes, chuva, vinil, trompete abafado',
    momentos: { loop: { volume: 0.55, filtro: null } }
  },
  {
    id: 'hub', nome: 'Hub', lugar: 'Pátio das lojas',
    genero: 'Boom bap jazz: contrabaixo, vibrafone; parte B com sax, scratches e congas',
    momentos: { loop: { volume: 0.5, filtro: null } }
  },
  {
    id: 'arcade', nome: 'ARCADE', lugar: 'Fase 1', fase: 1, cor: '#f72585',
    genero: 'Chip-hop: boom bap + fliperama 8-bit',
    stinger: 'fim-arcade',
    momentos: {
      calma: { volume: 0.5, filtro: null },
      agitada: { volume: 0.5, filtro: null },
      acelerada: { volume: 0.52, filtro: null }
    }
  },
  {
    id: 'noodles', nome: 'NOODLES', lugar: 'Fase 2', fase: 2, cor: '#4cc9f0',
    genero: 'Lo-fi japonês / city pop: koto, shakuhachi, taiko',
    stinger: 'fim-noodles',
    momentos: {
      calma: { volume: 0.5, filtro: null },
      agitada: { volume: 0.5, filtro: null },
      acelerada: { volume: 0.52, filtro: null }
    }
  },
  {
    id: 'garage', nome: 'GARAGE', lugar: 'Fase 3', fase: 3, cor: '#b5e48c',
    genero: 'Funk de oficina: guitarra suja, percussão de ferramenta',
    stinger: 'fim-garage',
    momentos: {
      calma: { volume: 0.45, filtro: 2200 },
      agitada: { volume: 0.5, filtro: null },
      acelerada: { volume: 0.52, filtro: null }
    }
  },
  {
    id: 'hotel', nome: 'HOTEL', lugar: 'Fase 4', fase: 4, cor: '#a64dff',
    genero: 'Jazz noir de suspense: contrabaixo, vibrafone, sax, big band',
    stinger: 'fim-hotel',
    momentos: {
      calma: { volume: 0.55, filtro: null },
      agitada: { volume: 0.5, filtro: null },
      acelerada: { volume: 0.5, filtro: null }
    }
  },
  {
    id: 'bar', nome: 'BAR', lugar: 'Fase 5', fase: 5, cor: '#ff8a2b',
    genero: 'Samba-rock / soul brasileiro: guitarra suingada, cuíca, metais',
    stinger: 'fim-bar',
    momentos: {
      calma: { volume: 0.42, filtro: 900 },
      agitada: { volume: 0.48, filtro: 3500 },
      acelerada: { volume: 0.52, filtro: null }
    }
  },
  {
    id: 'club', nome: 'CLUB', lugar: 'Fase 6', fase: 6, cor: '#ff3b5c',
    genero: 'Trap de rua pesado, cara de chefão',
    stinger: 'fim-club',
    momentos: {
      calma: { volume: 0.42, filtro: 700 },
      agitada: { volume: 0.48, filtro: 3000 },
      acelerada: { volume: 0.5, filtro: null }
    }
  }
]

// Efeitos curtos por cima da música
export const STINGERS = {
  'fim-arcade': { nome: 'Fim de fase · ARCADE' },
  'fim-noodles': { nome: 'Fim de fase · NOODLES' },
  'fim-garage': { nome: 'Fim de fase · GARAGE' },
  'fim-hotel': { nome: 'Fim de fase · HOTEL' },
  'fim-bar': { nome: 'Fim de fase · BAR' },
  'fim-club': { nome: 'Fim de fase · CLUB' },
  'transicao-1': { nome: 'Scratch de transição 1' },
  'transicao-2': { nome: 'Scratch de transição 2' },
  rebobinar: { nome: 'Rebobinar (morte)' },
  destrancar: { nome: 'Fase destrancada' }
}

// Junta o que é editável (acima) com os tempos medidos: TRILHA.arcade.loops.calma → { arquivo, inicio, duracao, compassos }
for (const t of TRILHAS) {
  const tempos = TEMPOS[t.id] ?? {}
  Object.assign(t, { bpm: tempos.bpm, tom: tempos.tom, loops: tempos.momentos ?? {} })
}
export const TRILHA = Object.fromEntries(TRILHAS.map((t) => [t.id, t]))

export const trilhaDaFase = (numero) => TRILHAS.find((t) => t.fase === numero)?.id ?? null
