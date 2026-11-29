<template>
  <button :class="[cor, tamanho]" :disabled="carregandoBotao">
    <Svgs v-if="icone" :nome="icone" />
    <span>{{ nome }}</span>
    <div class="loading"></div>
  </button>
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
  carregandoBotao: {
    type: Boolean,
    default: false
  }
})
</script>

<style lang="sass" scoped>
button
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
    background-color: var(--cor-cinza-escuro)

  &.normal
    width: auto

  &.metade
    width: calc(50% - 5px)

  &.marca
    color: var(--cor-branco-fixo)
    background-color: var(--cor-roxo)

    svg
      fill: var(--cor-branco-fixo)

    .loading
      border: 1px solid var(--cor-branco-fixo)
      border-top: 2px solid transparent
      border-left: 2px solid transparent
      border-right: 2px solid transparent

    &:disabled
      color: var(--cor-roxo-claro)

      svg
        fill: var(--cor-roxo)

      &:hover
        background-color: var(--cor-roxo)
        color: var(--cor-roxo-claro)

        svg
          fill: var(--cor-roxo)

    &:hover
      background-color: var(--cor-roxo-escuro)
      color: var(--cor-branco-fixo)

      svg
        fill: var(--cor-branco-fixo)

  &.vermelho
    color: var(--cor-branco-fixo)
    background-color: var(--cor-vermelho)

    svg
      fill: var(--cor-branco-fixo)

    .loading
      border: 1px solid var(--cor-branco-fixo)
      border-top: 2px solid transparent
      border-left: 2px solid transparent
      border-right: 2px solid transparent

    &:hover
      background-color: var(--cor-vermelho-escuro)

    &:disabled
      color: var(--cor-vermelho)

      svg
        fill: var(--cor-vermelho)

      &:hover
        background-color: var(--cor-vermelho)
        color: var(--cor-vermelho)

        svg
          fill: var(--cor-vermelho)

    &:hover
      background-color: var(--cor-preto)
      color: var(--cor-branco)

      svg
        fill: var(--cor-branco)

  &.verde
    color: var(--cor-branco)
    background-color: var(--cor-verde)

    svg
      fill: var(--cor-branco)

    .loading
      border: 1px solid var(--cor-branco)
      border-top: 2px solid transparent
      border-left: 2px solid transparent
      border-right: 2px solid transparent

    &:disabled
      color: var(--cor-verde)

      svg
        fill: var(--cor-verde)

      &:hover
        background-color: var(--cor-verde)
        color: var(--cor-verde)

        svg
          fill: var(--cor-verde)

    &:hover
      background-color: var(--cor-preto)
      color: var(--cor-branco)

      svg
        fill: var(--cor-branco)

  &:disabled
    color: var(--cor-preto)
    pointer-events: none

    &:hover
      background-color: var(--cor-preto)

    .loading
      opacity: 1
      visibility: visible

  svg
    width: 15px
    height: 15px
    fill: var(--cor-branco)
    margin: 0 10px 0 0
    transition: all 0.3s

  span
    transition: all 0.3s

  .loading
    width: 15px
    height: 15px
    border-radius: 50%
    border: 1px solid var(--cor-branco)
    border-top: 2px solid transparent
    border-left: 2px solid transparent
    border-right: 2px solid transparent
    position: absolute
    opacity: 0
    visibility: hidden
    animation: girando 1s linear infinite
    pointer-events: none
    transition: all 0.3s
</style>
