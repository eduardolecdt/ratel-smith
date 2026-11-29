// Player das trilhas: loops por momento, troca sempre na virada do compasso.
// - Mesmo lugar, outro momento (calma → agitada…): o novo loop entra no próximo compasso,
//   com um scratch de vinil por cima quando a música "sobe" (ponte, como os compositores fazem).
// - Outro lugar (hub → fase): crossfade de ~1 s.
// - Stinger (fim de fase, rebobinar): toca por cima e abaixa a música enquanto dura.
// Os arquivos têm o loop "periódico" (ver ferramentas/musica/recortar.py): loopStart/loopEnd
// apontam pro loop e o resto é margem, então a volta não estala.

import { PASTA_MUSICA, TRILHA, MOMENTOS } from './sons/trilhas'
import { asset } from './assets'

const FADE_LUGAR = 1.1
const FADE_COMPASSO = 0.12

export class Musica {
  constructor(ctx, destino) {
    this.ctx = ctx
    this.destino = destino // stingers vão direto pra cá (não são abaixados)
    this.abaixar = ctx.createGain() // abaixa as trilhas durante stingers
    this.abaixar.connect(destino)
    this.cache = new Map()
    this.atual = null
    this.versao = 0
    this.ultimoScratch = 0
  }

  carregar(url) {
    if (!this.cache.has(url)) {
      const p = fetch(asset(url))
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then((dados) => this.ctx.decodeAudioData(dados))
        .catch((e) => {
          this.cache.delete(url)
          console.warn('[musica] não carregou', url, e)
          return null
        })
      this.cache.set(url, p)
    }
    return this.cache.get(url)
  }

  // Baixa os momentos de uma trilha (pra troca não esperar download)
  preCarregar(id) {
    const t = TRILHA[id]
    if (!t) return Promise.resolve()
    return Promise.all(Object.values(t.loops).map((l) => this.carregar(PASTA_MUSICA + l.arquivo)))
  }

  // Toca a trilha `id` no `momento` (null = primeiro momento dela)
  async tocar(id, momento = null) {
    const t = TRILHA[id]
    if (!t) return this.parar()
    momento ??= Object.keys(t.loops)[0]
    const loop = t.loops[momento]
    if (!loop) return
    if (this.atual?.id === id && this.atual.momento === momento) return
    this.alvo = { id, momento }
    const versao = ++this.versao
    const buffer = await this.carregar(PASTA_MUSICA + loop.arquivo)
    if (!buffer || versao !== this.versao) return
    this.preCarregar(id)

    const agora = this.ctx.currentTime
    const antes = this.atual
    if (antes && antes.id === id) {
      // mesmo lugar: entra no próximo compasso
      const quando = this.proximoCompasso(antes)
      const subiu = MOMENTOS.indexOf(momento) > MOMENTOS.indexOf(antes.momento)
      if (subiu) this.scratch(quando)
      this.atual = this.novaVoz(id, momento, buffer, quando, 0.06)
      this.soltar(antes, quando, FADE_COMPASSO)
    } else {
      this.atual = this.novaVoz(id, momento, buffer, agora + 0.05, antes ? FADE_LUGAR : 0.6)
      if (antes) this.soltar(antes, agora, FADE_LUGAR)
    }
  }

  parar(fade = 1) {
    this.versao++
    this.alvo = null
    if (this.atual) this.soltar(this.atual, this.ctx.currentTime, fade)
    this.atual = null
  }

  // Pula pra perto do fim do loop pra ouvir a volta (tela /musica)
  async ouvirEmenda(id, momento, antes = 4) {
    const t = TRILHA[id]
    momento ??= Object.keys(t.loops)[0]
    const buffer = await this.carregar(PASTA_MUSICA + t.loops[momento].arquivo)
    if (!buffer) return
    this.versao++
    if (this.atual) this.soltar(this.atual, this.ctx.currentTime, 0.1)
    this.atual = this.novaVoz(id, momento, buffer, this.ctx.currentTime + 0.05, 0.05, t.loops[momento].duracao - antes)
  }

  novaVoz(id, momento, buffer, quando, fadeIn, deslocamento = 0) {
    const t = TRILHA[id]
    const loop = t.loops[momento]
    const cfg = t.momentos[momento] ?? {}
    const fonte = this.ctx.createBufferSource()
    fonte.buffer = buffer
    fonte.loop = true
    fonte.loopStart = loop.inicio
    fonte.loopEnd = loop.inicio + loop.duracao
    const filtro = this.ctx.createBiquadFilter()
    filtro.type = 'lowpass'
    filtro.frequency.value = cfg.filtro ?? 20000
    filtro.Q.value = 0.5
    const ganho = this.ctx.createGain()
    ganho.gain.setValueAtTime(0, quando)
    ganho.gain.linearRampToValueAtTime(cfg.volume ?? 0.5, quando + fadeIn)
    fonte.connect(filtro).connect(ganho).connect(this.abaixar)
    fonte.start(quando, loop.inicio + deslocamento)
    return { id, momento, fonte, filtro, ganho, t0: quando - deslocamento, duracao: loop.duracao, compasso: 240 / t.bpm, compassos: loop.compassos }
  }

  soltar(voz, quando, fade) {
    const g = voz.ganho.gain
    g.cancelScheduledValues(quando)
    g.setValueAtTime(g.value, Math.max(quando, this.ctx.currentTime))
    g.linearRampToValueAtTime(0, quando + fade)
    voz.fonte.stop(quando + fade + 0.05)
  }

  proximoCompasso(voz, folga = 0.1) {
    const passou = this.ctx.currentTime + folga - voz.t0
    return voz.t0 + Math.ceil(passou / voz.compasso) * voz.compasso
  }

  // Onde está a música agora (pra tela /musica): compasso atual dentro do loop
  posicao() {
    const v = this.atual
    if (!v) return null
    const decorrido = Math.max(0, this.ctx.currentTime - v.t0) % v.duracao
    return { id: v.id, momento: v.momento, compasso: Math.floor(decorrido / v.compasso) + 1, compassos: v.compassos, progresso: decorrido / v.duracao }
  }

  // Aplica volume/filtro do catálogo na voz que está tocando (ajuste ao vivo)
  reaplicar() {
    const v = this.atual
    if (!v) return
    const cfg = TRILHA[v.id].momentos[v.momento] ?? {}
    const t = this.ctx.currentTime
    v.ganho.gain.setTargetAtTime(cfg.volume ?? 0.5, t, 0.05)
    v.filtro.frequency.setTargetAtTime(cfg.filtro ?? 20000, t, 0.05)
  }

  async scratch(quando) {
    if (quando - this.ultimoScratch < 2) return
    this.ultimoScratch = quando
    const nome = Math.random() < 0.5 ? 'transicao-1' : 'transicao-2'
    const buffer = await this.carregar(`${PASTA_MUSICA}stingers/${nome}.mp3`)
    if (!buffer) return
    this.tocarBuffer(buffer, Math.max(this.ctx.currentTime, quando - 0.35), 0.55)
  }

  // Stinger por cima da música, abaixando ela enquanto toca
  async stinger(nome, { volume = 0.8, abaixar = 0.3 } = {}) {
    const buffer = await this.carregar(`${PASTA_MUSICA}stingers/${nome}.mp3`)
    if (!buffer) return
    const t = this.ctx.currentTime
    this.tocarBuffer(buffer, t, volume)
    if (abaixar < 1) {
      const g = this.abaixar.gain
      g.cancelScheduledValues(t)
      g.setValueAtTime(g.value, t)
      g.linearRampToValueAtTime(abaixar, t + 0.08)
      g.setValueAtTime(abaixar, t + buffer.duration - 0.4)
      g.linearRampToValueAtTime(1, t + buffer.duration + 0.4)
    }
  }

  tocarBuffer(buffer, quando, volume) {
    const fonte = this.ctx.createBufferSource()
    fonte.buffer = buffer
    const ganho = this.ctx.createGain()
    ganho.gain.value = volume
    fonte.connect(ganho).connect(this.destino)
    fonte.start(quando)
    return fonte
  }

  destruir() {
    this.parar(0.05)
    this.cache.clear()
  }
}
