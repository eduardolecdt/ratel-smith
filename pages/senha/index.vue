<template>
  <section class="senha-nova">
    <form class="cartao" novalidate @submit.prevent="enviar">
      <span class="fita">Senha</span>
      <img class="logo" src="/menu/logo.webp" alt="Ratel Smith" />

      <template v-if="!token">
        <h1>Link incompleto</h1>
        <p class="sub">Abra o link direto do e-mail, ou peça outro na tela do jogo em "Esqueci minha senha".</p>
        <NuxtLink class="enviar" to="/"><span>Ir pro jogo</span></NuxtLink>
      </template>

      <template v-else-if="pronto">
        <h1>Tudo certo!</h1>
        <p class="sub">Senha nova criada. Você já está dentro, <b>{{ usuario }}</b>.</p>
        <NuxtLink class="enviar" to="/"><span>Jogar</span></NuxtLink>
      </template>

      <template v-else>
        <h1>Crie uma senha nova</h1>
        <p class="sub">Depois de trocar, as outras sessões da conta são encerradas.</p>
        <label class="campo">
          <span>Senha nova</span>
          <input ref="campo" v-model="senha" :type="verSenha ? 'text' : 'password'" autocomplete="new-password" maxlength="72" placeholder="mínimo 6 caracteres" />
        </label>
        <label class="campo">
          <span>Repita a senha</span>
          <input v-model="repetida" :type="verSenha ? 'text' : 'password'" autocomplete="new-password" maxlength="72" />
        </label>
        <label class="ver"><input v-model="verSenha" type="checkbox" /> Mostrar senha</label>
        <p v-if="erro" class="aviso" role="alert">{{ erro }}</p>
        <button class="enviar" type="submit" :disabled="enviando">
          <span>{{ enviando ? 'Só um segundo…' : 'Salvar senha nova' }}</span>
        </button>
      </template>
    </form>
  </section>
</template>

<script setup>
definePageMeta({ layout: 'jogo' })

useHead({
  title: 'Senha nova · Ratel Smith',
  meta: [{ name: 'robots', content: 'noindex' }],
  link: [
    { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
    { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
    { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Anton&family=Barlow+Condensed:wght@500;600;700&family=Rubik:wght@400;500&display=swap' }
  ]
})

const route = useRoute()
const storeAutenticacao = useStoreAutenticacao()

const token = computed(() => (/^[a-f0-9]{64}$/.test(String(route.query.token || '')) ? String(route.query.token) : ''))
const senha = ref('')
const repetida = ref('')
const verSenha = ref(false)
const enviando = ref(false)
const erro = ref('')
const pronto = ref(false)
const usuario = ref('')
const campo = ref(null)

async function enviar() {
  if (enviando.value) return
  erro.value = ''
  if (senha.value.length < 6) return (erro.value = 'A senha precisa ter pelo menos 6 caracteres.')
  if (senha.value !== repetida.value) return (erro.value = 'As duas senhas não estão iguais.')
  enviando.value = true
  try {
    const r = await storeAutenticacao.redefinirSenha({ token: token.value, senha: senha.value })
    usuario.value = r?.usuario || ''
    pronto.value = true
  } catch (e) {
    erro.value = e.message
  } finally {
    enviando.value = false
  }
}

onMounted(() => campo.value?.focus())
</script>

<style lang="sass" scoped>
$lima: #b5e48c
$rosa: #f72585
$azul: #4cc9f0
$noite: #12131c
$cartao: #1b1730
$titulo: 'Anton', 'Impact', sans-serif
$ui: 'Barlow Condensed', 'Arial Narrow', sans-serif

.senha-nova
  position: fixed
  inset: 0
  display: flex
  align-items: center
  justify-content: center
  padding: 16px
  overflow-y: auto
  background: radial-gradient(ellipse 70% 60% at 50% 40%, rgba($rosa, 0.18), transparent 70%), $noite
  font-family: $ui
  font-size: 17px
  color: #f4f4f4

.cartao
  position: relative
  display: flex
  flex-direction: column
  gap: 14px
  width: min(420px, 100%)
  padding: 34px 26px 24px
  background: radial-gradient(ellipse 80% 40% at 50% 0%, rgba($lima, 0.16), transparent 70%), linear-gradient(rgba($cartao, 0.92), rgba($cartao, 0.97)), url('/hub/tijolo.webp') center / 300px
  border: 3px solid $lima
  border-radius: 20px 14px 22px 12px
  box-shadow: 12px 12px 0 $azul, 0 30px 80px rgba(#000, 0.6)
  transform: rotate(-0.6deg)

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

.logo
  width: 140px
  margin: 4px auto 0

h1
  margin: 0
  font-family: $titulo
  font-size: 30px
  font-weight: 400
  letter-spacing: 1px
  text-align: center
  text-transform: uppercase
  text-shadow: 3px 3px 0 $noite

.sub
  margin: -6px 0 0
  line-height: 1.3
  text-align: center
  color: rgba(#fff, 0.7)
  b
    color: $lima

.campo
  display: grid
  gap: 5px
  span
    font-size: 14px
    font-weight: 700
    letter-spacing: 2px
    text-transform: uppercase
    color: $azul
  input
    width: 100%
    padding: 11px 14px
    border: 2px solid rgba(#fff, 0.14)
    border-radius: 10px 7px 10px 7px
    background: rgba($noite, 0.7)
    color: #fff
    font-family: 'Rubik', system-ui, sans-serif
    font-size: 16px
    &:focus
      border-color: $lima
      box-shadow: 3px 3px 0 $rosa
      outline: none

.ver
  display: flex
  align-items: center
  gap: 8px
  font-size: 15px
  letter-spacing: 1px
  text-transform: uppercase
  color: rgba(#fff, 0.7)
  cursor: pointer
  input
    accent-color: $lima

.aviso
  margin: 0
  padding: 9px 12px
  border-left: 4px solid $rosa
  border-radius: 8px
  background: rgba($rosa, 0.14)
  color: #ffd0e4

.enviar
  display: block
  padding: 13px 18px
  border: 0
  border-radius: 12px 8px 12px 8px
  background: $rosa
  color: #fff
  font-family: $titulo
  font-size: 22px
  letter-spacing: 2px
  text-align: center
  text-decoration: none
  text-transform: uppercase
  box-shadow: 5px 5px 0 $azul
  cursor: pointer
  transition: transform 0.15s, box-shadow 0.15s
  &:hover:not(:disabled), &:focus-visible
    transform: translate(-2px, -2px)
    box-shadow: 7px 7px 0 $azul
    outline: none
  &:disabled
    opacity: 0.7
    cursor: wait

@media (max-width: 480px)
  .cartao
    transform: none
    box-shadow: 8px 8px 0 $azul
</style>
