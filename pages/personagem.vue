<template>
  <section class="estudio">
    <div ref="palco" class="palco" />

    <header class="topo">
      <NuxtLink to="/" class="voltar" aria-label="Voltar pro jogo">←</NuxtLink>
      <div>
        <h1>Ratel Smith</h1>
        <p>{{ estado.triangulos ? `${Math.round(estado.triangulos / 1000)}k triângulos · ${estado.ossos} ossos` : '' }}</p>
      </div>
    </header>

    <aside v-if="!carregando" class="painel">
      <div class="grupo">
        <p class="rotulo">Animação</p>
        <div class="botoes">
          <button
            v-for="a in animacoes"
            :key="a.id"
            :class="{ ativo: estado.animacao === a.id }"
            @click="viz?.escolher(a.id)"
          >
            {{ a.nome }}
          </button>
        </div>
      </div>

      <div class="grupo">
        <p class="rotulo">Câmera</p>
        <div class="botoes">
          <button
            v-for="c in cameras"
            :key="c.id"
            :class="{ ativo: estado.camera === c.id }"
            @click="viz?.definir('camera', c.id)"
          >
            {{ c.nome }}
          </button>
        </div>
      </div>

      <div class="grupo">
        <p class="rotulo">Velocidade do tempo · {{ estado.velocidadeTempo.toFixed(2) }}x</p>
        <input
          type="range"
          min="0.1"
          max="1.5"
          step="0.05"
          :value="estado.velocidadeTempo"
          @input="viz?.definir('velocidadeTempo', Number($event.target.value))"
        />
      </div>

      <div class="grupo chaves">
        <label><input type="checkbox" :checked="estado.passear" @change="viz?.definir('passear', $event.target.checked)" /> Passear em círculo</label>
        <label><input type="checkbox" :checked="estado.fisica" @change="viz?.definir('fisica', $event.target.checked)" /> Física da cauda e do lenço</label>
        <label><input type="checkbox" :checked="estado.girar" @change="viz?.definir('girar', $event.target.checked)" /> Girar a câmera sozinha</label>
        <label><input type="checkbox" :checked="estado.esqueleto" @change="viz?.definir('esqueleto', $event.target.checked)" /> Mostrar esqueleto</label>
      </div>

      <button class="centralizar" @click="viz?.centralizar()">Voltar pro centro</button>
    </aside>

    <p v-if="!carregando" class="dica">Arraste pra girar · roda pra zoom · botão direito pra mover</p>

    <div v-if="carregando" class="carregando">
      <p>{{ erro || 'Carregando o Ratel…' }}</p>
    </div>
  </section>
</template>

<script setup>
definePageMeta({ layout: 'jogo' })

useHead({
  title: 'Ratel Smith · Personagem',
  link: [
    { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
    { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
    { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Knewave&family=Rubik:wght@400;500;700&display=swap' }
  ]
})

const animacoes = [
  { id: 'parado', nome: 'Parado' },
  { id: 'andar', nome: 'Andar' },
  { id: 'correr', nome: 'Correr' },
  { id: 'pular', nome: 'Pular' },
  { id: 'giro', nome: 'Giro' }
]
const cameras = [
  { id: 'corpo', nome: 'Corpo' },
  { id: 'rosto', nome: 'Rosto' },
  { id: 'lado', nome: 'Lado' },
  { id: 'costas', nome: 'Costas' }
]

const palco = ref(null)
const carregando = ref(true)
const erro = ref('')
const estado = reactive({ animacao: 'parado', camera: 'corpo', velocidadeTempo: 1, passear: false, fisica: true, girar: false, esqueleto: false, triangulos: 0, ossos: 0 })
let viz = null
let desmontado = false

onMounted(async () => {
  try {
    const { criarVisualizador } = await import('~/game/Visualizador')
    if (desmontado || !palco.value) return // saiu da página antes de carregar
    const v = await criarVisualizador(palco.value, (novo) => Object.assign(estado, novo))
    if (desmontado) return v.destruir()
    viz = v
    carregando.value = false
  } catch (e) {
    console.error('[personagem]', e)
    erro.value = 'Não deu pra carregar o modelo.'
  }
})

onBeforeUnmount(() => {
  desmontado = true
  viz?.destruir()
})
</script>

<style lang="sass" scoped>
.estudio
  position: fixed
  inset: 0
  overflow: hidden
  background: radial-gradient(ellipse at 50% 35%, #2b2740 0%, #14121e 55%, #09080f 100%)
  font-family: 'Rubik', sans-serif
  color: #ecebf5

.palco
  position: absolute
  inset: 0
  :deep(canvas)
    display: block

.topo
  position: absolute
  top: 24px
  left: 24px
  display: flex
  align-items: center
  gap: 16px
  pointer-events: none
  h1
    margin: 0
    font-family: 'Knewave', cursive
    font-weight: 400
    font-size: 40px
    line-height: 1
    color: #b5e48c
    text-shadow: 0 3px 0 rgba(0, 0, 0, .45)
  p
    margin: 4px 0 0
    font-size: 13px
    color: rgba(236, 235, 245, .6)

.voltar
  pointer-events: auto
  display: grid
  place-items: center
  width: 40px
  height: 40px
  border-radius: 12px
  background: rgba(255, 255, 255, .08)
  color: #ecebf5
  font-size: 20px
  text-decoration: none
  transition: background .2s
  &:hover
    background: rgba(255, 255, 255, .16)

.painel
  position: absolute
  top: 24px
  right: 24px
  width: 280px
  max-height: calc(100vh - 48px)
  overflow-y: auto
  padding: 20px
  display: flex
  flex-direction: column
  gap: 20px
  border-radius: 20px
  background: rgba(18, 16, 28, .72)
  border: 1px solid rgba(255, 255, 255, .08)
  backdrop-filter: blur(14px)

.rotulo
  margin: 0 0 8px
  font-size: 12px
  font-weight: 500
  letter-spacing: .06em
  text-transform: uppercase
  color: rgba(236, 235, 245, .55)

.botoes
  display: flex
  flex-wrap: wrap
  gap: 8px
  button
    padding: 8px 14px
    border: 1px solid rgba(255, 255, 255, .1)
    border-radius: 10px
    background: rgba(255, 255, 255, .05)
    color: #ecebf5
    font: 500 14px 'Rubik', sans-serif
    cursor: pointer
    transition: background .2s, border-color .2s, color .2s
    &:hover
      background: rgba(255, 255, 255, .12)
    &.ativo
      background: #b5e48c
      border-color: #b5e48c
      color: #14121e

input[type='range']
  appearance: auto
  -webkit-appearance: auto
  width: 100%
  accent-color: #b5e48c

.chaves
  display: flex
  flex-direction: column
  gap: 10px
  label
    display: flex
    align-items: center
    gap: 10px
    font-size: 14px
    cursor: pointer
  input
    appearance: auto
    -webkit-appearance: checkbox
    flex-shrink: 0
    width: 16px
    height: 16px
    margin: 0
    opacity: 1
    accent-color: #b5e48c

.centralizar
  padding: 10px
  border: 0
  border-radius: 12px
  background: rgba(255, 255, 255, .08)
  color: #ecebf5
  font: 500 14px 'Rubik', sans-serif
  cursor: pointer
  &:hover
    background: rgba(255, 255, 255, .16)

.dica
  position: absolute
  left: 50%
  bottom: 20px
  transform: translateX(-50%)
  margin: 0
  font-size: 13px
  color: rgba(236, 235, 245, .45)
  pointer-events: none

.carregando
  position: absolute
  inset: 0
  display: grid
  place-items: center
  font-size: 18px
  color: rgba(236, 235, 245, .7)

@media (max-width: 720px)
  .topo h1
    font-size: 28px
  .painel
    top: auto
    bottom: 16px
    right: 16px
    left: 16px
    width: auto
    max-height: 45vh
  .dica
    display: none
</style>
