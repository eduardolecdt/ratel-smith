<template>
  <div class="checkbox" :class="[tamanho, { ativo: modelValue }]" @click="toggle">
    <svg width="35" height="32" viewBox="0 0 35 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path ref="circlePathRef" class="circle-path" d="M30.4491 17.2141C30.1984 20.1973 29.0305 23.0298 27.1057 25.3227C25.1809 27.6157 22.5936 29.2566 19.6989 30.0203C16.8042 30.784 13.7441 30.633 10.9387 29.588C8.13327 28.543 5.72007 26.6553 4.03037 24.184C2.34067 21.7127 1.45732 18.779 1.50159 15.7856C1.54585 12.7922 2.51556 9.8859 4.27759 7.46565C6.03962 5.0454 8.50759 3.22988 11.3427 2.26831C14.1778 1.30674 17.241 1.24628 20.1118 2.09522" stroke-width="3" stroke-linecap="round" :style="{ '--circle-length': circleLength }" />
      <path ref="checkPathRef" class="check-path" d="M10 14.5L16 20L33 2" stroke-width="3" stroke-linecap="round" :style="{ '--check-length': checkLength }" />
    </svg>
  </div>
</template>

<script setup>
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  tamanho: { type: String, default: 'medio' }
})

const emit = defineEmits(['update:modelValue'])

const circlePathRef = ref(null)
const checkPathRef = ref(null)
const circleLength = ref(100)
const checkLength = ref(100)

const toggle = () => {
  emit('update:modelValue', !props.modelValue)
}

onMounted(() => {
  if (circlePathRef.value) {
    const length = circlePathRef.value.getTotalLength()
    circleLength.value = length
  }
  if (checkPathRef.value) {
    const length = checkPathRef.value.getTotalLength()
    checkLength.value = length
  }
})
</script>

<style lang="sass" scoped>
.checkbox
  display: inline-flex
  cursor: pointer
  transition: transform 0.2s ease

  &.pequeno
    width: 25px
    height: 25px

  &.medio
    width: 35px
    height: 35px

  &:hover
    transform: scale(1.05)

  .circle-path
    stroke: var(--cor-cinza-claro)
    stroke-dasharray: var(--circle-length, 100)
    stroke-dashoffset: 0
    transition: stroke 0.3s ease

  &.ativo .circle-path
    stroke: #39bc86
    stroke-dashoffset: var(--circle-length, 100)
    animation: circleDraw 0.8s cubic-bezier(0.4, 0, 0.2, 1) forwards

  &:not(.ativo) .circle-path
    stroke-dashoffset: 0

  .check-path
    opacity: 0
    stroke: #39bc86
    stroke-dasharray: var(--check-length, 100)
    stroke-dashoffset: var(--check-length, 100)
    transition: opacity 0.2s ease 0.3s, stroke-dashoffset 0.4s cubic-bezier(0.4, 0, 0.2, 1)

  &.ativo .check-path
    opacity: 1
    transition: opacity 0.1s ease
    animation: checkDraw 0.8s cubic-bezier(0.4, 0, 0.2, 1) 0.3s forwards

  &:not(.ativo) .check-path
    stroke-dashoffset: var(--check-length, 100)

@keyframes circleDraw
  0%
    stroke-dashoffset: var(--circle-length, 100)
  100%
    stroke-dashoffset: 0

@keyframes checkDraw
  0%
    stroke-dashoffset: var(--check-length, 100)
  100%
    stroke-dashoffset: 0

@media screen and (max-width: 1000px)
  .checkbox
    display: inline-flex
    cursor: pointer
    transition: transform 0.2s ease

    &.pequeno
      width: 20px
      height: 20px

    &.medio
      width: 25px
      height: 25px
</style>
