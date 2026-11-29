import * as THREE from 'three'

// Texturas (geradas na Magnific, em public/hub) e fontes da identidade (Knewave, Permanent Marker).
// Carregadas uma vez, antes do jogo começar, pra o hub montar sem "piscar" textura.

const ARQUIVOS = {
  tijolo: '/hub/tijolo.webp',
  piso: '/hub/piso.webp',
  janela: '/hub/janela.webp',
  portaAco: '/hub/porta-aco.webp',
  grafiteRatel: '/hub/grafite-ratel.webp',
  grafiteSmith: '/hub/grafite-smith.webp',
  grafiteRua: '/hub/grafite-rua.webp',
  grafiteRosto: '/hub/grafite-ratel-rosto.webp',
  grafiteTags: '/hub/grafite-tags.webp',
  grafiteDoodles: '/hub/grafite-doodles.webp',
  // Logos das lojas (portais), no estilo do logo do jogo
  logoARCADE: '/hub/logo-arcade.webp',
  logoNOODLES: '/hub/logo-noodles.webp',
  logoGARAGE: '/hub/logo-garage.webp',
  logoHOTEL: '/hub/logo-hotel.webp',
  logoBAR: '/hub/logo-bar.webp',
  logoCLUB: '/hub/logo-club.webp'
}

const FONTES = [
  ['Knewave', '/fonts/Knewave.woff2'],
  ['Permanent Marker', '/fonts/PermanentMarker.woff2']
]

const texturas = {}
let carregando = null

export function carregarRecursosHub() {
  if (carregando) return carregando
  const loader = new THREE.TextureLoader()
  const imagens = Object.entries(ARQUIVOS).map(([nome, url]) =>
    loader
      .loadAsync(url)
      .then((t) => {
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = 8
        texturas[nome] = t
      })
      .catch(() => {}) // sem a imagem o hub usa cor lisa
  )
  const fontes = FONTES.map(([familia, url]) =>
    new FontFace(familia, `url(${url})`)
      .load()
      .then((f) => document.fonts.add(f))
      .catch(() => {})
  )
  carregando = Promise.all([...imagens, ...fontes])
  return carregando
}

// Cópia com repetição própria (a imagem é compartilhada, só o UV muda)
export function texturaHub(nome, repetir = null) {
  const base = texturas[nome]
  if (!base) return null
  if (!repetir) return base
  const t = base.clone()
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repetir[0], repetir[1])
  t.needsUpdate = true
  return t
}

export const GRAFITES = ['grafiteRatel', 'grafiteSmith', 'grafiteRua', 'grafiteRosto', 'grafiteTags', 'grafiteDoodles']
