<template>
  <div class="campo" :class="[tamanho, { bloqueado: bloqueado }]">
    <label>
      {{ label }}
      <span v-if="obrigatorio">*</span>
    </label>
    <textarea :placeholder="placeholder" spellCheck="false" :value="modelValue" :maxlength="maximo" @input="handleInput" :readonly="bloqueado" ref="textareaRef"></textarea>
  </div>
</template>

<script setup>
const props = defineProps({
  tamanho: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  modelValue: { type: [String, Number], default: '' },
  label: { type: String, default: '' },
  obrigatorio: { type: Boolean, default: false },
  bloqueado: { type: Boolean, default: false },
  maximo: { type: Number, default: undefined }
})

const emit = defineEmits(['update:modelValue'])

const textareaRef = ref(null)

const handleInput = (event) => {
  emit('update:modelValue', event.target.value)
  ajustarAltura()
}

const ajustarAltura = () => {
  if (textareaRef.value) {
    textareaRef.value.style.height = 'auto'
    textareaRef.value.style.height = textareaRef.value.scrollHeight + 'px'
  }
}

onMounted(() => {
  nextTick(() => {
    ajustarAltura()
  })
})

watch(
  () => props.modelValue,
  () => {
    nextTick(() => {
      ajustarAltura()
    })
  }
)
</script>

<style lang="sass" scoped>
.campo
  display: flex
  align-items: flex-start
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
    font-family: var(--regular)
    font-size: var(--f1)
    color: var(--cor-preto)
    background-color: var(--cor-branco)
    position: absolute
    padding: 0 10px
    top: -7px
    left: 10px
    pointer-events: none
    z-index: 1

    span
      color: var(--cor-vermelho)

  &.bloqueado
    textarea
      background: linear-gradient(0deg, var(--cor-gelo), var(--cor-branco))
      border: 1px solid transparent
      cursor: no-drop

      &:focus
        border: 1px solid transparent

  textarea
    font-family: var(--regular)
    font-size: var(--f2)
    color: var(--cor-preto)
    line-height: 1.5
    border-radius: 18px
    padding: 15px 20px
    background-color: var(--cor-branco)
    border: 1px solid var(--cor-cinza-claro)
    width: 100%
    resize: none
    overflow: hidden
    transition: border 0.3s

    &::placeholder
      color: var(--cor-cinza)

    &:focus
      border: 1px solid var(--cor-azul)
</style>
