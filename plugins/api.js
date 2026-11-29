import axios from 'axios'

// API do próprio Nuxt (server/api). A sessão vai no cookie httpOnly: nada de token no navegador.
// Toda resposta é { status, statusCode, body }; aqui devolvemos só o body (ou um Error com a mensagem).
export default defineNuxtPlugin(() => {
  const api = (method = 'GET', url, data = null) =>
    axios({ method, url: `/api/${url}`, data: data ?? undefined, headers: { 'Content-Type': 'application/json' }, timeout: 20000 })
      .then((resposta) => resposta?.data?.body)
      .catch((error) => {
        const corpo = error?.response?.data?.body
        const erro = new Error((typeof corpo === 'string' && corpo) || (error?.code === 'ECONNABORTED' ? 'A conexão demorou demais. Tente de novo.' : 'Sem conexão com o servidor. Tente de novo.'))
        erro.status = error?.response?.status || 0
        if (erro.status === 401 && process.client) useStoreAutenticacao().encerrarLocal()
        throw erro
      })

  return { provide: { api } }
})
