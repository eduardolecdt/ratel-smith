// Fim de fase: grava o recorde e soma as moedas novas
export default rotaApi(async (event) => registrarFase(event, await exigirJogador(event)))
