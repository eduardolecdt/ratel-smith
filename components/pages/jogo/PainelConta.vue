<template>
  <div class="painel-conta" role="dialog" aria-modal="true" aria-labelledby="painel-conta-titulo" @keydown.esc.stop="emit('fechar')">
    <div class="fundo" @click="emit('fechar')" />

    <div class="cartao">
      <span class="fita">{{ FITAS[aba] }}</span>
      <button class="fechar" aria-label="Fechar" @click="emit('fechar')">✕</button>

      <img class="logo" src="/menu/logo.webp" alt="Ratel Smith" />
      <h2 id="painel-conta-titulo" class="titulo">{{ TITULOS[aba] }}</h2>
      <p class="sub">{{ SUBTITULOS[aba] }}</p>

      <nav v-if="aba !== 'recuperar'" class="abas" aria-label="Entrar ou criar conta">
        <button type="button" :class="{ ativa: aba === 'entrar' }" @click="trocar('entrar')">Entrar</button>
        <button type="button" :class="{ ativa: aba === 'criar' }" @click="trocar('criar')">Criar conta</button>
      </nav>

      <form class="formulario" novalidate @submit.prevent="enviar">
        <label v-if="aba !== 'recuperar'" class="campo">
          <span>{{ aba === 'entrar' ? 'Usuário ou e-mail' : 'Usuário' }}</span>
          <input
            ref="primeiro"
            v-model.trim="form.usuario"
            autocomplete="username"
            autocapitalize="off"
            spellcheck="false"
            :maxlength="aba === 'entrar' ? 200 : 20"
            :placeholder="aba === 'entrar' ? 'seu_usuario' : 'como te chamam nas ruas'"
            @input="aba === 'criar' && (form.usuario = form.usuario.toLowerCase())"
          />
          <small v-if="aba === 'criar'">3 a 20 letras minúsculas, números, ponto ou _</small>
        </label>

        <label v-if="aba !== 'entrar'" class="campo">
          <span>E-mail</span>
          <input :ref="aba === 'recuperar' ? 'primeiro' : undefined" v-model.trim="form.email" type="email" autocomplete="email" maxlength="200" placeholder="voce@email.com" />
          <small v-if="aba === 'criar'">Só pra recuperar a senha. Nada de spam.</small>
        </label>

        <label v-if="aba !== 'recuperar'" class="campo">
          <span>Senha</span>
          <div class="com-olho">
            <input v-model="form.senha" :type="verSenha ? 'text' : 'password'" :autocomplete="aba === 'entrar' ? 'current-password' : 'new-password'" maxlength="72" placeholder="mínimo 6 caracteres" />
            <button type="button" class="olho" :aria-label="verSenha ? 'Esconder senha' : 'Mostrar senha'" @click="verSenha = !verSenha">{{ verSenha ? 'ocultar' : 'ver' }}</button>
          </div>
        </label>

        <p v-if="erro" class="aviso erro" role="alert">{{ erro }}</p>
        <p v-if="sucesso" class="aviso ok" role="status">{{ sucesso }}</p>

        <button class="enviar" type="submit" :disabled="enviando">
          <span>{{ enviando ? 'Só um segundo…' : BOTOES[aba] }}</span>
        </button>
      </form>

      <button v-if="aba === 'entrar'" type="button" class="link" @click="trocar('recuperar')">Esqueci minha senha</button>
      <button v-else-if="aba === 'recuperar'" type="button" class="link" @click="trocar('entrar')">Voltar pra entrar</button>
    </div>
  </div>
</template>

<script setup>
// Entrar / criar conta / esqueci a senha, por cima da tela inicial.
// Sem conta não tem jogo: quem não tem cria (usuário + e-mail + senha), quem tem entra (usuário + senha).
const props = defineProps({
  inicial: { type: String, default: 'entrar' }
})
const emit = defineEmits(['fechar', 'pronto'])

const FITAS = { entrar: 'Entrar', criar: 'Nova conta', recuperar: 'Senha' }
const TITULOS = { entrar: 'Bem-vindo de volta', criar: 'Entre pra gangue', recuperar: 'Esqueceu a senha?' }
const SUBTITULOS = {
  entrar: 'Seu progresso, moedas e recordes ficam na sua conta.',
  criar: 'Crie sua conta pra jogar e salvar tudo que você conquistar.',
  recuperar: 'Manda o e-mail da conta que a gente envia um link pra criar outra.'
}
const BOTOES = { entrar: 'Entrar e jogar', criar: 'Criar conta e jogar', recuperar: 'Enviar link' }

const storeAutenticacao = useStoreAutenticacao()
const aba = ref(props.inicial)
const form = reactive({ usuario: '', email: '', senha: '' })
const verSenha = ref(false)
const enviando = ref(false)
const erro = ref('')
const sucesso = ref('')
const primeiro = ref(null)

const USUARIO = /^[a-z0-9](?:[a-z0-9._]*[a-z0-9])?$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function focar() {
  nextTick(() => primeiro.value?.focus({ preventScroll: true }))
}

function trocar(nova) {
  aba.value = nova
  erro.value = ''
  sucesso.value = ''
  focar()
}

// Mesmas regras do servidor (server/utils/regras.js), só pra avisar antes de enviar
function conferir() {
  if (aba.value !== 'recuperar' && !form.usuario) return aba.value === 'entrar' ? 'Digite seu usuário ou e-mail.' : 'Escolha um usuário.'
  if (aba.value === 'criar') {
    if (form.usuario.length < 3 || form.usuario.length > 20) return 'O usuário precisa ter de 3 a 20 caracteres.'
    if (!USUARIO.test(form.usuario)) return 'Use só letras minúsculas, números, ponto ou _ no usuário.'
  }
  if (aba.value !== 'entrar' && !EMAIL.test(form.email)) return 'Digite um e-mail válido.'
  if (aba.value !== 'recuperar') {
    if (!form.senha) return 'Digite a senha.'
    if (aba.value === 'criar' && form.senha.length < 6) return 'A senha precisa ter pelo menos 6 caracteres.'
  }
  return ''
}

async function enviar() {
  if (enviando.value) return
  erro.value = conferir()
  sucesso.value = ''
  if (erro.value) return
  enviando.value = true
  try {
    if (aba.value === 'entrar') {
      await storeAutenticacao.entrar({ usuario: form.usuario, senha: form.senha })
      emit('pronto')
    } else if (aba.value === 'criar') {
      await storeAutenticacao.registrar({ usuario: form.usuario, email: form.email, senha: form.senha })
      emit('pronto')
    } else {
      const r = await storeAutenticacao.solicitarRecuperacao({ email: form.email })
      sucesso.value = r?.mensagem || 'Se o e-mail tiver conta, chega um link em instantes.'
    }
  } catch (e) {
    erro.value = e.message
  } finally {
    enviando.value = false
  }
}

onMounted(focar)
</script>

<style lang="sass" scoped>
$lima: #b5e48c
$rosa: #f72585
$azul: #4cc9f0
$noite: #12131c
$cartao: #1b1730
$titulo: 'Anton', 'Impact', sans-serif
$ui: 'Barlow Condensed', 'Arial Narrow', sans-serif

.painel-conta
  position: absolute
  inset: 0
  z-index: 7
  display: flex
  align-items: center
  justify-content: center
  padding: 16px
  font-family: $ui
  font-size: 17px
  color: #f4f4f4
  user-select: text

.fundo
  position: absolute
  inset: 0
  background: radial-gradient(ellipse 70% 70% at 50% 50%, rgba($noite, 0.45), rgba($noite, 0.88)), repeating-linear-gradient(0deg, rgba(#fff, 0.018) 0 2px, transparent 2px 4px)
  backdrop-filter: blur(7px) saturate(0.7)

.cartao
  position: relative
  display: flex
  flex-direction: column
  align-items: stretch
  gap: 14px
  width: min(440px, 100%)
  max-height: calc(100dvh - 32px)
  padding: 34px 28px 22px
  overflow-y: auto
  background: radial-gradient(ellipse 80% 40% at 50% 0%, rgba($lima, 0.16), transparent 70%), linear-gradient(rgba($cartao, 0.92), rgba($cartao, 0.97)), url('/hub/tijolo.webp') center / 300px
  border: 3px solid $lima
  border-radius: 20px 14px 22px 12px
  box-shadow: 12px 12px 0 $azul, 0 0 0 1px rgba(#000, 0.4), 0 30px 80px rgba(#000, 0.6)
  transform: rotate(-0.6deg)
  animation: entrar 0.4s cubic-bezier(0.2, 1.3, 0.4, 1) both

.fita
  position: absolute
  top: 18px
  left: -12px
  padding: 4px 26px 4px 22px
  font-family: $titulo
  font-size: 20px
  letter-spacing: 3px
  text-transform: uppercase
  color: $noite
  background: $lima
  box-shadow: 4px 4px 0 $rosa
  transform: rotate(-6deg)
  clip-path: polygon(0 8%, 4% 0, 96% 6%, 100% 0, 98% 92%, 100% 100%, 3% 96%, 0 100%)

.fechar
  position: absolute
  top: 12px
  right: 12px
  width: 34px
  height: 34px
  border: 2px solid rgba(#fff, 0.16)
  border-radius: 10px
  background: rgba(#fff, 0.04)
  color: #fff
  font-size: 16px
  cursor: pointer
  transition: border-color 0.15s, color 0.15s
  &:hover, &:focus-visible
    border-color: $rosa
    color: $rosa
    outline: none

.logo
  width: 150px
  margin: 6px auto 0
  filter: drop-shadow(0 0 20px rgba($lima, 0.35)) drop-shadow(3px 4px 0 rgba($noite, 0.7))

.titulo
  margin: 0
  font-family: $titulo
  font-size: 32px
  font-weight: 400
  line-height: 1.05
  letter-spacing: 1px
  text-align: center
  text-transform: uppercase
  color: #fff
  text-shadow: 3px 3px 0 $noite

.sub
  margin: -6px 0 0
  font-size: 16px
  line-height: 1.3
  text-align: center
  color: rgba(#fff, 0.7)

.abas
  display: grid
  grid-template-columns: 1fr 1fr
  gap: 4px
  padding: 4px
  background: rgba(#fff, 0.05)
  border-radius: 10px
  button
    padding: 8px 12px
    border: 0
    border-radius: 7px
    background: transparent
    color: rgba(#fff, 0.6)
    font-family: $ui
    font-size: 16px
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

.formulario
  display: grid
  gap: 12px

.campo
  display: grid
  gap: 5px
  span
    font-size: 14px
    font-weight: 700
    letter-spacing: 2px
    text-transform: uppercase
    color: $azul
  small
    font-size: 13px
    color: rgba(#fff, 0.5)
  input
    width: 100%
    padding: 11px 14px
    border: 2px solid rgba(#fff, 0.14)
    border-radius: 10px 7px 10px 7px
    background: rgba($noite, 0.7)
    color: #fff
    font-family: 'Rubik', system-ui, sans-serif
    font-size: 16px
    transition: border-color 0.15s, box-shadow 0.15s
    &::placeholder
      color: rgba(#fff, 0.3)
    &:focus
      border-color: $lima
      box-shadow: 3px 3px 0 $rosa
      outline: none

.com-olho
  position: relative
  input
    padding-right: 74px

.olho
  position: absolute
  top: 50%
  right: 8px
  padding: 4px 8px
  border: 0
  border-radius: 6px
  background: rgba(#fff, 0.08)
  color: rgba(#fff, 0.75)
  font-family: $ui
  font-size: 13px
  font-weight: 700
  letter-spacing: 1px
  text-transform: uppercase
  transform: translateY(-50%)
  cursor: pointer
  &:hover, &:focus-visible
    color: $lima
    outline: none

.aviso
  margin: 0
  padding: 9px 12px
  border-radius: 8px
  font-size: 16px
  line-height: 1.3
  &.erro
    background: rgba($rosa, 0.14)
    border-left: 4px solid $rosa
    color: #ffd0e4
  &.ok
    background: rgba($lima, 0.12)
    border-left: 4px solid $lima
    color: #e6f8d6

.enviar
  position: relative
  margin-top: 4px
  padding: 13px 18px
  border: 0
  border-radius: 12px 8px 12px 8px
  background: $rosa
  color: #fff
  font-family: $titulo
  font-size: 22px
  letter-spacing: 2px
  text-transform: uppercase
  box-shadow: 5px 5px 0 $azul
  cursor: pointer
  overflow: hidden
  transition: transform 0.15s ease, box-shadow 0.15s, background 0.15s
  span
    position: relative
  &:hover:not(:disabled), &:focus-visible
    transform: translate(-2px, -2px) rotate(-0.6deg)
    box-shadow: 7px 7px 0 $azul
    outline: none
  &:active:not(:disabled)
    transform: translate(2px, 2px)
    box-shadow: 2px 2px 0 $azul
  &:disabled
    opacity: 0.7
    cursor: wait

.link
  align-self: center
  padding: 4px 8px
  border: 0
  background: none
  color: rgba(#fff, 0.65)
  font-family: $ui
  font-size: 15px
  font-weight: 600
  letter-spacing: 1px
  text-transform: uppercase
  text-decoration: underline
  text-underline-offset: 3px
  cursor: pointer
  &:hover, &:focus-visible
    color: $lima
    outline: none

@media (max-width: 480px)
  .cartao
    padding: 30px 18px 18px
    transform: none
    box-shadow: 8px 8px 0 $azul
  .titulo
    font-size: 27px

@media (prefers-reduced-motion: reduce)
  .cartao
    animation: none

@keyframes entrar
  from
    opacity: 0
    transform: scale(0.9) rotate(-3deg)
</style>
