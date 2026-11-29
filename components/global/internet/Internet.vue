<template>
  <Transition name="fade">
    <section class="semInternet" v-if="!online">
      <div class="conteudo">
        <div class="icone">
          <div class="wifi">
            <span></span>
            <span></span>
            <span></span>
          </div>
        </div>
        <h2>Sem conexão</h2>
        <p>Você está desconectado, verifique sua rede e tente novamente</p>
        <ElementosBotao cor="vermelho" tamanho="normal" icone="atualizar" nome="Atualizar" @click="atualizar" />
      </div>
    </section>
  </Transition>
</template>

<script setup>
const online = ref(true)

const verificarConexao = () => {
  online.value = navigator.onLine
}

const atualizar = () => {
  window.location.reload()
}

onMounted(() => {
  online.value = navigator.onLine
  window.addEventListener('online', verificarConexao)
  window.addEventListener('offline', verificarConexao)
})

onUnmounted(() => {
  window.removeEventListener('online', verificarConexao)
  window.removeEventListener('offline', verificarConexao)
})
</script>

<style lang="sass" scoped>
.fade-enter-active, .fade-leave-active
  transition: opacity 0.3s ease

.fade-enter-from, .fade-leave-to
  opacity: 0

section.semInternet
  display: flex
  align-items: center
  justify-content: center
  position: fixed
  top: 0
  left: 0
  width: 100%
  height: 100%
  background-color: var(--cor-branco)
  z-index: 99999

  .conteudo
    display: flex
    flex-direction: column
    align-items: center
    justify-content: center
    text-align: center
    padding: 30px

    .icone
      display: flex
      align-items: center
      justify-content: center
      position: relative
      width: 100px
      height: 100px
      margin: 0 0 20px 0

      .wifi
        display: flex
        flex-direction: column
        align-items: center
        justify-content: flex-end
        position: relative

        span
          position: absolute
          border: 4px solid var(--cor-vermelho)
          border-radius: 50%
          border-bottom-color: transparent
          border-left-color: transparent
          border-right-color: transparent

          &:nth-child(1)
            width: 80px
            height: 80px
            top: 0
            animation: pulsar 1s ease-in-out infinite

          &:nth-child(2)
            width: 55px
            height: 55px
            top: 15px
            animation: pulsar 1s ease-in-out 0.15s infinite

          &:nth-child(3)
            width: 30px
            height: 30px
            top: 30px
            animation: pulsar 1s ease-in-out 0.3s infinite

        .ponto
          width: 12px
          height: 12px
          background-color: var(--cor-vermelho)
          border-radius: 50%
          position: absolute
          bottom: 10px
          animation: piscar 0.8s ease-in-out infinite

    h2
      font-family: var(--regular)
      font-size: var(--f4)
      color: var(--cor-preto)
      margin: 0 0 10px 0

    p
      font-family: var(--regular)
      font-size: var(--f2)
      color: var(--cor-cinza)
      max-width: 300px
      line-height: 1.5
      margin: 0 0 25px 0

@keyframes pulsar
  0%, 100%
    opacity: 0.3
    transform: scale(1)
  50%
    opacity: 1
    transform: scale(1.1)

@keyframes piscar
  0%, 100%
    opacity: 0.4
    transform: scale(1)
  50%
    opacity: 1
    transform: scale(1.2)

@keyframes balanco
  0%, 100%
    transform: rotate(-45deg) scale(1)
  25%
    transform: rotate(-40deg) scale(1.05)
  75%
    transform: rotate(-50deg) scale(1.05)

@media screen and (max-width: 1000px)
  section.semInternet
    .conteudo
      .icone
        width: 60px
        height: 60px
        margin: 0 0 15px 0

        .wifi
          width: 60px
          height: 60px

          span
            border-width: 3px
            border-color: var(--cor-vermelho)
            border-bottom-color: transparent
            border-left-color: transparent
            border-right-color: transparent

            &:nth-child(1)
              width: 70px
              height: 70px

            &:nth-child(2)
              width: 48px
              height: 48px
              top: 12px

            &:nth-child(3)
              width: 26px
              height: 26px
              top: 26px

          .ponto
            width: 10px
            height: 10px
            bottom: 8px
            background-color: var(--cor-vermelho)

      h2
        font-size: var(--f3)

      p
        font-size: var(--f1)
        width: 100%
        max-width: 200px
</style>
