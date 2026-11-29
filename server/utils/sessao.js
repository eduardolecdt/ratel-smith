// Sessão do jogador: cookie httpOnly com { id, exp, v } assinado com HMAC.
// "v" é a versaoSessao do jogador: trocar a senha sobe a versão e derruba os cookies antigos.
const COOKIE = import.meta.dev ? 'ratel_sessao' : '__Host-ratel_sessao' // __Host- obriga Secure e proíbe Domain
const TRINTA_DIAS = 60 * 60 * 24 * 30
const ATRIBUTOS_COOKIE = { httpOnly: true, secure: !import.meta.dev, sameSite: 'lax', path: '/' }

let chaveHmac = null

async function chaveDaSessao() {
  if (chaveHmac) return chaveHmac
  const segredo = process.env.SESSAO_SEGREDO || process.env.UNICDB_CHAVE_SECRETA
  if (!segredo) throw falha(503, 'Banco de dados não configurado.')
  const material = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`ratel_jogador:${segredo}`))
  chaveHmac = await crypto.subtle.importKey('raw', material, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return chaveHmac
}

const assinar = async (carga) => paraB64(await crypto.subtle.sign('HMAC', await chaveDaSessao(), new TextEncoder().encode(carga)))

const versaoValida = (versao) => (Number.isInteger(versao) && versao > 0 ? versao : 0)

export async function gravarSessao(event, id, versao = 0) {
  const carga = paraB64(new TextEncoder().encode(JSON.stringify({ id, exp: Date.now() + TRINTA_DIAS * 1000, v: versaoValida(versao) })))
  setCookie(event, COOKIE, `${carga}.${await assinar(carga)}`, { ...ATRIBUTOS_COOKIE, maxAge: TRINTA_DIAS })
}

export async function lerSessao(event) {
  const [carga, assinatura] = String(getCookie(event, COOKIE) || '').split('.')
  if (!carga || !assinatura || !iguais(assinatura, await assinar(carga))) return null
  try {
    const dados = JSON.parse(atob(carga.replace(/-/g, '+').replace(/_/g, '/')))
    if (!idValido(dados?.id) || !(dados.exp > Date.now())) return null
    return { id: dados.id, v: versaoValida(dados.v) }
  } catch {
    return null
  }
}

export function limparSessao(event) {
  deleteCookie(event, COOKIE, ATRIBUTOS_COOKIE)
}

// Cada jogada salva passa por aqui: guarda o jogador conferido por 20 s no isolate pra não reler o banco toda hora
const verificados = new Map()
const VINTE_SEGUNDOS = 20_000

export const esquecerJogador = (id) => verificados.delete(id)

export async function exigirJogador(event) {
  if (event.context.jogador) return event.context.jogador

  const sessao = await lerSessao(event)
  if (!sessao) {
    limparSessao(event)
    throw falha(401, 'Entre na sua conta pra continuar.')
  }

  const guardado = verificados.get(sessao.id)
  if (guardado && guardado.ate > Date.now() && guardado.versao === sessao.v) {
    event.context.jogador = guardado.jogador
    return guardado.jogador
  }

  const registro = await unicDb.registro('jogadores', sessao.id)
  if (!registro || versaoValida(registro.versaoSessao) !== sessao.v) {
    limparSessao(event)
    throw falha(401, 'Sua sessão expirou. Entre de novo.')
  }
  if (registro.ativo === false) {
    limparSessao(event)
    throw falha(403, 'Essa conta está bloqueada.')
  }

  const jogador = { id: registro._id, usuario: registro.usuario }
  if (verificados.size > 500) verificados.clear()
  verificados.set(sessao.id, { jogador, versao: sessao.v, ate: Date.now() + VINTE_SEGUNDOS })
  event.context.jogador = jogador
  return jogador
}
