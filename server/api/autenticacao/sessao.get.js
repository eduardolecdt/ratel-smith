// Não dá 401: responde se está logado (a tela inicial decide entre "Jogar" e "Entrar")
export default rotaApi(async (event) => {
  try {
    await exigirJogador(event)
    return { logado: true }
  } catch (erro) {
    if (erro?.statusCode === 401 || erro?.statusCode === 403) return { logado: false }
    throw erro
  }
})
