import { defineStore } from 'pinia'
import { usarProgresso, zerarProgresso } from '~/game/progresso'

// Conta do jogador: entrar/criar/sair e a sincronia do progresso com o servidor.
// Fase concluída sem internet vai pra uma fila no navegador e é reenviada na próxima vez que a conta carregar.
const CHAVE_PENDENTES = 'ratel-smith:pendentes'
const CHAVE_TEVE_CONTA = 'ratel-smith:teve-conta' // já entrou neste aparelho: abre em "Entrar", não em "Criar conta"
const MAX_PENDENTES = 30

function lerPendentes() {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE_PENDENTES) || '[]')
    return Array.isArray(lista) ? lista : []
  } catch {
    return []
  }
}

function gravarPendentes(lista) {
  try {
    if (lista.length) localStorage.setItem(CHAVE_PENDENTES, JSON.stringify(lista.slice(-MAX_PENDENTES)))
    else localStorage.removeItem(CHAVE_PENDENTES)
  } catch {}
}

// Erro de rede ou servidor fora: vale tentar de novo depois. 4xx é recusa de verdade.
const vaiTentarDeNovo = (erro) => !erro.status || erro.status >= 500 || erro.status === 429

let esperaAjustes = null

export const useStoreAutenticacao = defineStore('storeAutenticacao', {
  state: () => ({
    jogador: null,
    verificado: false // já perguntou ao servidor se tem sessão
  }),

  getters: {
    logado: (state) => Boolean(state.jogador)
  },

  actions: {
    api(metodo, url, dados) {
      const { $api } = useNuxtApp()
      return $api(metodo, url, dados)
    },

    usar(jogador) {
      this.jogador = jogador
      this.verificado = true
      if (jogador?.progresso) usarProgresso(jogador.progresso)
      if (jogador) {
        try {
          localStorage.setItem(CHAVE_TEVE_CONTA, '1')
        } catch {}
      }
      return jogador
    },

    abaSugerida() {
      try {
        return localStorage.getItem(CHAVE_TEVE_CONTA) ? 'entrar' : 'criar'
      } catch {
        return 'criar'
      }
    },

    async carregar() {
      try {
        this.usar(await this.api('GET', 'jogador'))
        await this.enviarPendentes()
      } catch (erro) {
        if (erro.status === 401 || erro.status === 403) this.encerrarLocal()
        this.verificado = true
      }
      return this.jogador
    },

    async entrar(payload) {
      const jogador = this.usar(await this.api('POST', 'autenticacao/entrar', payload))
      await this.enviarPendentes()
      return jogador
    },

    async registrar(payload) {
      // Conta nova começa do zero: o progresso solto deste navegador não vai junto
      gravarPendentes([])
      return this.usar(await this.api('POST', 'autenticacao/registrar', payload))
    },

    solicitarRecuperacao(payload) {
      return this.api('POST', 'autenticacao/recuperar', payload)
    },

    async redefinirSenha(payload) {
      const resposta = await this.api('POST', 'autenticacao/redefinir-senha', payload)
      await this.carregar()
      return resposta
    },

    async sair() {
      try {
        await this.api('POST', 'autenticacao/sair')
      } finally {
        this.encerrarLocal()
      }
    },

    encerrarLocal() {
      this.jogador = null
      zerarProgresso()
      gravarPendentes([])
    },

    // Fim de fase → conta. O servidor devolve o progresso oficial e o saldo de moedas.
    async enviarFase(numero, resultado) {
      if (!this.jogador) return null
      const corpo = {
        moedas: resultado.moedas,
        totalMoedas: resultado.totalMoedas,
        caixas: resultado.caixas,
        totalCaixas: resultado.totalCaixas,
        diamante: Boolean(resultado.diamante),
        tempo: Math.round(resultado.tempo * 1000) / 1000
      }
      try {
        const resposta = await this.api('POST', `jogador/fases/${numero}`, corpo)
        this.usar(resposta)
        return resposta
      } catch (erro) {
        if (vaiTentarDeNovo(erro)) gravarPendentes([...lerPendentes(), { usuario: this.jogador.usuario, numero, corpo }])
        else console.warn('[conta] fase não salva:', erro.message)
        return null
      }
    },

    async enviarPendentes() {
      const pendentes = lerPendentes()
      if (!pendentes.length || !this.jogador) return
      const sobra = []
      for (const item of pendentes) {
        if (item.usuario !== this.jogador.usuario) continue // de outra conta: descarta
        try {
          this.usar(await this.api('POST', `jogador/fases/${item.numero}`, item.corpo))
        } catch (erro) {
          if (vaiTentarDeNovo(erro)) sobra.push(item)
        }
      }
      gravarPendentes(sobra)
    },

    // Ajustes mudam aos montes (slider): junta e manda 1,5 s depois do último
    salvarAjustes(ajustes) {
      if (!this.jogador) return
      clearTimeout(esperaAjustes)
      esperaAjustes = setTimeout(() => {
        this.api('PUT', 'jogador/ajustes', ajustes)
          .then((r) => this.jogador && (this.jogador.ajustes = r.ajustes))
          .catch(() => {})
      }, 1500)
    }
  }
})
