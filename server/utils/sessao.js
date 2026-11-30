// Sessão do jogador: cookie httpOnly com { id, exp, v, s } assinado com HMAC.
// "v" é a versaoSessao do jogador: trocar a senha sobe a versão e derruba os cookies antigos.
// "s" identifica esta sessão: o "sair" anota o "s" em sessoesEncerradas e o cookie para de valer
// mesmo que alguém tenha guardado uma cópia (os outros aparelhos continuam logados).
const COOKIE = import.meta.dev ? 'ratel_sessao' : '__Host-ratel_sessao' // __Host- obriga Secure e proíbe Domain
const TRINTA_DIAS = 60 * 60 * 24 * 30
const ATRIBUTOS_COOKIE = { httpOnly: true, secure: !import.meta.dev, sameSite: 'lax', path: '/' }
const MAX_ENCERRADAS = 50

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
const idSessaoValido = (s) => typeof s === 'string' && /^[a-f0-9]{32}$/.test(s)
const novoIdSessao = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')

export async function gravarSessao(event, id, versao = 0) {
  const dados = { id, exp: Date.now() + TRINTA_DIAS * 1000, v: versaoValida(versao), s: novoIdSessao() }
  const carga = paraB64(new TextEncoder().encode(JSON.stringify(dados)))
  setCookie(event, COOKIE, `${carga}.${await assinar(carga)}`, { ...ATRIBUTOS_COOKIE, maxAge: TRINTA_DIAS })
}

export async function lerSessao(event) {
  const [carga, assinatura] = String(getCookie(event, COOKIE) || '').split('.')
  if (!carga || !assinatura || !iguais(assinatura, await assinar(carga))) return null
  try {
    const dados = JSON.parse(atob(carga.replace(/-/g, '+').replace(/_/g, '/')))
    if (!idValido(dados?.id) || !(dados.exp > Date.now())) return null
    return { id: dados.id, v: versaoValida(dados.v), s: idSessaoValido(dados.s) ? dados.s : null, exp: dados.exp }
  } catch {
    return null
  }
}

export function limparSessao(event) {
  deleteCookie(event, COOKIE, ATRIBUTOS_COOKIE)
}

// Lista de sessões encerradas pelo "sair" que ainda não venceram: [{ s, exp }]
const encerradasDe = (registro) =>
  lerJson(registro?.sessoesEncerradas, [], Array.isArray).filter((e) => idSessaoValido(e?.s) && e.exp > Date.now())

// "Sair": apaga o cookie e anota a sessão como encerrada no registro
export async function encerrarSessao(event) {
  const sessao = await lerSessao(event)
  limparSessao(event)
  if (!sessao?.s) return
  try {
    const registro = await unicDb.registro('jogadores', sessao.id)
    if (!registro) return
    const encerradas = encerradasDe(registro).filter((e) => e.s !== sessao.s)
    encerradas.push({ s: sessao.s, exp: sessao.exp })
    await unicDb.alterar('jogadores', registro._id, { sessoesEncerradas: JSON.stringify(encerradas.slice(-MAX_ENCERRADAS)) })
  } catch (erro) {
    // O cookie já foi apagado deste navegador; o resto é reforço
    console.error('[sessao]', erro?.message)
  }
}

// Confere a sessão no banco a cada requisição (sem cache: trocar a senha ou sair vale na hora).
// O registro lido fica em jogador.registro, então quem chama não precisa ler o banco de novo.
export async function exigirJogador(event) {
  if (event.context.jogador) return event.context.jogador

  const sessao = await lerSessao(event)
  if (!sessao) {
    limparSessao(event)
    throw falha(401, 'Entre na sua conta pra continuar.')
  }

  const registro = await unicDb.registro('jogadores', sessao.id)
  const encerrada = sessao.s && encerradasDe(registro).some((e) => e.s === sessao.s)
  if (!registro || versaoValida(registro.versaoSessao) !== sessao.v || encerrada) {
    limparSessao(event)
    throw falha(401, 'Sua sessão expirou. Entre de novo.')
  }
  if (registro.ativo === false) {
    limparSessao(event)
    throw falha(403, 'Essa conta está bloqueada.')
  }

  const jogador = { id: registro._id, usuario: registro.usuario, registro }
  event.context.jogador = jogador
  return jogador
}
