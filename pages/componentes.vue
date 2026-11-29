<template>
  <section class="vitrine">
    <div ref="palco" class="palco" />

    <header v-if="!$route.query.so && !$route.query.print" class="topo">
      <NuxtLink to="/" class="voltar" aria-label="Voltar pro jogo">←</NuxtLink>
      <div>
        <h1>Componentes</h1>
        <p>{{ estado.total ? `${estado.total} peças · as mesmas do hub e da tela inicial` : '' }}</p>
      </div>
    </header>

    <aside v-if="!carregando && !$route.query.so && !$route.query.print" class="painel">
      <input v-model="busca" class="busca" type="search" placeholder="Buscar componente…" />

      <div class="chaves">
        <label><input type="checkbox" :checked="estado.colisores" @change="vitrine?.definir('colisores', $event.target.checked)" /> Colisores</label>
        <label><input type="checkbox" :checked="estado.flutuar" @change="vitrine?.definir('flutuar', $event.target.checked)" /> Flutuar</label>
        <label><input type="checkbox" :checked="estado.girar" @change="vitrine?.definir('girar', $event.target.checked)" /> Girar o selecionado</label>
      </div>

      <button class="geral" @click="vitrine?.visaoGeral()">Ver todos</button>

      <nav class="lista">
        <div v-for="grupo in grupos" :key="grupo.categoria" class="grupo">
          <p class="rotulo">{{ grupo.categoria }} · {{ grupo.itens.length }}</p>
          <button
            v-for="item in grupo.itens"
            :key="item.chave"
            :class="{ ativo: estado.selecionado === item.chave, variante: item.variante }"
            @click="vitrine?.focar(item.chave)"
          >
            {{ item.nome }}
          </button>
        </div>
      </nav>
    </aside>

    <div v-if="selecionado && !$route.query.so && !$route.query.print" class="ficha">
      <p class="nome">{{ selecionado.nome }}</p>
      <p class="codigo">game/componentes · <b>{{ selecionado.id }}</b></p>
      <button v-if="selecionado.acao" class="acionar" @click="vitrine?.acionar()">Abrir / fechar</button>
      <p class="dica">Clique no objeto de novo pra acionar · arraste pra girar · roda pra zoom</p>
    </div>

    <div v-if="estado.erros?.length" class="erros">
      <p v-for="e in estado.erros" :key="e">{{ e }}</p>
    </div>

    <div v-if="carregando" class="carregando">
      <p>{{ falha || 'Montando a vitrine…' }}</p>
    </div>
  </section>
</template>

<script setup>
definePageMeta({ layout: 'jogo' })

useHead({
  title: 'Componentes · Ratel Smith',
  link: [
    { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
    { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
    { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Knewave&family=Rubik:wght@400;500;700&display=swap' }
  ]
})

const palco = ref(null)
const carregando = ref(true)
const falha = ref('')
const busca = ref('')
const estado = reactive({ total: 0, selecionado: null, colisores: false, flutuar: false, girar: false, itens: [], erros: [] })
let vitrine = null
let desmontado = false

const normalizar = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const grupos = computed(() => {
  const termo = normalizar(busca.value.trim())
  const lista = estado.itens.filter((i) => !termo || normalizar(`${i.nome} ${i.id} ${i.categoria}`).includes(termo))
  const mapa = new Map()
  for (const item of lista) {
    if (!mapa.has(item.categoria)) mapa.set(item.categoria, [])
    mapa.get(item.categoria).push(item)
  }
  return [...mapa].map(([categoria, itens]) => ({ categoria, itens }))
})

const selecionado = computed(() => estado.itens.find((i) => i.chave === estado.selecionado) ?? null)

onMounted(async () => {
  try {
    const { criarVitrine } = await import('~/game/Vitrine')
    if (desmontado || !palco.value) return
    const criada = await criarVitrine(palco.value, (novo) => Object.assign(estado, novo), { somente: useRoute().query.so || null })
    window.__vitrine = criada
    if (useRoute().query.giro) criada.orbitar(Number(useRoute().query.giro))
    if (desmontado) return criada.destruir()
    vitrine = criada
    carregando.value = false
  } catch (erro) {
    console.error(erro)
    falha.value = 'Não deu pra montar a vitrine: ' + erro.message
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

.vitrine
  position: fixed
  inset: 0
  overflow: hidden
  background: $noite
  font-family: 'Rubik', system-ui, sans-serif
  color: #f4f4f4

.palco
  width: 100%
  height: 100%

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
  width: 270px
  display: flex
  flex-direction: column
  gap: 12px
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

.chaves
  display: flex
  flex-wrap: wrap
  gap: 6px 14px
  font-size: 13px
  label
    display: flex
    align-items: center
    gap: 6px
    cursor: pointer
  input
    accent-color: $lima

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
  overflow-y: auto
  margin-right: -6px
  padding-right: 6px

.grupo
  margin-bottom: 14px

.rotulo
  margin-bottom: 6px
  font-size: 11px
  font-weight: 700
  letter-spacing: 1px
  text-transform: uppercase
  color: rgba(#fff, 0.45)

.grupo button
  display: block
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
  &.variante
    padding-left: 22px
    font-size: 13px
    color: rgba(#fff, 0.6)
  &:hover
    background: rgba(#fff, 0.06)
  &.ativo
    background: rgba($rosa, 0.18)
    color: #fff
    box-shadow: inset 3px 0 0 $rosa

.ficha
  position: absolute
  left: 16px
  bottom: 16px
  max-width: 360px
  padding: 14px 16px
  background: rgba($noite, 0.85)
  border: 1px solid rgba($rosa, 0.4)
  border-radius: 12px
  .nome
    font-size: 18px
    font-weight: 700
  .codigo
    margin-top: 2px
    font-size: 12px
    color: rgba(#fff, 0.55)
    b
      color: $azul
      font-weight: 500
  .dica
    margin-top: 8px
    font-size: 12px
    color: rgba(#fff, 0.45)

.acionar
  margin-top: 10px
  padding: 7px 14px
  background: $lima
  border: 0
  border-radius: 8px
  color: $noite
  font: inherit
  font-size: 13px
  font-weight: 700
  cursor: pointer

.erros
  position: absolute
  top: 80px
  left: 16px
  max-width: 420px
  padding: 10px 14px
  background: rgba(#8a1020, 0.85)
  border-radius: 8px
  font-size: 13px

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
    height: 45vh
  .ficha
    display: none
</style>
