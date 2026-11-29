<template>
  <div class="menu-jogo" role="dialog" aria-modal="true" aria-labelledby="menu-jogo-titulo" @keydown="aoTeclar" @mouseover="seguirMouse">
    <div class="fundo" @click="emit('fechar')" />

    <div class="cartao" :style="{ '--cor': cor }">
      <!-- Parede: logo da fase (ou do jogo) grafitado no tijolo -->
      <aside class="parede">
        <span class="fita">{{ naPausa ? 'Pausado' : 'Ajustes' }}</span>
        <img class="logo-local" :src="logoParede.src" :alt="logoParede.alt" />
        <p class="lugar">{{ lugar }}</p>
        <img class="adesivo" src="/hub/grafite-ratel-rosto.webp" alt="" aria-hidden="true" />
        <span class="pingo p1" /><span class="pingo p2" /><span class="pingo p3" />
      </aside>

      <section class="painel">
        <header class="topo">
          <img v-if="naFase" class="logo-jogo" src="/menu/logo.webp" alt="Ratel Smith" />
          <nav class="abas" aria-label="Seções do menu">
            <button v-for="a in abas" :key="a.id" :class="{ ativa: aba === a.id }" @click="aba = a.id">{{ a.nome }}</button>
          </nav>
        </header>

        <h2 id="menu-jogo-titulo" class="titulo-oculto">{{ naPausa ? 'Jogo pausado' : 'Ajustes' }}</h2>

        <div class="conteudo">
          <!-- Resumo da fase -->
          <div v-if="aba === 'resumo' && naFase" class="resumo">
            <div class="cronometro">
              <small>Tempo</small>
              <strong>{{ formatarTempo(resumo.tempo) }}</strong>
              <span v-if="resumo.recorde?.tempo" class="melhor">
                Melhor <b>{{ formatarTempo(resumo.recorde.tempo) }}</b>
              </span>
              <span v-else class="melhor">Sem recorde ainda</span>
            </div>

            <ul class="numeros">
              <li>
                <span class="icone moeda" />
                <div class="barra-info">
                  <p>Moedas <b>{{ resumo.moedas }}<small>/{{ resumo.totalMoedas }}</small></b></p>
                  <span class="barra"><i :style="{ width: pct(resumo.moedas, resumo.totalMoedas) }" /></span>
                </div>
              </li>
              <li>
                <span class="icone caixa" />
                <div class="barra-info">
                  <p>Caixas <b>{{ resumo.caixas }}<small>/{{ resumo.totalCaixas }}</small></b></p>
                  <span class="barra"><i :style="{ width: pct(resumo.caixas, resumo.totalCaixas) }" /></span>
                </div>
              </li>
              <li class="mortes">
                <span class="vidas" :aria-label="`${resumo.vidas} de ${resumo.totalVidas} vidas`">
                  <i v-for="i in resumo.totalVidas" :key="i" :class="{ vazio: i > resumo.vidas }">♥</i>
                </span>
                <p>Vidas <b>{{ resumo.vidas }}<small>/{{ resumo.totalVidas }}</small></b></p>
              </li>
            </ul>

            <div v-if="resumo.totalMoedas + resumo.totalCaixas > 0" class="diamante" :class="{ ganhou: resumo.diamante || resumo.recorde?.diamante }">
              <span class="pedra" />
              <p v-if="resumo.diamante">Tudo coletado! Chegue no portal pra levar o <b>diamante</b></p>
              <p v-else-if="resumo.recorde?.diamante">Diamante já é seu · faltam {{ faltam }} pra 100% nesta corrida</p>
              <p v-else>Faltam <b>{{ faltam }}</b> pra ganhar o diamante</p>
            </div>
          </div>

          <!-- Resumo do hub: progresso de todas as fases -->
          <div v-else-if="aba === 'resumo'" class="resumo">
            <div class="progresso-geral">
              <p><b>{{ resumo.concluidas }}</b><small>/{{ resumo.fases.length }}</small> fases</p>
              <p class="diamantes"><span class="pedra mini" /><b>{{ resumo.diamantes }}</b><small>/{{ resumo.fases.length }}</small></p>
            </div>
            <ul class="lojas">
              <li
                v-for="f in resumo.fases"
                :key="f.numero"
                :class="{ concluida: f.concluida, trancada: !f.liberada }"
                :style="{ '--cor-loja': f.loja.cor }"
              >
                <img :src="f.loja.logo" :alt="f.loja.nome" />
                <span class="num">{{ f.numero }}</span>
                <span v-if="f.recorde?.diamante" class="pedra mini selo" title="Diamante" />
                <small>{{ f.recorde?.tempo ? formatarTempo(f.recorde.tempo) : f.liberada ? '—' : 'Trancada' }}</small>
              </li>
            </ul>
          </div>

          <!-- Controles -->
          <div v-else-if="aba === 'controles'" class="controles">
            <dl>
              <div v-for="c in listaControles" :key="c.acao">
                <dt><kbd v-for="t in c.teclas" :key="t">{{ t }}</kbd></dt>
                <dd>{{ c.acao }}</dd>
              </div>
            </dl>
          </div>

          <!-- Ajustes -->
          <JogoPainelAjustes
            v-else-if="aba === 'ajustes'"
            :ajustes="ajustes"
            :mudo="mudo"
            @mudar="(k, v) => emit('mudar', k, v)"
            @mudo="emit('mudo')"
            @restaurar="emit('restaurar')"
          />

          <!-- Créditos -->
          <div v-else class="creditos">
            <a class="autor" href="https://www.instagram.com/edusites/" target="_blank" rel="noopener">
              <img src="/images/icone-logo.webp" alt="" />
              <span>
                <small>Criado por</small>
                <strong>@edusites</strong>
              </span>
            </a>
            <p>Ideia, direção, código e arte de <b>@edusites</b>, construído ao vivo nas lives da série.</p>
            <dl>
              <div><dt>Motor</dt><dd>Three.js · Rapier · Nuxt</dd></div>
              <div><dt>Música e voz</dt><dd>ElevenLabs</dd></div>
              <div><dt>Personagens</dt><dd>Blender</dd></div>
            </dl>
            <p class="obrigado">Valeu por jogar! Segue lá e manda o seu recorde.</p>
          </div>
        </div>

        <!-- Confirmação de ação que perde o progresso da corrida -->
        <div v-if="confirmando" class="confirmar">
          <p>{{ confirmando.pergunta }}</p>
          <small>Moedas e caixas desta corrida não ficam salvas.</small>
          <div class="sim-nao">
            <button ref="botaoSim" class="botao perigo" @click="confirmar"><span>{{ confirmando.sim }}</span></button>
            <button class="botao" @click="confirmando = null"><span>Cancelar</span></button>
          </div>
        </div>

        <div v-else ref="lista" class="acoes" :class="{ unica: !naPausa }">
          <button ref="primeiro" class="botao principal" @click="emit('fechar')">
            <span>{{ naPausa ? 'Continuar' : 'Voltar' }}</span><kbd v-if="!toque">Esc</kbd>
          </button>
          <template v-if="naFase">
            <button class="botao" @click="pedir('recomecar')"><span>Recomeçar fase</span></button>
            <button class="botao" @click="pedir('hub')"><span>Voltar ao pátio</span></button>
          </template>
          <button v-if="naPausa" class="botao" @click="pedir('inicio')"><span>Sair pro início</span></button>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
// Menu do jogo em dois modos:
// - 'pausa': Esc no hub ou numa fase (resumo, controles, ajustes, créditos e ações)
// - 'inicio': botão Ajustes da tela inicial (ajustes, controles e créditos)
const props = defineProps({
  modo: { type: String, default: 'pausa' },
  resumo: { type: Object, default: null },
  ajustes: { type: Object, required: true },
  mudo: { type: Boolean, default: false },
  toque: { type: Boolean, default: false } // celular: lista os controles de toque
})
const emit = defineEmits(['fechar', 'recomecar', 'hub', 'inicio', 'mudar', 'mudo', 'restaurar'])

const CONTROLES = [
  { teclas: ['W', 'A', 'S', 'D'], acao: 'Andar (ou setas)' },
  { teclas: ['Shift'], acao: 'Correr' },
  { teclas: ['Espaço'], acao: 'Pular · de novo no ar: pulo duplo' },
  { teclas: ['E', 'Clique'], acao: 'Girar e quebrar caixas' },
  { teclas: ['T'], acao: 'Voltar ao checkpoint (não gasta coração)' },
  { teclas: ['H'], acao: 'Voltar ao pátio' },
  { teclas: ['Q', 'R'], acao: 'Girar a câmera' },
  { teclas: ['Roda'], acao: 'Zoom' },
  { teclas: ['Esc'], acao: 'Pausar' }
]

const CONTROLES_TOQUE = [
  { teclas: ['Joystick'], acao: 'Andar · puxe pra fora do anel (até o tracejado) pra correr' },
  { teclas: ['Pular'], acao: 'Pular · de novo no ar: pulo duplo' },
  { teclas: ['Girar'], acao: 'Girar e quebrar caixas' },
  { teclas: ['Arrastar'], acao: 'Olhar em volta (a câmera volta pra trás do Ratel sozinha)' },
  { teclas: ['❚❚'], acao: 'Pausar' }
]
const listaControles = computed(() => (props.toque ? CONTROLES_TOQUE : CONTROLES))

const PEDIDOS = {
  recomecar: { pergunta: 'Recomeçar a fase do zero?', sim: 'Recomeçar' },
  hub: { pergunta: 'Largar a fase e voltar ao pátio?', sim: 'Voltar ao pátio' },
  inicio: { pergunta: 'Sair pra tela inicial?', sim: 'Sair' }
}

const naPausa = computed(() => props.modo === 'pausa' && props.resumo)
const naFase = computed(() => naPausa.value && !props.resumo.noHub)

const abas = computed(() =>
  naPausa.value
    ? [
        { id: 'resumo', nome: 'Resumo' },
        { id: 'controles', nome: 'Controles' },
        { id: 'ajustes', nome: 'Ajustes' },
        { id: 'creditos', nome: 'Créditos' }
      ]
    : [
        { id: 'ajustes', nome: 'Ajustes' },
        { id: 'controles', nome: 'Controles' },
        { id: 'creditos', nome: 'Créditos' }
      ]
)

const aba = ref(naPausa.value ? 'resumo' : 'ajustes')
const confirmando = ref(null)
const primeiro = ref(null)
const botaoSim = ref(null)
const lista = ref(null)

const cor = computed(() => (naFase.value ? props.resumo.loja.cor : '#b5e48c'))
const logoParede = computed(() =>
  naFase.value ? { src: props.resumo.loja.logo, alt: props.resumo.loja.nome } : { src: '/menu/logo.webp', alt: 'Ratel Smith' }
)
const lugar = computed(() => {
  if (naFase.value) return `Fase ${props.resumo.numero} · ${props.resumo.nome}`
  if (naPausa.value) return 'Pátio das lojas'
  return 'Um jogo de @edusites'
})
const faltam = computed(() => {
  const r = props.resumo
  return Math.max(0, r.totalMoedas - r.moedas) + Math.max(0, r.totalCaixas - r.caixas)
})

function pct(a, b) {
  return b > 0 ? `${Math.min(100, (a / b) * 100)}%` : '0%'
}

function formatarTempo(s = 0) {
  const min = Math.floor(s / 60)
  const seg = Math.floor(s % 60)
  const cent = Math.floor((s % 1) * 100)
  return `${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}.${String(cent).padStart(2, '0')}`
}

function pedir(acao) {
  // No hub, sair pro início não perde nada: vai direto
  if (acao === 'inicio' && !naFase.value) return emit('inicio')
  confirmando.value = { acao, ...PEDIDOS[acao] }
  nextTick(() => botaoSim.value?.focus())
}

function confirmar() {
  const acao = confirmando.value?.acao
  confirmando.value = null
  if (acao) emit(acao)
}

// Setas ↑↓ andam entre os botões de ação (como num menu de console)
function aoTeclar(e) {
  if (e.code !== 'ArrowDown' && e.code !== 'ArrowUp') return
  if (e.target?.type === 'range') return // no slider as setas mudam o valor
  const caixa = confirmando.value ? botaoSim.value?.parentElement : lista.value
  const botoes = [...(caixa?.querySelectorAll('button') ?? [])]
  if (!botoes.length) return
  e.preventDefault()
  const i = botoes.indexOf(document.activeElement)
  const passo = e.code === 'ArrowDown' ? 1 : -1
  botoes[(i + passo + botoes.length) % botoes.length].focus()
}

// Mouse em cima de um botão de ação = ele vira o selecionado (só um aceso por vez, como no console)
function seguirMouse(e) {
  const b = e.target.closest?.('.botao')
  if (b && document.activeElement !== b) b.focus({ preventScroll: true })
}

// Esc com a confirmação aberta: só fecha a confirmação
function cancelarConfirmacao() {
  if (!confirmando.value) return false
  confirmando.value = null
  nextTick(() => primeiro.value?.focus())
  return true
}

defineExpose({ cancelarConfirmacao })

onMounted(() => nextTick(() => primeiro.value?.focus({ preventScroll: true })))
</script>

<style lang="sass" scoped>
$lima: #b5e48c
$rosa: #f72585
$azul: #4cc9f0
$noite: #12131c
$cartao: #1b1730
$titulo: 'Anton', 'Impact', sans-serif
$ui: 'Barlow Condensed', 'Arial Narrow', sans-serif

.menu-jogo
  position: absolute
  inset: 0
  z-index: 6
  display: flex
  align-items: center
  justify-content: center
  padding: 16px
  font-family: $ui
  font-size: 17px
  color: #f4f4f4

.fundo
  position: absolute
  inset: 0
  background: radial-gradient(ellipse 70% 70% at 50% 50%, rgba($noite, 0.45), rgba($noite, 0.88)), repeating-linear-gradient(0deg, rgba(#fff, 0.018) 0 2px, transparent 2px 4px)
  backdrop-filter: blur(7px) saturate(0.7)

.cartao
  position: relative
  display: grid
  grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.15fr)
  width: min(940px, 100%)
  height: min(620px, calc(100dvh - 32px))
  background: $cartao
  border: 3px solid var(--cor)
  border-radius: 20px 14px 22px 12px
  box-shadow: 12px 12px 0 $azul, 0 0 0 1px rgba(#000, 0.4), 0 30px 80px rgba(#000, 0.6), 0 0 60px color-mix(in srgb, var(--cor) 35%, transparent)
  transform: rotate(-0.8deg)
  overflow: hidden

// --- Lado esquerdo: parede de tijolo com o logo grafitado
.parede
  position: relative
  display: flex
  flex-direction: column
  align-items: center
  justify-content: center
  gap: 14px
  padding: 56px 28px 40px
  background: radial-gradient(ellipse 70% 55% at 50% 45%, color-mix(in srgb, var(--cor) 38%, transparent), transparent 70%), linear-gradient(rgba($noite, 0.55), rgba($noite, 0.82)), url('/hub/tijolo.webp') center / 340px
  border-right: 3px dashed rgba(#fff, 0.12)
  overflow: hidden

.fita
  position: absolute
  top: 22px
  left: -14px
  padding: 5px 34px 5px 30px
  font-family: $titulo
  font-size: 28px
  letter-spacing: 3px
  text-transform: uppercase
  color: $noite
  background: $lima
  box-shadow: 4px 4px 0 $rosa
  transform: rotate(-6deg)
  clip-path: polygon(0 8%, 4% 0, 96% 6%, 100% 0, 98% 92%, 100% 100%, 3% 96%, 0 100%)
  animation: fita-entrar 0.45s cubic-bezier(0.2, 1.5, 0.4, 1) 0.15s both

.logo-local
  position: relative
  z-index: 1
  width: min(100%, 360px)
  max-height: 260px
  object-fit: contain
  filter: drop-shadow(0 0 24px color-mix(in srgb, var(--cor) 55%, transparent)) drop-shadow(4px 6px 0 rgba($noite, 0.7))
  animation: logo-entrar 0.55s cubic-bezier(0.2, 1.4, 0.4, 1) both

.lugar
  position: relative
  z-index: 1
  font-weight: 700
  font-size: 20px
  letter-spacing: 2px
  text-transform: uppercase
  color: #fff
  text-shadow: 2px 2px 0 $noite, 0 0 14px color-mix(in srgb, var(--cor) 70%, transparent)

.adesivo
  position: absolute
  right: 14px
  bottom: 12px
  width: 86px
  opacity: 0.9
  transform: rotate(12deg)
  filter: drop-shadow(3px 3px 0 rgba(#000, 0.5))

// pingos de tinta escorrendo do topo
.pingo
  position: absolute
  top: 0
  width: 7px
  border-radius: 0 0 6px 6px
  background: var(--cor)
  opacity: 0.75
  animation: escorrer 1.1s ease-out both
  &::after
    content: ''
    position: absolute
    bottom: -5px
    left: -2px
    width: 11px
    height: 11px
    border-radius: 50%
    background: inherit
  &.p1
    left: 62%
    height: 46px
    animation-delay: 0.2s
  &.p2
    left: 74%
    height: 26px
    width: 5px
    animation-delay: 0.35s
  &.p3
    left: 86%
    height: 64px
    animation-delay: 0.1s

// --- Lado direito: abas, conteúdo e ações
.painel
  display: flex
  flex-direction: column
  gap: 16px
  min-width: 0
  min-height: 0
  padding: 22px 26px 24px

.conteudo
  flex: 1
  min-height: 0
  overflow-y: auto
  margin-right: -10px
  padding-right: 10px

.topo
  display: flex
  align-items: center
  justify-content: space-between
  gap: 12px

.logo-jogo
  width: 70px
  filter: drop-shadow(2px 2px 0 rgba(#000, 0.5))

.abas
  display: flex
  gap: 4px
  margin-left: auto
  padding: 4px
  background: rgba(#fff, 0.05)
  border-radius: 10px
  button
    padding: 6px 12px
    border: 0
    border-radius: 7px
    background: transparent
    color: rgba(#fff, 0.6)
    font-family: $ui
    font-size: 15px
    font-weight: 700
    letter-spacing: 1px
    text-transform: uppercase
    cursor: pointer
    transition: background 0.15s, color 0.15s
    &:hover
      color: #fff
    &.ativa
      background: $azul
      color: $noite
    &:focus-visible
      outline: 2px dashed $azul
      outline-offset: 2px

.titulo-oculto
  position: absolute
  width: 1px
  height: 1px
  overflow: hidden
  clip: rect(0 0 0 0)

.resumo
  display: grid
  gap: 14px

.cronometro
  display: grid
  grid-template-columns: 1fr auto
  align-items: end
  row-gap: 2px
  small
    grid-column: 1 / -1
    font-size: 14px
    font-weight: 700
    letter-spacing: 2px
    text-transform: uppercase
    color: $azul
  strong
    font-family: $titulo
    font-size: clamp(44px, 5.6vw, 62px)
    font-weight: 400
    line-height: 1
    letter-spacing: 1px
    color: $lima
    text-shadow: 3px 3px 0 $noite, 0 0 22px rgba($lima, 0.3)
    font-variant-numeric: tabular-nums
  .melhor
    padding-bottom: 6px
    font-size: 14px
    letter-spacing: 1px
    text-transform: uppercase
    color: rgba(#fff, 0.6)
    text-align: right
    b
      display: block
      font-family: $titulo
      font-size: 22px
      font-weight: 400
      color: #fff

.numeros
  display: grid
  gap: 8px
  margin: 0
  padding: 0
  list-style: none
  li
    display: flex
    align-items: center
    gap: 12px
    padding: 9px 14px
    background: rgba(#fff, 0.05)
    border-radius: 10px
  p
    display: flex
    justify-content: space-between
    align-items: baseline
    width: 100%
    font-size: 16px
    font-weight: 600
    letter-spacing: 1px
    text-transform: uppercase
    b
      font-family: $titulo
      font-size: 22px
      font-weight: 400
      letter-spacing: 0.5px
      small
        font-size: 15px
        opacity: 0.55
  .mortes p b
    color: $rosa

.vidas
  display: flex
  gap: 2px
  i
    font-style: normal
    font-size: 22px
    line-height: 1
    color: $rosa
    text-shadow: 1px 1px 0 $noite
    &.vazio
      color: rgba(#fff, 0.18)

.barra-info
  flex: 1
  display: grid
  gap: 6px

.barra
  height: 7px
  background: rgba(#fff, 0.1)
  border-radius: 4px
  overflow: hidden
  i
    display: block
    height: 100%
    background: linear-gradient(90deg, $azul, $lima)
    border-radius: inherit
    transition: width 0.6s cubic-bezier(0.2, 1, 0.3, 1)

.icone
  flex: none
  width: 22px
  height: 22px
  &.moeda
    border-radius: 50%
    background: radial-gradient(circle at 40% 35%, #fff1a8, #ffc93c 55%, #c98a10)
    box-shadow: 0 0 10px rgba(#ffc93c, 0.5)
  &.caixa
    border-radius: 3px
    background: #a8703c
    border: 3px solid #5a3416
  &.caveira
    display: grid
    place-items: center
    color: $rosa
    font-size: 18px

.pedra
  flex: none
  width: 30px
  height: 40px
  clip-path: polygon(50% 0, 100% 40%, 50% 100%, 0 40%)
  background: linear-gradient(160deg, #e8fdff, $azul 60%, #1d6f9a)
  &.mini
    width: 16px
    height: 22px

.diamante
  display: flex
  align-items: center
  gap: 14px
  padding: 12px 14px
  border: 2px dashed rgba(#fff, 0.2)
  border-radius: 12px
  font-size: 16px
  .pedra
    filter: grayscale(1) brightness(0.6)
  b
    color: $azul
  &.ganhou
    border: 2px solid $azul
    box-shadow: 0 0 20px rgba($azul, 0.35)
    .pedra
      filter: none
      animation: brilhar 1.2s ease-in-out infinite alternate

// hub
.progresso-geral
  display: flex
  align-items: baseline
  justify-content: space-between
  font-size: 18px
  font-weight: 700
  letter-spacing: 2px
  text-transform: uppercase
  b
    font-family: $titulo
    font-size: 48px
    font-weight: 400
    color: $lima
    text-shadow: 3px 3px 0 $noite
  small
    font-family: $titulo
    font-size: 24px
    opacity: 0.55
  .diamantes
    display: flex
    align-items: center
    gap: 8px
    b
      color: $azul

.lojas
  display: grid
  grid-template-columns: repeat(3, 1fr)
  gap: 10px
  margin: 0
  padding: 0
  list-style: none
  li
    position: relative
    display: grid
    justify-items: center
    gap: 4px
    padding: 12px 8px 8px
    background: rgba(#fff, 0.04)
    border: 2px solid rgba(#fff, 0.08)
    border-radius: 12px
    transition: transform 0.15s
    &:hover
      transform: rotate(-1.5deg) scale(1.03)
    &.concluida
      border-color: var(--cor-loja)
      box-shadow: inset 0 0 18px color-mix(in srgb, var(--cor-loja) 25%, transparent)
    &.trancada
      opacity: 0.4
      img
        filter: grayscale(1)
  img
    width: 100%
    height: 46px
    object-fit: contain
  .num
    position: absolute
    top: 4px
    left: 8px
    font-family: $titulo
    font-size: 15px
    opacity: 0.5
  .selo
    position: absolute
    top: 6px
    right: 8px
  small
    font-size: 14px
    font-weight: 600
    letter-spacing: 1px
    text-transform: uppercase
    color: rgba(#fff, 0.7)
    font-variant-numeric: tabular-nums

// controles
.controles dl
  display: grid
  gap: 4px
  margin: 0
  div
    display: grid
    grid-template-columns: 130px 1fr
    align-items: center
    gap: 12px
    padding: 6px 10px
    border-radius: 8px
    &:nth-child(odd)
      background: rgba(#fff, 0.04)
  dt
    display: flex
    flex-wrap: wrap
    gap: 4px
  dd
    margin: 0
    font-size: 16px
    color: rgba(#fff, 0.85)

kbd
  display: inline-block
  min-width: 24px
  padding: 1px 7px
  border: 1px solid rgba(#fff, 0.25)
  border-bottom-width: 3px
  border-radius: 6px
  background: rgba(#fff, 0.06)
  font-family: $ui
  font-size: 13px
  font-weight: 700
  letter-spacing: 0.5px
  text-align: center
  text-transform: uppercase
  color: #fff

// créditos
.creditos
  display: grid
  gap: 14px
  p
    margin: 0
    font-size: 17px
    line-height: 1.35
    color: rgba(#fff, 0.85)
    b
      color: $lima
  dl
    display: grid
    gap: 4px
    margin: 0
    div
      display: flex
      justify-content: space-between
      padding: 8px 12px
      background: rgba(#fff, 0.04)
      border-radius: 8px
    dt
      font-weight: 700
      letter-spacing: 1px
      text-transform: uppercase
      color: $azul
    dd
      margin: 0
  .obrigado
    font-size: 15px
    color: rgba(#fff, 0.6)

.autor
  display: flex
  align-items: center
  gap: 16px
  padding: 14px 16px
  border: 2px solid $rosa
  border-radius: 14px
  background: linear-gradient(110deg, rgba($rosa, 0.18), transparent 70%)
  color: #fff
  text-decoration: none
  box-shadow: 5px 5px 0 $azul
  transform: rotate(-1deg)
  transition: transform 0.15s, box-shadow 0.15s
  img
    width: 58px
    height: 58px
    border-radius: 14px
  small
    display: block
    font-size: 14px
    font-weight: 700
    letter-spacing: 2px
    text-transform: uppercase
    color: $azul
  strong
    font-family: $titulo
    font-size: 36px
    font-weight: 400
    line-height: 1
    letter-spacing: 1px
  &:hover, &:focus-visible
    outline: none
    transform: rotate(0) translateY(-2px)
    box-shadow: 7px 7px 0 $lima

// ações
.acoes, .sim-nao
  display: grid
  gap: 8px

.acoes
  flex: none

.botao
  position: relative
  display: flex
  align-items: center
  justify-content: space-between
  gap: 10px
  width: 100%
  padding: 9px 16px
  border: 2px solid rgba(#fff, 0.16)
  border-radius: 12px 8px 12px 8px
  background: rgba(#fff, 0.03)
  color: #fff
  font-family: $ui
  font-size: 19px
  font-weight: 700
  letter-spacing: 1.5px
  text-transform: uppercase
  text-align: left
  cursor: pointer
  overflow: hidden
  transition: transform 0.15s ease, border-color 0.15s, background 0.15s, box-shadow 0.15s
  span
    position: relative
  kbd
    position: relative
  // "tinta" de spray entrando da esquerda no foco/hover
  &::before
    content: ''
    position: absolute
    inset: 0
    background: radial-gradient(circle at 15% 50%, $rosa 0 40%, transparent 41%), radial-gradient(circle at 50% 40%, $rosa 0 44%, transparent 45%), radial-gradient(circle at 85% 60%, $rosa 0 40%, transparent 41%), $rosa
    clip-path: circle(0% at 0% 50%)
    transition: clip-path 0.35s cubic-bezier(0.3, 0.9, 0.3, 1)
  &:focus
    outline: none
  &:hover, &:focus
    border-color: $rosa
    transform: translateX(6px) rotate(-0.6deg)
    box-shadow: 4px 4px 0 $azul
    &::before
      clip-path: circle(150% at 0% 50%)
  &.principal
    padding: 8px 16px
    border-color: $lima
    background: $lima
    color: $noite
    box-shadow: 5px 5px 0 $rosa
    font-family: $titulo
    font-size: 26px
    font-weight: 400
    letter-spacing: 2px
    kbd
      color: $noite
      border-color: rgba($noite, 0.35)
      background: rgba($noite, 0.12)
    &:hover, &:focus
      color: #fff
      box-shadow: 7px 7px 0 $azul
      kbd
        color: #fff
        border-color: rgba(#fff, 0.5)
  &.perigo
    border-color: $rosa
    background: $rosa
    font-family: $titulo
    font-weight: 400
    font-size: 22px
    // já é rosa: no hover a tinta entra escura, pro texto continuar lendo
    &::before
      background: #b0105c
    &:hover, &:focus
      border-color: #fff

.confirmar
  flex: none
  padding: 16px
  border: 2px solid $rosa
  border-radius: 14px
  background: rgba($rosa, 0.08)
  animation: tremidinha 0.3s ease-out
  p
    font-family: $titulo
    font-size: 26px
    letter-spacing: 0.5px
    text-transform: uppercase
  small
    display: block
    margin: 4px 0 14px
    font-size: 15px
    color: rgba(#fff, 0.7)
  .sim-nao
    grid-template-columns: 1fr 1fr
    // Cancelar acende em azul, pra não confundir com o Recomeçar (rosa)
    .botao:not(.perigo)
      &::before
        background: $azul
      &:hover, &:focus
        border-color: $azul
        color: $noite
        box-shadow: 4px 4px 0 $rosa

// --- Celular / tela em pé: empilha (logo em cima, menu embaixo)
@media (max-width: 760px)
  .cartao
    grid-template-columns: 1fr
    grid-template-rows: auto minmax(0, 1fr)
    height: calc(100dvh - 32px)
    transform: none
    box-shadow: 8px 8px 0 $azul
  .parede
    padding: 50px 20px 18px
    border-right: 0
    border-bottom: 3px dashed rgba(#fff, 0.12)
  .logo-local
    max-height: 110px
  .adesivo
    width: 56px
  .painel
    padding: 16px 16px 18px
  .abas button
    padding: 6px 9px
    font-size: 14px
  .lojas
    grid-template-columns: repeat(2, 1fr)
  .controles dl div
    grid-template-columns: 110px 1fr

@media (prefers-reduced-motion: reduce)
  .fita, .logo-local, .pingo, .confirmar, .diamante.ganhou .pedra
    animation: none
  .botao
    transition: none

@keyframes fita-entrar
  from
    opacity: 0
    transform: translateX(-60px) rotate(-14deg)

@keyframes logo-entrar
  from
    opacity: 0
    transform: scale(0.6) rotate(-6deg)

@keyframes escorrer
  from
    height: 0

@keyframes brilhar
  from
    transform: scale(1)
  to
    transform: scale(1.12)

@keyframes tremidinha
  0%
    transform: translateX(0)
  30%
    transform: translateX(-5px)
  60%
    transform: translateX(4px)
  100%
    transform: translateX(0)
</style>
