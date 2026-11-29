<template>
  <div class="campo" :class="[tamanho, { ativo: modelValue }]" @click="toggle">
    <label>
      {{ label }}
      <span v-if="obrigatorio">*</span>
    </label>
    <div class="input">
      <p>{{ modelValue ? ativo : inativo }}</p>
      <div class="toggle">
        <span></span>
      </div>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  tamanho: { type: String, default: '' },
  modelValue: { type: Boolean, default: false },
  label: { type: String, default: '' },
  ativo: { type: String, default: 'Ativo' },
  inativo: { type: String, default: 'Inativo' },
  obrigatorio: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue'])

const toggle = () => {
  emit('update:modelValue', !props.modelValue)
}
</script>

<style lang="sass" scoped>
.campo
  display: flex
  align-items: center
  justify-content: center
  position: relative
  width: 100%
  cursor: pointer

  &.metade
    width: calc(50% - 8px)

  &.terco
    width: calc(33.33% - 10px)

  &.quarto
    width: calc(25% - 12px)

  &.ativo
    .input

      .toggle
        background-color: var(--cor-azul)

        span
          left: 22px

      p
        color: var(--cor-preto)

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

  .input
    display: flex
    align-items: center
    justify-content: space-between
    border-radius: 18px
    padding: 0 20px
    height: 50px
    background-color: var(--cor-branco)
    border: 1px solid var(--cor-cinza-claro)
    width: 100%
    transition: all 0.3s

    p
      font-family: var(--regular)
      font-size: var(--f2)
      color: var(--cor-cinza)
      transition: all 0.3s

    .toggle
      display: flex
      align-items: center
      width: 42px
      min-width: 42px
      height: 20px
      border-radius: 18px
      background-color: var(--cor-cinza-claro)
      position: relative
      transition: all 0.3s

      span
        width: 18px
        height: 18px
        border-radius: 50%
        background-color: var(--cor-branco)
        position: absolute
        left: 2px
        transition: all 0.3s

@media screen and (max-width: 1000px)
</style>
