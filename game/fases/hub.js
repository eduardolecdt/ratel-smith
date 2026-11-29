import * as THREE from 'three'
import { FUNDO } from '../Fase'
import { texturaCeu } from './texturasNeon'
import { colocar, mesclarEstaticos } from '../componentes/colocar'
import { LOJAS, PALETA } from '../componentes/kit'
import { fachadaLoja } from '../componentes/fachadaLoja'
import { escotilhaChefao } from '../componentes/portais'
import { colunaTijolo } from '../componentes/fachada'
import { cacamba, pontoDeLixo, pilhaCaixotes, bueiro } from '../componentes/rua'
import { fioEletrico } from '../componentes/cidade'
import { chaoPatio, nevoaBaixa, brilhoCeu } from '../componentes/ambiente'

// Hub: pátio fechado de beco neon (identidade "Ruas" do Figma), no esquema de sala de portais:
// seis fachadas em hexágono, cada uma com uma loja — a porta da loja é o portal da fase.
// Este arquivo só DISTRIBUI componentes (game/componentes); o desenho de cada peça mora lá.

const APOTEMA = 9 // centro → fachada
const LADO = 2 * APOTEMA * Math.tan(Math.PI / 6)
const RAIO_CANTO = APOTEMA / Math.cos(Math.PI / 6)
const NEBLINA = 0x2e2b55

export function ambienteHub(cena) {
  cena.background = texturaCeu()
  cena.fog = new THREE.Fog(NEBLINA, 11, 42)
  cena.add(new THREE.HemisphereLight(0x9a98e8, 0x2a2030, 2.2))
  return { corSol: 0xa8b6ff, intensidadeSol: 1.3 }
}

export function anguloDoPortal(numero) {
  return Math.PI + ((numero - 1) * Math.PI * 2) / 6
}

function naBorda(angulo, raio) {
  return new THREE.Vector3(Math.sin(angulo) * raio, 0, Math.cos(angulo) * raio)
}

export function montarHub(f, { fases }) {
  const { cena } = f

  // --- Chão molhado (cilindro do pátio, com colisão), descendo até o fundo do abismo
  colocar(f, chaoPatio, { raio: RAIO_CANTO + 2, profundidade: -FUNDO })

  // --- Centro: escotilha do chefão, um ferrolho por fase (recolhe quando a fase é concluída)
  const concluidas = fases.filter((x) => x.concluido).length
  colocar(f, escotilhaChefao, {
    aberta: fases.length > 0 && concluidas === fases.length,
    travas: fases.map((fase) => ({ angulo: anguloDoPortal(fase.numero), cor: LOJAS[(fase.numero - 1) % LOJAS.length].cor, acesa: fase.concluido }))
  })

  // --- As seis lojas (fachadas) com portal
  const topos = []
  const luzesDePortal = []
  for (const fase of fases) {
    const loja = LOJAS[(fase.numero - 1) % LOJAS.length]
    const a = anguloDoPortal(fase.numero)
    const p = naBorda(a, APOTEMA)
    const g = colocar(
      f,
      fachadaLoja,
      { numero: fase.numero, nome: loja.nome, cor: loja.cor, liberado: fase.liberado, concluido: fase.concluido, base: FUNDO, largura: LADO },
      { x: p.x, z: p.z, rotY: a + Math.PI } // +z local aponta pro centro do pátio
    )
    const { portal, luz } = g.userData
    for (const t of g.userData.topos) topos.push(g.localToWorld(t.clone()))
    if (luz) luzesDePortal.push({ posicao: g.localToWorld(luz.clone()), cor: new THREE.Color(loja.cor) })
    f.portais.push({
      posicao: g.localToWorld(portal.entrada.clone()),
      frente: g.localToWorld(portal.frente.clone()),
      destino: fase.numero,
      liberado: fase.liberado,
      porta: portal.porta
    })
  }

  // --- Quinas: colunas de tijolo entre as lojas, com lixo e caixotes em volta
  const quinas = [cacamba, pontoDeLixo, pilhaCaixotes]
  for (let i = 0; i < 6; i++) {
    const a = anguloDoPortal(i + 1) + Math.PI / 6
    const c = naBorda(a, RAIO_CANTO + 0.4)
    const coluna = colocar(f, colunaTijolo, { altura: 8 + f.rand() * 5, base: FUNDO }, { x: c.x, z: c.z, rotY: a })
    topos.push(coluna.localToWorld(coluna.userData.topo.clone()))
    const p = naBorda(a, RAIO_CANTO - 1.7)
    colocar(f, quinas[i % 3], { grafite: null }, { x: p.x, z: p.z, rotY: a })
  }

  // --- Fios cruzando o pátio, alguns com lâmpadas penduradas
  topos.forEach((a, n) => {
    const b = topos[(n + 5) % topos.length]
    colocar(f, fioEletrico, { de: a.toArray(), ate: b.toArray(), lampadas: n % 3 === 0 ? 11 : 0 })
  })

  // --- Bueiros com vapor + névoa baixa
  for (const i of [0, 3]) {
    const p = naBorda(anguloDoPortal(i + 1) + Math.PI / 6, 5.2)
    colocar(f, bueiro, {}, { x: p.x, z: p.z })
  }
  colocar(f, nevoaBaixa, { modo: 'orbita' }) // gira em volta do centro do pátio

  // Brilho da cidade no céu (sem prédios: só a luz por trás dos telhados)
  for (const [cor, a] of [[PALETA.rosa, 0.6], [PALETA.azul, 2.6], [0xa64dff, 4.4]]) {
    const p = naBorda(a, 40)
    colocar(f, brilhoCeu, { cor }, { x: p.x, y: 16, z: p.z })
  }

  // Pool fixo de 2 luzes que acompanham os portais mais próximos do jogador.
  // Cada PointLight custa em todo pixel de todo material; e mudar a quantidade recompila shaders.
  const pool = [0, 1].map(() => {
    const luz = new THREE.PointLight(0xffffff, 0, 9, 2)
    cena.add(luz)
    return luz
  })
  const INTENSIDADE_PORTAL = 16
  f.seguirJogador = (p) => {
    const perto = luzesDePortal.map((l) => ({ l, d: Math.hypot(l.posicao.x - p.x, l.posicao.z - p.z) })).sort((a, b) => a.d - b.d)
    pool.forEach((luz, i) => {
      const alvo = perto[i]
      if (!alvo) return void (luz.intensity = 0)
      luz.position.copy(alvo.l.posicao)
      luz.color.copy(alvo.l.cor)
      // some suave com a distância: a troca de portal no pool não dá "estalo"
      luz.intensity = INTENSIDADE_PORTAL * THREE.MathUtils.clamp(1 - (alvo.d - 5) / 6, 0, 1)
    })
  }

  mesclarEstaticos(cena)
  return { inicio: new THREE.Vector3(0, 1.6, 4.5), anguloCamera: 0 }
}

export function inicioVoltandoDe(numero) {
  const a = anguloDoPortal(numero)
  const p = naBorda(a, APOTEMA - 3.2)
  return { inicio: new THREE.Vector3(p.x, 1.2, p.z), anguloCamera: a }
}
