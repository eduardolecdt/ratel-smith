<template>
  <div id="alerta" :class="{ [store.classe]: true, mostrar: store.visivel, saindo: store.saindo }" @click="store.fecharAlerta()">
    <Svgs :nome="store.icone" />
    <p>{{ store.mensagem }}</p>
  </div>
</template>

<script setup>
const { $emitter } = useNuxtApp()
const store = useStoreAlerta()

function handlerAlerta(data) {
  store.mostrarAlerta(data)
}

onMounted(() => {
  $emitter.on('alerta', handlerAlerta)
})

onBeforeUnmount(() => {
  store.fecharAlerta()
  $emitter.off('alerta', handlerAlerta)
})
</script>

<style lang="sass" scoped>
#alerta
  display: none
  align-items: center
  justify-content: center
  text-align: center
  position: fixed
  top: -40px
  left: 0
  z-index: 10000
  width: 100%
  background-color: var(--cor-branco)
  height: 40px
  cursor: pointer

  &.mostrar
    display: flex
    top: 0
    animation: mostrarAlerta 0.3s ease-out

  &.saindo
    top: -40px
    animation: esconderAlerta 0.3s ease-in

  svg
    width: 15px
    min-width: 15px
    margin: 0 10px 0 0

  p
    font-family: var(--regular)
    font-size: var(--f1)

  &.positivo
    background-color: var(--cor-verde)

    svg
      fill: var(--cor-preto-fixo)

    p
      color: var(--cor-preto-fixo)

  &.negativo
    background-color: var(--cor-vermelho)

    svg
      fill: var(--cor-branco-fixo)

    p
      color: var(--cor-branco-fixo)

@keyframes mostrarAlerta
  0%
    top: -40px
  100%
    top: 0

@keyframes esconderAlerta
  0%
    top: 0
  100%
    top: -40px

@media screen and (max-width: 1000px)
  #alerta
    height: calc(40px + env(safe-area-inset-top, 0px))
    padding-top: env(safe-area-inset-top, 0px)

    p
      font-size: var(--f2)
</style>
