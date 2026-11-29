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
        <div class="acoes">
          <div class="acao"></div>
          <div class="acao maior"></div>
        </div>
      </div>
    </section>
    <section class="dados">
      <div class="destaque">
        <div class="foto"></div>
        <div class="nome"></div>
        <div class="tag"></div>
      </div>
      <div class="campos">
        <div class="campo"></div>
        <div class="campo"></div>
        <div class="campo"></div>
        <div class="campo"></div>
      </div>
      <div class="tecnologias">
        <div class="item"></div>
        <div class="item"></div>
        <div class="item"></div>
      </div>
      <div class="descricao">
        <div class="titulo"></div>
        <div class="conteudo"></div>
      </div>
      <div class="contato">
        <div class="info">
          <div class="foto"></div>
          <div class="nome"></div>
        </div>
        <div class="contatos">
          <div class="contato"></div>
          <div class="contato"></div>
          <div class="contato"></div>
        </div>
      </div>
    </section>
  </section>
</template>

<script setup>
import { obterRotaAnterior } from '~/helpers/storage'

const storePersonalizacao = useStorePersonalizacao()

const route = useRoute()
const rotaVoltar = computed(() => {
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
  padding: 20px 30px 20px 30px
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

  .acoes
    display: flex
    align-items: center
    gap: 20px

    .acao
      width: 50px
      height: 50px
      border-radius: 18px
      background: var(--degrade-skeleton)
      background-size: 200%
      animation: skeleton 2s infinite ease-in-out

    .maior
      width: 120px
      height: 50px

.dados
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
    justify-content: space-between
    width: 100%
    max-width: 700px
    margin: 0 0 30px 0

    .foto
      width: 128px
      height: 72px
      border-radius: 18px
      margin: 0 20px 0 0
      background: var(--degrade-skeleton)
      background-size: 200%
      animation: skeleton 2s infinite ease-in-out

    .nome
      width: 100%
      max-width: 400px
      height: 30px
      border-radius: 18px
      margin: 0 auto 0 0
      background: var(--degrade-skeleton)
      background-size: 200%
      animation: skeleton 2s infinite ease-in-out

    .tag
      width: 120px
      height: 30px
      border-radius: 18px
      background: var(--degrade-skeleton)
      background-size: 200%
      animation: skeleton 2s infinite ease-in-out

  .campos
    display: flex
    align-items: center
    justify-content: space-between
    width: 100%
    max-width: 700px
    border: 1px solid var(--cor-cinza-claro)
    border-radius: 18px
    margin: 0 0 20px 0
    gap: 20px
    padding: 20px

    .campo
      width: 25%
      height: 60px
      border-right: 1px solid var(--cor-cinza-claro)
      background: var(--degrade-skeleton)
      border-radius: 18px
      background-size: 200%
      animation: skeleton 2s infinite ease-in-out

      &:last-child
        border-right: none

  .tecnologias
    display: flex
    flex-wrap: wrap
    align-items: center
    justify-content: flex-start
    width: 100%
    max-width: 700px
    gap: 20px
    margin: 0 0 20px 0

    .item
      width: 100px
      height: 30px
      border-radius: 18px
      background: var(--degrade-skeleton)
      background-size: 200%
      animation: skeleton 2s infinite ease-in-out

  .descricao
    display: flex
    flex-direction: column
    align-items: flex-start
    justify-content: center
    width: 100%
    max-width: 700px
    max-height: 300px
    border: 1px solid var(--cor-cinza-claro)
    border-radius: 18px
    padding: 5px
    margin: 0 0 20px 0

    .titulo
      width: 100%
      height: 40px
      border-bottom: 1px solid var(--cor-cinza-claro)
      background: var(--degrade-skeleton)
      border-radius: 18px
      background-size: 200%
      animation: skeleton 2s infinite ease-in-out

    .conteudo
      width: 100%
      height: 200px
      margin: 20px 0 0 0
      background: var(--degrade-skeleton)
      border-radius: 18px
      background-size: 200%
      animation: skeleton 2s infinite ease-in-out

  .contato
    display: flex
    flex-direction: column
    align-items: flex-start
    justify-content: center
    width: 100%
    max-width: 700px
    margin: 0 0 25px 0

    .info
      display: flex
      align-items: center
      justify-content: flex-start
      width: 100%
      gap: 15px
      padding: 0 0 20px 0

      .foto
        width: 30px
        height: 30px
        border-radius: 50%
        background: var(--degrade-skeleton)
        background-size: 200%
        animation: skeleton 2s infinite ease-in-out

      .nome
        width: 200px
        height: 20px
        border-radius: 18px
        background: var(--degrade-skeleton)
        background-size: 200%
        animation: skeleton 2s infinite ease-in-out

    .contatos
      display: flex
      align-items: center
      justify-content: space-between
      width: 100%
      border: 1px solid var(--cor-cinza-claro)
      border-radius: 18px
      padding: 20px

      .contato
        width: 33.33%
        height: 80px
        border-right: 1px solid var(--cor-cinza-claro)
        background: var(--degrade-skeleton)
        background-size: 200%
        animation: skeleton 2s infinite ease-in-out

        &:last-child
          border-right: none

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

  .dados
    padding: 50px 20px 120px 20px

    .destaque
      flex-direction: column
      justify-content: center
      margin: 0 0 20px 0

      .foto
        width: 128px
        height: 72px
        margin: 0 0 20px 0

      .nome
        margin: 0 0 10px 0
        max-width: 100%

    .campos
      flex-direction: column

      .campo
        width: 100%
        border-right: none
        border-bottom: 1px solid var(--cor-cinza-claro)

        &:last-child
          border-bottom: none

    .contatos
      flex-direction: column

      .contato
        width: 100%
        border-right: none
        border-bottom: 1px solid var(--cor-cinza-claro)

        &:last-child
          border-bottom: none
</style>
