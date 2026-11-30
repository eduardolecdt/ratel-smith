// Sair: apaga o cookie e encerra esta sessão no servidor (os outros aparelhos continuam logados)
export default rotaApi(async (event) => {
  await encerrarSessao(event)
  return { logado: false }
})
