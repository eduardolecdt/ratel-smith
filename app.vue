<template>
  <NuxtLayout>
    <Internet />
    <NuxtPage />
  </NuxtLayout>
</template>

<script setup>
const config = useRuntimeConfig()
const appName = config.public.appName || 'App'
const appUrl = config.public.appUrl || ''
const gaId = config.public.gaId || ''

const route = useRoute()

// SEO do jogo: textos e imagem de compartilhamento (key art do Figma "Identidade Ruas")
const SEO = {
  titulo: 'Ratel Smith · Jogo de plataforma 3D grátis no navegador',
  descricao:
    'Jogo de plataforma 3D grátis no navegador: corra pelas ruas grafitadas, quebre caixas, colete moedas e ganhe o diamante de cada fase. No celular ou no PC.',
  imagem: `${appUrl}/favicons/share.jpg`,
  imagemAlt: 'Ratel Smith, o texugo grafiteiro de lenço verde, pendurado numa escada de incêndio com a lata de spray num beco neon',
  cor: '#12131c'
}

// Páginas de bastidor (vitrines do jogo) e a de senha não entram no Google
const PRIVADAS = ['/componentes', '/personagem', '/personagens', '/sons', '/musica', '/senha']
const privada = computed(() => PRIVADAS.some((p) => route.path.startsWith(p)))
const urlAtual = computed(() => appUrl + route.path) // mesma forma do sitemap (com a barra final na home)

const meta = computed(() => [
  { charset: 'utf-8' },
  { 'http-equiv': 'X-UA-Compatible', 'content': 'IE=edge' },
  // é um jogo: sem zoom de pinça/duplo toque e usando a tela toda (notch)
  { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover' },
  { name: 'format-detection', content: 'telephone=no' },
  { name: 'HandheldFriendly', content: 'true' },
  { name: 'description', content: SEO.descricao },

  { name: 'theme-color', content: SEO.cor },
  { name: 'color-scheme', content: 'dark' },
  { name: 'msapplication-config', content: '/favicons/browserconfig.xml' },
  { name: 'msapplication-TileColor', content: SEO.cor },
  { name: 'apple-mobile-web-app-capable', content: 'yes' },
  { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
  { name: 'apple-mobile-web-app-title', content: appName },
  { name: 'mobile-web-app-capable', content: 'yes' },
  { name: 'application-name', content: appName },

  { name: 'robots', content: privada.value ? 'noindex, nofollow' : 'index, follow, max-image-preview:large' },
  { name: 'author', content: '@edusites' },

  { property: 'og:type', content: 'website' },
  { property: 'og:site_name', content: appName },
  { property: 'og:locale', content: 'pt_BR' },
  { property: 'og:url', content: urlAtual.value },
  { property: 'og:title', content: SEO.titulo },
  { property: 'og:description', content: SEO.descricao },
  { property: 'og:image', content: SEO.imagem },
  { property: 'og:image:type', content: 'image/jpeg' },
  { property: 'og:image:width', content: '1200' },
  { property: 'og:image:height', content: '630' },
  { property: 'og:image:alt', content: SEO.imagemAlt },

  { name: 'twitter:card', content: 'summary_large_image' },
  { name: 'twitter:title', content: SEO.titulo },
  { name: 'twitter:description', content: SEO.descricao },
  { name: 'twitter:image', content: SEO.imagem },
  { name: 'twitter:image:alt', content: SEO.imagemAlt }
])

// [largura, altura, densidade] dos iPhones (tela em pontos) → public/splash/splash-WxH.jpg
const SPLASH_IPHONE = [
  [430, 932, 3], // 14/15/16 Pro Max e Plus
  [393, 852, 3], // 14 Pro, 15, 15 Pro, 16
  [390, 844, 3], // 12, 13, 14
  [428, 926, 3], // 12/13 Pro Max, 14 Plus
  [375, 812, 3], // X, XS, 11 Pro, mini
  [414, 896, 3], // XS Max, 11 Pro Max
  [414, 896, 2], // XR, 11
  [375, 667, 2] // SE, 8
]

const link = computed(() => [
  { rel: 'canonical', href: urlAtual.value },
  { rel: 'icon', type: 'image/x-icon', href: '/favicons/favicon.ico', sizes: '48x48' },
  { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicons/favicon-16x16.png' },
  { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicons/favicon-32x32.png' },
  { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/favicons/android-chrome-192x192.png' },
  { rel: 'apple-touch-icon', sizes: '180x180', href: '/favicons/apple-touch-icon.png' },
  { rel: 'manifest', href: '/favicons/site.webmanifest' },
  // iPhone na tela de início: tela de abertura com o logo (sem isso abre um flash branco)
  ...SPLASH_IPHONE.map(([w, h, dpr]) => ({
    rel: 'apple-touch-startup-image',
    href: `/splash/splash-${w * dpr}x${h * dpr}.jpg`,
    media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)`
  }))
])

// Dados estruturados: o Google entende que é um jogo grátis (VideoGame)
const dadosEstruturados = {
  '@context': 'https://schema.org',
  '@type': 'VideoGame',
  'name': appName,
  'url': appUrl,
  'description': SEO.descricao,
  'image': SEO.imagem,
  'inLanguage': 'pt-BR',
  'genre': ['Plataforma', 'Ação', 'Aventura'],
  'gamePlatform': ['Navegador', 'Android', 'iOS', 'PC'],
  'applicationCategory': 'Game',
  'operatingSystem': 'Web',
  'playMode': 'SinglePlayer',
  'isAccessibleForFree': true,
  'offers': { '@type': 'Offer', 'price': '0', 'priceCurrency': 'BRL' },
  'author': { '@type': 'Organization', 'name': 'Edu Sites', 'url': 'https://www.instagram.com/edusites/' }
}

const script = gaId
  ? [
      { src: `https://www.googletagmanager.com/gtag/js?id=${gaId}`, async: true },
      {
        children: `
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${gaId}');
        `
      }
    ]
  : []

useHead({
  htmlAttrs: { lang: 'pt-BR' },
  titleTemplate: (titulo) => (!titulo || titulo === appName ? SEO.titulo : titulo.includes(appName) ? titulo : `${titulo} · ${appName}`),
  meta,
  link,
  script: [...script, { type: 'application/ld+json', innerHTML: JSON.stringify(dadosEstruturados) }]
})

onMounted(() => {
  if (process.client) {
    const storePersonalizacao = useStorePersonalizacao()
    storePersonalizacao.inicializarTema()

    watch(
      () => useRoute().path,
      () => {
        window.scrollTo(0, 0)
      }
    )
  }
})
</script>
