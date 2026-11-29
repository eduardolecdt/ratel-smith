// Envelope das respostas: { status, statusCode, body }. Os stores leem `body` também nos erros, então
// nenhum erro pode sair no formato padrão do Nitro. As rotas só devolvem o body ou lançam `falha`.
const MENSAGEM_SERVIDOR = 'Houve um erro interno. Por favor tente novamente mais tarde ou entre em contato com o suporte.'

export function falha (statusCode, mensagem) {
  return createError({ statusCode, message: mensagem, data: { mensagem } })
}

export function respostaDeErro (event, erro) {
  const conhecido = isError(erro)
  const statusCode = conhecido ? erro.statusCode : 500
  if (!conhecido || erro.unhandled) console.error('[api]', event.method, getRequestURL(event).pathname, erro?.message)

  const mensagem = conhecido && !erro.unhandled ? (erro.data?.mensagem || erro.statusMessage || erro.message) : ''
  setResponseStatus(event, statusCode)
  return { status: 'error', statusCode, body: mensagem || MENSAGEM_SERVIDOR }
}

export function rotaApi (executar) {
  return defineEventHandler(async (event) => {
    try {
      const body = await executar(event)
      return { status: 'ok', statusCode: 200, body: body ?? null }
    } catch (erro) {
      return respostaDeErro(event, erro)
    }
  })
}

// O corpo é lido à mão para recusar envio grande pelo cabeçalho e devolver JSON inválido em português.
// O teto é o do express.json() da API antiga.
const MAX_CORPO = 100_000

export async function lerCorpo (event, maximo = MAX_CORPO) {
  if (Number(getRequestHeader(event, 'content-length')) > maximo) throw falha(413, 'Os dados enviados são grandes demais.')
  const bruto = await readRawBody(event, 'utf8')
  if (bruto && bruto.length > maximo) throw falha(413, 'Os dados enviados são grandes demais.')
  if (!bruto) return {}

  let dados
  try {
    dados = JSON.parse(bruto)
  } catch {
    throw falha(400, 'Os dados enviados estão em formato incorreto.')
  }
  return dados && typeof dados === 'object' && !Array.isArray(dados) ? dados : {}
}
