<template>
  <NuxtLink :to="rota" :class="[cor, tamanho, { mobile: mobile }]">
    <Svgs v-if="icone" :nome="icone" />
    <span>{{ nome }}</span>
  </NuxtLink>
</template>

<script setup>
const props = defineProps({
  nome: {
    type: String,
    required: true
  },
  cor: {
    type: String,
    default: ''
  },
  tamanho: {
    type: String,
    required: true
  },
  icone: {
    type: String,
    required: false
  },
  rota: {
    type: String,
    required: true
  },
  mobile: {
    type: Boolean,
    default: false
  }
})
</script>

<style lang="sass" scoped>
a
  display: flex
  align-items: center
  justify-content: center
  font-family: var(--regular)
  font-size: var(--f2)
  color: var(--cor-branco)
  background-color: var(--cor-preto)
  padding: 0 30px
  height: 50px
  width: 100%
  border-radius: 18px
  position: relative
  transition: all 0.3s

  &:hover
    background-color: var(--cor-cinza)

  &.metade
    width: calc(50% - 8px)

  &.terco
    width: calc(33.33% - 10px)

  &.quarto
    width: calc(25% - 12px)

  svg
    width: 15px
    height: 15px
    fill: var(--cor-branco)
    margin: 0 10px 0 0
    transition: all 0.3s

  span
    transition: all 0.3s

@media screen and (max-width: 1000px)
  a
    height: 55px

    &.mobile
      padding: 0 25px

      span
        display: none

      svg
        margin: 0
</style>
