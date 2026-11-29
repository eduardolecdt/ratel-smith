export default rotaApi((event) => {
  limparSessao(event)
  return { logado: false }
})
