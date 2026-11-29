// Teclado + mouse (pointer lock). Só guarda estado; quem lê é o loop do jogo.
export class Controles {
  constructor(elemento) {
    this.elemento = elemento
    this.teclas = new Set()
    this.pressionadasNoQuadro = new Set()
    this.mouseDx = 0
    this.mouseDy = 0
    this.roda = 0
    this.travado = false
    this.podeTravar = true // no menu fica desligado: clicar fora do botão não esconde a seta
    // Celular: o joystick manda um eixo analógico e os botões viram "teclas virtuais"
    this.analogico = null // { x, y } enquanto o dedo está no joystick
    this.virtuais = new Set()
    this.usandoToque = false // último controle usado foi o toque (liga a câmera automática)
    this.ultimoArrasto = 0 // quando o dedo mexeu a câmera por último (ms)

    this._keydown = (e) => {
      this.usandoToque = false
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
      if (!this.teclas.has(e.code)) this.pressionadasNoQuadro.add(e.code)
      this.teclas.add(e.code)
    }
    this._keyup = (e) => this.teclas.delete(e.code)
    this._blur = () => this.limpar()
    this._click = () => {
      if (!this.travado && this.podeTravar) this.elemento.requestPointerLock?.()
    }
    this._mousedown = (e) => {
      if (this.travado && e.button === 0) this.pressionadasNoQuadro.add('Mouse0')
    }
    this._lockChange = () => {
      this.travado = document.pointerLockElement === this.elemento
    }
    this._mousemove = (e) => {
      if (!this.travado) return
      this.mouseDx += e.movementX
      this.mouseDy += e.movementY
    }
    this._wheel = (e) => {
      e.preventDefault()
      this.roda += Math.sign(e.deltaY)
    }

    window.addEventListener('keydown', this._keydown)
    window.addEventListener('keyup', this._keyup)
    window.addEventListener('blur', this._blur)
    elemento.addEventListener('click', this._click)
    elemento.addEventListener('mousedown', this._mousedown)
    document.addEventListener('pointerlockchange', this._lockChange)
    document.addEventListener('mousemove', this._mousemove)
    elemento.addEventListener('wheel', this._wheel, { passive: false })
  }

  segurando(...codigos) {
    return codigos.some((c) => this.teclas.has(c) || this.virtuais.has(c))
  }

  apertou(...codigos) {
    return codigos.some((c) => this.pressionadasNoQuadro.has(c))
  }

  // Eixos de movimento: x = direita, y = frente
  eixos() {
    if (this.analogico) return this.analogico
    let x = 0
    let y = 0
    if (this.segurando('KeyW', 'ArrowUp')) y += 1
    if (this.segurando('KeyS', 'ArrowDown')) y -= 1
    if (this.segurando('KeyD', 'ArrowRight')) x += 1
    if (this.segurando('KeyA', 'ArrowLeft')) x -= 1
    const tamanho = Math.hypot(x, y)
    return tamanho > 1 ? { x: x / tamanho, y: y / tamanho } : { x, y }
  }

  consumirMouse() {
    const d = { x: this.mouseDx, y: this.mouseDy, roda: this.roda }
    this.mouseDx = 0
    this.mouseDy = 0
    this.roda = 0
    return d
  }

  // --- Toque (components/pages/jogo/ControlesToque.vue)
  pressionar(codigo) {
    this.usandoToque = true
    if (!this.virtuais.has(codigo)) this.pressionadasNoQuadro.add(codigo)
    this.virtuais.add(codigo)
  }

  soltar(codigo) {
    this.virtuais.delete(codigo)
  }

  // Joystick: x = direita, y = frente, tamanho até 1 (= andar). Correr só puxando além do anel
  mover(x, y, correr = false) {
    if (x || y) this.usandoToque = true
    this.analogico = x || y ? { x, y } : null
    if (correr) this.virtuais.add('ShiftLeft')
    else this.virtuais.delete('ShiftLeft')
  }

  // Arrastar o dedo na tela gira a câmera (vale como movimento do mouse)
  arrastar(dx, dy) {
    this.usandoToque = true
    this.ultimoArrasto = performance.now()
    this.mouseDx += dx
    this.mouseDy += dy
  }

  limpar() {
    this.teclas.clear()
    this.virtuais.clear()
    this.analogico = null
  }

  fimDoPasso() {
    this.pressionadasNoQuadro.clear()
  }

  destruir() {
    window.removeEventListener('keydown', this._keydown)
    window.removeEventListener('keyup', this._keyup)
    window.removeEventListener('blur', this._blur)
    this.elemento.removeEventListener('click', this._click)
    this.elemento.removeEventListener('mousedown', this._mousedown)
    document.removeEventListener('pointerlockchange', this._lockChange)
    document.removeEventListener('mousemove', this._mousemove)
    this.elemento.removeEventListener('wheel', this._wheel)
    if (document.pointerLockElement === this.elemento) document.exitPointerLock?.()
  }
}
