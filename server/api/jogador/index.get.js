// Tudo do jogador numa leitura: perfil, moedas, progresso das fases e ajustes
export default rotaApi(async (event) => {
  const jogador = await exigirJogador(event)
  return jogadorPublico(await registroDoJogador(jogador))
})
