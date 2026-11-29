// E-mail pelo Resend (conector da UnicPages). Sem RESEND_API_KEY o pedido segue normal e só fica o log.
import templateRecuperacao from '../email/recuperacao.js'

async function enviar({ para, assunto, html }) {
  const chave = process.env.RESEND_API_KEY
  const remetente = process.env.RESEND_FROM
  if (!chave || !remetente) throw new Error('RESEND_API_KEY ou RESEND_FROM não configurada.')
  await $fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${chave}` },
    body: { to: para, from: remetente, subject: assunto, html }
  })
}

// Endereço do link: o appUrl configurado (nunca o Host da requisição, que dá pra forjar)
function enderecoDoSite(event) {
  const configurado = String(useRuntimeConfig(event).public.appUrl || '').replace(/\/+$/, '')
  if (configurado) return configurado
  return import.meta.dev ? getRequestURL(event).origin : ''
}

export function enviarRecuperacao(event, jogador, token) {
  const site = enderecoDoSite(event)
  if (!site) {
    console.error('[email] NUXT_PUBLIC_APP_URL não configurada: link de recuperação não enviado.')
    return
  }
  const link = `${site}/senha?token=${token}`
  if (import.meta.dev) console.info('[email] link de recuperação (dev):', link)
  const tarefa = enviar({ para: jogador.email, assunto: 'Ratel Smith · crie uma senha nova', html: templateRecuperacao(jogador, link) })
    .catch((erro) => console.error('[email] falha ao enviar recuperação:', erro?.message))
  if (typeof event.waitUntil === 'function') event.waitUntil(tarefa)
}
