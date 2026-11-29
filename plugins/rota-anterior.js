import { salvarRotaAnterior } from '~/helpers/storage'

export default defineNuxtPlugin((nuxtApp) => {
  if (process.client) {
    const router = nuxtApp.$router
    let rotaAtual = router.currentRoute.value.path

    router.afterEach((to) => {
      if (rotaAtual !== to.path) {
        salvarRotaAnterior(rotaAtual)
        rotaAtual = to.path
      }
    })
  }
})
