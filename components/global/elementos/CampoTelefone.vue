<template>
  <div class="campo" :class="tamanho">
    <label>
      {{ label }}
      <span v-if="obrigatorio">*</span>
    </label>
    <div class="bandeira">
      <div class="atual nacional">
        <img src="https://flagsapi.com/BR/shiny/16.png" />
        <p>+55</p>
      </div>
    </div>
    <input class="telefone" type="tel" :placeholder="placeholder" :value="valorFormatado" :maxlength="15" @input="onInput" @blur="emit('blur')" />
  </div>
</template>

<script setup>
//
// Versão simplificada (nacional Brasil). Para suporte multi-país, adicione um store
// de lista de países e reintroduza o seletor.
//

const props = defineProps({
  tamanho: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  numero: { type: String, default: '' },
  label: { type: String, default: '' },
  ddi: { type: String, default: '55' },
  ddd: { type: String, default: '' },
  obrigatorio: { type: Boolean, default: false }
})
const emit = defineEmits(['update:numero', 'update:ddi', 'update:ddd', 'blur'])

// Garante ddi=55 sempre nesta versão simplificada
onMounted(() => {
  if (props.ddi !== '55') emit('update:ddi', '55')
})

const valorFormatado = computed(() => {
  const numeroLimitado = props.numero.substring(0, 9)
  const numeroCompleto = props.ddd ? `${props.ddd}${numeroLimitado}` : numeroLimitado
  if (!numeroCompleto) return ''
  const limpo = numeroCompleto.replace(/\D/g, '')
  if (limpo.length >= 10) {
    const ddd = limpo.substring(0, 2)
    const numero = limpo.substring(2, 11)
    return `(${ddd}) ${numero.slice(0, 5)}-${numero.slice(5)}`
  }
  if (limpo.length >= 2) {
    const ddd = limpo.substring(0, 2)
    const numero = limpo.substring(2)
    return `(${ddd}) ${numero}`
  }
  return limpo
})

const onInput = (event) => {
  const valor = event.target.value.replace(/\D/g, '')
  const valorLimitado = valor.substring(0, 11)
  if (valorLimitado.length >= 2) {
    const ddd = valorLimitado.substring(0, 2)
    const numero = valorLimitado.substring(2, 11).substring(0, 9)
    emit('update:ddd', ddd)
    emit('update:numero', numero)
  } else {
    emit('update:ddd', '')
    emit('update:numero', valorLimitado)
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

  label
    font-family: var(--regular)
    font-size: var(--f1)
    color: var(--cor-preto)
    background-color: var(--cor-branco)
    position: absolute
    padding: 0 10px
    top: -7px
    left: 10px
    pointer-events: none

    span
      color: var(--cor-vermelho)

  .bandeira
    position: absolute
    left: 10px

    .atual
      display: flex
      align-items: center
      border-radius: 18px
      padding: 7px 8px
      width: 85px
      background-color: var(--cor-gelo)

      p
        font-family: var(--regular)
        font-size: var(--f1)
        color: var(--cor-preto)
        margin: 0 5px

      img
        width: 16px

  input.telefone
    font-family: var(--regular)
    font-size: var(--f2)
    color: var(--cor-preto)
    border-radius: 18px
    padding: 0 20px 0 110px
    height: 50px
    background-color: var(--cor-branco)
    border: 1px solid var(--cor-cinza-claro)
    width: 100%
    transition: border-color 0.3s

    &::placeholder
      color: var(--cor-cinza)

    &:focus
      border: 1px solid var(--cor-azul)
</style>
