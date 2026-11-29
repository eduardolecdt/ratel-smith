<template>
  <section class="skeleton" :class="{ minimizado: storePersonalizacao.menuMinimizado }">
    <section class="lista">
      <div class="quadro">
        <div class="titulo">
          <div class="coluna">
            <span></span>
          </div>
          <div class="coluna">
            <span></span>
          </div>
          <div class="coluna">
            <span></span>
          </div>
          <div class="coluna">
            <span></span>
          </div>
        </div>
        <div class="item" v-for="n in 10" :key="n">
          <div class="parte">
            <span class="um"></span>
          </div>
          <div class="parte">
            <span class="dois"></span>
          </div>
          <div class="parte">
            <span class="tres"></span>
          </div>
          <div class="parte">
            <span class="quatro"></span>
          </div>
          <div class="opcoes">
            <div class="botao"></div>
          </div>
        </div>
      </div>
    </section>
    <div class="sombra"></div>
  </section>
</template>

<script setup>
const storePersonalizacao = useStorePersonalizacao()
</script>

<style lang="sass" scoped>
section.skeleton
  opacity: 1
  visibility: visible
  pointer-events: all
  position: fixed
  top: 100px
  left: 50%
  transform: translateX(-50%)
  width: 100%
  max-width: 1920px
  padding: 0 0 0 260px
  height: 100dvh
  z-index: 5
  transition: padding 0.3s ease

  &.minimizado
    padding: 0 0 0 70px

  &.ocultar
    animation: fadeOut 0.3s ease-in-out
    opacity: 0
    visibility: hidden
    pointer-events: none

.sombra
  position: fixed
  top: 0
  left: 0
  width: 100%
  height: 100dvh
  background: linear-gradient(180deg, transparent , var(--cor-branco) 60%)
  z-index: 4

.lista
  display: flex
  flex-direction: column
  width: 100%
  padding: 0 30px 30px 30px
  background-color: var(--cor-branco)

  .quadro
    display: flex
    flex-direction: column
    width: 100%

    .titulo
      display: flex
      align-items: center
      justify-content: space-between
      padding: 0 20px 20px 20px

      .coluna
        display: flex
        align-items: center
        justify-content: flex-start
        height: 20px

        &:nth-child(1)
          width: 20%

        &:nth-child(2)
          width: 20%

        &:nth-child(3)
          width: 25%

        &:nth-child(4)
          width: 20%

        span
          width: 50%
          height: 20px
          border-radius: 18px
          background: var(--degrade-skeleton)
          background-size: 200%
          animation: skeleton 2s infinite ease-in-out

    .item
      display: flex
      align-items: center
      justify-content: space-between
      padding: 30px 20px
      border-radius: 18px
      width: 100%
      position: relative
      transition: all 0.3s

      &:nth-child(even)
        background-color: var(--cor-gelo)

      .parte
        display: flex
        align-items: center
        justify-content: flex-start

        &:nth-child(1)
          width: 20%

        &:nth-child(2)
          width: 20%

        &:nth-child(3)
          width: 25%

        &:nth-child(4)
          width: 20%

        span
          height: 16px
          border-radius: 18px
          background: var(--degrade-skeleton)
          background-size: 200%
          animation: skeleton 2s infinite ease-in-out

          &.um
            width: 90%

          &.dois
            width: 80%

          &.tres
            width: 90%

          &.quatro
            width: 60%

      .opcoes
        display: flex
        align-items: center
        justify-content: center
        position: absolute
        right: 0
        padding: 0 20px 0 0

        .botao
          width: 30px
          height: 30px
          border-radius: 18px
          background: var(--degrade-skeleton)
          background-size: 200%
          animation: skeleton 2s infinite ease-in-out

@media screen and (max-width: 1000px)
  section.skeleton
    padding: 0
    top: 225px

  .sombra
    background: linear-gradient(180deg, transparent , var(--cor-branco) 70%)

  .lista
    padding: 0 20px 30px 20px

    .quadro

      .titulo
        padding: 0 15px 15px 15px

        .coluna
          height: 16px

      .item
        padding: 15px 15px 5px 15px
        border-radius: 20px
        flex-wrap: wrap

        .parte
          width: 100% !important
          margin: 0 0 15px 0

          &:last-child
            margin: 0

          span
            height: 14px

            &.um
              width: 50%

            &.dois
              width: 70%

            &.tres
              width: 85%

            &.quatro
              width: 60%

        .opcoes
          top: 10px
          right: 0

          .botao
            width: 25px
            height: 25px
</style>
