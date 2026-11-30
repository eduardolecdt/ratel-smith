// Conta do jogador: criar, entrar, recuperar e trocar a senha.
// Coleção "jogadores" (privada) no Banco Unic. Login por usuário (ou e-mail) + senha; o e-mail serve pra recuperar a senha.
const COLECAO = 'jogadores'
const UMA_HORA = 60 * 60 * 1000
const MENSAGEM_LOGIN = 'Usuário ou senha incorretos.'
const LINK_INVALIDO = 'Esse link expirou ou já foi usado. Peça um novo.'
const RESPOSTA_RECUPERACAO = { mensagem: 'Se o e-mail tiver conta, chega um link pra criar uma senha nova.' }

export const normalizarUsuario = (valor) => String(valor || '').trim().toLowerCase()
export const normalizarEmail = (valor) => String(valor || '').trim().toLowerCase()

const proximaVersao = (registro) => (Number(registro.versaoSessao) || 0) + 1

async function buscarPor(campo, valor) {
  // Valor vazio viraria "sem filtro" no banco e devolveria a primeira conta da coleção
  if (!valor) return null
  const { itens } = await unicDb.lista(COLECAO, { [campo]: valor, limite: 1 })
  return itens[0] || null
}

// exigirJogador já leu o registro nesta requisição: reaproveita em vez de ler o banco de novo
export async function registroDoJogador(jogador) {
  const registro = jogador.registro ?? (await unicDb.registro(COLECAO, jogador.id))
  if (!registro) throw falha(401, 'Sua sessão expirou. Entre de novo.')
  return registro
}

export async function registrar(event) {
  const corpo = await lerCorpo(event)
  validarCorpo(corpo, REGRAS_REGISTRAR)

  // O limite vem antes das consultas: sem ele, o cadastro serviria pra testar quais e-mails têm conta
  await limitarCadastro(event)

  const usuario = normalizarUsuario(corpo.usuario)
  const email = normalizarEmail(corpo.email)
  const [comUsuario, comEmail] = await Promise.all([unicDb.contar(COLECAO, { usuario }), unicDb.contar(COLECAO, { email })])
  if (comUsuario) throw falha(409, 'Esse usuário já existe. Escolha outro.')
  if (comEmail) throw falha(409, 'Esse e-mail já tem conta. Entre com seu usuário ou recupere a senha.')

  const criado = await unicDb.criar(COLECAO, {
    usuario,
    email,
    senhaHash: await hashDaSenha(corpo.senha),
    versaoSessao: 1,
    moedas: 0,
    diamantes: 0,
    fasesConcluidas: 0,
    progresso: JSON.stringify(progressoVazio()),
    ativo: true,
    dataUltimoAcesso: new Date().toISOString(),
    slug: slugNovo()
  })

  // Dois cadastros iguais ao mesmo tempo: fica o mais antigo, o outro é desfeito
  const { itens } = await unicDb.lista(COLECAO, { usuario, ordem: 'dataRegistro', limite: 2, campos: 'usuario' })
  if (itens.length > 1 && itens[0]._id !== criado._id) {
    await unicDb.excluir(COLECAO, criado._id)
    throw falha(409, 'Esse usuário já existe. Escolha outro.')
  }

  await gravarSessao(event, criado._id, criado.versaoSessao)
  return jogadorPublico(criado)
}

export async function entrar(event) {
  const corpo = await lerCorpo(event)
  await limitarAutenticacao(event, corpo.usuario)
  validarCorpo(corpo, REGRAS_ENTRAR)

  // O campo aceita o usuário ou o e-mail
  const quem = normalizarUsuario(corpo.usuario)
  const registro = await buscarPor(quem.includes('@') ? 'email' : 'usuario', quem)
  // Limite por conta (independe do IP): segura força bruta distribuída em uma pessoa só
  if (registro) await limitarConta(event, registro._id)
  const confere = await conferirSenha(corpo.senha, registro?.senhaHash)
  if (!registro || !confere) throw falha(422, MENSAGEM_LOGIN)
  if (registro.ativo === false) throw falha(403, 'Essa conta está bloqueada.')

  await zerarLimiteAutenticacao(event, corpo.usuario)
  const atualizado = await unicDb.alterar(COLECAO, registro._id, { dataUltimoAcesso: new Date().toISOString() })
  await gravarSessao(event, registro._id, registro.versaoSessao)
  return jogadorPublico(atualizado || registro)
}

export async function solicitarRecuperacao(event) {
  const corpo = await lerCorpo(event)
  await limitarAutenticacao(event, corpo.email)
  validarCorpo(corpo, REGRAS_RECUPERAR)

  const registro = await buscarPor('email', normalizarEmail(corpo.email))
  if (!registro || registro.ativo === false) return RESPOSTA_RECUPERACAO

  const token = gerarToken()
  await unicDb.alterar(COLECAO, registro._id, {
    tokenRecuperacaoHash: await hashDoToken(token),
    dataExpiracaoToken: new Date(Date.now() + UMA_HORA).toISOString()
  })
  enviarRecuperacao(event, registro, token)
  return RESPOSTA_RECUPERACAO
}

async function gravarSenhaNova(registro, senha) {
  const versaoSessao = proximaVersao(registro)
  await unicDb.alterar(COLECAO, registro._id, {
    senhaHash: await hashDaSenha(senha),
    tokenRecuperacaoHash: null,
    dataExpiracaoToken: null,
    versaoSessao,
    sessoesEncerradas: null // a versão nova já derruba todas as sessões antigas
  })
  return versaoSessao
}

export async function redefinirSenha(event) {
  const corpo = await lerCorpo(event)
  await limitarAutenticacao(event, 'redefinir')
  validarCorpo(corpo, REGRAS_REDEFINIR_SENHA)

  const registro = await buscarPor('tokenRecuperacaoHash', await hashDoToken(corpo.token))
  const validade = registro?.dataExpiracaoToken ? new Date(registro.dataExpiracaoToken).getTime() : 0
  if (!registro || !validade || Date.now() > validade) throw falha(422, LINK_INVALIDO)

  // O link vale uma vez só. Duas requisições com o mesmo link ao mesmo tempo: cada uma grava a sua marca
  // no lugar do token, espera e relê; só segue quem ainda encontra a própria marca (a última gravação vence).
  const marca = `uso:${gerarToken()}`
  await unicDb.alterar(COLECAO, registro._id, { tokenRecuperacaoHash: marca })
  await new Promise((pronto) => setTimeout(pronto, 400))
  const conferido = await unicDb.registro(COLECAO, registro._id)
  if (conferido?.tokenRecuperacaoHash !== marca) throw falha(422, LINK_INVALIDO)

  // Trocar a senha derruba as sessões antigas e já deixa a pessoa logada neste aparelho
  await gravarSessao(event, registro._id, await gravarSenhaNova(registro, corpo.senha))
  return { mensagem: 'Senha nova criada! Você já está dentro.', usuario: registro.usuario }
}

export async function alterarSenha(event, jogador) {
  const corpo = await lerCorpo(event)
  await limitarAutenticacao(event, jogador.usuario)
  validarCorpo(corpo, REGRAS_ALTERAR_SENHA)

  const registro = await registroDoJogador(jogador)
  if (!(await conferirSenha(corpo.senhaAtual, registro.senhaHash))) throw falha(422, 'A senha atual não confere.')

  await gravarSessao(event, registro._id, await gravarSenhaNova(registro, corpo.novaSenha))
  return { mensagem: 'Senha trocada. As outras sessões foram encerradas.' }
}

// Só o que o navegador pode ver: nada de senhaHash, token nem versão de sessão
export function jogadorPublico(registro) {
  return {
    usuario: registro.usuario,
    email: registro.email,
    moedas: Number(registro.moedas) || 0,
    diamantes: Number(registro.diamantes) || 0,
    fasesConcluidas: Number(registro.fasesConcluidas) || 0,
    progresso: lerJson(registro.progresso, progressoVazio(), progressoValido),
    ajustes: lerJson(registro.ajustes, null, (a) => a && typeof a === 'object' && !Array.isArray(a)),
    dataRegistro: registro.dataRegistro || null
  }
}
