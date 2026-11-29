<template>
  <div class="ajustes">
    <section>
      <h3>Áudio</h3>
      <label class="linha">
        <span>Som do jogo</span>
        <button class="chave" :class="{ ligada: !mudo }" role="switch" :aria-checked="!mudo" @click="emit('mudo')">
          <i />
        </button>
      </label>
      <label class="linha" :class="{ apagada: mudo }">
        <span>Música</span>
        <input type="range" min="0" max="1" step="0.05" :value="ajustes.musica" :style="trilho(ajustes.musica)" @input="mudar('musica', $event)" />
        <output>{{ Math.round(ajustes.musica * 100) }}</output>
      </label>
      <label class="linha" :class="{ apagada: mudo }">
        <span>Efeitos e voz</span>
        <input type="range" min="0" max="1" step="0.05" :value="ajustes.efeitos" :style="trilho(ajustes.efeitos)" @input="mudar('efeitos', $event)" />
        <output>{{ Math.round(ajustes.efeitos * 100) }}</output>
      </label>
    </section>

    <section>
      <h3>Câmera</h3>
      <label class="linha">
        <span>Sensibilidade do mouse</span>
        <input type="range" min="0.3" max="2" step="0.1" :value="ajustes.sensibilidade" :style="trilho((ajustes.sensibilidade - 0.3) / 1.7)" @input="mudar('sensibilidade', $event)" />
        <output>{{ ajustes.sensibilidade.toFixed(1) }}x</output>
      </label>
      <label class="linha">
        <span>Inverter eixo vertical</span>
        <button class="chave" :class="{ ligada: ajustes.inverterY }" role="switch" :aria-checked="ajustes.inverterY" @click="emit('mudar', 'inverterY', !ajustes.inverterY)">
          <i />
        </button>
      </label>
      <label class="linha">
        <span>Câmera automática (celular)</span>
        <button class="chave" :class="{ ligada: ajustes.cameraAutomatica }" role="switch" :aria-checked="ajustes.cameraAutomatica" @click="emit('mudar', 'cameraAutomatica', !ajustes.cameraAutomatica)">
          <i />
        </button>
      </label>
    </section>

    <section>
      <h3>Vídeo</h3>
      <div class="linha">
        <span>Gráficos</span>
        <div class="segmentos" role="radiogroup" aria-label="Qualidade dos gráficos">
          <button
            v-for="g in GRAFICOS"
            :key="g.valor"
            role="radio"
            :aria-checked="ajustes.graficos === g.valor"
            :class="{ ativo: ajustes.graficos === g.valor }"
            :title="g.dica"
            @click="emit('mudar', 'graficos', g.valor)"
          >
            {{ g.nome }}
          </button>
        </div>
      </div>
      <label class="linha">
        <span>Dicas de controle na tela</span>
        <button class="chave" :class="{ ligada: ajustes.mostrarDicas }" role="switch" :aria-checked="ajustes.mostrarDicas" @click="emit('mudar', 'mostrarDicas', !ajustes.mostrarDicas)">
          <i />
        </button>
      </label>
      <label class="linha">
        <span>FPS e dados técnicos</span>
        <button class="chave" :class="{ ligada: ajustes.mostrarTecnico }" role="switch" :aria-checked="ajustes.mostrarTecnico" @click="emit('mudar', 'mostrarTecnico', !ajustes.mostrarTecnico)">
          <i />
        </button>
      </label>
    </section>

    <button class="restaurar" @click="emit('restaurar')">Restaurar padrão</button>
  </div>
</template>

<script setup>
defineProps({
  ajustes: { type: Object, required: true },
  mudo: { type: Boolean, default: false }
})
const emit = defineEmits(['mudar', 'mudo', 'restaurar'])

const GRAFICOS = [
  { valor: 'alto', nome: 'Alto', dica: 'Neon com brilho (bloom) e mais nitidez' },
  { valor: 'leve', nome: 'Leve', dica: 'Sem brilho e menos pixels: roda melhor em PC fraco' }
]

function mudar(chave, e) {
  emit('mudar', chave, Number(e.target.value))
}

// Parte cheia do trilho do slider (o resto fica apagado)
function trilho(fracao) {
  return { '--cheio': `${Math.round(fracao * 100)}%` }
}
</script>

<style lang="sass" scoped>
$lima: #b5e48c
$rosa: #f72585
$azul: #4cc9f0
$noite: #12131c

.ajustes
  display: grid
  gap: 16px

section
  display: grid
  gap: 4px

h3
  margin: 0 0 4px
  font-size: 15px
  font-weight: 700
  letter-spacing: 2px
  text-transform: uppercase
  color: $azul

.linha
  display: grid
  grid-template-columns: 1fr minmax(0, 150px) 44px
  align-items: center
  gap: 12px
  min-height: 42px
  padding: 4px 12px
  background: rgba(#fff, 0.04)
  border-radius: 10px
  font-size: 17px
  font-weight: 500
  transition: opacity 0.2s
  > span
    grid-column: 1
    color: inherit // o normalize do template pinta span de label de vermelho
    font-family: inherit
  > .chave, > .segmentos
    grid-column: 2 / 4
    justify-self: end
  &.apagada
    opacity: 0.4

output
  font-size: 15px
  font-weight: 700
  text-align: right
  font-variant-numeric: tabular-nums
  color: rgba(#fff, 0.8)

input[type='range']
  width: 100%
  height: 8px
  margin: 0
  appearance: none
  background: linear-gradient(90deg, $lima var(--cheio), rgba(#fff, 0.14) var(--cheio))
  border-radius: 4px
  cursor: pointer
  &::-webkit-slider-thumb
    appearance: none
    width: 20px
    height: 20px
    border: 3px solid $noite
    border-radius: 50%
    background: $rosa
    box-shadow: 2px 2px 0 $azul
    transition: transform 0.15s
  &::-moz-range-thumb
    width: 16px
    height: 16px
    border: 3px solid $noite
    border-radius: 50%
    background: $rosa
  &:hover::-webkit-slider-thumb
    transform: scale(1.15)
  &:focus-visible
    outline: 2px dashed $azul
    outline-offset: 6px

.chave
  position: relative
  width: 50px
  height: 28px
  padding: 0
  border: 2px solid rgba(#fff, 0.25)
  border-radius: 14px
  background: rgba(#fff, 0.08)
  cursor: pointer
  transition: background 0.2s, border-color 0.2s
  i
    position: absolute
    top: 3px
    left: 3px
    width: 18px
    height: 18px
    border-radius: 50%
    background: rgba(#fff, 0.6)
    transition: transform 0.2s cubic-bezier(0.3, 1.4, 0.5, 1), background 0.2s
  &.ligada
    border-color: $lima
    background: $lima
    i
      background: $noite
      transform: translateX(22px)
  &:focus-visible
    outline: 2px dashed $azul
    outline-offset: 3px

.segmentos
  display: flex
  gap: 4px
  padding: 3px
  background: rgba(#fff, 0.06)
  border-radius: 9px
  button
    padding: 5px 14px
    border: 0
    border-radius: 7px
    background: transparent
    color: rgba(#fff, 0.65)
    font-family: inherit
    font-size: 15px
    font-weight: 700
    letter-spacing: 1px
    text-transform: uppercase
    cursor: pointer
    transition: background 0.15s, color 0.15s
    &:hover
      color: #fff
      background: rgba(#fff, 0.08)
    &.ativo
      background: $rosa
      color: #fff
    &:focus-visible
      outline: 2px dashed $azul

.restaurar
  justify-self: start
  padding: 4px 0
  border: 0
  background: none
  color: rgba(#fff, 0.5)
  font-family: inherit
  font-size: 15px
  text-decoration: underline
  cursor: pointer
  &:hover
    color: #fff

@media (max-width: 760px)
  .linha
    grid-template-columns: 1fr minmax(0, 110px) 40px
</style>
