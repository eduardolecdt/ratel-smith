<template>
  <section class="topo" :class="{ minimizado: storePersonalizacao.menuMinimizado, scroll }">
    <div class="conteudo">
      <slot />
    </div>
  </section>
</template>

<script setup>
defineProps({
  scroll: {
    type: Boolean,
    default: false
  }
})

const storePersonalizacao = useStorePersonalizacao()
</script>

<style lang="sass" scoped>
section.topo
  display: flex
  align-items: center
  justify-content: center
  width: calc(100% - 260px)
  padding: 20px 30px 20px 30px
  position: fixed
  background-color: var(--cor-branco)
  border-top: 1px solid var(--cor-cinza-claro)
  bottom: 0
  right: 0
  z-index: 10
  transition: width 0.3s ease

  &.minimizado
    width: calc(100% - 70px)

  .conteudo
    display: flex
    align-items: center
    justify-content: space-between
    gap: 10px
    width: 100%
    max-width: 700px

@media screen and (max-width: 1000px)
  section.topo
    width: 100%
    padding: 10px 20px calc(env(safe-area-inset-bottom, 0px) + 10px) 20px
    bottom: 0

    &.minimizado
      width: 100%

    &.scroll
      padding: 10px 0 calc(env(safe-area-inset-bottom, 0px) + 10px) 0

      .conteudo
        justify-content: flex-start
        gap: 10px
        overflow-x: auto
        overflow-y: hidden
        padding: 0 20px
        scroll-padding: 20px
        -webkit-overflow-scrolling: touch
        scrollbar-width: none

        &::-webkit-scrollbar
          display: none

        > *
          flex-shrink: 0
</style>
