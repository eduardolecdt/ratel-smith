<template>
  <div
    ref="area"
    class="controles-toque"
    @pointerdown="aoTocar"
    @pointermove="aoMover"
    @pointerup="aoSoltar"
    @pointercancel="aoSoltar"
    @lostpointercapture="aoSoltar"
    @contextmenu.prevent
  >
    <!-- Joystick: aparece onde o dedo encostou (metade esquerda de baixo) -->
    <div class="joystick" :class="{ ativo: joystick.id !== null, correndo }" :style="{ left: joystick.cx + 'px', top: joystick.cy + 'px' }">
      <span class="anel-correr" />
      <span class="anel" />
      <span class="bolinha" :style="{ transform: `translate(${joystick.dx}px, ${joystick.dy}px)` }" />
    </div>

    <!-- Ações: canto direito de baixo, no alcance do polegar -->
    <div class="acoes">
      <button class="acao girar" data-tecla="KeyE" aria-label="Girar">
        <!-- giro de 360° -->
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.6-5.7" /><path d="M17.6 2.5l-.7 3.8 3.8.7" /></svg>
      </button>
      <button class="acao pular" data-tecla="Space" aria-label="Pular">
        <!-- duas setas pra cima: pulo (e pulo duplo) -->
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l6-6 6 6" /><path d="M6 19l6-6 6 6" /></svg>
      </button>
    </div>

    <button class="pausar" aria-label="Pausar" @pointerdown.stop @click="emit('pausar')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
    </button>

    <p v-if="mostrarDica" class="dica-camera">A câmera segue sozinha · arraste pra olhar em volta</p>
  </div>
</template>

<script setup>
// Controles de celular (jogo na vertical): joystick à esquerda, Pular/Girar à direita e
// arrastar o resto da tela gira a câmera. Tudo vira entrada do game/Controles.js, então a
// física e as fases não sabem se o jogador está no teclado ou no toque.
const props = defineProps({
  controles: { type: Object, required: true }
})
const emit = defineEmits(['pausar'])

const RAIO = 56 // bolinha na borda do anel = andar no máximo
const RAIO_CORRER = 80 // puxando além do anel (até o tracejado) = correr
const SENS_CAMERA = 1.8 // 1px de dedo = 1.8px de mouse

const area = ref(null)
const joystick = reactive({ id: null, cx: 0, cy: 0, dx: 0, dy: 0 })
const correndo = ref(false)
const mostrarDica = ref(true)
const dedos = new Map() // pointerId → { tipo: 'botao' | 'camera', tecla, x, y }

function posicaoPadrao() {
  const r = area.value?.getBoundingClientRect()
  if (!r) return
  joystick.cx = 96
  joystick.cy = r.height - 130
}

function noJoystick(x, y) {
  const r = area.value.getBoundingClientRect()
  return x < r.width * 0.5 && y > r.height * 0.45
}

function aoTocar(e) {
  e.preventDefault()
  const r = area.value.getBoundingClientRect()
  const x = e.clientX - r.left
  const y = e.clientY - r.top
  try {
    area.value.setPointerCapture(e.pointerId) // o dedo pode sair do botão sem "perder" o toque
  } catch {
    // ponteiro já solto (ou sintético): segue sem captura
  }

  const botao = e.target.closest('[data-tecla]')
  if (botao) {
    const tecla = botao.dataset.tecla
    dedos.set(e.pointerId, { tipo: 'botao', tecla, el: botao })
    botao.classList.add('apertado')
    props.controles.pressionar(tecla)
    navigator.vibrate?.(12)
    return
  }

  if (joystick.id === null && noJoystick(x, y)) {
    joystick.id = e.pointerId
    joystick.cx = Math.max(RAIO_CORRER + 8, x)
    joystick.cy = Math.min(r.height - RAIO_CORRER - 8, y)
    joystick.dx = joystick.dy = 0
    dedos.set(e.pointerId, { tipo: 'joystick' })
    return
  }

  dedos.set(e.pointerId, { tipo: 'camera', x: e.clientX, y: e.clientY })
}

function aoMover(e) {
  const dedo = dedos.get(e.pointerId)
  if (!dedo) return
  // mouse (teste no PC) que soltou fora da janela: não deixa o joystick grudado
  if (e.pointerType === 'mouse' && e.buttons === 0) return aoSoltar(e)
  if (dedo.tipo === 'joystick') {
    const r = area.value.getBoundingClientRect()
    let dx = e.clientX - r.left - joystick.cx
    let dy = e.clientY - r.top - joystick.cy
    const d = Math.hypot(dx, dy)
    // Empurrar até a borda é andar (no celular todo mundo empurra até o fim: correr ali
    // deixava o Ratel rápido demais). Correr é puxar pra fora do anel, até o tracejado.
    const limite = Math.min(d, RAIO_CORRER)
    if (d > 0) {
      dx = (dx / d) * limite
      dy = (dy / d) * limite
    }
    joystick.dx = dx
    joystick.dy = dy
    // zona morta pequena: o polegar nunca fica 100% parado
    const forca = Math.min(1, d / RAIO)
    const n = forca < 0.12 ? 0 : (forca - 0.12) / 0.88
    const ang = Math.atan2(dy, dx)
    correndo.value = d > RAIO + (RAIO_CORRER - RAIO) * 0.6
    props.controles.mover(n * Math.cos(ang), -n * Math.sin(ang), correndo.value)
  } else if (dedo.tipo === 'camera') {
    props.controles.arrastar((e.clientX - dedo.x) * SENS_CAMERA, (e.clientY - dedo.y) * SENS_CAMERA)
    dedo.x = e.clientX
    dedo.y = e.clientY
    mostrarDica.value = false
  }
}

function aoSoltar(e) {
  const dedo = dedos.get(e.pointerId)
  if (!dedo) return
  dedos.delete(e.pointerId)
  if (dedo.tipo === 'botao') {
    dedo.el.classList.remove('apertado')
    props.controles.soltar(dedo.tecla)
  } else if (dedo.tipo === 'joystick') {
    joystick.id = null
    joystick.dx = joystick.dy = 0
    correndo.value = false
    props.controles.mover(0, 0)
    posicaoPadrao()
  }
}

// Sumiu da tela (pausa, resultado, troca de fase): nada fica "grudado"
function soltarTudo() {
  for (const [, dedo] of dedos) if (dedo.tipo === 'botao') dedo.el.classList.remove('apertado')
  dedos.clear()
  joystick.id = null
  joystick.dx = joystick.dy = 0
  correndo.value = false
  props.controles.mover(0, 0)
  props.controles.virtuais.clear()
}

let timerDica = null
onMounted(() => {
  posicaoPadrao()
  window.addEventListener('resize', posicaoPadrao)
  window.addEventListener('blur', soltarTudo)
  timerDica = setTimeout(() => (mostrarDica.value = false), 6000)
})

onBeforeUnmount(() => {
  soltarTudo()
  clearTimeout(timerDica)
  window.removeEventListener('resize', posicaoPadrao)
  window.removeEventListener('blur', soltarTudo)
})
</script>

<style lang="sass" scoped>
$lima: #b5e48c
$rosa: #f72585
$azul: #4cc9f0
$noite: #12131c

.controles-toque
  position: absolute
  inset: 0
  z-index: 3
  touch-action: none
  -webkit-touch-callout: none
  -webkit-tap-highlight-color: transparent
  user-select: none

// --- Joystick
.joystick
  position: absolute
  width: 0
  height: 0
  pointer-events: none
  opacity: 0.45
  transition: opacity 0.15s
  .anel
    position: absolute
    left: -64px
    top: -64px
    width: 128px
    height: 128px
    border: 1.5px solid rgba(#fff, 0.32)
    border-radius: 50%
    background: rgba(#fff, 0.05)
  .anel-correr
    position: absolute
    left: -82px
    top: -82px
    width: 164px
    height: 164px
    border: 2px dashed rgba(#fff, 0.18)
    border-radius: 50%
    opacity: 0
    transition: opacity 0.15s, border-color 0.15s
  .bolinha
    position: absolute
    left: -28px
    top: -28px
    width: 56px
    height: 56px
    border: 1.5px solid rgba(#fff, 0.6)
    border-radius: 50%
    background: rgba(#fff, 0.28)
    backdrop-filter: blur(3px)
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35)
  &.ativo
    opacity: 1
    .anel-correr
      opacity: 1
  &.correndo
    .anel-correr
      border-color: $azul
    .anel
      border-color: $azul
      box-shadow: 0 0 22px rgba($azul, 0.5)
    .bolinha
      background: rgba($azul, 0.55)
      border-color: $azul
      box-shadow: 0 0 16px rgba($azul, 0.6)

// --- Botões de ação
.acoes
  position: absolute
  right: 0
  bottom: 0
  width: 210px
  height: 220px
  padding-bottom: env(safe-area-inset-bottom)

.acao
  position: absolute
  display: grid
  place-items: center
  border: 1.5px solid rgba(#fff, 0.32)
  border-radius: 50%
  background: rgba(#fff, 0.07)
  color: rgba(#fff, 0.9)
  backdrop-filter: blur(3px)
  touch-action: none
  cursor: pointer
  transition: transform 0.08s, background 0.08s, border-color 0.15s
  svg
    width: 50%
    height: 50%
    fill: none
    stroke: currentColor
    stroke-width: 2.2
    stroke-linecap: round
    stroke-linejoin: round
    pointer-events: none
    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.5))
  &.apertado
    transform: scale(0.92)
    background: rgba(#fff, 0.22)
    border-color: rgba(#fff, 0.6)

.pular
  right: 22px
  bottom: calc(30px + env(safe-area-inset-bottom))
  width: 84px
  height: 84px

.girar
  right: 118px
  bottom: calc(58px + env(safe-area-inset-bottom))
  width: 68px
  height: 68px

// --- Pausa (no lugar do botão de som, que vai pro menu de pausa)
.pausar
  position: absolute
  top: calc(12px + env(safe-area-inset-top))
  right: 12px
  display: grid
  place-items: center
  width: 46px
  height: 46px
  border: 2px solid rgba(#fff, 0.2)
  border-radius: 50%
  background: rgba($noite, 0.65)
  color: #fff
  backdrop-filter: blur(6px)
  svg
    width: 22px
    height: 22px
    fill: currentColor

.dica-camera
  position: absolute
  left: 50%
  top: 24%
  transform: translateX(-50%)
  padding: 6px 12px
  border-radius: 8px
  background: rgba($noite, 0.7)
  color: rgba(#fff, 0.85)
  font-family: 'Barlow Condensed', sans-serif
  font-size: 15px
  font-weight: 600
  letter-spacing: 1px
  white-space: nowrap
  pointer-events: none
  animation: sumir 0.6s ease-in 5.4s forwards

@keyframes sumir
  to
    opacity: 0
</style>
