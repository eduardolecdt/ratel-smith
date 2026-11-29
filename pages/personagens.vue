<template>
  <section class="elenco">
    <div ref="palco" class="palco" />

    <header v-if="!$route.query.so" class="topo">
      <NuxtLink to="/" class="voltar" aria-label="Voltar pro jogo">←</NuxtLink>
      <div>
        <h1>Personagens</h1>
        <p>{{ estado.itens.length ? `${prontos} de ${estado.itens.length} prontos pra usar no jogo` : '' }}</p>
      </div>
    </header>

    <aside v-if="!carregando && !$route.query.so" class="painel">
      <input v-model="busca" class="busca" type="search" placeholder="Buscar personagem…" />

      <button class="geral" @click="vitrine?.visaoGeral()">Ver o elenco todo</button>

      <nav class="lista">
        <div v-for="grupo in grupos" :key="grupo.nome" class="grupo">
          <p class="rotulo">{{ grupo.nome }} · {{ grupo.itens.length }}</p>
          <button
            v-for="item in grupo.itens"
            :key="item.id"
            :class="{ ativo: estado.selecionado === item.id, pendente: !item.pronto }"
            @click="vitrine?.focar(item.id)"
          >
            {{ item.nome }}
            <small v-if="!item.pronto">sem modelo</small>
          </button>
        </div>
      </nav>

      <div class="bloco">
        <p class="rotulo">Animação {{ estado.todos || !estado.selecionado ? '· todos' : '· selecionado' }}</p>
        <div class="botoes">
          <button v-for="a in animacoes" :key="a.id" :class="{ ativo: estado.animacao === a.id }" @click="vitrine?.escolher(a.id)">
            {{ a.nome }}
          </button>
        </div>
      </div>

      <div class="bloco">
        <p class="rotulo">Velocidade do tempo · {{ estado.velocidadeTempo.toFixed(2) }}x</p>
        <input type="range" min="0.1" max="1.5" step="0.05" :value="estado.velocidadeTempo" @input="vitrine?.definir('velocidadeTempo', Number($event.target.value))" />
      </div>

      <div class="chaves">
        <label><input type="checkbox" :checked="estado.todos" @change="vitrine?.definir('todos', $event.target.checked)" /> Animar todos juntos</label>
        <label><input type="checkbox" :checked="estado.fisica" @change="vitrine?.definir('fisica', $event.target.checked)" /> Física de cauda e orelhas</label>
        <label><input type="checkbox" :checked="estado.girar" @change="vitrine?.definir('girar', $event.target.checked)" /> Girar o selecionado</label>
      </div>
    </aside>

    <div v-if="estado.ficha && !$route.query.so" class="ficha">
      <p class="grupo-ficha">{{ estado.ficha.grupo }}</p>
      <p class="nome">{{ estado.ficha.nome }}</p>
      <p class="descricao">{{ estado.ficha.descricao }}</p>
      <p class="dados">
        {{ estado.ficha.altura.toFixed(2) }} m · {{ Math.round(estado.ficha.triangulos / 1000) }}k triângulos · {{ estado.ficha.ossos }} ossos
        <template v-if="estado.ficha.molas"> · {{ estado.ficha.molas }} {{ estado.ficha.molas > 1 ? 'cadeias' : 'cadeia' }} de mola</template>
      </p>
      <p class="codigo">criarPersonagem('<b>{{ estado.ficha.id }}</b>') · game/personagens</p>
    </div>

    <p v-if="!carregando && !$route.query.so" class="dica">Clique num personagem · arraste pra girar · roda pra zoom</p>

    <div v-if="estado.erros?.length && !$route.query.so" class="erros">
      <p>{{ estado.erros.length }} {{ estado.erros.length > 1 ? 'personagens ainda sem modelo' : 'personagem ainda sem modelo' }} (rode o script do Blender)</p>
    </div>

    <div v-if="carregando" class="carregando">
      <p>{{ falha || 'Chamando o elenco…' }}</p>
    </div>
  </section>
</template>

<script setup>
definePageMeta({ layout: 'jogo' })

useHead({
  title: 'Personagens · Ratel Smith',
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

const palco = ref(null)
const carregando = ref(true)
const falha = ref('')
const busca = ref('')
const estado = reactive({ selecionado: null, animacao: 'parado', todos: false, fisica: true, girar: false, velocidadeTempo: 1, itens: [], ficha: null, erros: [] })
let vitrine = null
let desmontado = false

const normalizar = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const prontos = computed(() => estado.itens.filter((i) => i.pronto).length)

const grupos = computed(() => {
  const termo = normalizar(busca.value.trim())
  const mapa = new Map()
  for (const item of estado.itens) {
    if (termo && !normalizar(`${item.nome} ${item.id} ${item.grupo}`).includes(termo)) continue
    if (!mapa.has(item.grupo)) mapa.set(item.grupo, [])
    mapa.get(item.grupo).push(item)
  }
  return [...mapa].map(([nome, itens]) => ({ nome, itens }))
})

onMounted(async () => {
  try {
    await document.fonts?.load('400 64px Knewave').catch(() => {})
    const { criarVitrinePersonagens } = await import('~/game/VitrinePersonagens')
    if (desmontado || !palco.value) return
    const criada = await criarVitrinePersonagens(palco.value, (novo) => Object.assign(estado, novo), { somente: useRoute().query.so || null })
    window.__personagens = criada
    if (desmontado) return criada.destruir()
    vitrine = criada
    carregando.value = false
  } catch (erro) {
    console.error(erro)
    falha.value = 'Não deu pra montar o elenco: ' + erro.message
  }
})

onBeforeUnmount(() => {
  desmontado = true
  vitrine?.destruir()
})
</script>

<style lang="sass" scoped>
$lima: #b5e48c
$rosa: #f72585
$azul: #4cc9f0
$noite: #12131c

.elenco
  position: fixed
  inset: 0
  overflow: hidden
  background: radial-gradient(ellipse at 50% 30%, #2b2740 0%, #14121e 55%, #09080f 100%)
  font-family: 'Rubik', system-ui, sans-serif
  color: #f4f4f4

.palco
  position: absolute
  inset: 0
  :deep(canvas)
    display: block

.topo
  position: absolute
  top: 16px
  left: 16px
  display: flex
  align-items: center
  gap: 14px
  pointer-events: none
  h1
    font-family: 'Knewave', 'Rubik', sans-serif
    font-size: 30px
    font-weight: 400
    color: $lima
    text-shadow: 0 0 18px rgba($lima, 0.45)
  p
    font-size: 13px
    color: rgba(#fff, 0.6)

.voltar
  display: grid
  place-items: center
  width: 40px
  height: 40px
  border-radius: 50%
  background: rgba($noite, 0.75)
  border: 2px solid rgba(#fff, 0.15)
  color: #fff
  font-size: 20px
  text-decoration: none
  pointer-events: auto
  &:hover
    border-color: $lima
    color: $lima

.painel
  position: absolute
  top: 16px
  right: 16px
  bottom: 16px
  width: 280px
  display: flex
  flex-direction: column
  gap: 14px
  padding: 14px
  background: rgba($noite, 0.82)
  border: 1px solid rgba(#fff, 0.08)
  border-radius: 14px
  backdrop-filter: blur(8px)

.busca
  width: 100%
  padding: 9px 12px
  background: rgba(#fff, 0.06)
  border: 1px solid rgba(#fff, 0.12)
  border-radius: 8px
  color: #fff
  font: inherit
  font-size: 14px
  &:focus
    outline: none
    border-color: $azul

.geral
  padding: 8px
  background: transparent
  border: 1px solid rgba($lima, 0.5)
  border-radius: 8px
  color: $lima
  font: inherit
  font-size: 13px
  cursor: pointer
  &:hover
    background: rgba($lima, 0.1)

.lista
  flex: 1
  min-height: 120px
  overflow-y: auto
  margin-right: -6px
  padding-right: 6px

.grupo
  margin-bottom: 12px
  button
    display: flex
    justify-content: space-between
    align-items: center
    width: 100%
    padding: 6px 10px
    background: transparent
    border: 0
    border-radius: 6px
    color: rgba(#fff, 0.85)
    font: inherit
    font-size: 14px
    text-align: left
    cursor: pointer
    small
      font-size: 11px
      color: rgba(#fff, 0.4)
    &.pendente
      color: rgba(#fff, 0.45)
    &:hover
      background: rgba(#fff, 0.06)
    &.ativo
      background: rgba($rosa, 0.18)
      color: #fff
      box-shadow: inset 3px 0 0 $rosa

.rotulo
  margin-bottom: 6px
  font-size: 11px
  font-weight: 700
  letter-spacing: 1px
  text-transform: uppercase
  color: rgba(#fff, 0.45)

.botoes
  display: flex
  flex-wrap: wrap
  gap: 6px
  button
    padding: 6px 11px
    border: 1px solid rgba(#fff, 0.1)
    border-radius: 8px
    background: rgba(#fff, 0.05)
    color: #f4f4f4
    font: 500 13px 'Rubik', sans-serif
    cursor: pointer
    &:hover
      background: rgba(#fff, 0.12)
    &.ativo
      background: $lima
      border-color: $lima
      color: $noite

input[type='range']
  appearance: auto
  -webkit-appearance: auto
  width: 100%
  accent-color: $lima

.chaves
  display: flex
  flex-direction: column
  gap: 8px
  font-size: 13px
  label
    display: flex
    align-items: center
    gap: 8px
    cursor: pointer
  input
    appearance: auto
    -webkit-appearance: checkbox
    flex-shrink: 0
    width: 16px
    height: 16px
    margin: 0
    opacity: 1
    accent-color: $lima

.ficha
  position: absolute
  left: 16px
  bottom: 16px
  max-width: 380px
  padding: 14px 16px
  background: rgba($noite, 0.85)
  border: 1px solid rgba($rosa, 0.4)
  border-radius: 12px
  .grupo-ficha
    font-size: 11px
    font-weight: 700
    letter-spacing: 1px
    text-transform: uppercase
    color: $rosa
  .nome
    font-family: 'Knewave', 'Rubik', sans-serif
    font-size: 26px
    color: $lima
  .descricao
    margin-top: 4px
    font-size: 14px
    line-height: 1.4
    color: rgba(#fff, 0.85)
  .dados
    margin-top: 8px
    font-size: 12px
    color: rgba(#fff, 0.55)
  .codigo
    margin-top: 4px
    font-size: 12px
    color: rgba(#fff, 0.45)
    b
      color: $azul
      font-weight: 500

.dica
  position: absolute
  left: 50%
  top: 24px
  transform: translateX(-50%)
  font-size: 13px
  color: rgba(#fff, 0.4)
  pointer-events: none

.erros
  position: absolute
  top: 56px
  left: 50%
  transform: translateX(-50%)
  max-width: 360px
  padding: 10px 14px
  background: rgba(#3a2a10, 0.85)
  border-radius: 8px
  font-size: 12px
  color: rgba(#fff, 0.8)

.carregando
  position: absolute
  inset: 0
  display: grid
  place-items: center
  background: $noite
  font-family: 'Knewave', 'Rubik', sans-serif
  font-size: 24px
  color: $lima

@media (max-width: 720px)
  .painel
    top: auto
    left: 16px
    width: auto
    height: 50vh
  .ficha, .dica
    display: none
</style>
