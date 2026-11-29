// Erro que escapou das rotas da /api (ex.: método errado numa rota que existe, que cai no renderizador do Nuxt):
// responde no mesmo formato da API em vez da página de erro. Fora da /api, segue pro handler do Nuxt.
const MENSAGEM_SERVIDOR = 'Houve um erro interno. Por favor tente novamente mais tarde.'

export default function erroApi(erro, event) {
  const caminho = event.path || ''
  if (caminho !== '/api' && !caminho.startsWith('/api/') && !caminho.startsWith('/api?')) return

  // Caminho desconhecido já é respondido pelo server/api/[...caminho].js: 404 aqui é método que a rota não tem
  const statusCode = erro?.statusCode === 404 ? 405 : erro?.statusCode || 500
  const body = statusCode === 405 ? 'Operação não permitida.' : statusCode < 500 ? erro?.data?.mensagem || erro?.statusMessage || MENSAGEM_SERVIDOR : MENSAGEM_SERVIDOR
  if (statusCode >= 500) console.error('[api]', event.method, caminho, erro?.message)

  setResponseStatus(event, statusCode)
  setResponseHeader(event, 'content-type', 'application/json')
  setResponseHeader(event, 'cache-control', 'no-store')
  return send(event, JSON.stringify({ status: 'error', statusCode, body }))
}
