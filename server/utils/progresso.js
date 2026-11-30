// Progresso do jogador (fases, recordes, moedas e ajustes), guardado DENTRO do registro em "jogadores":
// uma leitura traz tudo e uma gravação muda tudo junto.
// Moedas: o saldo só cresce quando o recorde de moedas da fase melhora (rejogar a mesma fase não "farma").
// `pagas` guarda quantas moedas de cada fase já entraram na carteira e sobrevive ao "recomeçar",
// então zerar o progresso e repetir a fase também não gera moeda nova.
import { TOTAL_FASES, TETO_FASE, faseLiberada } from '../../game/regras.js'

const TEMPO_MINIMO = 5 // segundos: nenhuma fase é concluída mais rápido que isso

export const progressoVazio = () => ({ concluidas: [], recordes: {} })

export const progressoValido = (p) => p && Array.isArray(p.concluidas) && p.recordes && typeof p.recordes === 'object'

export function lerJson(texto, padrao, valido = () => true) {
  try {
    const dados = typeof texto === 'string' && texto ? JSON.parse(texto) : null
    return valido(dados) ? dados : padrao
  } catch {
    return padrao
  }
}

export function numeroDaFase(valor) {
  const numero = Number(valor)
  if (!Number.isInteger(numero) || numero < 1 || numero > TOTAL_FASES) throw falha(404, 'Fase não encontrada.')
  return numero
}

// Os totais vêm do navegador, mas nunca passam do teto da fase (game/regras.js)
function conferirResultado(r, numero) {
  const teto = TETO_FASE[numero]
  if (r.totalMoedas > teto.moedas || r.totalCaixas > teto.caixas) throw falha(422, 'Resultado fora do limite da fase.')
  if (r.moedas > r.totalMoedas) throw falha(422, 'moedas não pode passar de totalMoedas.')
  if (r.caixas > r.totalCaixas) throw falha(422, 'caixas não pode passar de totalCaixas.')
  if (r.tempo < TEMPO_MINIMO) throw falha(422, 'tempo inválido.')
}

export async function registrarFase(event, jogador) {
  limitarSalvamento(event, jogador.id)
  const numero = numeroDaFase(getRouterParam(event, 'numero'))
  const corpo = await lerCorpo(event, 2_000)
  validarCorpo(corpo, REGRAS_RESULTADO_FASE)
  conferirResultado(corpo, numero)

  const registro = await registroDoJogador(jogador)
  const progresso = lerJson(registro.progresso, progressoVazio(), progressoValido)
  if (!faseLiberada(numero, progresso)) throw falha(403, 'Essa fase ainda está trancada.')

  // O diamante é calculado aqui, não aceito do navegador
  const diamante = corpo.totalMoedas > 0 && corpo.moedas >= corpo.totalMoedas && corpo.caixas >= corpo.totalCaixas
  const antes = progresso.recordes[numero] ?? {}
  const recorde = {
    moedas: Math.max(antes.moedas ?? 0, corpo.moedas),
    totalMoedas: corpo.totalMoedas,
    caixas: Math.max(antes.caixas ?? 0, corpo.caixas),
    totalCaixas: corpo.totalCaixas,
    diamante: Boolean(antes.diamante || diamante),
    tempo: Math.min(antes.tempo ?? Infinity, corpo.tempo)
  }
  progresso.pagas ??= {}
  const jaPagas = Math.max(progresso.pagas[numero] ?? 0, antes.moedas ?? 0)
  const ganho = Math.max(0, recorde.moedas - jaPagas)
  progresso.pagas[numero] = Math.max(jaPagas, recorde.moedas)
  const novoRecordeTempo = antes.tempo == null || corpo.tempo < antes.tempo

  if (!progresso.concluidas.includes(numero)) progresso.concluidas.push(numero)
  progresso.concluidas.sort((a, b) => a - b)
  progresso.recordes[numero] = recorde

  const moedas = (Number(registro.moedas) || 0) + ganho
  const atualizado = await unicDb.alterar('jogadores', registro._id, {
    progresso: JSON.stringify(progresso),
    moedas,
    diamantes: Object.values(progresso.recordes).filter((x) => x?.diamante).length,
    fasesConcluidas: progresso.concluidas.length
  })

  return { ...jogadorPublico(atualizado || { ...registro, progresso: JSON.stringify(progresso), moedas }), ganho, novoRecordeTempo }
}

export async function salvarAjustes(event, jogador) {
  const corpo = await lerCorpo(event, 2_000)
  validarCorpo(corpo, REGRAS_AJUSTES)
  const registro = await registroDoJogador(jogador)
  const ajustes = { ...lerJson(registro.ajustes, {}), ...corpo }
  await unicDb.alterar('jogadores', registro._id, { ajustes: JSON.stringify(ajustes) })
  return { ajustes }
}

export async function zerarProgresso(jogador) {
  const registro = await registroDoJogador(jogador)
  const anterior = lerJson(registro.progresso, progressoVazio(), progressoValido)
  const pagas = { ...anterior.pagas }
  for (const [n, r] of Object.entries(anterior.recordes)) pagas[n] = Math.max(pagas[n] ?? 0, r?.moedas ?? 0)
  const atualizado = await unicDb.alterar('jogadores', registro._id, {
    progresso: JSON.stringify({ ...progressoVazio(), pagas }),
    diamantes: 0,
    fasesConcluidas: 0
  })
  return jogadorPublico(atualizado || registro)
}
