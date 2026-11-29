// Progresso do jogador no navegador. A fonte da verdade é a conta (server/api/jogador):
// ao entrar, usarProgresso() troca este cache pelo que veio do servidor; ao concluir uma fase,
// o cache atualiza na hora (o jogo segue sem esperar a rede) e quem ouviu aoConcluirFase() envia pro servidor.
import { LIBERAR_TODAS, faseLiberada } from './regras'

export { LIBERAR_TODAS, faseLiberada }

const CHAVE = 'ratel-smith:progresso'
const ouvintes = new Set()

export function lerProgresso() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE))
    if (salvo && Array.isArray(salvo.concluidas)) return { recordes: {}, ...salvo }
  } catch {}
  return { concluidas: [], recordes: {} }
}

function salvar(progresso) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(progresso))
  } catch {}
  return progresso
}

// Progresso que veio da conta substitui o cache inteiro
export function usarProgresso(progresso) {
  if (progresso && Array.isArray(progresso.concluidas)) salvar({ recordes: {}, ...progresso })
}

// Avisado a cada fase concluída: (numero, resultado) → a página envia pra conta
export function aoConcluirFase(funcao) {
  ouvintes.add(funcao)
  return () => ouvintes.delete(funcao)
}

export function concluirFase(numero, resultado = null) {
  const progresso = lerProgresso()
  if (!progresso.concluidas.includes(numero)) progresso.concluidas.push(numero)
  if (resultado) {
    const antes = progresso.recordes[numero] ?? {}
    progresso.recordes[numero] = {
      moedas: Math.max(antes.moedas ?? 0, resultado.moedas),
      totalMoedas: resultado.totalMoedas,
      caixas: Math.max(antes.caixas ?? 0, resultado.caixas),
      totalCaixas: resultado.totalCaixas,
      diamante: Boolean(antes.diamante || resultado.diamante),
      tempo: resultado.tempo > 0 ? Math.min(antes.tempo ?? Infinity, resultado.tempo) : (antes.tempo ?? null)
    }
  }
  salvar(progresso)
  for (const funcao of ouvintes) {
    try {
      funcao(numero, resultado)
    } catch {}
  }
  return progresso
}

export function zerarProgresso() {
  try {
    localStorage.removeItem(CHAVE)
  } catch {}
}
