<template>
  <section class="jogo" :class="[`modo-${estado.modo}`, { toque }]">
    <div ref="palco" class="palco" />

    <!-- Por cima do beco 3D: escurece a esquerda (legibilidade do logo) e as bordas -->
    <div v-if="estado.modo === 'menu'" class="sombreado" />

    <div v-if="estado.modo === 'caindo'" class="velocidade" />

    <Transition name="menu">
      <div v-if="(estado.modo === 'menu' || estado.modo === 'caindo') && !carregando" class="menu" :class="{ saindo: estado.modo === 'caindo' }">
        <!-- O logo está pintado na parede do beco (3D); aqui fica só o título acessível -->
        <h1 class="titulo-oculto">Ratel Smith</h1>
        <!-- Celular em pé: o logo da parede fica fora do quadro, então ele vem por cima -->
        <img class="logo-em-pe" src="/menu/logo.webp" alt="" aria-hidden="true" />
        <div class="area-botao">
          <button
            ref="botao"
            class="jogar"
            :class="{ ativo: botaoAtivo, apertado: botaoApertado }"
            :style="estiloBotao"
            @mouseenter="entrarBotao"
            @mouseleave="sairBotao"
            @mousemove="moverNoBotao"
            @focus="entrarBotao"
            @blur="sairBotao"
            @click="clicarJogar"
          >
            <span class="tinta" />
            <span class="texto">Jogar</span>
            <svg class="lata" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 6h6v2H9zM8 9h8a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10a1 1 0 0 1 1-1zM11 2h2v3h-2zM15 3l3-1v2l-3 0z" />
            </svg>
          </button>
          <span
            v-for="r in respingos"
            :key="r.id"
            class="respingo"
            :style="{ left: r.x + 'px', top: r.y + 'px', width: r.tamanho + 'px', height: r.tamanho + 'px', background: r.cor, '--dx': r.dx + 'px', '--dy': r.dy + 'px', animationDuration: r.duracao + 's' }"
            @animationend="removerRespingo(r.id)"
          />
        </div>
        <p v-if="!toque" class="dica">ou aperte <b>Enter</b></p>
        <button class="abrir-ajustes" @click="abrirAjustes">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.3 7.3 0 0 0-1.7-1L15 3.2h-4l-.4 2.7a7.3 7.3 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.3 7.3 0 0 0 1.7 1l.4 2.7h4l.4-2.7a7.3 7.3 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)" />
          </svg>
          Ajustes
        </button>
        <div v-if="storeAutenticacao.verificado" class="conta">
          <template v-if="storeAutenticacao.logado">
            <span class="quem">
              <b>{{ storeAutenticacao.jogador.usuario }}</b>
              <i class="moeda" />{{ storeAutenticacao.jogador.moedas }}
              <template v-if="storeAutenticacao.jogador.diamantes"> · 💎 {{ storeAutenticacao.jogador.diamantes }}</template>
            </span>
            <button class="sair" @click="sairDaConta">Sair</button>
          </template>
          <button v-else class="entrar" @click="abrirConta('entrar')">Entrar ou criar conta</button>
        </div>
      </div>
    </Transition>

    <!-- Conta: sem login não tem jogo -->
    <Transition name="pausa">
      <JogoPainelConta v-if="contaAberta && estado.modo === 'menu'" :inicial="abaConta" @fechar="fecharConta" @pronto="contaPronta" />
    </Transition>

    <button
      v-if="!carregando && !(toque && estado.modo === 'jogando')"
      class="botao-som"
      :class="{ desligado: mudo }"
      :aria-label="mudo ? 'Ligar som' : 'Desligar som'"
      @click.stop="alternarSom"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4z" />
        <path v-if="!mudo" class="onda" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
        <path v-else class="onda" d="M16 9l5 6M21 9l-5 6" />
      </svg>
    </button>

    <a v-if="estado.modo === 'menu' && !carregando" class="assinatura" href="https://www.instagram.com/edusites/" target="_blank" rel="noopener">
      Criado por <b>@edusites</b>
    </a>

    <div v-if="estado.modo === 'jogando' && ajustes.mostrarTecnico" class="hud">
      <p class="titulo">Ratel Smith · {{ estado.local }}</p>
      <p v-if="estado.noHub">Fases concluídas {{ estado.concluidas }}/{{ estado.totalFases }} · entre num portal aberto</p>
      <p v-else>Moedas {{ estado.moedas }}/{{ estado.totalMoedas }} · Caixas {{ estado.caixas }}/{{ estado.totalCaixas }} · Mortes {{ estado.mortes }}</p>
      <p>{{ estado.fps }} fps · vel {{ estado.velocidade }} · {{ estado.noChao ? 'no chão' : 'no ar' }}</p>
      <p>pos {{ estado.posicao }} · {{ estado.desenhos }} draw calls · {{ Math.round((estado.triangulos || 0) / 1000) }}k tri</p>
    </div>

    <p v-if="estado.modo === 'jogando' && estado.dica" class="dica-porta">{{ estado.dica }}</p>

    <!-- Celular: joystick, Pular, Girar e arrastar pra câmera -->
    <JogoControlesToque
      v-if="toque && controlesJogo && estado.modo === 'jogando' && !estado.pausado && !estado.alerta && !estado.carregandoFase"
      :controles="controlesJogo"
      @pausar="jogo?.alternarPausa()"
    />

    <!-- HUD da fase: corações, tempo, moedas, caixas e diamante -->
    <JogoHudFase
      v-if="(estado.modo === 'jogando' || estado.modo === 'resultado') && !estado.noHub && estado.numeroFase"
      :class="{ escondido: estado.pausado || estado.modo === 'resultado' || estado.carregandoFase }"
      :vidas="estado.vidas"
      :total-vidas="estado.totalVidas"
      :tempo="estado.tempoFase"
      :moedas="estado.moedas"
      :total-moedas="estado.totalMoedas"
      :caixas="estado.caixas"
      :total-caixas="estado.totalCaixas"
      :diamante="estado.diamante"
      :recorde-diamante="estado.recordeDiamante"
      :loja="estado.loja"
    />

    <Transition name="pego">
      <div v-if="estado.alerta === 'semVidas'" class="pego sem-vidas">
        <p>SEM VIDAS!</p>
        <small>Os 3 corações acabaram · a fase recomeça do zero</small>
      </div>
    </Transition>

    <Transition name="pego">
      <div v-if="estado.alerta === 'pego'" class="pego">
        <p>PEGO!</p>
        <small>O guarda te viu · a fase recomeça</small>
      </div>
    </Transition>

    <!-- Fim da fase: contagem e o diamante de 100% -->
    <Transition name="resultado">
      <div v-if="estado.modo === 'resultado' && estado.resultado" class="resultado">
        <div class="cartao">
          <p class="nome">{{ estado.resultado.fase }}</p>
          <h2>Fase concluída!</h2>
          <ul>
            <li :class="{ cheio: estado.resultado.moedas >= estado.resultado.totalMoedas }">
              <span class="icone moeda" /> Moedas <b>{{ estado.resultado.moedas }}/{{ estado.resultado.totalMoedas }}</b>
            </li>
            <li :class="{ cheio: estado.resultado.caixas >= estado.resultado.totalCaixas }">
              <span class="icone caixa" /> Caixas <b>{{ estado.resultado.caixas }}/{{ estado.resultado.totalCaixas }}</b>
            </li>
          </ul>
          <div class="diamante" :class="{ ganhou: estado.resultado.diamante }">
            <span class="pedra" />
            <p v-if="estado.resultado.diamante">100%! Você ganhou o <b>DIAMANTE</b></p>
            <p v-else>Pegue todas as moedas e caixas pra ganhar o diamante</p>
          </div>
          <p class="tempo-final">
            Tempo <b>{{ formatarTempo(estado.resultado.tempo) }}</b>
            <span v-if="estado.resultado.novoRecordeTempo" class="novo">Novo recorde!</span>
            <span v-else-if="estado.resultado.recorde?.tempo">melhor {{ formatarTempo(estado.resultado.recorde.tempo) }}</span>
          </p>
          <p v-if="estado.resultado.recorde" class="recorde">
            Recorde: {{ estado.resultado.recorde.moedas }}/{{ estado.resultado.recorde.totalMoedas }} moedas ·
            {{ estado.resultado.recorde.caixas }}/{{ estado.resultado.recorde.totalCaixas }} caixas
            <template v-if="estado.resultado.recorde.diamante"> · 💎</template>
          </p>
          <div class="acoes">
            <button class="botao-fim" @click="jogo?.repetir()">Jogar de novo</button>
            <button class="botao-fim principal" @click="jogo?.continuar()">Voltar ao hub <kbd>Enter</kbd></button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Menu de pausa (Esc) -->
    <Transition name="pausa">
      <JogoMenuJogo
        v-if="estado.pausado && estado.pausa"
        ref="menuPausa"
        modo="pausa"
        :resumo="estado.pausa"
        :ajustes="ajustes"
        :mudo="mudo"
        :toque="toque"
        @fechar="jogo?.retomar()"
        @recomecar="jogo?.recomecarFase()"
        @hub="jogo?.voltarAoHub()"
        @inicio="jogo?.sairParaInicio()"
        @mudar="mudarAjuste"
        @mudo="alternarSom"
        @restaurar="restaurarAjustes"
      />
    </Transition>

    <!-- Ajustes da tela inicial (mesmo menu, sem o resumo) -->
    <Transition name="pausa">
      <JogoMenuJogo
        v-if="ajustesAbertos && estado.modo === 'menu'"
        modo="inicio"
        :ajustes="ajustes"
        :mudo="mudo"
        :toque="toque"
        @fechar="fecharAjustes"
        @mudar="mudarAjuste"
        @mudo="alternarSom"
        @restaurar="restaurarAjustes"
      />
    </Transition>

    <div v-if="estado.modo === 'jogando' && !estado.pausado && ajustes.mostrarDicas && !toque" class="ajuda">
      <p><b>WASD / setas</b> andar · <b>Shift</b> correr · <b>Espaço</b> pular · <b>Espaço no ar</b> pulo duplo</p>
      <p><b>E</b> ou <b>clique</b> girar (quebra caixas) · pule em cima da caixa pra quebrar · <b>T</b> voltar ao checkpoint · <b>H</b> voltar ao hub · <b>Q / R</b> girar câmera · <b>roda</b> zoom · <b>Esc</b> pausar</p>
      <p v-if="!estado.mouseTravado" class="aviso">Clique na tela pra controlar a câmera com o mouse (Esc pausa)</p>
    </div>

    <!-- Entrou no portal: carregando a fase (o jogo monta e compila por trás) -->
    <Transition name="portal">
      <div v-if="estado.carregandoFase" class="carregando-fase" :style="{ '--cor': estado.carregandoFase.loja?.cor || '#f72585' }">
        <div class="trama" />
        <div class="conteudo">
          <p class="numero">Fase {{ estado.carregandoFase.numero }}</p>
          <img v-if="estado.carregandoFase.loja" class="logo-loja" :src="estado.carregandoFase.loja.logo" :alt="estado.carregandoFase.nome" />
          <h2 v-else>{{ estado.carregandoFase.nome }}</h2>
        </div>
        <div class="rodape-carregando">
          <span class="moeda-girando" aria-hidden="true">R</span>
          <p class="dica-carregando">{{ dicaCarregando }}</p>
        </div>
      </div>
    </Transition>

    <!-- Abrindo o jogo: mesma cara da tela de carregar fase, com o logo do jogo -->
    <Transition name="portal">
      <div v-if="carregando" class="carregando-fase carregando-jogo">
        <div class="trama" />
        <div class="conteudo">
          <img class="logo-loja" src="/menu/logo.webp" alt="Ratel Smith" fetchpriority="high" />
        </div>
        <div class="rodape-carregando">
          <span class="moeda-girando" aria-hidden="true">R</span>
          <p class="dica-carregando">Abrindo os becos da cidade…</p>
        </div>
      </div>
    </Transition>
  </section>
</template>

<script setup>
definePageMeta({ layout: 'jogo' })

useHead({
  title: 'Ratel Smith',
  link: [
    { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
    { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
    {
      rel: 'stylesheet',
      href: 'https://fonts.googleapis.com/css2?family=Anton&family=Barlow+Condensed:wght@500;600;700&family=Knewave&family=Permanent+Marker&family=Rubik:wght@400;500;700&display=swap'
    },
    { rel: 'preload', as: 'image', href: '/menu/logo.webp' }
  ]
})

import { PADRAO, lerAjustes, salvarAjustes } from '~/game/ajustes'
import { aoConcluirFase } from '~/game/progresso'

const storeAutenticacao = useStoreAutenticacao()

const palco = ref(null)
const carregando = ref(true)
const mudo = ref(false)
const estado = reactive({
  modo: 'menu',
  local: '',
  noHub: true,
  concluidas: 0,
  totalFases: 6,
  fps: 0,
  moedas: 0,
  totalMoedas: 0,
  alerta: '',
  resultado: null,
  caixas: 0,
  totalCaixas: 0,
  mortes: 0,
  noChao: true,
  velocidade: '0.0',
  posicao: '',
  mouseTravado: false,
  tempoFase: 0,
  pausado: false,
  pausa: null,
  vidas: 3,
  totalVidas: 3,
  diamante: false,
  recordeDiamante: false,
  loja: null,
  numeroFase: null,
  carregandoFase: null // { numero, nome, loja } enquanto a fase monta depois do portal
})

let jogo = null
let som = null
let desmontado = false

// --- Celular: controles de toque e tela em pé.
// Liga sozinho em tela de toque; no computador dá pra testar com ?toque=1
const route = useRoute()
const toque = ref(false)
const controlesJogo = shallowRef(null)
const forcarToque = computed(() => route.query.toque === '1')

function detectarToque(e) {
  if (e?.pointerType === 'touch') toque.value = true
  else if (e?.pointerType === 'mouse' && !forcarToque.value) toque.value = false
}

// Celular: trava em retrato. O navegador só deixa em tela cheia ou no app instalado
// (manifest já pede "portrait"); fora disso a promessa falha e segue normal
function travarRetrato() {
  if (!toque.value) return
  screen.orientation?.lock?.('portrait').catch(() => {})
}

function jogar() {
  travarRetrato()
  som?.ligar()
  jogo?.jogar()
}

// --- Botão Jogar interativo: ímã + inclinação 3D, tinta enchendo, respingos de spray,
// e o Ratel encara o buraco enquanto o mouse está em cima.
const CORES_SPRAY = ['#b5e48c', '#f72585', '#4cc9f0', '#ffffff']
const botao = ref(null)
const botaoAtivo = ref(false)
const botaoApertado = ref(false)
const ima = reactive({ x: 0, y: 0 })
const respingos = ref([])
let idRespingo = 0
let ultimoSpray = 0

const estiloBotao = computed(() => ({
  '--tx': `${ima.x * 14}px`,
  '--ty': `${ima.y * 10}px`,
  '--rx': `${-ima.y * 14}deg`,
  '--ry': `${ima.x * 18}deg`
}))

// Posição relativa à área do botão (os respingos ficam dentro dela)
function pontoNaArea(e) {
  const area = botao.value?.parentElement.getBoundingClientRect()
  return area ? { x: e.clientX - area.left, y: e.clientY - area.top } : { x: 0, y: 0 }
}

function soltarRespingos(x, y, quantidade, forca) {
  for (let i = 0; i < quantidade; i++) {
    const angulo = Math.random() * Math.PI * 2
    const distancia = forca * (0.4 + Math.random() * 0.8)
    respingos.value.push({
      id: idRespingo++,
      x,
      y,
      dx: Math.cos(angulo) * distancia,
      dy: Math.sin(angulo) * distancia + forca * 0.25, // tinta cai um pouco
      tamanho: 3 + Math.random() * (forca > 60 ? 10 : 6),
      cor: CORES_SPRAY[Math.floor(Math.random() * CORES_SPRAY.length)],
      duracao: 0.45 + Math.random() * 0.5
    })
  }
  if (respingos.value.length > 90) respingos.value.splice(0, respingos.value.length - 90)
}

function removerRespingo(id) {
  const i = respingos.value.findIndex((r) => r.id === id)
  if (i >= 0) respingos.value.splice(i, 1)
}

function entrarBotao() {
  if (estado.modo !== 'menu') return
  botaoAtivo.value = true
  som?.toque()
  jogo?.mirar(true)
}

function sairBotao() {
  botaoAtivo.value = false
  ima.x = 0
  ima.y = 0
  jogo?.mirar(false)
}

function moverNoBotao(e) {
  const r = botao.value.getBoundingClientRect()
  ima.x = ((e.clientX - r.left) / r.width - 0.5) * 2
  ima.y = ((e.clientY - r.top) / r.height - 0.5) * 2
  const agora = performance.now()
  if (agora - ultimoSpray > 45) {
    ultimoSpray = agora
    const p = pontoNaArea(e)
    soltarRespingos(p.x, p.y, 2, 34)
  }
}

function clicarJogar(e) {
  if (estado.modo !== 'menu') return
  const r = botao.value.getBoundingClientRect()
  const area = botao.value.parentElement.getBoundingClientRect()
  // teclado não tem posição de mouse: explode do centro
  const x = e?.clientX ? e.clientX - area.left : r.left + r.width / 2 - area.left
  const y = e?.clientY ? e.clientY - area.top : r.top + r.height / 2 - area.top
  soltarRespingos(x, y, 26, 110)
  botaoApertado.value = true
  setTimeout(() => (botaoApertado.value = false), 180)
  if (!storeAutenticacao.logado) return abrirConta(storeAutenticacao.abaSugerida())
  jogar()
}

// --- Conta do jogador (server/api): sem login não joga; o progresso e os ajustes vêm da conta
const contaAberta = ref(false)
const abaConta = ref('entrar')
let pararDeOuvirFases = null

function abrirConta(aba = 'entrar') {
  som?.ligar()
  sairBotao()
  abaConta.value = aba
  contaAberta.value = true
}

function fecharConta() {
  contaAberta.value = false
  nextTick(() => botao.value?.focus({ preventScroll: true }))
}

// Ajustes salvos na conta valem neste aparelho também
function usarAjustesDaConta() {
  const daConta = storeAutenticacao.jogador?.ajustes
  if (!daConta) return
  for (const [chave, valor] of Object.entries(daConta)) {
    if (chave in PADRAO && ajustes[chave] !== valor) aplicarAjuste(chave, valor)
  }
  salvarAjustes({ ...ajustes })
}

function contaPronta() {
  contaAberta.value = false
  usarAjustesDaConta()
  jogar()
}

async function sairDaConta() {
  await storeAutenticacao.sair().catch(() => null)
  abrirConta('entrar')
}

function alternarSom() {
  if (!som) return
  som.ligar()
  mudo.value = som.alternarMudo()
}

// O navegador só deixa tocar som depois de uma interação: o primeiro clique/tecla liga a trilha
function aoInteragir(e) {
  if (carregando.value) return
  som?.ligar()
  if (e.type === 'pointerdown') detectarToque(e)
  if (e.type === 'keydown' && e.code === 'Escape' && ajustesAbertos.value) return fecharAjustes()
  if (ajustesAbertos.value || contaAberta.value) return // com um painel aberto, Enter/Esc são dele
  if (e.type === 'keydown' && e.code === 'Enter' && estado.modo === 'menu') {
    e.preventDefault() // o botão focado também dispararia o clique
    clicarJogar()
  }
  if (e.type === 'keydown' && e.code === 'Enter' && estado.modo === 'resultado') {
    e.preventDefault()
    jogo?.continuar()
  }
  // Esc: abre/fecha o menu de pausa (com o mouse travado, quem pausa é a perda da trava)
  if (e.type === 'keydown' && e.code === 'Escape' && estado.modo === 'jogando') {
    if (estado.pausado && menuPausa.value?.cancelarConfirmacao()) return
    jogo?.alternarPausa()
  }
}

const menuPausa = ref(null)

// --- Ajustes do jogador (tela inicial e pausa): volumes vão pro Som, câmera/gráficos pro Jogo
const ajustes = reactive({ ...PADRAO })
const ajustesAbertos = ref(false)

function aplicarAjuste(chave, valor) {
  ajustes[chave] = valor
  if (chave === 'musica' || chave === 'efeitos') som?.volume(chave, valor)
  else jogo?.configurar({ [chave]: valor })
}

function mudarAjuste(chave, valor) {
  aplicarAjuste(chave, valor)
  salvarAjustes({ ...ajustes })
  storeAutenticacao.salvarAjustes({ ...ajustes })
}

function restaurarAjustes() {
  for (const [chave, valor] of Object.entries(PADRAO)) mudarAjuste(chave, valor)
}

function abrirAjustes() {
  som?.ligar()
  sairBotao()
  ajustesAbertos.value = true
}

function fecharAjustes() {
  ajustesAbertos.value = false
  nextTick(() => botao.value?.focus({ preventScroll: true }))
}

// Dica sorteada a cada carregamento de fase
const DICAS_CARREGANDO = [
  'No ar, pule de novo: pulo duplo!',
  'Pule em cima da caixa pra quebrar',
  'Girar quebra as caixas do caminho',
  'Pegue todas as moedas e caixas e ganhe o diamante',
  'Cuidado com os buracos: cair custa um coração',
  'Correndo você pula mais longe'
]
const dicaCarregando = ref(DICAS_CARREGANDO[0])
watch(
  () => estado.carregandoFase,
  (novo) => {
    if (novo) dicaCarregando.value = DICAS_CARREGANDO[Math.floor(Math.random() * DICAS_CARREGANDO.length)]
  }
)

function formatarTempo(s = 0) {
  const min = Math.floor(s / 60)
  const seg = Math.floor(s % 60)
  const cent = Math.floor((s % 1) * 100)
  return `${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}.${String(cent).padStart(2, '0')}`
}

// Pausa: música abafada; ao voltar ela abre de novo
watch(
  () => estado.pausado,
  (pausado) => som?.pausa(pausado)
)

watch(
  () => estado.modo,
  (novo, antigo) => {
    if (novo === 'caindo') {
      som?.porta() // a escotilha abre primeiro…
      setTimeout(() => som?.queda(), 380) // …e aí vem o vento do mergulho
    }
    if (novo === 'jogando' && antigo === 'caindo') som?.pouso()
    // tela de resultado solta o mouse pra clicar nos botões
    if (novo === 'resultado') document.exitPointerLock?.()
  }
)

// Trilha do lugar/momento atual (o jogo decide; a troca espera o compasso no game/Musica.js)
watch(
  () => [estado.trilha, estado.momento],
  ([trilha, momento]) => som?.trilha(trilha ?? null, momento ?? null)
)

// Eventos do jogo → sons do personagem e stingers da trilha
function aoSomDoJogo(evento, dados) {
  if (!som) return
  if (evento === 'fimDeFase') {
    som.stinger(dados.trilha ? `fim-${dados.trilha}` : 'destrancar', { volume: 0.85, abaixar: 0.15 })
    if (!dados.ultima) setTimeout(() => som?.stinger('destrancar', { volume: 0.6, abaixar: 0.5 }), 3600)
    return
  }
  if (evento === 'abrirPorta') return som.porta()
  if (evento === 'semVidas') return som.stinger('rebobinar', { volume: 0.6, abaixar: 0.3 })
  if (evento === 'reaparecer') som.stinger('rebobinar', { volume: 0.45, abaixar: 0.4 })
  som.tocar(evento, dados)
}

onMounted(async () => {
  Object.assign(ajustes, lerAjustes())
  toque.value = forcarToque.value || window.matchMedia('(pointer: coarse)').matches
  pararDeOuvirFases = aoConcluirFase((numero, resultado) => storeAutenticacao.enviarFase(numero, resultado))
  const conta = storeAutenticacao.carregar()
  window.addEventListener('pointerdown', aoInteragir)
  window.addEventListener('keydown', aoInteragir)

  const [{ criarJogo }, { Som }] = await Promise.all([import('~/game/Jogo'), import('~/game/Som')])
  if (desmontado || !palco.value) return
  som = new Som()
  som.trilha('menu') // começa no primeiro clique/tecla (regra do navegador)
  if (import.meta.dev) window.__som = som // só pra testar no navegador
  mudo.value = som.mudo
  const criado = await criarJogo(
    palco.value,
    (novo) => Object.assign(estado, novo),
    aoSomDoJogo
  )
  // Página saiu enquanto o jogo carregava (ex: hot reload)
  if (desmontado) return criado.destruir()
  jogo = criado
  controlesJogo.value = markRaw(criado.controles)
  await conta
  if (desmontado) return
  usarAjustesDaConta()
  carregando.value = false
})

onBeforeUnmount(() => {
  desmontado = true
  pararDeOuvirFases?.()
  window.removeEventListener('pointerdown', aoInteragir)
  window.removeEventListener('keydown', aoInteragir)
  jogo?.destruir()
  som?.destruir()
})
</script>

<style lang="sass" scoped>
// Paleta da identidade "Ruas" (Figma)
$lima: #b5e48c
$rosa: #f72585
$azul: #4cc9f0
$teal: #1f6f6b
$concreto: #2b2d42
$noite: #12131c

.jogo
  position: fixed
  inset: 0
  overflow: hidden
  background: $noite
  font-family: 'Rubik', system-ui, sans-serif
  color: #1e1e1e
  user-select: none

.palco
  position: relative
  z-index: 1
  width: 100%
  height: 100%

// --- Sombreado por cima do beco 3D

.sombreado
  position: absolute
  inset: 0
  z-index: 1
  pointer-events: none
  background: linear-gradient(90deg, rgba($noite, 0.7) 0%, rgba($noite, 0.35) 38%, transparent 60%), radial-gradient(ellipse 80% 75% at 55% 50%, transparent 60%, rgba($noite, 0.75) 100%)
  animation: aparecer 1s ease-out

.velocidade
  position: absolute
  inset: 0
  z-index: 1
  pointer-events: none
  background: repeating-linear-gradient(90deg, transparent 0 60px, rgba(255, 255, 255, 0.12) 60px 61px, transparent 61px 140px, rgba($azul, 0.12) 140px 141px, transparent 141px 210px)
  background-size: 100% 300px
  mask-image: radial-gradient(ellipse 45% 55% at 50% 50%, transparent 30%, #000 75%)
  animation: velocidade 0.18s linear infinite, aparecer 0.3s ease-out 0.45s both

// --- Menu

.menu
  position: absolute
  left: 0
  bottom: 0
  z-index: 2
  width: 50%
  display: flex
  flex-direction: column
  align-items: center
  gap: 14px
  padding: 0 16px 9vh
  pointer-events: none
  > *
    pointer-events: auto

.logo-em-pe
  display: none

.titulo-oculto
  position: absolute
  width: 1px
  height: 1px
  overflow: hidden
  clip: rect(0 0 0 0)

.area-botao
  position: relative
  perspective: 600px
  padding: 24px 40px
  // A entrada fica no invólucro: no botão ela rodava de novo (do zero, invisível) toda vez
  // que o hover tirava e devolvia a animação, e o Jogar "sumia" ao tirar o mouse
  animation: botao-entrar 0.7s cubic-bezier(0.2, 1.4, 0.4, 1) 0.35s both

.jogar
  position: relative
  display: flex
  align-items: center
  gap: 14px
  padding: 14px 56px 18px 64px
  overflow: hidden
  font-family: 'Knewave', 'Rubik', sans-serif
  font-size: clamp(30px, 3.2vw, 44px)
  letter-spacing: 2px
  text-transform: uppercase
  color: $noite
  background: $lima
  border: 4px solid $noite
  border-radius: 18px 10px 20px 12px
  box-shadow: 6px 6px 0 $rosa, 0 0 28px rgba($lima, 0.4)
  transform: translate(var(--tx, 0), var(--ty, 0)) rotateX(var(--rx, 0)) rotateY(var(--ry, 0)) rotate(-2deg)
  transform-style: preserve-3d
  cursor: pointer
  transition: transform 0.18s ease-out, box-shadow 0.2s ease
  animation: pulsar 2.4s ease-in-out 1.2s infinite
  // brilho de spray passando de tempos em tempos
  &::after
    content: ''
    position: absolute
    inset: 0
    background: linear-gradient(110deg, transparent 35%, rgba(#fff, 0.55) 50%, transparent 65%)
    transform: translateX(-120%)
    animation: reflexo 3.2s ease-in-out 1.6s infinite
    pointer-events: none
  .tinta
    position: absolute
    inset: -10%
    background: radial-gradient(circle at 20% 50%, $rosa 0 30%, transparent 31%), radial-gradient(circle at 55% 40%, $rosa 0 34%, transparent 35%), radial-gradient(circle at 85% 60%, $rosa 0 30%, transparent 31%), $rosa
    clip-path: circle(0% at 0% 50%)
    transition: clip-path 0.45s cubic-bezier(0.3, 0.9, 0.3, 1)
  .texto, .lata
    position: relative
  .texto
    transition: color 0.2s, text-shadow 0.2s
  .lata
    width: 30px
    height: 30px
    fill: currentColor
    transform: rotate(18deg)
    transition: transform 0.25s ease
  &.ativo
    color: #fff
    box-shadow: 10px 10px 0 $azul, 0 0 56px rgba($rosa, 0.7)
    animation: none
    .tinta
      clip-path: circle(150% at 0% 50%)
    .texto
      text-shadow: 3px 3px 0 $noite
      animation: tremer 0.25s ease-in-out infinite alternate
    .lata
      transform: rotate(-24deg) translateY(-3px)
      animation: sacudir 0.18s ease-in-out infinite alternate
  &.apertado
    transform: translate(var(--tx, 0), var(--ty, 0)) rotate(-2deg) scale(0.9)
    box-shadow: 2px 2px 0 $azul, 0 0 80px rgba($lima, 0.9)
  &:focus-visible
    outline: 3px dashed $azul
    outline-offset: 6px

.respingo
  position: absolute
  margin: -3px 0 0 -3px
  border-radius: 50%
  pointer-events: none
  box-shadow: 0 0 8px currentColor
  animation: respingar ease-out forwards

.dica
  font-family: 'Permanent Marker', cursive
  font-size: 16px
  color: rgba(#fff, 0.65)
  animation: aparecer 0.6s ease-out 0.9s both
  b
    color: $azul
    font-weight: 400
    text-shadow: 0 0 12px rgba($azul, 0.7)

// Saída: botão cai
.abrir-ajustes
  display: flex
  align-items: center
  gap: 8px
  margin-top: 4px
  padding: 8px 18px
  border: 2px solid rgba(#fff, 0.25)
  border-radius: 10px
  background: rgba($noite, 0.55)
  backdrop-filter: blur(6px)
  color: #fff
  font-family: 'Barlow Condensed', sans-serif
  font-size: 18px
  font-weight: 700
  letter-spacing: 2px
  text-transform: uppercase
  cursor: pointer
  animation: aparecer 0.6s ease-out 1.1s both
  transition: border-color 0.15s, color 0.15s, transform 0.15s
  svg
    width: 20px
    height: 20px
    fill: currentColor
    transition: transform 0.4s ease
  &:hover, &:focus-visible
    outline: none
    border-color: $azul
    color: $azul
    transform: rotate(-1.5deg)
    svg
      transform: rotate(90deg)

.conta
  display: flex
  align-items: center
  gap: 10px
  margin-top: 2px
  font-family: 'Barlow Condensed', sans-serif
  font-size: 17px
  font-weight: 600
  letter-spacing: 1.5px
  text-transform: uppercase
  color: rgba(#fff, 0.8)
  animation: aparecer 0.6s ease-out 1.15s both
  .quem
    display: flex
    align-items: center
    gap: 6px
    padding: 6px 12px
    border-radius: 9px
    background: rgba($noite, 0.55)
    backdrop-filter: blur(6px)
    b
      color: $lima
      text-transform: none
      letter-spacing: 0.5px
  .moeda
    width: 14px
    height: 14px
    margin-left: 6px
    border-radius: 50%
    background: radial-gradient(circle at 35% 30%, #fff6b0, #f7c948 45%, #c98b12)
    box-shadow: 0 0 8px rgba(#f7c948, 0.6)
  button
    padding: 6px 12px
    border: 2px solid rgba(#fff, 0.25)
    border-radius: 9px
    background: rgba($noite, 0.55)
    color: #fff
    font: inherit
    letter-spacing: inherit
    text-transform: uppercase
    cursor: pointer
    transition: border-color 0.15s, color 0.15s
    &:hover, &:focus-visible
      outline: none
      border-color: $rosa
      color: $rosa
  .entrar
    border-color: rgba($lima, 0.6)
    color: $lima

.assinatura
  position: absolute
  left: 20px
  bottom: 18px
  z-index: 3
  font-family: 'Barlow Condensed', sans-serif
  font-size: 15px
  font-weight: 600
  letter-spacing: 2px
  text-transform: uppercase
  color: rgba(#fff, 0.55)
  text-decoration: none
  animation: aparecer 0.6s ease-out 1.2s both
  b
    color: $lima
  &:hover
    color: #fff

.menu.saindo
  .area-botao, .dica, .abrir-ajustes, .conta
    animation: sair-baixo 0.4s ease-in forwards

.menu-leave-active
  transition: opacity 0.3s
.menu-leave-to
  opacity: 0

// --- Som

.botao-som
  position: absolute
  right: 20px
  bottom: 20px
  z-index: 3
  display: grid
  place-items: center
  width: 48px
  height: 48px
  color: #fff
  background: rgba($concreto, 0.7)
  border: 2px solid rgba(#fff, 0.15)
  border-radius: 50%
  backdrop-filter: blur(6px)
  cursor: pointer
  transition: border-color 0.2s, color 0.2s
  svg
    width: 24px
    height: 24px
    fill: currentColor
  .onda
    fill: none
    stroke: currentColor
    stroke-width: 2
    stroke-linecap: round
  &:hover
    color: $lima
    border-color: $lima
  &.desligado
    color: rgba(#fff, 0.5)

.modo-jogando .botao-som
  top: 16px
  bottom: auto

// --- Carregando

// --- HUD do jogo (ainda provisório)

.hud, .ajuda
  position: absolute
  z-index: 2
  left: 16px
  padding: 10px 14px
  background: rgba(#12131c, 0.62)
  border: 1px solid rgba(#fff, 0.1)
  border-radius: 10px
  backdrop-filter: blur(6px)
  color: rgba(#fff, 0.8)
  font-family: 'Barlow Condensed', sans-serif
  font-size: 15px
  letter-spacing: 0.3px
  line-height: 1.5
  pointer-events: none
  b
    color: $lima
    font-weight: 700

.hud // dados técnicos: canto de baixo à direita, pra não brigar com o HUD da fase
  top: auto
  left: auto
  right: 16px
  bottom: 16px
  padding: 6px 10px
  background: rgba(#12131c, 0.6)
  color: rgba(#fff, 0.75)
  font-size: 11px
  line-height: 1.5

.titulo
  font-weight: 600

.ajuda
  bottom: 16px

.dica-porta
  position: absolute
  z-index: 2
  left: 50%
  bottom: 22%
  transform: translateX(-50%)
  padding: 10px 18px
  background: rgba(18, 19, 28, 0.82)
  border: 2px solid #b5e48c
  border-radius: 10px
  color: #f4f4f4
  font-family: 'Permanent Marker', sans-serif
  font-size: 18px
  letter-spacing: 0.5px
  pointer-events: none
  white-space: nowrap

.aviso
  font-weight: 600

// --- Placar da fase (moedas e caixas)

.pego
  position: absolute
  z-index: 4
  inset: 0
  display: flex
  flex-direction: column
  align-items: center
  justify-content: center
  background: radial-gradient(circle, rgba(#ff2030, 0.08) 30%, rgba(#ff2030, 0.45))
  pointer-events: none
  p
    font-family: 'Anton', sans-serif
    letter-spacing: 4px
    font-size: clamp(56px, 12vw, 140px)
    color: #fff
    text-shadow: 6px 6px 0 #ff2030, 0 0 40px #ff2030
    animation: tremer 0.12s ease-in-out infinite alternate
  small
    font-family: 'Barlow Condensed', sans-serif
    font-size: 22px
    font-weight: 600
    letter-spacing: 2px
    text-transform: uppercase
    color: #fff

.hud-fase
  transition: opacity 0.2s
  &.escondido
    opacity: 0

.pego-enter-active, .pego-leave-active
  transition: opacity 0.2s
.pego-enter-from, .pego-leave-to
  opacity: 0

// --- Resultado da fase

.resultado
  position: absolute
  z-index: 5
  inset: 0
  display: flex
  align-items: center
  justify-content: center
  padding: 16px
  background: rgba($noite, 0.72)
  backdrop-filter: blur(4px)

.cartao
  width: min(440px, 100%)
  padding: 28px 28px 24px
  background: #1b1730
  border: 3px solid $rosa
  border-radius: 18px
  box-shadow: 10px 10px 0 $azul
  color: #f4f4f4
  font-family: 'Rubik', sans-serif
  text-align: center
  .nome
    font-family: 'Permanent Marker', cursive
    color: $azul
    font-size: 18px
  h2
    margin: 4px 0 18px
    font-family: 'Knewave', cursive
    font-size: 38px
    color: $lima
    text-shadow: 3px 3px 0 $noite
  ul
    list-style: none
    margin: 0 0 18px
    padding: 0
    display: grid
    gap: 10px
  li
    display: flex
    align-items: center
    gap: 10px
    padding: 10px 14px
    background: rgba(#fff, 0.05)
    border-radius: 10px
    font-size: 18px
    b
      margin-left: auto
      font-size: 22px
    &.cheio b
      color: $lima
  .icone
    width: 22px
    height: 22px
    &.moeda
      border-radius: 50%
      background: radial-gradient(circle at 40% 35%, #fff1a8, #ffc93c 55%, #c98a10)
    &.caixa
      border-radius: 3px
      background: #a8703c
      border: 3px solid #5a3416

.diamante
  display: flex
  align-items: center
  gap: 14px
  padding: 14px
  border: 2px dashed rgba(#fff, 0.2)
  border-radius: 12px
  font-size: 15px
  text-align: left
  opacity: 0.75
  .pedra
    flex: none
    width: 34px
    height: 46px
    clip-path: polygon(50% 0, 100% 40%, 50% 100%, 0 40%)
    background: linear-gradient(160deg, #e8fdff, #4cc9f0 60%, #1d6f9a)
    filter: grayscale(1) brightness(0.6)
  &.ganhou
    opacity: 1
    border: 2px solid $azul
    box-shadow: 0 0 24px rgba($azul, 0.45)
    .pedra
      filter: none
      animation: brilhar 1.2s ease-in-out infinite alternate
    b
      color: $azul

.tempo-final
  margin-top: 14px
  font-size: 15px
  b
    margin: 0 6px
    font-family: 'Knewave', cursive
    font-size: 26px
    font-weight: 400
    color: $lima
    font-variant-numeric: tabular-nums
  span
    font-size: 13px
    opacity: 0.7
  .novo
    padding: 2px 8px
    border-radius: 6px
    background: $rosa
    font-family: 'Permanent Marker', cursive
    opacity: 1

.pausa-enter-active
  transition: opacity 0.25s
  :deep(.cartao)
    transition: transform 0.4s cubic-bezier(0.2, 1.4, 0.4, 1)
.pausa-leave-active
  transition: opacity 0.18s
.pausa-enter-from, .pausa-leave-to
  opacity: 0
.pausa-enter-from :deep(.cartao)
  transform: scale(0.85) rotate(-4deg)

.recorde
  margin-top: 14px
  font-size: 13px
  opacity: 0.7

.acoes
  display: flex
  gap: 10px
  margin-top: 20px
  justify-content: center
  flex-wrap: wrap

.botao-fim
  padding: 12px 18px
  border: 2px solid rgba(#fff, 0.3)
  border-radius: 10px
  background: transparent
  color: #fff
  font-family: 'Permanent Marker', cursive
  font-size: 16px
  cursor: pointer
  transition: transform 0.15s, border-color 0.15s, box-shadow 0.15s, background 0.15s
  &:hover
    border-color: $rosa
    transform: translateY(-2px) rotate(-1deg)
    box-shadow: 3px 3px 0 $rosa
  &.principal
    border-color: $lima
    background: $lima
    color: $noite
    &:hover
      box-shadow: 4px 4px 0 $rosa
  kbd
    margin-left: 6px
    padding: 1px 6px
    border-radius: 4px
    background: rgba($noite, 0.2)
    font-size: 12px
  &:focus-visible
    outline: 3px dashed $azul
    outline-offset: 3px

.resultado-enter-active
  transition: opacity 0.3s
  .cartao
    transition: transform 0.4s cubic-bezier(0.2, 1.4, 0.4, 1)
.resultado-enter-from
  opacity: 0
  .cartao
    transform: scale(0.8) rotate(-3deg)

@keyframes brilhar
  from
    transform: scale(1)
    filter: drop-shadow(0 0 4px #4cc9f0)
  to
    transform: scale(1.12)
    filter: drop-shadow(0 0 14px #4cc9f0)

// --- Carregando a fase (depois do portal)

.carregando-fase
  position: absolute
  inset: 0
  z-index: 8
  display: grid
  place-items: center
  overflow: hidden
  background: #0b0b11
  color: #fff
  text-align: center
  // trama de pontinhos na cor da fase, nítida, sumindo pras bordas
  .trama
    position: absolute
    inset: 0
    background-image: radial-gradient(circle, color-mix(in srgb, var(--cor) 55%, transparent) 1.2px, transparent 1.6px)
    background-size: 22px 22px
    background-position: center
    mask-image: radial-gradient(ellipse 50% 50% at 50% 46%, #000 10%, transparent 80%)
    opacity: 0.35
  .conteudo
    position: relative
    display: flex
    flex-direction: column
    align-items: center
    gap: 14px
    padding: 24px
    margin-top: -6vh
  .numero
    font-family: 'Barlow Condensed', sans-serif
    font-size: 15px
    font-weight: 700
    letter-spacing: 6px
    text-transform: uppercase
    color: var(--cor)
  .logo-loja
    width: min(70vw, 380px)
    filter: drop-shadow(0 6px 0 rgba(#000, 0.45))
    animation: flutuar 2.6s ease-in-out infinite alternate
  h2
    font-family: 'Knewave', 'Rubik', sans-serif
    font-size: clamp(38px, 8vw, 64px)
    font-weight: 400
    line-height: 1
    color: $lima
    text-shadow: 3px 3px 0 $noite
  // embaixo: a moeda do jogo girando e a dica
  &.carregando-jogo
    --cor: #{$lima}
    .logo-loja
      width: min(68vw, 400px)
  .rodape-carregando
    position: absolute
    bottom: max(7vh, 28px)
    left: 50%
    display: flex
    align-items: center
    gap: 12px
    max-width: calc(100% - 32px)
    transform: translateX(-50%)
  .moeda-girando
    flex: none
    display: grid
    place-items: center
    width: 26px
    height: 26px
    border: 2px solid #b87412
    border-radius: 50%
    background: radial-gradient(circle at 35% 30%, #fff3b0, #ffcf3a 40%, #e09a14 75%)
    font-family: 'Anton', sans-serif
    font-size: 13px
    color: #8a5206
    animation: girar-moeda 1.1s linear infinite
  .dica-carregando
    font-family: 'Barlow Condensed', sans-serif
    font-size: 16px
    font-weight: 600
    letter-spacing: 0.5px
    text-align: left
    color: rgba(#fff, 0.6)

// entra e sai num fade suave (o texto sobe de leve ao entrar)
.portal-enter-active
  transition: opacity 0.4s ease
  .conteudo
    transition: opacity 0.5s ease 0.1s, transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) 0.1s
.portal-enter-from
  opacity: 0
  .conteudo
    opacity: 0
    transform: translateY(10px)
.portal-leave-active
  transition: opacity 0.5s ease
.portal-leave-to
  opacity: 0

@keyframes girar-moeda
  from
    transform: perspective(200px) rotateY(0)
  to
    transform: perspective(200px) rotateY(360deg)

@keyframes flutuar
  from
    transform: translateY(-3px)
  to
    transform: translateY(3px)

// --- Celular (toque): HUD técnico e dica da porta saem do caminho dos polegares

.toque
  -webkit-touch-callout: none
  -webkit-tap-highlight-color: transparent
  .palco
    touch-action: none
  .hud
    left: 12px
    right: auto
    top: calc(150px + env(safe-area-inset-top))
    bottom: auto
  .dica-porta
    bottom: auto
    top: 34%
    font-size: 16px
  .assinatura
    bottom: calc(18px + env(safe-area-inset-bottom))
  .botao-som
    bottom: calc(20px + env(safe-area-inset-bottom))

// --- Celular em pé: botão embaixo, centralizado

@media (max-aspect-ratio: 1/1)
  .logo-em-pe
    position: fixed
    top: calc(5vh + env(safe-area-inset-top))
    left: 50%
    display: block
    width: min(62vw, 300px)
    transform: translateX(-50%) rotate(-4deg)
    filter: drop-shadow(0 0 18px rgba($lima, 0.35))
    pointer-events: none
    animation: aparecer 0.8s ease-out 0.2s both
  .menu.saindo .logo-em-pe
    animation: sair-cima 0.4s ease-in forwards
  .menu
    width: 100%
    padding-bottom: calc(max(8vh, 96px) + env(safe-area-inset-bottom)) // longe do "Criado por" e do som
  .sombreado
    background: linear-gradient(180deg, rgba($noite, 0.7) 0%, transparent 40%, rgba($noite, 0.7) 100%)

// --- Animações

@keyframes velocidade
  to
    background-position: 0 -300px

@keyframes aparecer
  from
    opacity: 0

@keyframes botao-entrar
  from
    opacity: 0
    transform: rotate(-12deg) scale(0.4)

@keyframes pulsar
  0%, 100%
    box-shadow: 6px 6px 0 $rosa, 0 0 24px rgba($lima, 0.35)
  50%
    box-shadow: 6px 6px 0 $rosa, 0 0 48px rgba($lima, 0.7)

@keyframes tremer
  from
    transform: rotate(-2deg)
  to
    transform: rotate(2deg)

@keyframes sair-cima
  to
    opacity: 0
    transform: translate(-50%, -30vh) rotate(-10deg)

@keyframes sair-baixo
  to
    opacity: 0
    transform: translateY(40vh) rotate(6deg)

@keyframes respingar
  to
    opacity: 0
    transform: translate(var(--dx), var(--dy)) scale(0.3)

@keyframes reflexo
  0%, 60%
    transform: translateX(-120%)
  100%
    transform: translateX(120%)

@keyframes sacudir
  from
    margin-top: -2px
  to
    margin-top: 2px

</style>
