import * as rua from './rua'
import * as fachada from './fachada'
import * as lojas from './lojas'
import * as portas from './portas'
import * as portais from './portais'
import * as cidade from './cidade'
import { fachadaLoja } from './fachadaLoja'
import * as ambiente from './ambiente'
import * as beco from './beco'
import * as arcade from './arcade'
import * as temas from './temas'
import * as inimigos from './inimigos'

// Catálogo de todos os componentes do jogo (o que aparece em /componentes).
// Pra criar um componente novo: exporte um objeto { id, nome, categoria, opcoes, criar }
// num destes arquivos — ele entra aqui sozinho.

export const CATEGORIAS = ['Rua', 'Móveis', 'Fachada', 'Portas', 'Luz', 'Portais', 'Prédios', 'Cidade', 'Ambiente', 'Arcade', 'Coletáveis', 'Inimigos']

const todos = [rua, lojas, fachada, portas, portais, cidade, beco, ambiente, arcade, temas, inimigos, { fachadaLoja }]
  .flatMap((modulo) => Object.values(modulo))
  .filter((c) => c && typeof c.criar === 'function' && c.id)

export const COMPONENTES = Object.fromEntries(todos.map((c) => [c.id, c]))

// Uma entrada por variação: o componente com as opções padrão + cada variante declarada
export const CATALOGO = todos
  .flatMap((c) => [
    { chave: c.id, nome: c.nome, categoria: c.categoria, componente: c, opcoes: {} },
    ...(c.variantes ?? []).map((v, i) => ({ chave: `${c.id}-${i + 1}`, nome: v.nome, categoria: c.categoria, componente: c, opcoes: v.opcoes, variante: true }))
  ])
  .sort((a, b) => CATEGORIAS.indexOf(a.categoria) - CATEGORIAS.indexOf(b.categoria))
