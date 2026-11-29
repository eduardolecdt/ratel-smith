// Limite de tentativas. Duas camadas:
// 1) memória do isolate (barato, segura rajada no mesmo isolate);
// 2) coleção "limites" no banco (vale entre isolates; o login falha FECHADO se o banco não responder).
const janelas = new Map()

const QUINZE_MINUTOS = 15 * 60
const UMA_HORA = 60 * 60
const UM_MINUTO = 60

const MAX_AUTENTICACAO = 10 // por IP + usuário, a cada 15 min
const MAX_CADASTROS = 10 // tentativas de cadastro por IP, por hora
const MAX_POR_CONTA = 30 // tentativas de login numa mesma conta, por hora (de qualquer IP)
const MAX_SALVAMENTOS = 40 // gravações de jogo por jogador, por minuto (só memória)

const limparIp = (valor) => {
  const ip = String(valor || '').trim()
  return /^[0-9a-fA-F:.]{2,45}$/.test(ip) ? ip : ''
}

export function ipDe(event) {
  if (event.context?.cloudflare || process.env.CONFIAR_CLOUDFLARE === 'true') {
    const cloudflare = limparIp(getHeader(event, 'cf-connecting-ip'))
    if (cloudflare) return cloudflare
  }
  const saltos = String(getHeader(event, 'x-forwarded-for') || '').split(',')
  return limparIp(saltos[saltos.length - 1]) || limparIp(event.node?.req?.socket?.remoteAddress) || 'local'
}

function barrarEmMemoria(chave, max, janelaS) {
  const agora = Date.now()
  const atual = janelas.get(chave)

  if (janelas.size > 5000) for (const [k, v] of janelas) if (v.fim < agora) janelas.delete(k)

  if (!atual || atual.fim < agora) {
    janelas.set(chave, { n: 1, fim: agora + janelaS * 1000 })
    return null
  }
  atual.n++
  return atual.n > max ? Math.ceil((atual.fim - agora) / 1000) : null
}

async function baterLimite(chave, max, janelaS, { falharFechado = false } = {}) {
  try {
    const { itens } = await unicDb.lista('limites', { chave, limite: 1 })
    const atual = itens[0]
    const agora = Date.now()
    const inicio = atual ? new Date(atual.dataInicio).getTime() : 0

    if (!atual || inicio < agora - janelaS * 1000) {
      const dataInicio = new Date(agora).toISOString()
      if (atual) await unicDb.alterar('limites', atual._id, { contagem: 1, dataInicio })
      else await unicDb.criar('limites', { chave, contagem: 1, dataInicio, slug: slugNovo() })
      if (Math.random() < 0.02) limparAntigos().catch(() => null)
      return null
    }

    const contagem = (atual.contagem || 0) + 1
    await unicDb.alterar('limites', atual._id, { contagem })
    return contagem > max ? Math.ceil((inicio + janelaS * 1000 - agora) / 1000) : null
  } catch (erro) {
    console.error('[limite]', erro?.message)
    return falharFechado ? janelaS : null
  }
}

async function limparAntigos() {
  const { itens } = await unicDb.lista('limites', { ordem: 'dataInicio', limite: 20, campos: 'dataInicio' })
  const ontem = Date.now() - 86_400_000
  for (const item of itens.filter((i) => new Date(i.dataInicio).getTime() < ontem)) await unicDb.excluir('limites', item._id)
}

function barrar(event, segundos, mensagem) {
  setResponseHeader(event, 'retry-after', segundos)
  return falha(429, mensagem)
}

const minutos = (s) => Math.max(1, Math.ceil(s / 60))
const chaveAutenticacao = (event, quem) => `auth:${ipDe(event)}|${typeof quem === 'string' ? quem.trim().toLowerCase().slice(0, 200) : ''}`

export async function limitarAutenticacao(event, quem) {
  const chave = chaveAutenticacao(event, quem)
  const restante = barrarEmMemoria(chave, MAX_AUTENTICACAO, QUINZE_MINUTOS) ?? (await baterLimite(chave, MAX_AUTENTICACAO, QUINZE_MINUTOS, { falharFechado: true }))
  if (restante) throw barrar(event, restante, `Muitas tentativas. Tente de novo em ${minutos(restante)} minuto(s).`)
}

export async function limitarConta(event, idConta) {
  const chave = `conta:${idConta}`
  const restante = barrarEmMemoria(chave, MAX_POR_CONTA, UMA_HORA) ?? (await baterLimite(chave, MAX_POR_CONTA, UMA_HORA, { falharFechado: true }))
  if (restante) throw barrar(event, restante, `Muitas tentativas nessa conta. Tente de novo em ${minutos(restante)} minuto(s).`)
}

export async function zerarLimiteAutenticacao(event, quem) {
  const chave = chaveAutenticacao(event, quem)
  janelas.delete(chave)
  try {
    const { itens } = await unicDb.lista('limites', { chave, limite: 1 })
    if (itens[0]) await unicDb.excluir('limites', itens[0]._id)
  } catch (erro) {
    console.error('[limite]', erro?.message)
  }
}

export async function limitarCadastro(event) {
  const chave = `cadastro:${ipDe(event)}`
  const restante = barrarEmMemoria(chave, MAX_CADASTROS, UMA_HORA) ?? (await baterLimite(chave, MAX_CADASTROS, UMA_HORA))
  if (restante) throw barrar(event, restante, `Muitas tentativas de cadastro deste aparelho. Tente de novo em ${minutos(restante)} minuto(s).`)
}

export function limitarSalvamento(event, idJogador) {
  const restante = barrarEmMemoria(`salvar:${idJogador}`, MAX_SALVAMENTOS, UM_MINUTO)
  if (restante) throw barrar(event, restante, 'Calma! Muitos salvamentos seguidos. Tente de novo em instantes.')
}
