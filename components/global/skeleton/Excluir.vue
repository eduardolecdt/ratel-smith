<template>
  <section class="skeleton" :class="{ ocultar: !carregando, minimizado: storePersonalizacao.menuMinimizado }">
    <section class="topo" :class="{ minimizado: storePersonalizacao.menuMinimizado }">
      <div class="conteudoTopo">
        <NuxtLink :to="rotaVoltar" class="voltar">
          <div class="icone">
            <Svgs nome="x" />
          </div>
          <span>Cancelar</span>
        </NuxtLink>
      </div>
    </section>
    <div class="conteudo">
      <div class="texto"></div>
      <div class="item" :class="tipo">
        <div class="imagem" v-if="tipo === 'contato' || tipo === 'projeto'"></div>
        <div class="info">
          <div class="linha"></div>
          <div class="linha pequena" v-if="tipo === 'cobranca'"></div>
        </div>
      </div>
      <div class="botao"></div>
    </div>
  </section>
</template>

<script setup>
import { obterRotaAnterior } from '~/helpers/storage'

const storePersonalizacao = useStorePersonalizacao()

const props = defineProps({
  carregando: { type: Boolean, default: true },
  tipo: { type: String, default: 'projeto' }
})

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
  if (path.includes('/tarefas/')) return '/tarefas'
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

.conteudo
  display: flex
  flex-direction: column
  align-items: center
  justify-content: center
  width: 100%
  padding: 50px 30px 120px 30px
  min-height: 100vh

  .texto
    width: 100%
    max-width: 500px
    height: 24px
    border-radius: 18px
    background: var(--degrade-skeleton)
    background-size: 200%
    animation: skeleton 2s infinite ease-in-out
    margin: 0 0 30px 0

  .item
    display: flex
    align-items: center
    justify-content: flex-start
    border-radius: 18px
    border: 1px solid var(--cor-cinza-claro)
    padding: 15px
    width: 100%
    max-width: 500px
    margin: 0 0 30px 0

    &.contato
      padding: 15px

      .imagem
        width: 80px
        height: 80px
        border-radius: 50%
        background: var(--degrade-skeleton)
        background-size: 200%
        animation: skeleton 2s infinite ease-in-out
        margin: 0 20px 0 0

      .info
        .linha
          width: 200px
          height: 24px
          border-radius: 18px
          background: var(--degrade-skeleton)
          background-size: 200%
          animation: skeleton 2s infinite ease-in-out

    &.projeto
      .imagem
        width: 128px
        height: 72px
        border-radius: 18px
        background: var(--degrade-skeleton)
        background-size: 200%
        animation: skeleton 2s infinite ease-in-out
        margin: 0 20px 0 0

      .info
        .linha
          width: 250px
          height: 24px
          border-radius: 18px
          background: var(--degrade-skeleton)
          background-size: 200%
          animation: skeleton 2s infinite ease-in-out

    &.cobranca
      padding: 25px

      .info
        width: 100%
        display: flex
        flex-direction: column
        gap: 10px

        .linha
          width: 60%
          height: 24px
          border-radius: 18px
          background: var(--degrade-skeleton)
          background-size: 200%
          animation: skeleton 2s infinite ease-in-out

          &.pequena
            width: 30%
            align-self: flex-end

    &.tarefa
      padding: 25px

      .info
        .linha
          width: 300px
          height: 20px
          border-radius: 18px
          background: var(--degrade-skeleton)
          background-size: 200%
          animation: skeleton 2s infinite ease-in-out

  .botao
    width: 100%
    max-width: 300px
    height: 50px
    border-radius: 18px
    background: var(--degrade-skeleton)
    background-size: 200%
    animation: skeleton 2s infinite ease-in-out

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

  .conteudo
    padding: 50px 20px 120px 20px

    .texto
      margin: 0 0 20px 0

    .item
      margin: 0 0 20px 0

      &.contato
        .imagem
          width: 70px
          height: 70px
          margin: 0 15px 0 0

        .info
          .linha
            width: 150px

      &.projeto
        .imagem
          width: 70px
          height: 40px
          margin: 0 15px 0 0

        .info
          .linha
            width: 180px

      &.cobranca
        .info
          .linha
            width: 50%

            &.pequena
              width: 30%

      &.tarefa
        .info
          .linha
            width: 200px

    .botao
      min-height: 44px
</style>
