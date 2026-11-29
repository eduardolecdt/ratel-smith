<template>
  <footer>
    <div class="conteudo">
      <p>© {{ ano }} {{ appName }}</p>
    </div>
  </footer>
</template>

<script setup>
const config = useRuntimeConfig()
const appName = config.public.appName || 'App'
const ano = new Date().getFullYear()
</script>

<style lang="sass" scoped>
footer
  display: flex
  align-items: center
  justify-content: center
  width: 100%
  padding: 30px 20px
  border-top: 1px solid var(--cor-cinza-claro)

  .conteudo
    display: flex
    align-items: center
    justify-content: center
    width: 100%
    max-width: 1200px

    p
      font-family: var(--regular)
      font-size: var(--f1)
      color: var(--cor-cinza)
</style>
