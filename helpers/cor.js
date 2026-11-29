const PRETO = '#000000'
const BRANCO = '#FFFFFF'

function expandirHex(hex) {
  if (!hex || typeof hex !== 'string') return null
  let h = hex.trim().replace('#', '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  if (h.length === 8) h = h.slice(0, 6)
  if (h.length !== 6 || /[^0-9a-fA-F]/.test(h)) return null
  return h
}

function hexParaRgb(hex) {
  const h = expandirHex(hex)
  if (!h) return null
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16)
  }
}

function canalLinear(c) {
  const v = c / 255
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

function luminanciaRelativa(hex) {
  const rgb = hexParaRgb(hex)
  if (!rgb) return 1
  return 0.2126 * canalLinear(rgb.r) + 0.7152 * canalLinear(rgb.g) + 0.0722 * canalLinear(rgb.b)
}

function corContraste(hex) {
  const lum = luminanciaRelativa(hex)
  return lum > 0.45 ? PRETO : BRANCO
}

export { hexParaRgb, luminanciaRelativa, corContraste }
