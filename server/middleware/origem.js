// CSRF: gravação na /api só aceita pedido vindo do próprio site (header Origin igual ao host).
// Sem Origin (curl, app) passa: o cookie SameSite=Lax já não vai em POST de outro site.
const ESCRITA = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export default defineEventHandler((event) => {
  if (!ESCRITA.has(event.method) || !getRequestURL(event).pathname.startsWith('/api/')) return
  const origem = getRequestHeader(event, 'origin')
  if (!origem) return
  let host = ''
  try {
    host = new URL(origem).host
  } catch {}
  if (host && host === getRequestHost(event, { xForwardedHost: false })) return
  setResponseStatus(event, 403)
  return { status: 'error', statusCode: 403, body: 'Origem não permitida.' }
})
