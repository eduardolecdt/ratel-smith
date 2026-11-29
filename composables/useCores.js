import { computed } from 'vue'

export const useCores = (dados) => {
  const hexParaRgb = (hex) => {
    const resultado = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
    return resultado
      ? {
          r: parseInt(resultado[1], 16),
          g: parseInt(resultado[2], 16),
          b: parseInt(resultado[3], 16)
        }
      : null
  }

  const calcularLuminancia = (r, g, b) => {
    const [rs, gs, bs] = [r, g, b].map((val) => {
      val = val / 255
      return val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4)
    })
    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs
  }

  const corTexto = computed(() => {
    if (!dados.corLayout) return '#000000'
    const rgb = hexParaRgb(dados.corLayout)
    if (!rgb) return '#000000'
    const luminancia = calcularLuminancia(rgb.r, rgb.g, rgb.b)
    return luminancia > 0.5 ? '#000000' : '#FFFFFF'
  })

  const corTitulo = computed(() => {
    if (!dados.corLayout) return '#000000'
    const rgb = hexParaRgb(dados.corLayout)
    if (!rgb) return '#000000'

    const r = Math.round(rgb.r * 0.7 + 0 * 0.3)
    const g = Math.round(rgb.g * 0.7 + 0 * 0.3)
    const b = Math.round(rgb.b * 0.7 + 0 * 0.3)

    return `rgb(${r}, ${g}, ${b})`
  })

  const corReversa = computed(() => {
    if (!dados.corLayout) return '#000000'
    const rgb = hexParaRgb(dados.corLayout)
    if (!rgb) return '#000000'
    const luminancia = calcularLuminancia(rgb.r, rgb.g, rgb.b)

    if (luminancia > 0.5) {
      const r = Math.round(rgb.r * 0.6)
      const g = Math.round(rgb.g * 0.6)
      const b = Math.round(rgb.b * 0.6)
      return `rgb(${r}, ${g}, ${b})`
    } else {
      const r = Math.round(255 - (255 - rgb.r) * 0.6)
      const g = Math.round(255 - (255 - rgb.g) * 0.6)
      const b = Math.round(255 - (255 - rgb.b) * 0.6)
      return `rgb(${r}, ${g}, ${b})`
    }
  })

  const corReversaEscura = computed(() => {
    if (!dados.corLayout) return '#000000'
    const rgb = hexParaRgb(dados.corLayout)
    if (!rgb) return '#000000'
    const luminancia = calcularLuminancia(rgb.r, rgb.g, rgb.b)

    if (luminancia > 0.5) {
      const r = Math.round(rgb.r * 0.1)
      const g = Math.round(rgb.g * 0.1)
      const b = Math.round(rgb.b * 0.1)
      return `rgb(${r}, ${g}, ${b})`
    } else {
      const r = Math.round(255 - (255 - rgb.r) * 0.1)
      const g = Math.round(255 - (255 - rgb.g) * 0.1)
      const b = Math.round(255 - (255 - rgb.b) * 0.1)
      return `rgb(${r}, ${g}, ${b})`
    }
  })

  return { corTexto, corTitulo, corReversa, corReversaEscura }
}
