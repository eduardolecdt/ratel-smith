<template>
  <section class="sons">
    <header class="topo">
      <NuxtLink to="/" class="voltar" aria-label="Voltar pro jogo">←</NuxtLink>
      <div class="titulo">
        <h1>Sons do Ratel</h1>
        <p>{{ SONS.length }} sons · {{ totalTomadas }} arquivos · voz "{{ VOZ_ELEVENLABS.nome }}" na ElevenLabs</p>
      </div>
      <nav class="abas">
        <span class="ativa">Sons do Ratel</span>
        <NuxtLink to="/musica">Trilhas</NuxtLink>
      </nav>
      <div class="acoes">
        <button v-if="alterados.length" class="secundario" @click="restaurar">Restaurar</button>
        <button class="primario" :disabled="!alterados.length" @click="copiarAjustes">
          {{ copiado ? 'Copiado!' : alterados.length ? `Copiar ajustes (${alterados.length})` : 'Sem ajustes' }}
        </button>
      </div>
    </header>

    <div class="simulacao">
      <p class="rotulo">Ouvir em sequência</p>
      <div class="botoes">
        <button v-for="s in SIMULACOES" :key="s.id" :class="{ ativo: simulando === s.id }" @click="simular(s)">
          {{ simulando === s.id ? '■ Parar' : `▶ ${s.nome}` }}
        </button>
      </div>
    </div>

    <section v-for="grupo in GRUPOS" :key="grupo.id" class="grupo">
      <div class="cabecalho">
        <h2>{{ grupo.nome }}</h2>
        <p>{{ grupo.descricao }}</p>
      </div>

      <div class="grade">
        <article v-for="som in sonsDo(grupo.id)" :key="som.id" class="cartao" :class="{ alterado: alterados.includes(som.id) }">
          <div class="cartao-topo">
            <div>
              <h3>{{ som.nome }}</h3>
              <code>{{ som.id }}</code>
            </div>
            <button class="tocar" :class="{ ativo: tocando[som.id] != null }" aria-label="Tocar como no jogo" @click="tocar(som.id)">
              ▶
            </button>
          </div>

          <p class="quando">{{ som.quando }}</p>

          <div class="tomadas">
            <button
              v-for="(_, i) in som.qtd"
              :key="i"
              :class="{ ativo: tocando[som.id] === i }"
              :title="`${som.id}-${i + 1}.mp3`"
              @click="tocar(som.id, i)"
            >
              <span class="num">{{ i + 1 }}</span>
              <span v-if="som.falas" class="fala">{{ som.falas[i] }}</span>
            </button>
          </div>

          <div class="controles">
            <label>
              <span>Volume <b>{{ ajustes[som.id].volume.toFixed(2) }}</b></span>
              <input v-model.number="ajustes[som.id].volume" type="range" min="0" max="1.5" step="0.01" @change="aplicar(som.id)" />
            </label>
            <label>
              <span>Variação de tom <b>±{{ Math.round(ajustes[som.id].tom * 100) }}%</b></span>
              <input v-model.number="ajustes[som.id].tom" type="range" min="0" max="0.2" step="0.01" @change="aplicar(som.id)" />
            </label>
            <label v-if="som.voz">
              <span>Chance de falar <b>{{ Math.round(ajustes[som.id].chance * 100) }}%</b></span>
              <input v-model.number="ajustes[som.id].chance" type="range" min="0" max="1" step="0.05" @change="aplicar(som.id)" />
            </label>
          </div>

          <details v-if="som.prompt">
            <summary>Prompt da ElevenLabs</summary>
            <p>{{ som.prompt }}</p>
          </details>
        </article>
      </div>
    </section>

    <section class="grupo">
      <div class="cabecalho">
        <h2>Vozes testadas</h2>
        <p>Prévias do Voice Design. Se preferir outra, é só falar o número: regero as falas com ela.</p>
      </div>
      <div class="grade vozes">
        <article v-for="v in VOZES_TESTADAS" :key="v.id" class="cartao" :class="{ emUso: v.emUso }">
          <div class="cartao-topo">
            <div>
              <h3>Voz {{ v.id }}</h3>
              <code>{{ v.emUso ? 'em uso' : 'alternativa' }}</code>
            </div>
          </div>
          <p class="quando">{{ v.nota }}</p>
          <audio :src="asset(v.arquivo)" controls preload="none" />
        </article>
      </div>
    </section>
  </section>
</template>

<script setup>
import { SONS, GRUPOS, VOZES_TESTADAS, VOZ_ELEVENLABS, POR_ID } from '~/game/sons/catalogo'
import { asset } from '~/game/assets'

definePageMeta({ layout: 'jogo' })

useHead({
  title: 'Ratel Smith · Sons',
  link: [
    { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
    { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
    { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Knewave&family=Rubik:wght@400;500;700&display=swap' }
  ]
})

const CHAVE = 'ratel-sons-ajustes'
const ORIGINAL = Object.fromEntries(SONS.map((s) => [s.id, { volume: s.volume, tom: s.tom, chance: s.chance ?? 1 }]))

// Sequências parecidas com o jogo (passo no ritmo da animação, pulo → duplo → pouso…)
const SIMULACOES = [
  { id: 'andar', nome: 'Andar', passos: Array.from({ length: 14 }, (_, i) => [i * 0.2, 'passo']) },
  { id: 'correr', nome: 'Correr', passos: Array.from({ length: 18 }, (_, i) => [i * 0.168, 'passo', { correndo: true }]) },
  { id: 'pulos', nome: 'Pulo + duplo + pouso', passos: [[0, 'pulo'], [0.45, 'puloDuplo'], [1.25, 'aterrissar', { forca: 10 }]] },
  { id: 'queda', nome: 'Queda grande', passos: [[0, 'pulo'], [0.5, 'aterrissar', { forca: 22 }]] },
  { id: 'giros', nome: 'Giros', passos: [[0, 'giro'], [0.6, 'giro'], [1.2, 'giro']] },
  { id: 'morte', nome: 'Cair do mapa', passos: [[0, 'cair'], [1.6, 'reaparecer']] },
  { id: 'fim', nome: 'Fim de fase', passos: [[0, 'comemorar']] }
]

const totalTomadas = SONS.reduce((t, s) => t + s.qtd, 0)
const ajustes = reactive(structuredClone(ORIGINAL))
const tocando = reactive({})
const simulando = ref(null)
const copiado = ref(false)
let ctx = null
let sons = null
let carregando = null
let timers = []

const sonsDo = (grupo) => SONS.filter((s) => s.grupo === grupo)

const alterados = computed(() =>
  SONS.map((s) => s.id).filter((id) => ['volume', 'tom', 'chance'].some((k) => Math.abs(ajustes[id][k] - ORIGINAL[id][k]) > 0.001))
)

// O áudio só existe depois do primeiro clique (regra do navegador)
async function preparar() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    const saida = ctx.createGain()
    saida.gain.value = 0.9
    const limitador = ctx.createDynamicsCompressor()
    limitador.threshold.value = -10
    limitador.ratio.value = 6
    saida.connect(limitador).connect(ctx.destination)
    const { SonsPersonagem } = await import('~/game/SonsPersonagem')
    sons = new SonsPersonagem(ctx, saida)
    carregando = sons.carregar()
  }
  if (ctx.state === 'suspended') await ctx.resume()
  await carregando
}

// Ajuste da tela vale pro catálogo carregado nesta aba (o jogo continua lendo o catalogo.js)
function aplicar(id) {
  Object.assign(POR_ID[id], ajustes[id])
  salvar()
}

async function tocar(id, indice = null) {
  await preparar()
  const r = sons.tomada(id, { indice })
  if (!r) return
  tocando[id] = r.indice
  r.fonte.addEventListener('ended', () => {
    if (tocando[id] === r.indice) delete tocando[id]
  })
}

async function simular(s) {
  pararSimulacao()
  if (simulando.value === s.id) return (simulando.value = null)
  await preparar()
  simulando.value = s.id
  for (const [t, evento, dados] of s.passos) timers.push(setTimeout(() => sons.tocar(evento, dados), t * 1000))
  const fim = Math.max(...s.passos.map(([t]) => t)) + 1.2
  timers.push(setTimeout(() => (simulando.value = null), fim * 1000))
}

function pararSimulacao() {
  timers.forEach(clearTimeout)
  timers = []
}

async function copiarAjustes() {
  const texto = JSON.stringify(Object.fromEntries(alterados.value.map((id) => [id, ajustes[id]])), null, 2)
  try {
    await navigator.clipboard.writeText(`Ajustes dos sons do Ratel:\n${texto}`)
    copiado.value = true
    setTimeout(() => (copiado.value = false), 1800)
  } catch {
    console.log(texto)
  }
}

function restaurar() {
  Object.assign(ajustes, structuredClone(ORIGINAL))
  SONS.forEach((s) => aplicar(s.id))
}

function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(Object.fromEntries(alterados.value.map((id) => [id, ajustes[id]]))))
  } catch {
    // sem storage: só não lembra
  }
}

onMounted(() => {
  try {
    const salvos = JSON.parse(localStorage.getItem(CHAVE) || '{}')
    for (const [id, valores] of Object.entries(salvos)) {
      if (!ajustes[id]) continue
      Object.assign(ajustes[id], valores)
      Object.assign(POR_ID[id], valores)
    }
  } catch {
    // ignora
  }
})

onBeforeUnmount(() => {
  pararSimulacao()
  restaurarCatalogo()
  ctx?.close()
})

// Não deixa o ajuste desta tela "vazar" pro jogo quando navegar pra /
function restaurarCatalogo() {
  for (const s of SONS) Object.assign(POR_ID[s.id], { volume: ORIGINAL[s.id].volume, tom: ORIGINAL[s.id].tom, ...(s.voz ? { chance: ORIGINAL[s.id].chance } : {}) })
}
</script>

<style lang="sass" scoped>
$lima: #b5e48c
$rosa: #f72585
$azul: #4cc9f0
$texto: #ecebf5

.sons
  position: fixed
  inset: 0
  overflow-y: auto
  padding: 24px 24px 64px
  background: radial-gradient(ellipse at 50% 0%, #2b2740 0%, #14121e 55%, #09080f 100%)
  font-family: 'Rubik', sans-serif
  color: $texto

.topo
  display: flex
  align-items: center
  gap: 16px
  flex-wrap: wrap
  max-width: 1200px
  margin: 0 auto 24px

.titulo
  flex: 1
  min-width: 200px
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
  transition: background .2s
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
  transition: background .2s, opacity .2s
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

.simulacao, .grupo
  max-width: 1200px
  margin: 0 auto 32px

.simulacao
  padding: 16px
  border-radius: 20px
  background: rgba(18, 16, 28, .72)
  border: 1px solid rgba(255, 255, 255, .08)

.rotulo
  margin: 0 0 8px
  font-size: 12px
  font-weight: 500
  letter-spacing: .06em
  text-transform: uppercase
  color: rgba($texto, .55)

.botoes
  display: flex
  flex-wrap: wrap
  gap: 8px
  button
    padding: 8px 14px
    border-radius: 10px
    font-size: 14px
    background: rgba(255, 255, 255, .08)
    transition: background .2s
    &:hover
      background: rgba(255, 255, 255, .16)
    &.ativo
      background: $rosa

.cabecalho
  margin-bottom: 16px
  h2
    margin: 0
    font-family: 'Knewave', cursive
    font-weight: 400
    font-size: 26px
    color: $azul
  p
    margin: 4px 0 0
    font-size: 13px
    color: rgba($texto, .55)

.grade
  display: grid
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr))
  gap: 16px

.cartao
  display: flex
  flex-direction: column
  gap: 12px
  padding: 16px
  border-radius: 20px
  background: rgba(18, 16, 28, .72)
  border: 1px solid rgba(255, 255, 255, .08)
  transition: border-color .2s
  &.alterado
    border-color: rgba($lima, .6)
  &.emUso
    border-color: rgba($azul, .6)
  audio
    width: 100%
    height: 36px

.cartao-topo
  display: flex
  justify-content: space-between
  align-items: flex-start
  gap: 8px
  h3
    margin: 0
    font-size: 16px
    font-weight: 700
  code
    font-size: 12px
    color: rgba($texto, .45)

.tocar
  flex-shrink: 0
  width: 44px
  height: 44px
  border-radius: 50%
  background: $lima
  color: #12131c
  font-size: 16px
  transition: transform .15s, background .2s
  &:hover
    transform: scale(1.06)
  &.ativo
    background: $rosa
    color: $texto

.quando
  margin: 0
  font-size: 13px
  line-height: 1.4
  color: rgba($texto, .7)

.tomadas
  display: flex
  flex-wrap: wrap
  gap: 6px
  button
    display: flex
    align-items: center
    gap: 6px
    min-width: 36px
    height: 32px
    padding: 0 10px
    border-radius: 8px
    font-size: 13px
    background: rgba(255, 255, 255, .08)
    transition: background .15s
    &:hover
      background: rgba(255, 255, 255, .16)
    &.ativo
      background: $rosa
  .num
    font-weight: 700
  .fala
    color: rgba($texto, .75)

.controles
  display: flex
  flex-direction: column
  gap: 8px
  label
    display: flex
    flex-direction: column
    gap: 6px
    margin: 0
    font-size: 12px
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
    margin: 4px 0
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
      box-shadow: 0 2px 6px rgba(0, 0, 0, .4)
    &::-moz-range-thumb
      width: 16px
      height: 16px
      border: 0
      border-radius: 50%
      background: $lima

details
  font-size: 12px
  color: rgba($texto, .55)
  summary
    cursor: pointer
  p
    margin: 6px 0 0
    line-height: 1.4

@media (max-width: 600px)
  .sons
    padding: 16px 16px 48px
  .titulo h1
    font-size: 32px
</style>
