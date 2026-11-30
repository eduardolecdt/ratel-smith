// Regras do progresso que o navegador e o servidor (server/utils/progresso.js) seguem igual.
// Mexeu aqui, os dois lados mudam juntos.

export const TOTAL_FASES = 6

// Teto de moedas (frutas + caixas, que também valem moeda) e de caixas por fase, conferido no servidor.
// A montagem varia um pouco a cada carga (ex.: fase 1 mediu 192–196 moedas), então é o maior valor
// medido com ~25% de folga. Mudou o tamanho de uma fase? Meça de novo (window.__ratel no dev) e ajuste aqui.
export const TETO_FASE = {
  1: { moedas: 240, caixas: 80 },
  2: { moedas: 170, caixas: 45 },
  3: { moedas: 190, caixas: 52 },
  4: { moedas: 140, caixas: 40 },
  5: { moedas: 145, caixas: 45 },
  6: { moedas: 145, caixas: 36 }
}

// true = todas as fases abertas (fase de testes). false = cada fase abre quando a anterior é concluída.
export const LIBERAR_TODAS = true

export function faseLiberada(numero, progresso) {
  return LIBERAR_TODAS || numero === 1 || progresso.concluidas.includes(numero - 1)
}
