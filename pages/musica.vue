<template>
  <section class="musica">
    <header class="topo">
      <NuxtLink to="/" class="voltar" aria-label="Voltar pro jogo">←</NuxtLink>
      <div class="titulo">
        <h1>Trilhas</h1>
        <p>{{ TRILHAS.length }} lugares · as fases trocam calma → agitada → acelerada no compasso, com scratch na subida</p>
      </div>
      <nav class="abas">
        <NuxtLink to="/sons">Sons do Ratel</NuxtLink>
        <span class="ativa">Trilhas</span>
      </nav>
      <div class="acoes">
        <button v-if="alterados.length" class="secundario" @click="restaurar">Restaurar</button>
        <button class="primario" :disabled="!alterados.length" @click="copiarAjustes">
          {{ copiado ? 'Copiado!' : alterados.length ? `Copiar ajustes (${alterados.length})` : 'Sem ajustes' }}
        </button>
      </div>
    </header>

    <div class="tocando" :class="{ vazio: !pos }">
      <template v-if="pos">
        <div class="info">
          <b>{{ TRILHA[pos.id].nome }}</b>
          <span>{{ rotulo(pos.momento) }} · compasso {{ pos.compasso }}/{{ pos.compassos }}</span>
        </div>
        <div class="barra"><div :style="{ width: `${pos.progresso * 100}%` }" /></div>
        <button class="secundario" @click="parar">■ Parar</button>
      </template>
      <span v-else>Clique numa trilha pra ouvir. Na fase, troque o momento com a música tocando: a troca espera o próximo compasso.</span>
    </div>

    <div class="grade">
      <article
        v-for="t in TRILHAS"
        :key="t.id"
        class="cartao"
        :class="{ ativo: pos?.id === t.id }"
        :style="{ '--cor': t.cor ?? '#b5e48c' }"
      >
        <div class="cartao-topo">
          <div>
            <p class="lugar">{{ t.lugar }}</p>
            <h2>{{ t.nome }}</h2>
          </div>
          <code>{{ t.bpm }} BPM · {{ tomPt(t.tom) }}</code>
        </div>
        <p class="genero">{{ t.genero }}</p>

        <div class="momentos">
          <button
            v-for="m in Object.keys(t.loops)"
            :key="m"
            :class="{ ativo: pos?.id === t.id && pos?.momento === m, pedido: pedido?.id === t.id && pedido?.momento === m && pos?.momento !== m }"
            @click="tocar(t.id, m)"
          >
            ▶ {{ rotulo(m) }}
            <small>{{ Math.round(t.loops[m].duracao) }}s</small>
          </button>
        </div>

        <div class="extras">
          <button @click="emenda(t.id)">Ouvir a emenda</button>
          <button v-if="t.stinger" @click="stinger(t.stinger)">Fim de fase</button>
        </div>

        <details>
          <summary>Volume e filtro</summary>
          <div v-for="m in Object.keys(t.loops)" :key="m" class="ajuste">
            <p>{{ rotulo(m) }}</p>
            <label>
              <span>Volume <b>{{ ajustes[t.id][m].volume.toFixed(2) }}</b></span>
              <input v-model.number="ajustes[t.id][m].volume" type="range" min="0" max="1" step="0.01" @input="aplicar(t.id, m)" />
            </label>
            <label>
              <span>Abafar <b>{{ ajustes[t.id][m].filtro ? `${ajustes[t.id][m].filtro} Hz` : 'não' }}</b></span>
              <input
                :value="ajustes[t.id][m].filtro ?? 20000"
                type="range"
                min="400"
                max="20000"
                step="100"
                @input="(e) => mudarFiltro(t.id, m, +e.target.value)"
              />
            </label>
          </div>
        </details>
      </article>
    </div>

    <section class="stingers">
      <h3>Efeitos da trilha</h3>
      <div class="botoes">
        <button v-for="(s, id) in STINGERS" :key="id" @click="stinger(id)">▶ {{ s.nome }}</button>
      </div>
    </section>
  </section>
</template>

<script setup>
import { TRILHAS, TRILHA, STINGERS } from '~/game/sons/trilhas'

definePageMeta({ layout: 'jogo' })

useHead({
  title: 'Ratel Smith · Trilhas',
  link: [
    { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
    { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
    { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Knewave&family=Rubik:wght@400;500;700&display=swap' }
  ]
})

const ROTULOS = { loop: 'Loop', calma: 'Calma', agitada: 'Agitada', acelerada: 'Acelerada' }
const NOTAS = { A: 'Lá', B: 'Si', C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol' }
const rotulo = (m) => ROTULOS[m] ?? m
const tomPt = (tom = '') => tom.replace(/^([A-G])(#|b)? minor$/, (_, n, a) => `${NOTAS[n]}${a ?? ''} menor`).replace(/^([A-G])(#|b)? major$/, (_, n, a) => `${NOTAS[n]}${a ?? ''} maior`)

const ORIGINAL = Object.fromEntries(TRILHAS.map((t) => [t.id, structuredClone(t.momentos)]))
const ajustes = reactive(structuredClone(ORIGINAL))
const pos = ref(null)
const pedido = ref(null)
const copiado = ref(false)
let ctx = null
let musica = null
let relogio = null

const alterados = computed(() =>
  TRILHAS.map((t) => t.id).filter((id) =>
    Object.keys(ORIGINAL[id]).some((m) => ['volume', 'filtro'].some((k) => (ajustes[id][m][k] ?? null) !== (ORIGINAL[id][m][k] ?? null)))
  )
)

async function preparar() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    const saida = ctx.createGain()
    saida.gain.value = 0.9
    const limitador = ctx.createDynamicsCompressor()
    limitador.threshold.value = -10
    limitador.ratio.value = 6
    saida.connect(limitador).connect(ctx.destination)
    const { Musica } = await import('~/game/Musica')
    musica = new Musica(ctx, saida)
    relogio = setInterval(() => (pos.value = musica.posicao()), 100)
  }
  if (ctx.state === 'suspended') await ctx.resume()
}

async function tocar(id, momento) {
  await preparar()
  pedido.value = { id, momento }
  await musica.tocar(id, momento)
}

async function emenda(id) {
  await preparar()
  await musica.ouvirEmenda(id, pos.value?.id === id ? pos.value.momento : null)
}

async function stinger(nome) {
  await preparar()
  musica.stinger(nome, { volume: 0.85, abaixar: pos.value ? 0.2 : 1 })
}

function parar() {
  musica?.parar(0.6)
  pedido.value = null
}

// Ajuste vale nesta aba (o jogo lê game/sons/trilhas.js); "Copiar ajustes" manda pra aplicar lá
function aplicar(id, m) {
  Object.assign(TRILHA[id].momentos[m], ajustes[id][m])
  musica?.reaplicar()
}

function mudarFiltro(id, m, valor) {
  ajustes[id][m].filtro = valor >= 19900 ? null : valor
  aplicar(id, m)
}

async function copiarAjustes() {
  const texto = JSON.stringify(Object.fromEntries(alterados.value.map((id) => [id, ajustes[id]])), null, 2)
  try {
    await navigator.clipboard.writeText(`Ajustes das trilhas:\n${texto}`)
    copiado.value = true
    setTimeout(() => (copiado.value = false), 1800)
  } catch {
    console.log(texto)
  }
}

function restaurar() {
  for (const t of TRILHAS) {
    Object.assign(ajustes[t.id], structuredClone(ORIGINAL[t.id]))
    for (const m of Object.keys(ORIGINAL[t.id])) aplicar(t.id, m)
  }
}

onBeforeUnmount(() => {
  clearInterval(relogio)
  // não deixa o ajuste desta tela vazar pro jogo
  for (const t of TRILHAS) for (const m of Object.keys(ORIGINAL[t.id])) Object.assign(t.momentos[m], structuredClone(ORIGINAL[t.id][m]))
  musica?.destruir()
  ctx?.close()
})
</script>

<style lang="sass" scoped>
$lima: #b5e48c
$rosa: #f72585
$azul: #4cc9f0
$texto: #ecebf5

.musica
  position: fixed
  inset: 0
  overflow-y: auto
  padding: 24px 24px 64px
  background: radial-gradient(ellipse at 50% 0%, #2b2740 0%, #14121e 55%, #09080f 100%)
  font-family: 'Rubik', sans-serif
  color: $texto

.topo, .tocando, .grade, .stingers
  max-width: 1200px
  margin-left: auto
  margin-right: auto

.topo
  display: flex
  align-items: center
  gap: 16px
  flex-wrap: wrap
  margin-bottom: 20px

.titulo
  flex: 1
  min-width: 220px
  h1
    margin: 0
    font-family: 'Knewave', cursive
    font-weight: 400
    font-size: 40px
    line-height: 1
    color: $lima
    text-shadow: 0 3px 0 rgba(0, 0, 0, .45)
  p
    margin: 6px 0 0
    font-size: 13px
    color: rgba($texto, .6)

.voltar
  display: grid
  place-items: center
  width: 40px
  height: 40px
  border-radius: 12px
  background: rgba(255, 255, 255, .08)
  color: $texto
  font-size: 20px
  text-decoration: none
  &:hover
    background: rgba(255, 255, 255, .16)

.abas
  display: flex
  gap: 4px
  padding: 4px
  border-radius: 12px
  background: rgba(255, 255, 255, .06)
  a, span
    padding: 8px 12px
    border-radius: 8px
    font-size: 13px
    color: rgba($texto, .7)
    text-decoration: none
  a:hover
    background: rgba(255, 255, 255, .08)
  .ativa
    background: rgba(255, 255, 255, .14)
    color: $texto

.acoes
  display: flex
  gap: 8px

button
  font: inherit
  cursor: pointer
  border: 0
  color: $texto

.primario, .secundario
  padding: 10px 16px
  border-radius: 12px
  font-size: 14px
  font-weight: 500
.primario
  background: $lima
  color: #12131c
  &:disabled
    opacity: .35
    cursor: default
.secundario
  background: rgba(255, 255, 255, .08)
  &:hover
    background: rgba(255, 255, 255, .16)

.tocando
  position: sticky
  top: 0
  z-index: 2
  display: flex
  align-items: center
  gap: 16px
  margin-bottom: 24px
  padding: 14px 16px
  border-radius: 16px
  background: rgba(18, 16, 28, .9)
  border: 1px solid rgba(255, 255, 255, .08)
  backdrop-filter: blur(14px)
  font-size: 13px
  color: rgba($texto, .6)
  .info
    display: flex
    flex-direction: column
    min-width: 170px
    b
      color: $texto
      font-size: 15px
  .barra
    flex: 1
    height: 6px
    border-radius: 3px
    background: rgba(255, 255, 255, .1)
    overflow: hidden
    div
      height: 100%
      background: $lima
      transition: width .1s linear

.grade
  display: grid
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr))
  gap: 16px

.cartao
  display: flex
  flex-direction: column
  gap: 12px
  padding: 18px
  border-radius: 20px
  background: rgba(18, 16, 28, .72)
  border: 1px solid rgba(255, 255, 255, .08)
  border-top: 3px solid var(--cor)
  transition: border-color .2s, box-shadow .2s
  &.ativo
    box-shadow: 0 0 0 1px var(--cor), 0 10px 40px -10px var(--cor)

.cartao-topo
  display: flex
  justify-content: space-between
  align-items: flex-start
  gap: 8px
  .lugar
    margin: 0
    font-size: 12px
    letter-spacing: .06em
    text-transform: uppercase
    color: rgba($texto, .5)
  h2
    margin: 2px 0 0
    font-family: 'Knewave', cursive
    font-weight: 400
    font-size: 26px
    color: var(--cor)
  code
    font-size: 12px
    color: rgba($texto, .5)
    white-space: nowrap

.genero
  margin: 0
  font-size: 13px
  line-height: 1.4
  color: rgba($texto, .75)

.momentos
  display: flex
  gap: 6px
  button
    flex: 1
    display: flex
    flex-direction: column
    align-items: center
    gap: 2px
    padding: 10px 6px
    border-radius: 12px
    font-size: 14px
    font-weight: 500
    background: rgba(255, 255, 255, .08)
    transition: background .15s
    small
      font-size: 11px
      font-weight: 400
      color: rgba($texto, .5)
    &:hover
      background: rgba(255, 255, 255, .16)
    &.pedido
      background: rgba(255, 255, 255, .16)
      outline: 1px dashed var(--cor)
    &.ativo
      background: var(--cor)
      color: #12131c
      small
        color: rgba(18, 19, 28, .7)

.extras, .botoes
  display: flex
  flex-wrap: wrap
  gap: 6px
  button
    padding: 7px 12px
    border-radius: 10px
    font-size: 13px
    background: rgba(255, 255, 255, .06)
    &:hover
      background: rgba(255, 255, 255, .14)

details
  font-size: 12px
  color: rgba($texto, .55)
  summary
    cursor: pointer

.ajuste
  margin-top: 10px
  display: flex
  flex-direction: column
  gap: 6px
  p
    margin: 0
    font-weight: 500
    color: $texto
  label
    display: flex
    flex-direction: column
    gap: 4px
    margin: 0
    span
      color: rgba($texto, .6)
    b
      color: $texto
      font-weight: 500
  input[type="range"]
    -webkit-appearance: none
    appearance: none
    width: 100%
    height: 6px
    margin: 2px 0
    padding: 0
    border: 0
    border-radius: 3px
    background: rgba(255, 255, 255, .12)
    cursor: pointer
    &::-webkit-slider-thumb
      -webkit-appearance: none
      width: 16px
      height: 16px
      border-radius: 50%
      background: $lima
    &::-moz-range-thumb
      width: 16px
      height: 16px
      border: 0
      border-radius: 50%
      background: $lima

.stingers
  margin-top: 32px
  h3
    margin: 0 0 12px
    font-family: 'Knewave', cursive
    font-weight: 400
    font-size: 22px
    color: $azul

@media (max-width: 600px)
  .musica
    padding: 16px 16px 48px
  .titulo h1
    font-size: 32px
  .tocando
    flex-wrap: wrap
</style>
