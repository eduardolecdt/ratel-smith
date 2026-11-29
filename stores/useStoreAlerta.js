import { defineStore } from 'pinia'

export const useStoreAlerta = defineStore('storeAlerta', {
  state: () => {
    return {
      alerta: null,
      saindo: false,
      timeoutId: null,
      timeoutSaindo: null
    }
  },

  getters: {
    visivel: (state) => !!state.alerta,

    classe: (state) => {
      if (state.alerta?.tipo === 'sucesso') return 'positivo'
      if (state.alerta?.tipo === 'erro') return 'negativo'
      return 'positivo'
    },

    mensagem: (state) => state.alerta?.mensagem || '',

    icone: (state) => {
      const tipo = state.alerta?.tipo
      if (tipo === 'sucesso') return 'check'
      if (tipo === 'erro') return 'atencao'
      return 'check'
    }
  },

  actions: {
    mostrarAlerta(data) {
      if (this.timeoutId) {
        clearTimeout(this.timeoutId)
        this.timeoutId = null
      }
      if (this.timeoutSaindo) {
        clearTimeout(this.timeoutSaindo)
        this.timeoutSaindo = null
      }
      this.saindo = false
      this.alerta = data
      this.timeoutId = setTimeout(() => {
        this.fecharAlerta()
      }, 3000)
    },

    fecharAlerta() {
      if (this.timeoutId) {
        clearTimeout(this.timeoutId)
        this.timeoutId = null
      }
      if (this.timeoutSaindo) {
        clearTimeout(this.timeoutSaindo)
        this.timeoutSaindo = null
      }
      this.saindo = true
      this.timeoutSaindo = setTimeout(() => {
        this.alerta = null
        this.saindo = false
      }, 300)
    }
  }
})
