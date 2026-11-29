// Sons do Ratel: passos, pulos, giro, pouso e voz. O que existe, volumes e chances ficam em
// game/sons/catalogo.js (a tela /sons mostra tudo pra ouvir e ajustar).
// Cada som tem várias tomadas: sorteia uma diferente da última e varia um pouco tom e volume,
// pra repetição não cansar o ouvido.

import { PASTA_SONS, SONS, POR_ID } from './sons/catalogo'
import { asset } from './assets'

const INTERVALO_VOZ = 0.9 // segundos mínimos entre falas de ação (pulo/giro)

export class SonsPersonagem {
  constructor(ctx, destino) {
    this.ctx = ctx
    this.saida = ctx.createGain()
    this.saida.connect(destino)
    this.buffers = {}
    this.ultimo = {}
    this.vozAtual = null
    this.ultimaVoz = -Infinity
  }

  // Baixa tudo em paralelo. Arquivo que falhar só fica mudo.
  async carregar() {
    const tarefas = []
    for (const { id, qtd } of SONS) {
      this.buffers[id] = new Array(qtd).fill(null)
      for (let i = 0; i < qtd; i++) {
        tarefas.push(
          fetch(asset(`${PASTA_SONS}${id}-${i + 1}.mp3`))
            .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
            .then((dados) => this.ctx.decodeAudioData(dados))
            .then((buffer) => (this.buffers[id][i] = buffer))
            .catch(() => {})
        )
      }
    }
    await Promise.all(tarefas)
  }

  // Toca uma tomada sorteada de um som (ou a de índice `indice`). Devolve { fonte, indice } ou null.
  tomada(nome, { volume = 1, tom = 1, indice = null } = {}) {
    const def = POR_ID[nome]
    const lista = this.buffers[nome]
    const prontos = lista?.map((b, i) => (b ? i : -1)).filter((i) => i >= 0) ?? []
    if (!def || !prontos.length) return null
    let i = indice ?? prontos[Math.floor(Math.random() * prontos.length)]
    if (indice == null && prontos.length > 1 && i === this.ultimo[nome]) i = prontos[(prontos.indexOf(i) + 1) % prontos.length]
    if (!lista[i]) return null
    this.ultimo[nome] = i

    const fonte = this.ctx.createBufferSource()
    fonte.buffer = lista[i]
    fonte.playbackRate.value = tom * (1 + (Math.random() * 2 - 1) * def.tom)
    const ganho = this.ctx.createGain()
    ganho.gain.value = def.volume * volume * (0.9 + Math.random() * 0.15)
    fonte.connect(ganho).connect(this.saida)
    fonte.start()

    if (def.voz) {
      // uma boca só: a fala nova corta a anterior com um fade curtinho
      if (this.vozAtual) {
        const { ganho: g, fonte: f } = this.vozAtual
        const t = this.ctx.currentTime
        g.gain.setTargetAtTime(0, t, 0.03)
        f.stop(t + 0.15)
      }
      this.vozAtual = { fonte, ganho }
      fonte.onended = () => {
        if (this.vozAtual?.fonte === fonte) this.vozAtual = null
      }
    }
    return { fonte, indice: i }
  }

  // Fala de ação: respeita a chance e o intervalo, e não atropela uma fala mais importante
  vozDeAcao(nome) {
    const agora = this.ctx.currentTime
    if (Math.random() > (POR_ID[nome]?.chance ?? 1) || agora - this.ultimaVoz < INTERVALO_VOZ || this.vozAtual) return
    this.ultimaVoz = agora
    this.tomada(nome)
  }

  // Eventos que o jogo manda (Jogador/Jogo → Som.tocar)
  tocar(evento, dados = {}) {
    switch (evento) {
      case 'passo':
        this.tomada(dados.correndo ? 'passo-correr' : 'passo-andar')
        break
      case 'pulo':
        this.tomada('pulo')
        this.vozDeAcao('voz-pulo')
        break
      case 'puloDuplo':
        this.tomada('pulo-duplo')
        this.vozDeAcao('voz-pulo-duplo')
        break
      case 'aterrissar': {
        // forca = velocidade de queda (m/s). Leve até ~12, pesado acima.
        const forca = dados.forca ?? 0
        if (forca > 16) {
          this.tomada('aterrissar-pesado')
          this.vozDeAcao('voz-pouso-pesado')
        } else {
          this.tomada('aterrissar', { volume: Math.min(1, 0.45 + forca / 20) })
        }
        break
      }
      case 'giro':
        this.tomada('giro')
        this.vozDeAcao('voz-giro')
        break
      case 'derrapar':
        this.tomada('derrapar')
        break
      case 'cair': // despencou do mapa
        this.tomada('queda')
        this.ultimaVoz = this.ctx.currentTime
        this.tomada('voz-queda')
        break
      case 'reaparecer':
        this.tomada('reaparecer')
        if (Math.random() < POR_ID['voz-voltar'].chance) setTimeout(() => this.tomada('voz-voltar'), 350)
        break
      case 'comemorar':
        this.tomada('voz-comemorar')
        break
      case 'moeda': {
        // moedas em fileira: cada uma logo depois da outra sobe meio tom (até uma oitava)
        const agora = this.ctx.currentTime
        this.serieMoeda = agora - (this.ultimaMoeda ?? -9) < 0.45 ? Math.min((this.serieMoeda ?? 0) + 1, 12) : 0
        this.ultimaMoeda = agora
        this.tomada('moeda', { tom: 2 ** (this.serieMoeda / 12) })
        break
      }
      case 'caixa':
        this.tomada('caixa-quebra')
        break
      case 'moedaEspantada':
        this.tomada('moeda-espantada')
        break
      case 'apito':
        this.tomada('apito', { volume: dados.volume ?? 1 })
        break
      case 'npc': // personagem da fase (policial, jacaré): a voz dele não corta a do Ratel
        if ((dados.volume ?? 1) > 0.02) this.tomada(dados.id, { volume: dados.volume ?? 1, tom: dados.tom ?? 1 })
        break
      case 'ocioso':
        if (!this.vozAtual) this.tomada('voz-ocioso')
        break
    }
  }
}
