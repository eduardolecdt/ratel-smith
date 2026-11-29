// Validador por regras em texto ("required|string|minLength:3"), no mesmo formato das APIs da Team Lecdt.
// validarCorpo() também recusa campo que não está nas regras (nada de gravar o que não foi pedido).
const REGEX = Object.freeze({
  email: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
  hex: /^[0-9a-fA-F]+$/,
  usuario: /^[a-z0-9](?:[a-z0-9._]*[a-z0-9])?$/
})

const M = Object.freeze({
  required: (f) => `${f} é obrigatório.`,
  min: (f, v) => `${f} deve ser no mínimo ${v}.`,
  max: (f, v) => `${f} deve ser no máximo ${v}.`,
  minLength: (f, v) => `${f} deve ter no mínimo ${v} caracteres.`,
  maxLength: (f, v) => `${f} deve ter no máximo ${v} caracteres.`,
  number: (f) => `${f} deve ser um número.`,
  integer: (f) => `${f} deve ser um número inteiro.`,
  string: (f) => `${f} deve ser um texto.`,
  boolean: (f) => `${f} deve ser sim ou não.`,
  object: (f) => `${f} deve ser um objeto.`,
  email: (f) => `${f} deve ser um e-mail válido.`,
  hex: (f) => `${f} deve ser um hexadecimal válido.`,
  in: (f, v) => `${f} deve ser um dos seguintes valores: ${v}.`,
  usuario: (f) => `${f} pode ter só letras minúsculas, números, ponto e _ (sem começar ou terminar com ponto ou _).`
})

export class Validador {
  constructor(rules) {
    this.rules = rules
    this.errors = {}
  }

  validate(data) {
    this.errors = {}
    for (const [field, ruleString] of Object.entries(this.rules)) {
      const value = data?.[field]
      for (const rule of ruleString.split('|')) {
        const [ruleName, ruleParam] = rule.split(':')
        if (typeof this[ruleName] === 'function' && !ruleName.startsWith('_')) this[ruleName](field, value, ruleParam)
      }
    }
  }

  validateStrict(data) {
    for (const campo of Object.keys(data || {})) {
      if (!Object.prototype.hasOwnProperty.call(this.rules, campo)) return this._addError(campo, `Campo ${campo} não é permitido.`)
    }
  }

  firstError() {
    return Object.values(this.errors).flat()[0] || null
  }

  _addError(field, message) {
    (this.errors[field] ??= []).push(message)
  }

  _isEmpty(value) {
    return value == null || value === ''
  }

  required(field, value) {
    if (this._isEmpty(value)) this._addError(field, M.required(field))
  }

  min(field, value, n) {
    if (!this._isEmpty(value) && value < Number(n)) this._addError(field, M.min(field, n))
  }

  max(field, value, n) {
    if (!this._isEmpty(value) && value > Number(n)) this._addError(field, M.max(field, n))
  }

  minLength(field, value, n) {
    if (!this._isEmpty(value) && String(value).length < Number(n)) this._addError(field, M.minLength(field, n))
  }

  maxLength(field, value, n) {
    if (!this._isEmpty(value) && String(value).length > Number(n)) this._addError(field, M.maxLength(field, n))
  }

  number(field, value) {
    if (!this._isEmpty(value) && (typeof value !== 'number' || !Number.isFinite(value))) this._addError(field, M.number(field))
  }

  integer(field, value) {
    if (!this._isEmpty(value) && !Number.isInteger(value)) this._addError(field, M.integer(field))
  }

  string(field, value) {
    if (!this._isEmpty(value) && typeof value !== 'string') this._addError(field, M.string(field))
  }

  boolean(field, value) {
    if (!this._isEmpty(value) && typeof value !== 'boolean') this._addError(field, M.boolean(field))
  }

  object(field, value) {
    if (!this._isEmpty(value) && (typeof value !== 'object' || Array.isArray(value))) this._addError(field, M.object(field))
  }

  email(field, value) {
    if (!this._isEmpty(value) && !REGEX.email.test(String(value).trim())) this._addError(field, M.email(field))
  }

  hex(field, value) {
    if (!this._isEmpty(value) && !REGEX.hex.test(value)) this._addError(field, M.hex(field))
  }

  in(field, value, allowed) {
    if (!this._isEmpty(value) && !allowed.split(',').includes(String(value))) this._addError(field, M.in(field, allowed))
  }

  usuario(field, value) {
    if (!this._isEmpty(value) && !REGEX.usuario.test(String(value).trim().toLowerCase())) this._addError(field, M.usuario(field))
  }
}

export function validarCorpo(corpo, regras) {
  const validador = new Validador(regras)

  validador.validateStrict(corpo)
  const erroExtra = validador.firstError()
  if (erroExtra) throw falha(422, erroExtra)

  validador.validate(corpo)
  const erro = validador.firstError()
  if (erro) throw falha(422, erro)
}
