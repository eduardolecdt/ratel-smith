<template>
  <div class="campo" :class="{ carregar: loading }" @click="abrirInputFile">
    <label>{{ label }}</label>
    <div class="input" :class="{ ativo: nomeArquivo, carregando: loading }">
      <Svgs nome="arquivo" v-if="!backgroundUrl" />
      <div class="imagem" :style="backgroundStyle" v-else></div>
      <h3 v-if="!nomeArquivo">{{ instrucoes }}</h3>
      <h3 v-else>{{ nomeArquivo }}</h3>
      <span></span>
    </div>
    <input type="file" accept=".jpg,.jpeg,.png,.webp" hidden ref="inputFile" @change="selecionarImagem" />
  </div>
</template>

<script setup>
const { $uploadImagem } = useNuxtApp()

const props = defineProps({
  url: {
    type: String,
    default: ''
  },
  imagemPreenchida: {
    type: String,
    default: ''
  },
  label: {
    type: String,
    default: ''
  },
  instrucoes: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['upload', 'update:url'])

const inputFile = ref(null)
const nomeArquivo = ref('')
const loading = ref(false)
const imagemLocal = ref(props.url || props.imagemPreenchida)

watch(
  () => props.url,
  (novoValor) => {
    if (novoValor) imagemLocal.value = novoValor
  }
)

const backgroundUrl = computed(() => imagemLocal.value || props.imagemPreenchida)
const backgroundStyle = computed(() => (backgroundUrl.value ? `background-image: url('${backgroundUrl.value}')` : ''))

function abrirInputFile() {
  inputFile.value.click()
}

async function selecionarImagem(evento) {
  const arquivoSelecionado = evento.target.files[0]
  if (!arquivoSelecionado) return

  loading.value = true

  try {
    const resposta = await $uploadImagem(arquivoSelecionado, 1920)
    loading.value = false
    imagemLocal.value = resposta?.url
    nomeArquivo.value = resposta?.nome || arquivoSelecionado.name
    emit('update:url', resposta?.url)
    emit('upload', resposta?.url)
    inputFile.value.value = ''
  } catch (error) {
    loading.value = false
    console.error('Erro ao fazer upload da imagem:', error)
  }
}
</script>

<style lang="sass" scoped>
.campo
  display: flex
  align-items: center
  justify-content: center
  position: relative
  width: 100%

  &.metade
    width: calc(50% - 8px)

  &.terco
    width: calc(33.33% - 10px)

  &.quarto
    width: calc(25% - 12px)

  label
    font-family: var(--hanken-light)
    font-size: var(--f1)
    color: var(--cor-preto)
    background-color: var(--cor-branco)
    position: absolute
    padding: 0 10px
    top: -7px
    left: 10px
    pointer-events: none
    z-index: 2

  .input
    display: flex
    align-items: center
    justify-content: center
    border-radius: 20px
    padding: 0 15px
    height: 50px
    background-color: var(--cor-branco)
    border: 1px dashed var(--cor-cinza-2)
    width: 100%
    cursor: pointer
    position: relative
    transition: all 0.3s

    &:hover
      border: 1px dashed var(--cor-marca)

    &.ativo
      border: 1px dashed var(--cor-preto)

      h3
        color: var(--cor-marca)

    svg
      width: 15px
      min-width: 15px
      fill: var(--cor-cinza-2)
      margin: 0 10px 0 0
      transition: all 0.3s

      &.ativo
        fill: var(--cor-cinza-1)

    h3
      font-family: var(--hanken-light)
      font-size: var(--f2)
      color: var(--cor-cinza-1)
      transition: all 0.3s

    .imagem
      width: 30px
      height: 30px
      border-radius: 20px
      background-size: contain
      background-position: center
      background-repeat: no-repeat
      margin: 0 10px 0 0
      transition: all 0.3s

    span
      width: 20px
      height: 20px
      border-radius: 50%
      border: 3px solid var(--cor-marca)
      border-top: 3px solid transparent
      position: absolute
      animation: girando 0.3s linear infinite
      opacity: 0
      visibility: hidden
      pointer-events: none
      transition: all 0.3s

    &.carregando
      .imagem
        opacity: 0
        visibility: hidden

      span
        opacity: 1
        visibility: visible

      h3
        color: transparent

      svg
        fill: transparent
</style>
