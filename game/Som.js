// Som do jogo com Web Audio:
// - trilhas por lugar/momento (game/Musica.js, arquivos em public/musica/)
// - sons do personagem (game/SonsPersonagem.js, arquivos em public/sons/ratel/)
// - efeitos de cena sintetizados na hora (escotilha, queda, pouso, toque)
// O navegador só libera som depois de um clique ou tecla — por isso existe o ligar().

import { SonsPersonagem } from './SonsPersonagem'
import { Musica } from './Musica'
import { lerAjustes } from './ajustes'

const CHAVE_MUDO = 'ratel-som-mudo'

function lerMudo() {
  try {
    return localStorage.getItem(CHAVE_MUDO) === '1'
  } catch {
    return false
  }
}

function salvarMudo(valor) {
  try {
    localStorage.setItem(CHAVE_MUDO, valor ? '1' : '0')
  } catch {
    // sem storage: só não lembra
  }
}

export class Som {
  constructor() {
    this.ctx = null
    this.mudo = lerMudo()
    this.pedidoTrilha = null // trilha pedida antes do ligar()
    const a = lerAjustes()
    this.volumes = { musica: a.musica, efeitos: a.efeitos }
  }

  // Chamar dentro de um clique/tecla. Pode chamar várias vezes.
  ligar() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume()
      return
    }
    const Contexto = window.AudioContext || window.webkitAudioContext
    if (!Contexto) return
    const ctx = (this.ctx = new Contexto())

    this.mestre = ctx.createGain()
    this.mestre.gain.value = this.mudo ? 0 : 0.9
    const limitador = ctx.createDynamicsCompressor()
    limitador.threshold.value = -10
    limitador.ratio.value = 6
    this.mestre.connect(limitador).connect(ctx.destination)

    // Música passa por um filtro: fecha na queda do menu ("som abafado"), abre no pouso
    this.filtroMusica = ctx.createBiquadFilter()
    this.filtroMusica.type = 'lowpass'
    this.filtroMusica.frequency.value = 18000
    this.volumeMusica = ctx.createGain()
    this.volumeMusica.gain.value = this.volumes.musica
    this.filtroMusica.connect(this.volumeMusica).connect(this.mestre)

    this.efeitos = ctx.createGain()
    this.efeitos.gain.value = 0.8 * this.volumes.efeitos
    this.efeitos.connect(this.mestre)

    this.ruido = this.criarRuido(2)
    this.musica = new Musica(ctx, this.filtroMusica)
    this.personagem = new SonsPersonagem(ctx, this.efeitos)
    this.personagem.carregar()
    if (this.pedidoTrilha) this.trilha(...this.pedidoTrilha)
    this.musica.preCarregar('hub') // quem está no menu vai pro hub em seguida
  }

  // Trilha do lugar atual: trilha('hub'), trilha('arcade', 'agitada'), trilha(null) = silêncio
  trilha(id, momento = null) {
    this.pedidoTrilha = [id, momento]
    if (!this.musica) return
    if (id) this.musica.tocar(id, momento)
    else this.musica.parar()
  }

  // Deixa os loops de um lugar baixados antes de chegar lá (ex.: hub enquanto o menu toca)
  preCarregar(id) {
    this.musica?.preCarregar(id)
  }

  stinger(nome, opcoes) {
    if (this.ctx?.state === 'running') this.musica?.stinger(nome, opcoes)
  }

  // Sons do personagem: tocar('pulo'), tocar('passo', { correndo: true })…
  tocar(nome, dados) {
    if (this.ctx?.state === 'running') this.personagem?.tocar(nome, dados)
  }

  // Volumes do menu de ajustes (0–1). Antes do ligar() só guarda.
  volume(tipo, valor) {
    this.volumes[tipo] = valor
    if (!this.ctx) return
    const t = this.ctx.currentTime
    if (tipo === 'musica') this.volumeMusica.gain.setTargetAtTime(valor, t, 0.05)
    if (tipo === 'efeitos') this.efeitos.gain.setTargetAtTime(0.8 * valor, t, 0.05)
  }

  alternarMudo() {
    this.mudo = !this.mudo
    salvarMudo(this.mudo)
    if (this.ctx) this.mestre.gain.setTargetAtTime(this.mudo ? 0 : 0.9, this.ctx.currentTime, 0.05)
    return this.mudo
  }

  // --- Momentos do jogo

  // Escotilha de aço abrindo: destrava (clique metálico), range e bate no chão
  porta() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    // trava soltando
    const trava = this.tocarRuido(t, 0.06)
    const fTrava = this.ctx.createBiquadFilter()
    fTrava.type = 'bandpass'
    fTrava.frequency.value = 3200
    fTrava.Q.value = 4
    trava.connect(fTrava).connect(this.envelope(t, 0.5, 0.002, 0.06)).connect(this.efeitos)
    // rangido da dobradiça
    const rangido = this.ctx.createOscillator()
    rangido.type = 'sawtooth'
    rangido.frequency.setValueAtTime(180, t + 0.05)
    rangido.frequency.linearRampToValueAtTime(260, t + 0.35)
    const fRangido = this.ctx.createBiquadFilter()
    fRangido.type = 'bandpass'
    fRangido.frequency.value = 900
    fRangido.Q.value = 6
    rangido.connect(fRangido).connect(this.envelope(t + 0.05, 0.12, 0.05, 0.35)).connect(this.efeitos)
    rangido.start(t + 0.05)
    rangido.stop(t + 0.42)
    // batida da chapa no chão + metal vibrando
    const batida = t + 0.42
    const grave = this.ctx.createOscillator()
    grave.frequency.setValueAtTime(95, batida)
    grave.frequency.exponentialRampToValueAtTime(40, batida + 0.2)
    grave.connect(this.envelope(batida, 0.9, 0.003, 0.3)).connect(this.efeitos)
    grave.start(batida)
    grave.stop(batida + 0.32)
    for (const [f, v] of [[520, 0.12], [1310, 0.07], [2270, 0.04]]) {
      const sino = this.ctx.createOscillator()
      sino.type = 'triangle'
      sino.frequency.value = f
      sino.connect(this.envelope(batida, v, 0.002, 0.5)).connect(this.efeitos)
      sino.start(batida)
      sino.stop(batida + 0.55)
    }
    const chapa = this.tocarRuido(batida, 0.12)
    const fChapa = this.ctx.createBiquadFilter()
    fChapa.type = 'highpass'
    fChapa.frequency.value = 1500
    chapa.connect(fChapa).connect(this.envelope(batida, 0.35, 0.002, 0.12)).connect(this.efeitos)
  }

  // Clicou em Jogar: vento subindo e a música fica abafada
  queda() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.filtroMusica.frequency.cancelScheduledValues(t)
    this.filtroMusica.frequency.setValueAtTime(this.filtroMusica.frequency.value, t)
    this.filtroMusica.frequency.exponentialRampToValueAtTime(500, t + 0.9)

    const fonte = this.tocarRuido(t, 1.6)
    const filtro = this.ctx.createBiquadFilter()
    filtro.type = 'bandpass'
    filtro.Q.value = 1.2
    filtro.frequency.setValueAtTime(250, t)
    filtro.frequency.exponentialRampToValueAtTime(2600, t + 1.3)
    const ganho = this.envelope(t, 0.5, 0.9, 1.6)
    fonte.connect(filtro).connect(ganho).connect(this.efeitos)
  }

  // Tocou o chão vindo do menu: impacto grave e o filtro da música abre de novo
  pouso() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    osc.frequency.setValueAtTime(120, t)
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.35)
    osc.connect(this.envelope(t, 1, 0.005, 0.45)).connect(this.efeitos)
    osc.start(t)
    osc.stop(t + 0.5)

    const poeira = this.tocarRuido(t, 0.4)
    const filtro = this.ctx.createBiquadFilter()
    filtro.type = 'lowpass'
    filtro.frequency.value = 900
    poeira.connect(filtro).connect(this.envelope(t, 0.6, 0.005, 0.35)).connect(this.efeitos)

    this.filtroMusica.frequency.cancelScheduledValues(t)
    this.filtroMusica.frequency.setValueAtTime(this.filtroMusica.frequency.value, t)
    this.filtroMusica.frequency.exponentialRampToValueAtTime(18000, t + 1.2)
  }

  // Menu de pausa: a música fica abafada e mais baixa (como se viesse do outro lado da parede),
  // com um "tsss" curto de spray na abertura
  pausa(ligado) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const f = this.filtroMusica.frequency
    f.cancelScheduledValues(t)
    f.setValueAtTime(f.value, t)
    f.exponentialRampToValueAtTime(ligado ? 650 : 18000, t + (ligado ? 0.25 : 0.4))
    if (!ligado) return
    const spray = this.tocarRuido(t, 0.18)
    const filtro = this.ctx.createBiquadFilter()
    filtro.type = 'highpass'
    filtro.frequency.value = 4500
    spray.connect(filtro).connect(this.envelope(t, 0.18, 0.01, 0.18)).connect(this.efeitos)
  }

  // Passar o mouse no botão
  toque() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(1320, t)
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.06)
    osc.connect(this.envelope(t, 0.12, 0.002, 0.08)).connect(this.efeitos)
    osc.start(t)
    osc.stop(t + 0.1)
  }

  destruir() {
    this.musica?.destruir()
    this.ctx?.close()
    this.ctx = null
  }

  envelope(t, pico, ataque, duracao) {
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(pico, t + ataque)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duracao)
    return g
  }

  tocarRuido(t, duracao) {
    const fonte = this.ctx.createBufferSource()
    fonte.buffer = this.ruido
    fonte.start(t, Math.random() * 1.5)
    fonte.stop(t + duracao)
    return fonte
  }

  criarRuido(segundos) {
    const taxa = this.ctx.sampleRate
    const buffer = this.ctx.createBuffer(1, taxa * segundos, taxa)
    const dados = buffer.getChannelData(0)
    for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1
    return buffer
  }
}
