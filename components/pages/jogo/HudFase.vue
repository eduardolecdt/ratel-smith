<template>
  <div class="hud-fase" :style="{ '--cor': loja?.cor || '#f72585' }">
    <!-- Esquerda: corações e cronômetro -->
    <div class="lado esquerdo">
      <div class="coracoes" :class="{ ultimo: vidas === 1 }" :aria-label="`${vidas} de ${totalVidas} vidas`">
        <svg
          v-for="i in totalVidas"
          :key="i"
          class="coracao"
          :class="{ vazio: i > vidas, quebrando: i === quebrou }"
          viewBox="0 0 32 30"
          aria-hidden="true"
        >
          <path class="sombra" d="M16 28.5 3.6 16.4A8 8 0 0 1 15 5.3l1 1 1-1a8 8 0 0 1 11.4 11.1z" transform="translate(2 2)" />
          <path class="corpo" d="M16 28.5 3.6 16.4A8 8 0 0 1 15 5.3l1 1 1-1a8 8 0 0 1 11.4 11.1z" />
          <path class="brilho" d="M7.5 9.5a4 4 0 0 1 4-2.2" />
          <path class="racha" d="M16 6.5 13.5 12l4 3-3 4.5 1.5 4" />
        </svg>
      </div>
      <div class="placa tempo">
        <img v-if="loja" class="mini-logo" :src="loja.logo" :alt="loja.nome" />
        <span class="relogio">{{ relogio }}</span>
      </div>
    </div>

    <!-- Direita: coleta e diamante -->
    <div class="lado direito">
      <div class="placa contador" :class="{ cheio: moedas >= totalMoedas && totalMoedas > 0, pulou: pulo.moedas }" @animationend="pulo.moedas = false">
        <span class="icone moeda" />
        <b>{{ moedas }}</b><small>/{{ totalMoedas }}</small>
      </div>
      <div class="placa contador" :class="{ cheio: caixas >= totalCaixas && totalCaixas > 0, pulou: pulo.caixas }" @animationend="pulo.caixas = false">
        <span class="icone caixa" />
        <b>{{ caixas }}</b><small>/{{ totalCaixas }}</small>
      </div>
      <div class="diamante" :class="{ aceso: diamante, conquistado: recordeDiamante && !diamante }" :title="diamante ? 'Tudo coletado!' : 'Pegue tudo pra ganhar o diamante'">
        <span class="pedra" />
      </div>
    </div>

    <!-- Tomou dano: borda vermelha rápida -->
    <div v-if="dano" :key="dano" class="dano" aria-hidden="true" />
  </div>
</template>

<script setup>
// HUD de dentro da fase: corações (3 por fase), cronômetro, moedas, caixas e diamante.
const props = defineProps({
  vidas: { type: Number, default: 3 },
  totalVidas: { type: Number, default: 3 },
  tempo: { type: Number, default: 0 },
  moedas: { type: Number, default: 0 },
  totalMoedas: { type: Number, default: 0 },
  caixas: { type: Number, default: 0 },
  totalCaixas: { type: Number, default: 0 },
  diamante: { type: Boolean, default: false },
  recordeDiamante: { type: Boolean, default: false },
  loja: { type: Object, default: null }
})

const quebrou = ref(0) // índice do coração que acabou de quebrar (animação)
const dano = ref(0)
const pulo = reactive({ moedas: false, caixas: false })

const relogio = computed(() => {
  const s = Math.floor(props.tempo)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
})

watch(
  () => props.vidas,
  (nova, antiga) => {
    if (nova >= antiga) return
    quebrou.value = antiga
    dano.value++
    setTimeout(() => (quebrou.value = 0), 700)
  }
)

// Pegou moeda/caixa: o contador dá um pulinho
watch(
  () => props.moedas,
  (nova, antiga) => nova > antiga && (pulo.moedas = true)
)
watch(
  () => props.caixas,
  (nova, antiga) => nova > antiga && (pulo.caixas = true)
)
</script>

<style lang="sass" scoped>
$lima: #b5e48c
$rosa: #f72585
$azul: #4cc9f0
$noite: #12131c
$titulo: 'Anton', 'Impact', sans-serif

.hud-fase
  position: absolute
  inset: 0
  z-index: 2
  pointer-events: none
  font-family: $titulo
  color: #fff

.lado
  position: absolute
  top: 18px
  display: flex
  align-items: center
  gap: 12px
  animation: descer 0.5s cubic-bezier(0.2, 1.3, 0.4, 1) both

.esquerdo
  left: 20px
  flex-direction: column
  align-items: flex-start
  gap: 8px

.direito
  right: 84px // o botão de som fica no canto

// --- Placas: adesivo escuro inclinado, com a cor da loja embaixo
.placa
  position: relative
  display: flex
  align-items: center
  gap: 10px
  padding: 6px 18px 6px 14px
  background: rgba($noite, 0.78)
  border: 2px solid rgba(#fff, 0.14)
  border-bottom: 3px solid var(--cor)
  border-radius: 10px 6px 12px 6px
  box-shadow: 4px 4px 0 rgba(#000, 0.35)
  backdrop-filter: blur(6px)
  transform: skewX(-6deg)
  > *
    transform: skewX(6deg)

.tempo
  padding: 4px 14px 4px 10px
  .mini-logo
    height: 24px
    max-width: 70px
    object-fit: contain
    filter: drop-shadow(0 0 6px color-mix(in srgb, var(--cor) 60%, transparent))
  .relogio
    font-size: 22px
    letter-spacing: 1px
    font-variant-numeric: tabular-nums
    color: $lima

.contador
  b
    font-size: 30px
    font-weight: 400
    line-height: 1
    letter-spacing: 0.5px
    font-variant-numeric: tabular-nums
    text-shadow: 2px 2px 0 $noite
  small
    margin-left: -6px
    font-size: 17px
    opacity: 0.55
  &.cheio
    border-color: rgba($lima, 0.6)
    b
      color: $lima
  &.pulou
    animation: pulinho 0.35s cubic-bezier(0.3, 1.6, 0.5, 1)
    .icone
      animation: girar-icone 0.35s ease-out

// --- Ícones
.icone
  flex: none
  width: 28px
  height: 28px
  &.moeda
    border-radius: 50%
    background: radial-gradient(circle at 38% 32%, #fff6c4 0 12%, transparent 13%), radial-gradient(circle at 50% 50%, #ffd54a 0 52%, #e0a218 53% 64%, #ffd54a 65%)
    border: 2px solid #8a5a06
    box-shadow: 0 0 12px rgba(#ffc93c, 0.55)
  &.caixa
    border-radius: 4px
    background: linear-gradient(45deg, transparent 44%, #5a3416 44% 56%, transparent 56%), linear-gradient(-45deg, transparent 44%, #5a3416 44% 56%, transparent 56%), #b07a42
    border: 3px solid #5a3416
    box-shadow: inset 0 0 0 2px #c99158

// --- Diamante: apagado → aceso quando pegou tudo
.diamante
  display: grid
  place-items: center
  width: 46px
  height: 46px
  background: rgba($noite, 0.78)
  border: 2px dashed rgba(#fff, 0.25)
  border-radius: 50%
  backdrop-filter: blur(6px)
  .pedra
    width: 22px
    height: 30px
    clip-path: polygon(50% 0, 100% 38%, 50% 100%, 0 38%)
    background: linear-gradient(160deg, #e8fdff, $azul 60%, #1d6f9a)
    filter: grayscale(1) brightness(0.45)
    transition: filter 0.4s
  &.conquistado .pedra // já ganhou antes, nesta corrida ainda não
    filter: grayscale(0.6) brightness(0.7)
  &.aceso
    border: 2px solid $azul
    box-shadow: 0 0 22px rgba($azul, 0.6)
    animation: acender 0.6s cubic-bezier(0.2, 1.6, 0.4, 1)
    .pedra
      filter: none
      animation: brilhar 1.2s ease-in-out infinite alternate

// --- Corações
.coracoes
  display: flex
  gap: 4px

.coracao
  width: 40px
  height: 38px
  overflow: visible
  .sombra
    fill: rgba(#000, 0.45)
  .corpo
    fill: $rosa
    stroke: $noite
    stroke-width: 2.4
    stroke-linejoin: round
    transition: fill 0.3s
  .brilho
    fill: none
    stroke: rgba(#fff, 0.85)
    stroke-width: 2.2
    stroke-linecap: round
  .racha
    fill: none
    stroke: $noite
    stroke-width: 1.8
    stroke-linejoin: round
    opacity: 0
  &.vazio
    .corpo
      fill: rgba($noite, 0.7)
      stroke: rgba(#fff, 0.35)
    .brilho
      opacity: 0
    .racha
      opacity: 1
      stroke: rgba(#fff, 0.3)
  &.quebrando
    animation: quebrar 0.6s ease-out

// último coração: batendo
.coracoes.ultimo .coracao:not(.vazio)
  animation: batida 0.9s ease-in-out infinite

// --- Dano: vinheta vermelha
.dano
  position: absolute
  inset: 0
  box-shadow: inset 0 0 120px 30px rgba(#ff2030, 0.55)
  animation: piscar-dano 0.55s ease-out forwards

@media (max-width: 760px)
  .lado
    top: 12px
  .esquerdo
    left: 12px
  .direito
    right: 72px
    gap: 6px
  .coracao
    width: 30px
    height: 28px
  .contador
    padding: 4px 12px 4px 10px
    b
      font-size: 22px
    small
      font-size: 13px
  .icone
    width: 20px
    height: 20px
  .diamante
    width: 36px
    height: 36px
    .pedra
      width: 16px
      height: 22px
  .tempo .mini-logo
    display: none

@media (prefers-reduced-motion: reduce)
  .lado, .contador.pulou, .coracao, .diamante.aceso, .diamante .pedra
    animation: none !important

@keyframes descer
  from
    opacity: 0
    transform: translateY(-30px)

@keyframes pulinho
  0%
    transform: skewX(-6deg) scale(1)
  40%
    transform: skewX(-6deg) scale(1.18) rotate(-3deg)
  100%
    transform: skewX(-6deg) scale(1)

@keyframes girar-icone
  from
    transform: skewX(6deg) rotateY(0)
  to
    transform: skewX(6deg) rotateY(360deg)

@keyframes acender
  0%
    transform: scale(0.6)
  60%
    transform: scale(1.25)
  100%
    transform: scale(1)

@keyframes brilhar
  from
    transform: scale(1)
  to
    transform: scale(1.15)

@keyframes quebrar
  0%
    transform: scale(1.3) rotate(0)
  20%
    transform: scale(1.3) rotate(-12deg)
  40%
    transform: scale(1.1) rotate(10deg)
  60%
    transform: scale(1) rotate(-6deg)
  100%
    transform: scale(1) rotate(0)

@keyframes batida
  0%, 100%
    transform: scale(1)
  15%
    transform: scale(1.18)
  30%
    transform: scale(1)
  45%
    transform: scale(1.12)

@keyframes piscar-dano
  from
    opacity: 1
  to
    opacity: 0
</style>
