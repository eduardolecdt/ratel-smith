<template>
  <section class="skeleton" :class="{ minimizado: storePersonalizacao.menuMinimizado }">
    <section class="topo" :class="{ minimizado: storePersonalizacao.menuMinimizado }">
      <div class="conteudoTopo">
        <NuxtLink :to="rotaVoltar" class="voltar">
          <div class="icone">
            <Svgs nome="x" />
          </div>
          <span>Cancelar</span>
        </NuxtLink>
        <div class="botao"></div>
      </div>
    </section>
    <section class="form">
      <div class="destaque">
        <div class="foto"></div>
        <div class="nome"></div>
      </div>
      <div class="campos">
        <div class="campo metade"></div>
        <div class="campo metade"></div>
      </div>
    </section>
  </section>
</template>

<script setup>
import { obterRotaAnterior } from '~/helpers/storage'

const storePersonalizacao = useStorePersonalizacao()
const route = useRoute()
const montado = ref(false)

onMounted(() => {
  montado.value = true
})

const rotaVoltar = computed(() => {
  if (!montado.value) return '/'

  const rotaAnterior = obterRotaAnterior()
  if (rotaAnterior) return rotaAnterior

  const path = route.path
  if (path.includes('/projetos/')) return '/projetos'
  if (path.includes('/propostas/')) return '/propostas'
  if (path.includes('/contatos/')) return '/contatos'
  if (path.includes('/pagamentos/cobrancas/')) return '/pagamentos/cobrancas'
  if (path.includes('/pagamentos/assinaturas/')) return '/pagamentos/assinaturas'
  return '/'
})
</script>

<style lang="sass" scoped>
section.skeleton
  opacity: 1
  visibility: visible
  pointer-events: all
  position: fixed
  top: 0
  right: 0
  width: calc(100% - 260px)
  height: 100dvh
  background-color: var(--cor-branco)
  z-index: 20
  transition: width 0.3s ease

  &.minimizado
    width: calc(100% - 70px)

  &.ocultar
    animation: fadeOut 0.3s ease-in-out
    opacity: 0
    visibility: hidden
    pointer-events: none

.topo
  display: flex
  align-items: center
  justify-content: center
  width: calc(100% - 260px)
  padding: 20px 30px
  position: fixed
  background-color: var(--cor-branco)
  border-top: 1px solid var(--cor-cinza-claro)
  bottom: 0
  right: 0
  transition: width 0.3s ease

  &.minimizado
    width: calc(100% - 70px)

  .conteudoTopo
    display: flex
    align-items: center
    justify-content: space-between
    gap: 15px
    width: 100%
    max-width: 700px

  .voltar
    display: flex
    align-items: center
    justify-content: center
    background-color: var(--cor-branco)
    height: 50px
    border-radius: 18px
    font-family: var(--regular)
    font-size: var(--f2)
    color: var(--cor-preto)
    text-decoration: none
    transition: all 0.3s

    &:hover
      color: var(--cor-azul)

      .icone
        border: 1px solid var(--cor-azul)

        svg
          fill: var(--cor-azul)

    .icone
      display: flex
      align-items: center
      justify-content: center
      width: 50px
      height: 50px
      border-radius: 18px
      border: 1px solid var(--cor-cinza-claro)
      margin: 0 10px 0 0
      transition: all 0.3s

      svg
        width: 15px
        height: 15px
        fill: var(--cor-preto)
        transition: all 0.3s

    span
      font-family: var(--regular)
      font-size: var(--f2)
      color: inherit

  .botao
    width: 120px
    height: 50px
    border-radius: 18px
    background: var(--degrade-skeleton)
    background-size: 200%
    animation: skeleton 2s infinite ease-in-out

.form
  display: flex
  flex-direction: column
  align-items: center
  justify-content: center
  width: 100%
  padding: 50px 30px 120px 30px
  min-height: 100vh

  .destaque
    display: flex
    align-items: center
    justify-content: flex-start
    width: 100%
    max-width: 700px

    .foto
      width: 200px
      height: 112px
      min-width: 200px
      border-radius: 18px
      margin: 0 20px 0 0
      background: var(--degrade-skeleton)
      background-size: 200%
      animation: skeleton 2s infinite ease-in-out

    .nome
      width: 100%
      max-width: 400px
      height: 40px
      border-radius: 18px
      background: var(--degrade-skeleton)
      background-size: 200%
      animation: skeleton 2s infinite ease-in-out

  .campos
    display: flex
    flex-wrap: wrap
    align-items: center
    justify-content: space-between
    width: 100%
    max-width: 700px
    margin: 40px 0 0 0

    .campo
      margin: 0 0 20px 0
      height: 65px
      border-radius: 18px
      background: var(--degrade-skeleton)
      background-size: 200%
      animation: skeleton 2s infinite ease-in-out

      &.metade
        width: calc(50% - 10px)

@media screen and (max-width: 1000px)
  section.skeleton
    width: 100%

    &.minimizado
      width: 100%

  .topo
    width: 100%
    padding: 20px

    &.minimizado
      width: 100%

    .voltar
      min-height: 44px

      .icone
        width: 40px
        height: 40px
        margin: 0 15px 0 0

        svg
          width: 15px
          height: 15px

    .botao
      min-height: 44px

  .form
    padding: 50px 20px 120px 20px

    .destaque
      display: flex
      flex-direction: column
      align-items: center
      justify-content: center
      width: 100%
      max-width: 700px

      .foto
        width: 200px
        height: 112px
        min-width: 200px
        margin: 0 0 20px 0

      .nome
        max-width: 100%

    .campos
      .campo
        height: 55px
        width: 100%
</style>
