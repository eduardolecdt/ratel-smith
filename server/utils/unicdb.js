// Banco de Dados Unic: só o servidor fala com ele, sempre com a chave secreta.
// Os segredos são lidos na hora da requisição: na UnicPages eles só existem no Worker, nunca no build.
const MAX_POR_PAGINA = 100

function credenciais () {
  return {
    url: (process.env.UNICDB_URL || '').replace(/\/+$/, ''),
    chave: process.env.UNICDB_CHAVE_SECRETA || ''
  }
}

// _id tem 24 caracteres hex. Sem esta conferência, "../clientes/<id>" faria a chave secreta mexer
// em outra coleção. Todo id vindo do navegador passa por aqui.
export const idValido = (id) => /^[a-f0-9]{24}$/.test(String(id))

export function exigirId (id, mensagem = 'Registro inválido.') {
  if (!idValido(id)) throw createError({ statusCode: 400, statusMessage: mensagem })
  return String(id)
}

// Sem undefined/null/'' na query: a api-data trataria "undefined" como valor do filtro
const limparQuery = (query = {}) => Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== ''))

async function pedir (caminho, { method = 'GET', query, body, nulo404 = false } = {}) {
  const { url, chave } = credenciais()
  if (!url || !chave) throw createError({ statusCode: 503, statusMessage: 'Banco de dados não configurado.' })

  try {
    const resposta = await $fetch(`${url}/v1/${caminho}`, { method, query: limparQuery(query), body, headers: { 'x-unicdb-chave': chave } })
    return resposta.body
  } catch (erro) {
    const status = erro?.response?.status || erro?.statusCode
    const mensagem = typeof erro?.data?.body === 'string' ? erro.data.body : null
    if (status === 404 && nulo404) return null
    // Regra do banco (campo obrigatório, formato): o detalhe fica no log, o navegador recebe a mensagem genérica
    if (status === 400 || status === 422) {
      console.error('[unicdb]', method, caminho.split('/')[0], status, mensagem)
      throw createError({ statusCode: 400, statusMessage: 'Algum dado está em formato incorreto.' })
    }
    if (status === 429 || status === 503) throw createError({ statusCode: 503, statusMessage: 'O sistema está ocupado. Tente de novo em alguns segundos.' })
    console.error('[unicdb]', method, caminho.split('/')[0], status, mensagem || erro?.message)
    throw createError({ statusCode: 500, statusMessage: 'Não foi possível concluir a operação. Tente de novo.' })
  }
}

const rota = (colecao, id) => `${colecao}/${encodeURIComponent(String(id))}`

export const unicDb = {
  // { itens, total, pagina, limite }. Coleções daqui são todas privadas e sem rascunho.
  lista: (colecao, query = {}) => pedir(colecao, { query: { todos: 'true', ...query } }),

  // Todas as páginas, para coleção pequena. Não use em vendas nem vendedores: cada página é uma
  // chamada, e a paginação do banco para em 10 mil registros pulados. Para esses, use `percorrer`.
  async todos (colecao, query = {}, maximo = 1000) {
    const itens = []
    for (let pagina = 1; itens.length < maximo; pagina++) {
      const parte = await unicDb.lista(colecao, { ...query, limite: MAX_POR_PAGINA, pagina })
      itens.push(...parte.itens)
      if (itens.length >= parte.total || !parte.itens.length) break
    }
    return itens.slice(0, maximo)
  },

  // Uma página de uma leitura longa (exportação), do registro mais novo ao mais antigo.
  // Em vez de pular registros, continua de onde parou pela data de criação. Devolve `cursor` para a
  // próxima chamada, ou null no fim. Registros com a mesma data da borda são repetidos de propósito
  // e removidos pelo `vistos`, para nenhum ficar de fora. Página inteira com a mesma data (importação em
  // lote) avança por `pagina` dentro dessa data: a data sozinha não sairia do lugar e a leitura pararia ali.
  // Só avança a página se o corte já é essa data: trocar o corte e a página juntos pula uma página inteira.
  // Pode devolver `itens` vazio com cursor: quem chama continua até o cursor ser null.
  async percorrer (colecao, query = {}, cursor = null) {
    const { ate, vistos = [], pagina = 1 } = cursor || {}
    const parte = await unicDb.lista(colecao, { ...query, ordem: '-dataRegistro', limite: MAX_POR_PAGINA, pagina, ...(ate ? { ate } : {}) })
    const jaVistos = new Set(vistos)
    const itens = parte.itens.filter((r) => !jaVistos.has(r._id))
    if (parte.itens.length < MAX_POR_PAGINA) return { itens, total: parte.total, cursor: null }

    const borda = parte.itens[parte.itens.length - 1].dataRegistro
    const soEssaData = parte.itens[0].dataRegistro === borda
    const proximo = soEssaData && borda === ate
      ? { ate: borda, vistos, pagina: pagina + 1 }
      : { ate: borda, vistos: parte.itens.filter((r) => r.dataRegistro === borda).map((r) => r._id), pagina: 1 }
    return { itens, total: parte.total, cursor: proximo }
  },

  contar: (colecao, query = {}) => unicDb.lista(colecao, { ...query, limite: 1, campos: 'slug' }).then((r) => r.total),

  // Contagens e agrupamentos sem trazer os registros: contar=status,estado,@dia, com fuso de Brasília
  resumo: (colecao, query = {}) => pedir(`${colecao}/_resumo`, { query: { todos: 'true', fuso: -180, ...query } }),

  // Pelo _id; null se não existe
  registro: (colecao, id) => pedir(rota(colecao, exigirId(id)), { query: { todos: 'true' }, nulo404: true }),

  criar: (colecao, dados) => pedir(colecao, { method: 'POST', body: dados }),
  alterar: (colecao, id, dados) => pedir(rota(colecao, exigirId(id)), { method: 'PUT', body: dados, nulo404: true }),
  excluir: (colecao, id) => pedir(rota(colecao, exigirId(id)), { method: 'DELETE', nulo404: true })
}
