// Catálogo dos sons do Ratel: o que o jogo toca (SonsPersonagem.js) e o que a tela /sons mostra.
// Pra ajustar volume/variação/chance, mexa aqui. Os arquivos ficam em public/sons/ratel/<id>-<n>.mp3
// e foram gerados na ElevenLabs (scripts e pedidos em ferramentas/sons/).
//
// volume: ganho base · tom: variação de afinação sorteada (±) · chance: só voz, chance de falar na ação

export const PASTA_SONS = '/sons/ratel/'
export const VOZ_ELEVENLABS = { id: 'TFKCCd890WuwEO1XpALx', nome: 'Ratel Smith', modelo: 'eleven_v3' }

export const GRUPOS = [
  { id: 'movimento', nome: 'Movimento', descricao: 'Foley do corpo: passos, pulos, pouso, giro' },
  { id: 'voz', nome: 'Voz do Ratel', descricao: 'Vocalizações da voz "Ratel Smith" (Voice Design + Eleven v3)' },
  { id: 'objetos', nome: 'Objetos', descricao: 'Moeda, caixa e apito (ferramentas/sons/pedidos-objetos.json)' },
  { id: 'policial', nome: 'Sargento Tonhão', descricao: 'Voz própria (Voice Design 2aGdcDGD6vHvIAeUjvtY) + passos e cassetete (ferramentas/sons/pedidos-npc.json)' },
  { id: 'jacare', nome: 'Jacaré Bocão', descricao: 'Voz própria (Voice Design f5UDEIE4o7He0kc6o4nj) + passos, rugido e soco (ferramentas/sons/pedidos-npc.json)' }
]

export const SONS = [
  {
    id: 'passo-andar', nome: 'Passo andando', grupo: 'movimento', qtd: 10, volume: 0.32, tom: 0.06,
    quando: 'Cada vez que um pé encosta no chão andando (contato real do osso do pé)',
    prompt: 'Footsteps of a small sturdy cartoon animal with padded paws walking on wet city asphalt at night, steady pace, close mic, dry, isolated'
  },
  {
    id: 'passo-correr', nome: 'Passo correndo', grupo: 'movimento', qtd: 10, volume: 0.38, tom: 0.06,
    quando: 'Cada pisada correndo (Shift)',
    prompt: 'Fast running footsteps of a small sturdy cartoon animal with padded paws on wet asphalt, tiny jingle of metal tools on a leather belt'
  },
  {
    id: 'pulo', nome: 'Pulo', grupo: 'movimento', qtd: 3, volume: 0.5, tom: 0.05,
    quando: 'Saiu do chão (não toca a cada aperto do espaço)',
    prompt: 'Cartoon platformer character jump takeoff: quick springy push off with a short airy whoosh and a cloth bandana flutter'
  },
  {
    id: 'pulo-duplo', nome: 'Pulo duplo', grupo: 'movimento', qtd: 3, volume: 0.55, tom: 0.04,
    quando: 'Segundo pulo no ar (cambalhota)',
    prompt: 'Cartoon platformer double jump in mid air: bright rising swoosh with a fast somersault flip whoosh'
  },
  {
    id: 'aterrissar', nome: 'Pouso leve', grupo: 'movimento', qtd: 3, volume: 0.45, tom: 0.06,
    quando: 'Tocou o chão vindo de um pulo normal (volume cresce com a velocidade)',
    prompt: 'A small cartoon animal landing softly on asphalt after a jump, short padded thump with a light cloth rustle'
  },
  {
    id: 'aterrissar-pesado', nome: 'Pouso pesado', grupo: 'movimento', qtd: 3, volume: 0.7, tom: 0.04,
    quando: 'Tocou o chão caindo rápido (queda grande)',
    prompt: 'A sturdy cartoon animal landing hard on concrete after a big fall, heavy punchy thud, dust puff, tools rattling on a leather belt'
  },
  {
    id: 'giro', nome: 'Giro', grupo: 'movimento', qtd: 3, volume: 0.6, tom: 0.04,
    quando: 'Começou o giro (E / F / clique)',
    prompt: 'Cartoon spin attack: fast whirling tornado whoosh spinning in place, rising pitch, cloth and tail swishing'
  },
  {
    id: 'derrapar', nome: 'Derrapada', grupo: 'movimento', qtd: 2, volume: 0.4, tom: 0.05,
    quando: 'Correndo e virou pro lado contrário de repente',
    prompt: 'Cartoon character skidding to a quick stop on wet asphalt, short scrape squeak of padded paws'
  },
  {
    id: 'queda', nome: 'Caindo no vazio', grupo: 'movimento', qtd: 2, volume: 0.45, tom: 0,
    quando: 'Despencou do mapa (junto com o grito)',
    prompt: 'Classic cartoon falling whistle, descending slide whistle as a character falls down a deep pit'
  },
  {
    id: 'reaparecer', nome: 'Reaparecer', grupo: 'movimento', qtd: 2, volume: 0.45, tom: 0.03,
    quando: 'Voltou no checkpoint depois de cair',
    prompt: 'Cartoon character respawn: quick magical poof with a soft sparkle shimmer and a bouncy pop'
  },
  {
    id: 'voz-pulo', nome: 'Esforço do pulo', grupo: 'voz', qtd: 6, volume: 0.55, tom: 0.03, voz: true, chance: 0.3,
    quando: 'Junto com o pulo, às vezes', falas: ['Hup!', 'Hup!', 'Upa!', 'Upa!', 'Ha!', 'Ha!']
  },
  {
    id: 'voz-pulo-duplo', nome: 'Pulo duplo', grupo: 'voz', qtd: 4, volume: 0.6, tom: 0.03, voz: true, chance: 0.55,
    quando: 'Junto com o pulo duplo, às vezes', falas: ['Uhul!', 'Uhul!', 'Ho-ha!', 'Ho-ha!']
  },
  {
    id: 'voz-giro', nome: 'Grito do giro', grupo: 'voz', qtd: 4, volume: 0.6, tom: 0.03, voz: true, chance: 0.5,
    quando: 'Junto com o giro, às vezes', falas: ['Hyaa!', 'Hyaa!', 'Rrrá!', 'Rrrá!']
  },
  {
    id: 'voz-pouso-pesado', nome: 'Pouso pesado', grupo: 'voz', qtd: 1, volume: 0.55, tom: 0.03, voz: true, chance: 0.5,
    quando: 'Depois de uma queda grande, às vezes', falas: ['Uff!']
  },
  {
    id: 'voz-queda', nome: 'Grito da queda', grupo: 'voz', qtd: 4, volume: 0.65, tom: 0, voz: true, chance: 1,
    quando: 'Despencou do mapa', falas: ['Uaaaa!', 'Uaaaa!', 'Opa, opa, opa… uaaa!', 'Opa, opa, opa… uaaa!']
  },
  {
    id: 'voz-voltar', nome: 'Voltou da queda', grupo: 'voz', qtd: 3, volume: 0.55, tom: 0, voz: true, chance: 0.6,
    quando: 'Logo depois de reaparecer', falas: ['Aff…', 'De novo.', 'De novo.']
  },
  {
    id: 'voz-comemorar', nome: 'Comemoração', grupo: 'voz', qtd: 6, volume: 0.7, tom: 0, voz: true, chance: 1,
    quando: 'Entrou no portal do fim da fase', falas: ['Isso aí!', 'Isso aí!', 'É nóis!', 'É nóis!', 'Heh heh, moleza!', 'Heh heh, moleza!']
  },
  {
    id: 'voz-ocioso', nome: 'Parado esperando', grupo: 'voz', qtd: 4, volume: 0.5, tom: 0, voz: true, chance: 1,
    quando: '14 s parado (depois a cada 30 s)', falas: ['(bocejo)', 'E aí, vai ficar parado?', 'E aí, vai ficar parado?', '(cantarolando)']
  }
]

SONS.push(
  {
    id: 'moeda', nome: 'Pegou moeda', grupo: 'objetos', qtd: 3, volume: 0.42, tom: 0.04,
    quando: 'Encostou numa moeda (o tom sobe um pouco em sequência rápida)',
    prompt: 'Classic cartoon platformer coin pickup: a bright short golden metallic chime, two quick rising bell notes'
  },
  {
    id: 'caixa-quebra', nome: 'Caixa quebrando', grupo: 'objetos', qtd: 3, volume: 0.6, tom: 0.06,
    quando: 'Quebrou uma caixa (giro, pulo em cima ou cabeçada)',
    prompt: 'Cartoon platformer wooden crate smashing: punchy crisp wood crack and splinter burst'
  },
  {
    id: 'moeda-espantada', nome: 'Moeda espantada', grupo: 'objetos', qtd: 2, volume: 0.55, tom: 0.05,
    quando: 'Girou em cima da moeda: ela voa longe (e não conta)',
    prompt: 'A single metal coin struck hard and flung away spinning: sharp metallic clink then a whooshing spin'
  },
  {
    id: 'apito', nome: 'Apito do policial', grupo: 'objetos', qtd: 2, volume: 0.45, tom: 0.03,
    quando: 'A lanterna do policial achou o Ratel: ele apita e vem correndo',
    prompt: 'Police officer blowing a short sharp referee whistle twice, alert, urgent, cartoon'
  }
)

// Personagens da fase: tocam pelo evento 'npc' ({ id, volume }); o volume já vem pela distância
SONS.push(
  { id: 'pol-passo', nome: 'Passo (andando)', grupo: 'policial', qtd: 4, volume: 0.5, tom: 0.06, quando: 'Cada passo da ronda (some com a distância)' },
  { id: 'pol-corre', nome: 'Passo (correndo)', grupo: 'policial', qtd: 6, volume: 0.55, tom: 0.06, quando: 'Correndo atrás do Ratel' },
  { id: 'pol-cassetete', nome: 'Cassetete', grupo: 'policial', qtd: 3, volume: 0.7, tom: 0.05, quando: 'O golpe (zunido + pancada)' },
  { id: 'pol-radio', nome: 'Rádio', grupo: 'policial', qtd: 2, volume: 0.35, tom: 0.03, quando: 'Chiado do rádio de vez em quando na ronda' },
  { id: 'pol-queda', nome: 'Derrubado', grupo: 'policial', qtd: 2, volume: 0.7, tom: 0.04, quando: 'Levou o giro / pulo na cabeça e voou' },
  { id: 'pol-voz-alerta', nome: 'Voz: viu o Ratel', grupo: 'policial', qtd: 5, volume: 0.75, tom: 0.02, quando: '"Ei! Parado aí!", "Volta aqui!", "Pega ladrão!"' },
  { id: 'pol-voz-golpe', nome: 'Voz: golpe', grupo: 'policial', qtd: 3, volume: 0.75, tom: 0.02, quando: '"Toma!", "Teje preso!"' },
  { id: 'pol-voz-derrubado', nome: 'Voz: derrubado', grupo: 'policial', qtd: 4, volume: 0.75, tom: 0.02, quando: '"Ai, minha pança!", "Uooooh!"' },
  { id: 'pol-voz-ronda', nome: 'Voz: ronda', grupo: 'policial', qtd: 4, volume: 0.55, tom: 0.02, quando: 'Resmungo na ronda, de vez em quando' },
  { id: 'pol-voz-desiste', nome: 'Voz: desistiu', grupo: 'policial', qtd: 4, volume: 0.65, tom: 0.02, quando: 'Perdeu o Ratel de vista e volta pra ronda' },
  { id: 'jac-passo', nome: 'Passo', grupo: 'jacare', qtd: 3, volume: 0.6, tom: 0.05, quando: 'Pisada pesada com garra' },
  { id: 'jac-rugido', nome: 'Rugido', grupo: 'jacare', qtd: 2, volume: 0.7, tom: 0.04, quando: 'Viu o Ratel' },
  { id: 'jac-soco', nome: 'Soco', grupo: 'jacare', qtd: 3, volume: 0.8, tom: 0.05, quando: 'A porrada' },
  { id: 'jac-celular', nome: 'Celular', grupo: 'jacare', qtd: 2, volume: 0.4, tom: 0.03, quando: 'Distraído no celular (toque na tela + notificação)' },
  { id: 'jac-mandibula', nome: 'Mandíbula', grupo: 'jacare', qtd: 2, volume: 0.55, tom: 0.05, quando: 'Estalo da bocarra ao voltar pro posto' },
  { id: 'jac-voz-alerta', nome: 'Voz: viu o Ratel', grupo: 'jacare', qtd: 6, volume: 0.8, tom: 0.02, quando: '"Ô, ô, ô! Aonde pensa que vai?", "Aqui não, parceiro!", "Tu não tá na lista, não!"' },
  { id: 'jac-voz-golpe', nome: 'Voz: golpe', grupo: 'jacare', qtd: 4, volume: 0.8, tom: 0.02, quando: '"Rrrá!", "Volta pro fim da fila!"' },
  { id: 'jac-voz-distraido', nome: 'Voz: distraído', grupo: 'jacare', qtd: 3, volume: 0.5, tom: 0.02, quando: '"Olha esse meme", cantarolando' },
  { id: 'jac-voz-volta', nome: 'Voz: volta a olhar', grupo: 'jacare', qtd: 2, volume: 0.55, tom: 0.02, quando: '"Hmm? Quem tá aí?" (aviso de que vai virar)' }
)

// Prévias do Voice Design (a 2 virou a voz "Ratel Smith")
export const VOZES_TESTADAS = [
  { id: 1, arquivo: '/sons/ratel/_vozes/voz-1.mp3', nota: 'Mais aguda (~314 Hz)' },
  { id: 2, arquivo: '/sons/ratel/_vozes/voz-2.mp3', nota: 'Mais grave e casca-grossa (~262 Hz) · em uso', emUso: true },
  { id: 3, arquivo: '/sons/ratel/_vozes/voz-3.mp3', nota: 'Meio-termo, dicção mais limpa (~296 Hz)' }
]

export const POR_ID = Object.fromEntries(SONS.map((s) => [s.id, s]))
