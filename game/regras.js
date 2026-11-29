// Regras do progresso que o navegador e o servidor (server/utils/progresso.js) seguem igual.
// Mexeu aqui, os dois lados mudam juntos.

export const TOTAL_FASES = 6

// true = todas as fases abertas (fase de testes). false = cada fase abre quando a anterior é concluída.
export const LIBERAR_TODAS = true

export function faseLiberada(numero, progresso) {
  return LIBERAR_TODAS || numero === 1 || progresso.concluidas.includes(numero - 1)
}
