// Traçado de uma fase em "tartaruga": a rota anda pra frente, vira, sobe degrau, pula vão.
// Matemática pura (sem THREE): devolve onde vai cada bloco de chão, cada praça e as amostras
// da linha central — o mapa usa isso pra distribuir os componentes.
//
// Ângulo a: direção (sin a, cos a) no plano xz. a = π anda pra -z. Curva positiva = esquerda.
// Comandos:
//   ['reta', comprimento, { largura, predios }]
//   ['curva', graus, raio, { largura, predios }]
//   ['degraus', quantos, alturaDeCada (+ sobe / - desce), passo, { largura, predios }]
//   ['vao', comprimento]                         buraco de lado a lado: só pulando
//   ['buraco', comprimento, { lateral, raio, portal }]  trecho de rua com um buraco no asfalto (dá pra contornar)
//   ['parcour', [[vao, lateral, tamanho, dy]], vaoFinal]  sem chão: só pilares soltos no abismo
//                                                (vao = distância da beira anterior até o pilar)
//   ['movel', comprimento, { velocidade }]       vão atravessado por uma plataforma que vai e vem
//   ['portao', comprimento]                      trecho de rua com o muro e a porta do segurança no meio
//   ['avenida', largura, comprimento]            cruza uma avenida (com trânsito) de frente
//   ['ramal', graus, [comandos], { fim }]        rua lateral sem saída; fim: 'parede' | 'abismo'
//   ['praca', raio, grausDeSaida, { saida, ramais: [[graus, [comandos], { fim }]] }]
//                                                rotatória redonda; saida: false = fim da rota
// predios: 'ambos' | 'esq' | 'dir' | false (de que lado a rua tem prédio)

const GRAU = Math.PI / 180
const PASSO_CURVA = 8 * GRAU // cada bloco da curva gira no máximo isso

export const direcao = (a) => [Math.sin(a), Math.cos(a)]
// à direita de quem anda pra direção a
export const direita = (a) => [-Math.cos(a), Math.sin(a)]

export function tracarRota(comandos, { largura = 7, inicio = [0, 0], angulo = Math.PI, topo = 0, ramal = false } = {}) {
  let [x, z] = inicio
  let a = angulo
  let y = topo
  const blocos = []
  const pracas = []
  const amostras = []
  const avenidas = []
  const becos = [] // pontas sem saída dos ramais
  const pilares = [] // pilares do parcour: { x, z, a, topo, tamanho }
  const moveis = [] // plataformas que vão e vêm por cima de um vão: { x, z, a, topo, comprimento, velocidade }
  const portoes = [] // muro com a porta do segurança: { x, z, a, topo, largura }
  let anterior = null // última peça encostada na posição atual (bloco ou praça)

  const amostrar = (cx, cz, rotY, comprimento, W, predios, extra = {}) => {
    const [dx, dz] = direcao(rotY)
    for (let s = 0.5; s < comprimento; s += 1) {
      amostras.push({ x: cx + dx * (s - comprimento / 2), z: cz + dz * (s - comprimento / 2), a: rotY, topo: y, largura: W, predios, ramal, ...extra })
    }
  }

  const bloco = (comprimento, rotY, extra, o) => {
    const W = o.largura ?? largura
    const [dx, dz] = direcao(rotY)
    const b = {
      x: x + (dx * comprimento) / 2,
      z: z + (dz * comprimento) / 2,
      a: rotY,
      comprimento: comprimento + extra * 2,
      topo: y,
      largura: W,
      emendaInicio: !!anterior && (anterior.praca || (anterior.topo === y && anterior.largura === W)),
      emendaFim: false
    }
    if (anterior && !anterior.praca && b.emendaInicio) anterior.emendaFim = true
    blocos.push(b)
    amostrar(b.x, b.z, rotY, comprimento, W, o.predios ?? 'ambos')
    x += dx * comprimento
    z += dz * comprimento
    anterior = b
    return b
  }

  // Rua lateral que sai daqui (cx, cz) pra direção b e não leva a lugar nenhum
  const ramalDe = (cx, cz, b, subcomandos, o = {}) => {
    const sub = tracarRota(subcomandos, { largura: o.largura ?? largura, inicio: [cx, cz], angulo: b, topo: y, ramal: true })
    if (sub.blocos[0]) sub.blocos[0].emendaInicio = true // encosta na rua principal
    blocos.push(...sub.blocos)
    pracas.push(...sub.pracas)
    amostras.push(...sub.amostras)
    avenidas.push(...sub.avenidas)
    pilares.push(...sub.pilares)
    moveis.push(...sub.moveis)
    portoes.push(...sub.portoes)
    becos.push(...sub.becos, { ...sub.fim, tipo: o.fim ?? 'parede', largura: sub.blocos.at(-1)?.largura ?? largura })
  }

  for (const [tipo, ...args] of comandos) {
    if (tipo === 'reta') {
      const [comprimento, o = {}] = args
      bloco(comprimento, a, 0, o)
    } else if (tipo === 'curva') {
      const [graus, raio, o = {}] = args
      const total = graus * GRAU
      const n = Math.max(2, Math.ceil(Math.abs(total) / PASSO_CURVA))
      const d = total / n
      const corda = 2 * raio * Math.sin(Math.abs(d) / 2)
      // cada bloco avança um pouco por cima dos vizinhos: fecha a fresta do lado de fora
      const extra = ((o.largura ?? largura) / 2) * Math.tan(Math.abs(d) / 2) + 0.05
      for (let i = 0; i < n; i++) {
        bloco(corda, a + d / 2, extra, o)
        a += d
      }
    } else if (tipo === 'degraus') {
      const [quantos, altura, passo, o = {}] = args
      for (let i = 0; i < quantos; i++) {
        y = Math.round((y + altura) * 100) / 100
        bloco(passo, a, 0, o)
      }
    } else if (tipo === 'vao') {
      const [comprimento] = args
      const [dx, dz] = direcao(a)
      // amostras sem chão: as paredes e a câmera continuam por cima do vão
      amostrar(x + (dx * comprimento) / 2, z + (dz * comprimento) / 2, a, comprimento, anterior?.largura ?? largura, 'ambos', { chao: false })
      x += dx * comprimento
      z += dz * comprimento
      anterior = null
    } else if (tipo === 'parcour') {
      const [pedras, vaoFinal = 2, o = {}] = args
      const [dx, dz] = direcao(a)
      const [rx, rz] = direita(a)
      const W = o.largura ?? anterior?.largura ?? largura
      let andou = 0
      for (const [vao, lateral, tamanho, dy = 0] of pedras) {
        andou += vao + tamanho / 2
        pilares.push({ x: x + dx * andou + rx * lateral, z: z + dz * andou + rz * lateral, a, topo: Math.round((y + dy) * 100) / 100, tamanho })
        andou += tamanho / 2
      }
      andou += vaoFinal
      amostrar(x + (dx * andou) / 2, z + (dz * andou) / 2, a, andou, W, o.predios ?? 'ambos', { chao: false, parcour: true })
      x += dx * andou
      z += dz * andou
      anterior = null
    } else if (tipo === 'movel') {
      const [comprimento, o = {}] = args
      const [dx, dz] = direcao(a)
      const W = anterior?.largura ?? largura
      moveis.push({ x: x + (dx * comprimento) / 2, z: z + (dz * comprimento) / 2, a, topo: y, comprimento, velocidade: o.velocidade ?? 1 })
      amostrar(x + (dx * comprimento) / 2, z + (dz * comprimento) / 2, a, comprimento, W, 'ambos', { chao: false, parcour: true })
      x += dx * comprimento
      z += dz * comprimento
      anterior = null
    } else if (tipo === 'portao') {
      const [comprimento, o = {}] = args
      const b = bloco(comprimento, a, 0, o)
      portoes.push({ x: b.x, z: b.z, a, topo: y, largura: b.largura })
    } else if (tipo === 'buraco') {
      const [comprimento, o = {}] = args
      const b = bloco(comprimento, a, 0, o)
      b.buraco = { lateral: o.lateral ?? 0, raio: o.raio ?? 1.7, portal: !!o.portal } // portal: bueiro que leva pro trecho 2D
    } else if (tipo === 'avenida') {
      const [larguraAvenida, comprimento, o = {}] = args
      // o trecho da rota que atravessa a avenida não tem chão próprio: o chão é a avenida
      const b = bloco(larguraAvenida, a, 0, o)
      b.cruzamento = true
      const eixo = a + Math.PI / 2
      avenidas.push({ x: b.x, z: b.z, a: eixo, comprimento, largura: larguraAvenida, topo: y })
      amostrar(b.x, b.z, eixo, comprimento, larguraAvenida, 'ambos', { avenida: true })
    } else if (tipo === 'ramal') {
      const [graus, subcomandos, o = {}] = args
      // sai pela lateral do fim da peça atual (ela precisa ter pelo menos a largura do ramal)
      const W = anterior?.largura ?? largura
      const Wr = o.largura ?? largura
      const [dx, dz] = direcao(a)
      const b = a + graus * GRAU
      const [bx, bz] = direcao(b)
      // boca do ramal no bloco de onde ele sai (em z local): ali o bloco não tem friso de beira
      if (anterior && !anterior.praca) (anterior.bocas ??= []).push({ centro: anterior.comprimento / 2 - (Wr / 2 + 0.5), largura: Wr })
      const cx = x - dx * (Wr / 2 + 0.5)
      const cz = z - dz * (Wr / 2 + 0.5)
      // nasce 5 cm pra dentro da rua principal: nenhuma emenda fica "no fio"
      ramalDe(cx + bx * (W / 2 - 0.05), cz + bz * (W / 2 - 0.05), b, subcomandos, o)
    } else if (tipo === 'praca') {
      const [raio, graus, o = {}] = args
      const W = anterior?.largura ?? largura
      const recuo = (Wx) => Math.sqrt(raio * raio - (Wx / 2) ** 2) // a rua acaba na corda: os cantos dela tocam o círculo
      const [dx, dz] = direcao(a)
      const p = { x: x + dx * recuo(W), z: z + dz * recuo(W), raio, topo: y, praca: true, aberturas: [a + Math.PI] }
      if (anterior) anterior.emendaFim = true
      pracas.push(p)
      for (const [grausRamal, subcomandos, oRamal = {}] of o.ramais ?? []) {
        const b = a + grausRamal * GRAU
        const [bx, bz] = direcao(b)
        const r = recuo(oRamal.largura ?? largura)
        p.aberturas.push(b)
        ramalDe(p.x + bx * r, p.z + bz * r, b, subcomandos, oRamal)
      }
      a += graus * GRAU
      if (o.saida === false) return { blocos, pracas, amostras, avenidas, becos, pilares, moveis, portoes, fim: { x: p.x, z: p.z, a, topo: y, praca: p } }
      p.aberturas.push(a)
      const [ex, ez] = direcao(a)
      x = p.x + ex * recuo(largura)
      z = p.z + ez * recuo(largura)
      anterior = p
    }
  }
  return { blocos, pracas, amostras, avenidas, becos, pilares, moveis, portoes, fim: { x, z, a, topo: y } }
}

// Distância de um ponto até a rua mais próxima: negativa = em cima do chão da rota
export function folgaDaRota(rota, px, pz) {
  let menor = Infinity
  // cada amostra é um retângulo de 1 m ao longo da rua × a largura dela
  for (const s of rota.amostras) {
    if (s.chao === false) continue // vão: não é rua
    const dx = px - s.x
    const dz = pz - s.z
    const [fx, fz] = direcao(s.a)
    const ao = Math.abs(dx * fx + dz * fz) - 0.5
    const lado = Math.abs(dx * fz - dz * fx) - s.largura / 2
    menor = Math.min(menor, Math.max(ao, lado))
  }
  for (const p of rota.pracas) menor = Math.min(menor, Math.hypot(px - p.x, pz - p.z) - p.raio)
  return menor
}
