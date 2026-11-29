// Recomeçar o jogo do zero (as moedas da carteira ficam)
export default rotaApi(async (event) => zerarProgresso(await exigirJogador(event)))
