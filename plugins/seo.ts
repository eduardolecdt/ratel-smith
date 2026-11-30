// SEO e identidade do site: título, descrição e imagem de compartilhamento de cada página,
// favicon, cor do tema e idioma. Tudo vem de app/seo.json (aba SEO do editor ou a IA editam
// esse arquivo) e vale por cima do useSeoMeta das páginas.
import config from '~/seo.json'

type Pagina = { title?: string, description?: string, image?: string, keywords?: string[] | string }
type Site = { name?: string, language?: string, themeColor?: string, favicon?: string, indexable?: boolean }

const site: Site = (config as { site?: Site }).site || {}
const paginas: Record<string, Pagina> = (config as { pages?: Record<string, Pagina> }).pages || {}

// O robô do Facebook/Instagram lê só o começo do HTML: as metas de compartilhamento vão logo
// depois do <title> (peso 10), antes do CSS inline, inclusive as que a página põe com useSeoMeta.
const COMPARTILHAMENTO = /^(og:|twitter:|description$)/
type Tag = { tag: string, props: Record<string, unknown>, _w: number, _p: number }

export default defineNuxtPlugin(() => {
  if (import.meta.server) {
    // O Unhead já ordenou quando chama o hook: muda o peso e reordena do mesmo jeito que ele.
    injectHead().hooks.hook('tags:resolve', ({ tags }: { tags: Tag[] }) => {
      for (const tag of tags) {
        if (tag.tag === 'meta' && COMPARTILHAMENTO.test(String(tag.props.property || tag.props.name || ''))) tag._w = 11
      }
      tags.sort((a, b) => a._w - b._w || a._p - b._p)
    })
  }

  const route = useRoute()
  const pagina = computed<Pagina>(() => paginas[route.path.replace(/\/+$/, '') || '/'] || {})

  const meta = computed(() => {
    const { title, description, image, keywords } = pagina.value
    const lista: Record<string, string>[] = []
    const adicionar = (chave: 'name' | 'property', nome: string, valor?: string) => {
      if (valor) lista.push({ [chave]: nome, content: valor, key: nome })
    }
    adicionar('property', 'og:title', title)
    adicionar('name', 'twitter:title', title)
    adicionar('name', 'description', description)
    adicionar('property', 'og:description', description)
    adicionar('name', 'twitter:description', description)
    adicionar('property', 'og:image', image)
    adicionar('name', 'twitter:image', image)
    if (image) adicionar('name', 'twitter:card', 'summary_large_image')
    adicionar('property', 'og:site_name', site.name)
    adicionar('name', 'keywords', Array.isArray(keywords) ? keywords.join(', ') : keywords)
    adicionar('name', 'theme-color', site.themeColor)
    if (site.indexable === false) adicionar('name', 'robots', 'noindex, nofollow')
    return lista
  })

  // Caminho local ganha o baseURL (a prévia da galeria roda em /<id>/)
  const favicon = site.favicon?.startsWith('/') && !site.favicon.startsWith('//') ? useRuntimeConfig().app.baseURL.replace(/\/$/, '') + site.favicon : site.favicon

  useHead({
    title: computed(() => pagina.value.title || undefined),
    htmlAttrs: site.language ? { lang: site.language } : {},
    meta,
    link: favicon ? [{ rel: 'icon', href: favicon, key: 'icon' }, { rel: 'apple-touch-icon', href: favicon, key: 'apple-touch-icon' }] : []
  }, { tagPriority: 'high' })
})
