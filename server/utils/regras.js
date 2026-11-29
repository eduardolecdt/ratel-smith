// Regras de cada rota (formato do server/utils/validador.js)
const SENHA = 'required|string|minLength:6|maxLength:72'

export const REGRAS_REGISTRAR = {
  usuario: 'required|string|minLength:3|maxLength:20|usuario',
  email: 'required|string|maxLength:200|email',
  senha: SENHA
}

export const REGRAS_ENTRAR = {
  usuario: 'required|string|maxLength:200',
  senha: 'required|string|maxLength:72'
}

export const REGRAS_RECUPERAR = {
  email: 'required|string|maxLength:200|email'
}

export const REGRAS_REDEFINIR_SENHA = {
  token: 'required|string|hex|minLength:64|maxLength:64',
  senha: SENHA
}

export const REGRAS_ALTERAR_SENHA = {
  senhaAtual: 'required|string|maxLength:72',
  novaSenha: SENHA
}

export const REGRAS_RESULTADO_FASE = {
  moedas: 'required|integer|min:0|max:999',
  totalMoedas: 'required|integer|min:0|max:999',
  caixas: 'required|integer|min:0|max:999',
  totalCaixas: 'required|integer|min:0|max:999',
  diamante: 'boolean',
  tempo: 'required|number|min:0|max:86400'
}

export const REGRAS_AJUSTES = {
  musica: 'number|min:0|max:1',
  efeitos: 'number|min:0|max:1',
  sensibilidade: 'number|min:0.3|max:2',
  inverterY: 'boolean',
  cameraAutomatica: 'boolean',
  graficos: 'string|in:alto,leve',
  mostrarDicas: 'boolean',
  mostrarTecnico: 'boolean'
}
