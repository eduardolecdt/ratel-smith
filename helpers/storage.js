export function salvarRotaAnterior(rota) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('rotaAnterior', rota)
  }
}

export function obterRotaAnterior() {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('rotaAnterior')
  }
  return null
}

export function salvarRotaAtual(rota) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('rotaAnterior', rota)
  }
}
