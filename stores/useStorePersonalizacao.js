import { defineStore } from 'pinia'
const STORAGE_PREFIX = 'ratel-smith'

const TEMAS_VALIDOS = ['escuro', 'claro']
const TEMA_PADRAO = 'escuro'

const KEY_TEMA = `${STORAGE_PREFIX}-tema`
const KEY_OCULTAR = `${STORAGE_PREFIX}-ocultar`
const KEY_MENU = `${STORAGE_PREFIX}-menu-minimizado`

export const useStorePersonalizacao = defineStore('storePersonalizacao', {
  state: () => {
    let ocultarDadosInicial = false
    let menuMinimizadoInicial = false

    if (process.client) {
      const ocultarSalvo = localStorage.getItem(KEY_OCULTAR)
      if (ocultarSalvo !== null) {
        ocultarDadosInicial = ocultarSalvo === 'true'
      }
      const menuSalvo = localStorage.getItem(KEY_MENU)
      if (menuSalvo !== null) {
        menuMinimizadoInicial = menuSalvo === 'true'
      }
    }

    return {
      tema: TEMA_PADRAO,
      ocultarDados: ocultarDadosInicial,
      menuMinimizado: menuMinimizadoInicial
    }
  },
  actions: {
    inicializarTema() {
      if (process.client) {
        const temaSalvo = localStorage.getItem(KEY_TEMA)
        if (TEMAS_VALIDOS.includes(temaSalvo)) {
          this.tema = temaSalvo
        } else {
          this.tema = TEMA_PADRAO
          localStorage.setItem(KEY_TEMA, TEMA_PADRAO)
        }
        this.aplicarTema()
      }
    },
    alterarTema(tema) {
      this.tema = TEMAS_VALIDOS.includes(tema) ? tema : TEMA_PADRAO
      if (process.client) {
        localStorage.setItem(KEY_TEMA, this.tema)
        this.aplicarTema()
      }
    },
    alternarTema() {
      const novoTema = this.tema === 'escuro' ? 'claro' : 'escuro'
      this.alterarTema(novoTema)
    },
    aplicarTema() {
      if (process.client) {
        const body = document.body
        const html = document.documentElement
        if (body) body.setAttribute('tema', this.tema)
        if (html) html.setAttribute('tema', this.tema)

        requestAnimationFrame(() => {
          if (body) {
            body.style.backgroundColor = ''
            void body.offsetHeight
          }
          if (html) {
            html.style.backgroundColor = ''
            void html.offsetHeight
          }
        })
      }
    },
    alternarOcultarDados() {
      this.ocultarDados = !this.ocultarDados
      if (process.client) {
        localStorage.setItem(KEY_OCULTAR, this.ocultarDados.toString())
      }
    },
    alternarMenuMinimizado() {
      this.menuMinimizado = !this.menuMinimizado
      if (process.client) {
        localStorage.setItem(KEY_MENU, this.menuMinimizado.toString())
      }
    }
  }
})
