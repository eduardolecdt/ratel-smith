<template>
  <div class="campo" :class="[tamanho, { bloqueado: bloqueado }, { icone: icone }]">
    <label>
      {{ label }}
      <span v-if="obrigatorio">*</span>
    </label>
    <input :type="mostrarSenha ? 'text' : tipo" :placeholder="placeholder" :autocomplete="completar" spellCheck="false" :value="modelValue" :maxlength="maximo" @input="$emit('update:modelValue', $event.target.value)" @blur="$emit('blur', $event)" :readonly="bloqueado" />

    <Svgs v-if="icone" :nome="icone" />

    <Svgs v-if="tipo === 'password'" nome="visualizar" @click="toggleSenha" :class="{ ativo: mostrarSenha }" />
  </div>
</template>

<script setup>
const props = defineProps({
  completar: { type: String, default: 'false' },
  tipo: { type: String, default: 'text' },
  tamanho: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  modelValue: { type: [String, Number], default: '' },
  label: { type: String, default: '' },
  obrigatorio: { type: Boolean, default: false },
  bloqueado: { type: Boolean, default: false },
  icone: { type: String, default: '' },
  maximo: { type: Number, default: undefined }
})

const emit = defineEmits(['update:modelValue', 'blur'])

const mostrarSenha = ref(false)

const toggleSenha = () => {
  mostrarSenha.value = !mostrarSenha.value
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

  &.icone

    input
      padding: 0 20px 0 50px

    svg
      position: absolute
      width: 15px
      min-width: 15px
      fill: var(--cor-cinza)
      left: 20px

  svg
    position: absolute
    width: 20px
    min-width: 20px
    fill: var(--cor-cinza)
    right: 15px

    &.ativo
      fill: var(--cor-azul)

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

  &.bloqueado
    input
      background: linear-gradient(0deg, var(--cor-gelo), var(--cor-branco))
      border: 1px solid transparent
      cursor: no-drop

      &:focus
        border: 1px solid transparent

  input
    font-family: var(--regular)
    font-size: var(--f2)
    color: var(--cor-preto)
    border-radius: 18px
    padding: 0 20px
    height: 50px
    background-color: var(--cor-branco)
    border: 1px solid var(--cor-cinza-claro)
    width: 100%
    transition: all 0.3s

    &::placeholder
      color: var(--cor-cinza)

    &:focus
      border: 1px solid var(--cor-azul)

@media screen and (max-width: 1000px)
  .campo

    &.icone

      input
        padding: 0 20px 0 40px

      svg
        width: 15px
        min-width: 15px
        left: 15px
</style>
