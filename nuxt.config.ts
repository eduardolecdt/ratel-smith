import { fileURLToPath } from 'node:url'
import { defineNuxtConfig } from 'nuxt/config'

export default defineNuxtConfig({
  devtools: { enabled: false },
  ssr: true,
  srcDir: '.',
  dir: {
    pages: 'pages',
    layouts: 'layouts',
    middleware: 'middleware',
    plugins: 'plugins'
  },
  debug: false,
  css: ['~/assets/css/index.sass'],
  components: {
    dirs: ['~/components/global', '~/components/pages']
  },
  experimental: {
    payloadExtraction: false,
    inlineSSRStyles: false,
    viewTransition: false
  },
  modules: ['@pinia/nuxt', '@nuxt/image'],
  image: {
    quality: 80,
    format: ['webp', 'avif', 'png', 'jpg'],
    densities: [1, 2]
  },
  // A API mora no próprio Nuxt (server/api) e nunca vai pro cache
  routeRules: {
    '/**': {
      headers: {
        'x-frame-options': 'DENY',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'strict-origin-when-cross-origin'
      }
    },
    '/api/**': { headers: { 'cache-control': 'no-store' } }
  },
  runtimeConfig: {
    public: {
      appName: 'Ratel Smith',
      // Endereço público do jogo (link do e-mail de "esqueci a senha"). Domínio próprio: NUXT_PUBLIC_APP_URL
      appUrl: 'https://nuxt-game.unic.page',
      gaId: ''
    }
  },
  nitro: {
    compressPublicAssets: true,
    minify: true,
    storage: {
      memory: {
        driver: 'memory'
      }
    }
  },
  build: {
    optimization: {
      splitChunks: {
        layouts: true,
        pages: true,
        commons: true
      }
    }
  },
  hooks: {
    // Erro da /api sai no formato padrão da API; o resto continua com o handler do Nuxt (vem depois na fila)
    'nitro:config'(config) {
      const doNuxt = [config.errorHandler].flat().filter(Boolean)
      config.errorHandler = [fileURLToPath(new URL('./server/erro-api.js', import.meta.url)), ...doNuxt]
    }
  },
  compatibilityDate: '2026-01-01'
})
