// Senha com PBKDF2-SHA256 do WebCrypto (nativo no Worker da UnicPages, sem biblioteca e sem segredo extra).
// Formato guardado: "pbkdf2$<voltas>$<sal>$<hash>" em base64url.
const VOLTAS = 100_000 // o máximo que o Worker aceita
const enc = new TextEncoder()

const paraB64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const deB64 = (texto) => Uint8Array.from(atob(texto.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

// Comparação em tempo constante (o timingSafeEqual do node:crypto não existe no Worker)
export function iguais(a, b) {
  a = String(a)
  b = String(b)
  if (a.length !== b.length) return false
  let diferenca = 0
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diferenca === 0
}

async function derivar(senha, sal, voltas) {
  const chave = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits'])
  return paraB64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: voltas }, chave, 256))
}

export async function hashDaSenha(senha) {
  const sal = crypto.getRandomValues(new Uint8Array(16))
  return `pbkdf2$${VOLTAS}$${paraB64(sal)}$${await derivar(senha, sal, VOLTAS)}`
}

// Sem conta (hash vazio) também deriva: o tempo de resposta não entrega quem existe
const SAL_FICTICIO = new Uint8Array(16)

export async function conferirSenha(senha, guardado) {
  const [tipo, voltas, sal, esperado] = String(guardado || '').split('$')
  const valido = tipo === 'pbkdf2' && Number(voltas) > 0 && Number(voltas) <= VOLTAS && sal && esperado
  const calculado = await derivar(String(senha), valido ? deB64(sal) : SAL_FICTICIO, valido ? Number(voltas) : VOLTAS)
  return Boolean(valido) && iguais(calculado, esperado)
}

export const gerarToken = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('')

export async function hashDoToken(token) {
  const bytes = await crypto.subtle.digest('SHA-256', enc.encode(String(token)))
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export const slugNovo = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('')

export { paraB64 }
