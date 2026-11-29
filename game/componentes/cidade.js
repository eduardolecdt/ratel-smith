import * as THREE from 'three'
import { texturaJanelas } from '../fases/texturasNeon'
import { uvMundo } from './kit'
import { paredeTijolo as paredeTijoloLocal } from './beco'
import { letreiroNeon as letreiroNeonLocal } from './fachada'

// Peças de cenário grande: cidade ao fundo e fiação.

// Torre da cidade ao longe (janelinhas acesas, luz vermelha piscando no topo)
export const torreCidade = {
  id: 'torreCidade',
  nome: 'Torre da cidade',
  categoria: 'Cidade',
  opcoes: { largura: 7, altura: 30, luzTopo: true },
  criar(k, o) {
    const g = k.grupo()
    const chave = 'torreCidade'
    if (!k.extras[chave]) {
      k.extras[chave] = () => {
        const janelas = texturaJanelas()
        janelas.repeat.set(1 / 8, 1 / 24)
        return new THREE.MeshBasicMaterial({ map: janelas, color: 0x6c6c8c })
      }
    }
    const { largura: w, altura: h } = o
    k.malha(g, uvMundo(new THREE.BoxGeometry(w, h, w), w, h, w), k.m(chave), 0, h / 2, 0, { sombra: false })
    // platibanda escura: tampa a laje (senão aparecem janelas acesas no telhado). Material único
    // em cada malha, pra continuar entrando na mesclagem de estáticos
    const laje = k.m('escuro')
    k.caixa(g, w + 0.2, 0.5, w + 0.2, laje, 0, h + 0.25, 0, { sombra: false })
    if (o.luzTopo) {
      k.cilindro(g, 0.05, 0.07, 1.6, laje, 0, h + 1.3, 0, 6).castShadow = false // mastro da luz
      const luz = k.malha(g, new THREE.SphereGeometry(0.3, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2a3a }), 0, h + 2.3, 0, { sombra: false })
      const fase = k.rand() * 6
      k.dinamico(luz)
      k.animar(g, (t) => (luz.visible = Math.sin(t * 2 + fase) > -0.2))
    }
    return g
  }
}

// Fio elétrico caído entre dois pontos (coordenadas do componente), com lâmpadas opcionais
export const fioEletrico = {
  id: 'fioEletrico',
  nome: 'Fio com lâmpadas',
  categoria: 'Luz',
  opcoes: { de: [-4, 6, 0], ate: [4, 6, 0], queda: null, lampadas: 11, corLampada: 0xffd08a },
  variantes: [{ nome: 'Fio sem lâmpadas', opcoes: { lampadas: 0 } }],
  criar(k, o) {
    const g = k.grupo()
    const a = new THREE.Vector3(...o.de)
    const b = new THREE.Vector3(...o.ate)
    const meio = a.clone().lerp(b, 0.5)
    // queda = quanto o meio do fio desce de verdade (na Bézier quadrática o meio desce metade do ponto de controle)
    meio.y -= 2 * (o.queda ?? 0.75 + a.distanceTo(b) * 0.06)
    const curva = new THREE.QuadraticBezierCurve3(a, meio, b)
    const fio = k.tubo(g, curva, 0.022, k.m('fio'), 24, 4)
    fio.castShadow = false
    if (o.lampadas > 0) {
      const lampada = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), k.basico(o.corLampada), o.lampadas)
      for (let i = 0; i < o.lampadas; i++) {
        const p = curva.getPoint((i + 1) / (o.lampadas + 1))
        lampada.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y - 0.085, p.z))
      }
      lampada.computeBoundingSphere()
      g.add(lampada)
    }
    return g
  }
}

// Poste de rua: coluna de ferro com base, braço curvo por cima da rua (+z) e luminária.
// De chão: pé na origem. A luz no chão é luz de verdade (SpotLight) que o mapa põe num pool
// que segue o jogador — por isso ela cai dentro do buraco em vez de ficar "pintada" por cima.
// O poste só declara onde a lâmpada fica (userData.luz, coordenadas do componente) e desenha
// o cone de luz bem fraco no ar, que aparece de longe.
export const posteRua = {
  id: 'posteRua',
  nome: 'Poste de rua',
  categoria: 'Luz',
  opcoes: { altura: 5.6, alcance: 1.9, cor: 0xffd9a0, aceso: true },
  variantes: [{ nome: 'Poste apagado', opcoes: { aceso: false } }],
  criar(k, o) {
    const g = k.grupo()
    const ferro = k.m('metal')
    const { altura: H, alcance: A } = o
    k.cilindro(g, 0.2, 0.24, 0.35, ferro, 0, 0.175, 0, 10) // sapata
    k.cilindro(g, 0.07, 0.1, H, ferro, 0, H / 2, 0, 10)
    k.cilindro(g, 0.11, 0.11, 0.12, ferro, 0, 1.1, 0, 10) // anel de emenda
    // braço: sobe e faz a curva pra frente (+z), terminando na luminária
    const braco = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, H - 0.4, 0),
      new THREE.Vector3(0, H + 0.15, 0.25),
      new THREE.Vector3(0, H + 0.3, A * 0.6),
      new THREE.Vector3(0, H + 0.2, A)
    ])
    k.tubo(g, braco, 0.05, ferro, 16, 6)
    // luminária: chapéu achatado, lâmpada e o vidro embaixo
    const cabeca = k.cilindro(g, 0.18, 0.36, 0.16, ferro, 0, H + 0.14, A + 0.05, 14)
    cabeca.scale.z = 1.35
    const vidro = k.cilindro(g, 0.3, 0.3, 0.04, o.aceso ? k.basico(k.neon(o.cor, 0.95)) : k.basico(0x3a3a44), 0, H + 0.05, A + 0.05, 14)
    vidro.scale.z = 1.35
    vidro.castShadow = false
    if (o.aceso) {
      // cone de luz no ar, da lâmpada até o chão (mais largo embaixo), e um brilho pequeno no vidro
      const cone = k.cone(g, H - 0.05, 0.3, 2.5, o.cor, 0.075)
      cone.position.set(0, H + 0.03, A + 0.05)
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: k.mancha(), color: o.cor, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }))
      halo.scale.set(0.9, 0.9, 1)
      halo.position.set(0, H - 0.02, A + 0.05)
      g.add(halo)
      g.userData.luz = new THREE.Vector3(0, H - 0.1, A + 0.05)
    }
    k.colisorCilindro(g, 0, H / 2, 0, 0.14, H)
    return g
  }
}

// Pilar de parcour: coluna de concreto saindo do abismo com a laje em cima, faixa zebrada na
// beira (pra ler onde pousar) e vergalhão enferrujado pra fora. A origem é o TOPO (onde pisa):
// a coluna desce "altura" metros.
export const pilarParcour = {
  id: 'pilarParcour',
  nome: 'Pilar de parcour',
  categoria: 'Cidade',
  opcoes: { tamanho: 1.4, altura: 8 },
  variantes: [{ nome: 'Pilar estreito', opcoes: { tamanho: 1.1 } }],
  criar(k, o) {
    const g = k.grupo()
    const T = o.tamanho
    const c = k.m('concreto')
    // coluna um pouco mais fina que a laje (a borda da laje fica visível de cima)
    k.caixa(g, T - 0.16, o.altura, T - 0.16, c, 0, -o.altura / 2 - 0.3, 0, { uv: true })
    k.caixa(g, T, 0.3, T, c, 0, -0.15, 0, { uv: true })
    const zebra = 'zebradaReta' + T
    k.extras[zebra] ??= () => {
      const t = k.tex('listras', '#e8b923', '#121216').clone()
      t.wrapS = THREE.RepeatWrapping
      t.repeat.set(T * 1.6, 1)
      t.needsUpdate = true
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })
    }
    // faixa zebrada nas 4 bordas da laje
    for (let i = 0; i < 4; i++) {
      const lado = k.grupo()
      lado.rotation.y = (i * Math.PI) / 2
      g.add(lado)
      k.plano(lado, T, 0.12, k.m(zebra), 0, -0.07, T / 2 + 0.003)
    }
    // vergalhões tortos saindo da laje
    const b = k.barras(g)
    for (const [x, z, dx, dz] of [[-1, -1, -0.12, -0.05], [1, -1, 0.1, -0.12], [1, 1, 0.14, 0.06]]) {
      const px = (x * (T - 0.3)) / 2
      const pz = (z * (T - 0.3)) / 2
      b(px, -0.1, pz, px + dx, 0.32, pz + dz, 0.025)
    }
    b.fim()
    k.colisor(g, 0, -0.15, 0, T, 0.3, T)
    k.colisor(g, 0, -o.altura / 2 - 0.3, 0, T - 0.16, o.altura, T - 0.16)
    return g
  }
}

// Portão do segurança: muro de tijolo atravessando a rua com uma porta no meio (sem folha:
// passa quem quiser… se o segurança não estiver olhando), batente de ferro, letreiro e a
// lâmpada em cima da porta. A frente (+z) olha pra quem chega; o segurança fica do lado de trás.
// Pé no chão, muro no plano z = 0. largura = de ponta a ponta do muro.
export const portaoSeguranca = {
  id: 'portaoSeguranca',
  nome: 'Portão do segurança',
  categoria: 'Cidade',
  opcoes: { largura: 8.2, altura: 4.2, porta: 2.2, alturaPorta: 3, texto: 'VIP', cor: 0xff3b5c },
  criar(k, o) {
    const g = k.grupo()
    const { largura: L, altura: H, porta: P, alturaPorta: HP } = o
    const lateral = (L - P) / 2
    for (const s of [-1, 1]) {
      k.usar(paredeTijoloLocal, { largura: lateral, altura: H, espessura: 0.6 }, g, { x: s * (P / 2 + lateral / 2), z: 0.3 })
    }
    k.usar(paredeTijoloLocal, { largura: P, altura: H - HP, espessura: 0.6 }, g, { y: HP, z: 0.3 })
    // batente de ferro dos dois lados do muro
    const ferro = k.m('metal')
    for (const z of [0.32, -0.32]) {
      for (const s of [-1, 1]) k.caixa(g, 0.14, HP, 0.08, ferro, s * (P / 2 - 0.07), HP / 2, z)
      k.caixa(g, P, 0.14, 0.08, ferro, 0, HP - 0.07, z)
    }
    // chapa de aço aberta encostada no muro do lado de dentro (a porta "escancarada")
    const folha = k.caixa(g, P * 0.95, HP - 0.1, 0.06, k.m('aco'), -P / 2 - (P * 0.95) / 2 + 0.05, HP / 2, -0.36)
    folha.rotation.y = 0.12
    // letreiro e lâmpada por cima da porta, dos dois lados
    const placa = k.usar(letreiroNeonLocal, { texto: o.texto, cor: o.cor }, g, { y: HP + 0.65, z: 0.31 })
    placa.scale.setScalar(0.8)
    for (const lado of [1, -1]) {
      const z = lado * 0.42
      k.cilindro(g, 0.12, 0.16, 0.1, ferro, lado * 0.9, HP + 0.3, z, 10)
      k.malha(g, new THREE.SphereGeometry(0.07, 8, 6), k.basico(k.neon(0xffe2a8, 1)), lado * 0.9, HP + 0.22, z, { sombra: false })
      const cone = k.cone(g, HP + 0.2, 0.12, 1.5, 0xffd9a0, 0.06)
      cone.position.set(lado * 0.9, HP + 0.22, z)
    }
    return g
  }
}

// Sacada de concreto presa na fachada (parede no plano z = 0, sai pra +z), com mureta de ferro
// nas laterais e na frente aberta pra quem sobe pulando. Dá pra pisar: é a escalada do prédio.
// Origem: no meio da sacada, no nível do piso dela (y = 0 é o topo da laje).
export const sacada = {
  id: 'sacada',
  nome: 'Sacada',
  categoria: 'Fachada',
  opcoes: { largura: 2.2, fundo: 1.3, grade: true },
  variantes: [{ nome: 'Laje sem grade', opcoes: { grade: false, largura: 1.6, fundo: 1 } }],
  criar(k, o) {
    const g = k.grupo()
    const { largura: L, fundo: F } = o
    const c = k.m('concreto')
    k.caixa(g, L, 0.22, F, c, 0, -0.11, F / 2, { uv: true })
    // mãos-francesas embaixo, encostadas na parede
    for (const s of [-1, 1]) {
      const mao = k.caixa(g, 0.12, 0.5, 0.12, c, s * (L / 2 - 0.25), -0.42, 0.35)
      mao.rotation.x = 0.6
    }
    if (o.grade) {
      const b = k.barras(g)
      const h = 0.75
      // só nas laterais: a frente fica livre pra entrar pulando
      for (const s of [-1, 1]) {
        const x = s * (L / 2 - 0.04)
        b(x, h, 0.05, x, h, F - 0.04, 0.04)
        for (let z = 0.25; z < F; z += 0.32) b(x, 0, z, x, h, z, 0.025)
        b(x, 0, F - 0.04, x, h, F - 0.04, 0.04)
      }
      b.fim()
    }
    k.colisor(g, 0, -0.11, F / 2, L, 0.22, F)
    return g
  }
}

// Carro de rua: sedã low-poly (lataria e cabine em perfil extrudado), rodas, faróis acesos,
// lanternas e a poça dos faróis no asfalto molhado. Frente pra +z, rodas no y = 0.
// Sem colisão: anda (quem atropela é a regra em fases/perigos.js). api.rodar(metros) gira as rodas.
export const carro = {
  id: 'carro',
  nome: 'Carro',
  categoria: 'Rua',
  opcoes: { cor: 0x2d6cdf, taxi: false, giroflex: false, farol: true },
  variantes: [
    { nome: 'Carro vermelho', opcoes: { cor: 0xb3262e } },
    { nome: 'Táxi', opcoes: { cor: 0xf2c230, taxi: true } },
    { nome: 'Viatura', opcoes: { cor: 0xe8e8ee, giroflex: true } }
  ],
  criar(k, o) {
    const g = k.grupo()
    const C = 4.3 // comprimento
    const L = 1.8 // largura
    const R = 0.34 // raio da roda
    const lataria = new THREE.MeshStandardMaterial({ color: o.cor, roughness: 0.3, metalness: 0.55 })
    k.extras.vidroCarro ??= () => new THREE.MeshStandardMaterial({ color: 0x0c1220, roughness: 0.08, metalness: 0.9 })
    const vidro = k.m('vidroCarro')

    // perfil lateral desenhado no plano (z, y) e extrudado no x, centrado
    const perfil = (pontos, largura, material) => {
      const forma = new THREE.Shape()
      pontos.forEach(([pz, py], i) => (i ? forma.lineTo(pz, py) : forma.moveTo(pz, py)))
      forma.closePath()
      const geo = new THREE.ExtrudeGeometry(forma, { depth: largura, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 })
      geo.rotateY(-Math.PI / 2) // forma (x, y) → (z, y); a extrusão (z) vai pro -x
      geo.translate(largura / 2, 0, 0)
      return k.malha(g, geo, material)
    }
    // lataria: para-choque baixo, capô, base do para-brisa, teto do porta-malas
    perfil([[-C / 2, 0.3], [C / 2, 0.3], [C / 2, 0.62], [C / 2 - 0.3, 0.8], [0.95, 0.86], [-1.35, 0.88], [-C / 2 + 0.08, 0.82], [-C / 2, 0.6]], L, lataria)
    // cabine envidraçada
    perfil([[-1.3, 0.84], [0.92, 0.84], [0.3, 1.34], [-0.95, 1.36]], L - 0.16, vidro)
    k.caixa(g, L - 0.2, 0.06, 1.25, lataria, 0, 1.38, -0.32) // teto
    for (const s of [-1, 1]) k.caixa(g, 0.06, 0.52, 0.09, lataria, s * (L / 2 - 0.1), 1.1, -0.3) // coluna do meio
    // caixas de roda escuras e para-choques
    const borracha = k.m('borracha')
    for (const s of [-1, 1]) k.caixa(g, L + 0.04, 0.2, 0.16, borracha, 0, 0.42, s * (C / 2 + 0.03))
    const rodas = []
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const eixo = k.grupo()
        eixo.position.set(sx * (L / 2 - 0.14), R, sz * 1.32)
        g.add(eixo)
        k.cilindro(eixo, R, R, 0.26, borracha, 0, 0, 0, 16).rotation.z = Math.PI / 2
        const calota = k.cilindro(eixo, 0.19, 0.19, 0.28, k.m('inox'), 0, 0, 0, 6)
        calota.rotation.z = Math.PI / 2
        rodas.push(eixo)
      }
    }
    // faróis, grade e lanternas
    for (const s of [-1, 1]) {
      k.caixa(g, 0.42, 0.13, 0.05, k.basico(o.farol ? 0xfff2c8 : 0x55524a), s * 0.58, 0.64, C / 2 + 0.01, { sombra: false })
      k.caixa(g, 0.38, 0.11, 0.05, k.brilho(0xff2030, 0.95), s * 0.6, 0.68, -C / 2 - 0.01, { sombra: false })
    }
    k.caixa(g, 0.62, 0.12, 0.04, k.m('metal'), 0, 0.6, C / 2 + 0.01, { sombra: false })
    if (o.farol) {
      k.reflexo(g, 0, C / 2 + 2.4, 0xffe6b0, 2.6, 4.6, 0.35)
      k.reflexo(g, 0, -C / 2 - 0.6, 0xff2030, 2, 1.4, 0.25)
    }
    if (o.taxi) {
      k.caixa(g, 0.6, 0.18, 0.26, k.basico(0xfff4c0), 0, 1.5, -0.3, { sombra: false })
      for (const s of [-1, 1]) k.caixa(g, 0.03, 0.1, 2.6, k.basico(0x15151b), s * (L / 2 + 0.02), 0.6, 0, { sombra: false })
    }
    if (o.giroflex) {
      const azul = k.caixa(g, 0.5, 0.12, 0.2, k.basico(0x3060ff), -0.27, 1.48, -0.3, { sombra: false })
      const vermelho = k.caixa(g, 0.5, 0.12, 0.2, k.basico(0xff2030), 0.27, 1.48, -0.3, { sombra: false })
      k.animar(g, (t) => {
        const lado = Math.sin(t * 14) > 0
        azul.visible = lado
        vermelho.visible = !lado
      })
    }
    k.sombraBlob(g, 0, 0, L + 0.6, C + 0.6, 0.9)
    let giro = 0
    g.userData.api = {
      rodar(metros) {
        giro += metros / R
        for (const r of rodas) r.rotation.x = giro
      }
    }
    k.dinamico(g)
    return g
  }
}

// Borda irregular de cratera (raio entre ~0,8 e 1 × raio), em volta do centro, em [x, z].
// rand: sorteio (o buraco muda a cada entrada). Sentido horário visto de cima, como o furo do chão pede.
export function contornoCratera(raio, rand = Math.random, n = 22) {
  const fases = [rand() * 6, rand() * 6, rand() * 6]
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2
    const ruido = 0.5 * Math.sin(a * 2 + fases[0]) + 0.3 * Math.sin(a * 3 + fases[1]) + 0.2 * Math.sin(a * 5 + fases[2])
    const r = raio * (0.9 + 0.09 * ruido + (rand() - 0.5) * 0.05)
    return [Math.cos(a) * r, -Math.sin(a) * r]
  })
}

// Cratera no asfalto: a parede de terra descendo da borda (camada de asfalto em cima, terra,
// escuro lá embaixo), pedaços de asfalto quebrado na beira e caídos lá dentro, um cano velho
// atravessando e rachaduras em volta. O furo no chão e a colisão são do chão (chaoBeco com o
// mesmo "contorno"); este componente é só o que se vê. Origem: centro do buraco, no nível da rua.
export const crateraRua = {
  id: 'crateraRua',
  nome: 'Cratera no asfalto',
  categoria: 'Rua',
  opcoes: { raio: 1.6, contorno: null, profundidade: 3.2, cano: true },
  criar(k, o) {
    const g = k.dinamico(k.grupo()) // cores por vértice: fica fora da mesclagem (que só guarda uv)
    const contorno = o.contorno ?? contornoCratera(o.raio, k.rand)
    const n = contorno.length
    // anéis da parede: [profundidade, escala do raio, cor]
    const aneis = [
      [0, 1, 0x26262e],
      [0.14, 1.0, 0x1c1c22], // espessura do asfalto
      [0.2, 1.03, 0x3a2e24], // base de brita/terra logo embaixo (um pouco escavada)
      [0.8, 0.97, 0x231a13],
      [1.5, 0.9, 0x0a0705],
      [o.profundidade, 0.82, 0x000000]
    ]
    const pos = []
    const cor = []
    const c = new THREE.Color()
    const ponto = (i, [prof, esc]) => {
      const [x, z] = contorno[i % n]
      const tremido = prof > 0.15 && prof < o.profundidade ? 1 + Math.sin(i * 2.7 + prof * 5) * 0.06 : 1
      return [x * esc * tremido, -prof, z * esc * tremido]
    }
    for (let a = 0; a < aneis.length - 1; a++) {
      for (let i = 0; i < n; i++) {
        const quad = [[i, a], [i + 1, a], [i + 1, a + 1], [i, a + 1]]
        for (const idx of [0, 1, 2, 0, 2, 3]) {
          const [ii, aa] = quad[idx]
          pos.push(...ponto(ii, aneis[aa]))
          c.setHex(aneis[aa][2])
          cor.push(c.r, c.g, c.b)
        }
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3))
    geo.computeVertexNormals()
    k.extras.paredeCratera ??= () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide })
    k.malha(g, geo, k.m('paredeCratera'), 0, 0, 0, { sombra: false })

    // rachaduras no asfalto em volta (anel: de fora da borda até ~1,9 × raio, nunca por cima do furo)
    const externo = o.raio * 1.9
    const forma = new THREE.Shape()
    forma.absarc(0, 0, externo, 0, Math.PI * 2, false)
    const furo = new THREE.Path()
    contorno.forEach(([x, z], i) => (i ? furo.lineTo(x, -z) : furo.moveTo(x, -z)))
    furo.closePath()
    forma.holes.push(furo)
    const anel = new THREE.ShapeGeometry(forma, 24)
    const uv = anel.attributes.uv
    const giro = k.rand() * 6 // cada buraco com as rachaduras viradas pra um lado (gira a textura, não o furo)
    const [cg, sg] = [Math.cos(giro), Math.sin(giro)]
    for (let i = 0; i < uv.count; i++) {
      const [ux, uy] = [uv.getX(i) / (2 * externo), uv.getY(i) / (2 * externo)]
      uv.setXY(i, 0.5 + ux * cg - uy * sg, 0.5 + ux * sg + uy * cg)
    }
    k.extras.rachaduras ??= () =>
      new THREE.MeshBasicMaterial({ map: texturaRachaduras(), color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    const racha = k.malha(g, anel, k.m('rachaduras'), 0, 0.012, 0, { sombra: false })
    racha.rotation.x = -Math.PI / 2
    racha.renderOrder = 1

    // pedaços de asfalto: na beira (uns inclinados pra dentro) e caídos lá embaixo na parede
    k.extras.lascaAsfalto ??= () => new THREE.MeshStandardMaterial({ color: 0x2c2c34, roughness: 0.95, flatShading: true })
    const lasca = k.m('lascaAsfalto')
    for (let i = 0; i < 9; i++) {
      const j = Math.floor(k.rand() * n)
      const [x, z] = contorno[j]
      const dentro = i >= 6
      const esc = dentro ? 0.75 + k.rand() * 0.1 : 1.02 + k.rand() * 0.2
      const tam = 0.14 + k.rand() * 0.16
      const m = k.malha(g, new THREE.DodecahedronGeometry(tam, 0), lasca, x * esc, dentro ? -0.5 - k.rand() * 0.8 : 0.02, z * esc)
      m.scale.set(1.3, 0.35, 1)
      m.rotation.set((k.rand() - 0.5) * 0.9, k.rand() * 6, (k.rand() - 0.5) * 0.9)
      m.castShadow = false
    }
    // cano velho atravessando o buraco, meio enterrado na terra
    if (o.cano) {
      const a = k.rand() * Math.PI
      const L = o.raio * 2.2
      const cano = k.cilindro(g, 0.09, 0.09, L, k.m('ferrugem'), 0, -1.1, 0, 10)
      cano.rotation.z = Math.PI / 2
      cano.rotation.y = a
      cano.castShadow = false
    }
    return g
  }
}

function texturaRachaduras() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')
  ctx.strokeStyle = 'rgba(255,255,255,1)'
  ctx.lineCap = 'round'
  // rachaduras saindo do meio, finas e tortas, sumindo na ponta
  for (let i = 0; i < 16; i++) {
    let a = (i / 16) * Math.PI * 2 + Math.random() * 0.3
    let r = 140 + Math.random() * 20
    let x = 256 + Math.cos(a) * r
    let y = 256 + Math.sin(a) * r
    ctx.lineWidth = 3.5
    ctx.beginPath()
    ctx.moveTo(x, y)
    const passos = 5 + Math.floor(Math.random() * 6)
    for (let p = 0; p < passos; p++) {
      a += (Math.random() - 0.5) * 0.6
      r += 12 + Math.random() * 14
      x = 256 + Math.cos(a) * r
      y = 256 + Math.sin(a) * r
      ctx.lineTo(x, y)
    }
    ctx.globalAlpha = 0.85
    ctx.stroke()
  }
  // escurecido em volta da borda (asfalto afundando)
  const grad = ctx.createRadialGradient(256, 256, 130, 256, 256, 210)
  grad.addColorStop(0, 'rgba(255,255,255,0.7)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.globalAlpha = 1
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 512, 512)
  // a textura entra como alpha (preto com transparência): copia o branco pro canal alfa
  const img = ctx.getImageData(0, 0, 512, 512)
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i + 3] = img.data[i] * (img.data[i + 3] / 255)
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255
  }
  ctx.putImageData(img, 0, 0)
  return new THREE.CanvasTexture(c)
}

// Boca de túnel da avenida: bloco de concreto atravessado com a abertura do tamanho da pista,
// interior (chão, paredes, teto com luminárias laranja) e o escuro aumentando lá dentro — os
// carros nascem e somem no fundo, onde não dá pra ver. A frente (+z) olha pra avenida; o túnel
// vai pra -z. Pé no chão da pista.
export const tunelAvenida = {
  id: 'tunelAvenida',
  nome: 'Túnel da avenida',
  categoria: 'Cidade',
  opcoes: { largura: 10.6, altura: 3.6, profundidade: 18, larguraTotal: 19, alturaTotal: 11 },
  criar(k, o) {
    const g = k.grupo()
    const { largura: L, altura: H, profundidade: P, larguraTotal: LT, alturaTotal: HT } = o
    const c = k.m('concreto')
    const lado = (LT - L) / 2
    // maciço em volta da abertura (com colisão)
    for (const s of [-1, 1]) {
      k.caixa(g, lado, HT, P, c, s * (L / 2 + lado / 2), HT / 2, -P / 2, { uv: true })
      k.colisor(g, s * (L / 2 + lado / 2), HT / 2, -P / 2, lado, HT, P)
    }
    k.caixa(g, L, HT - H, P, c, 0, H + (HT - H) / 2, -P / 2, { uv: true })
    k.colisor(g, 0, H + (HT - H) / 2, -P / 2, L, HT - H, P)
    // moldura saltada na boca e faixa zebrada nas bordas da abertura
    k.caixa(g, L + 0.8, 0.6, 0.5, c, 0, H + 0.3, 0.25, { uv: true })
    for (const s of [-1, 1]) k.caixa(g, 0.4, H, 0.5, c, s * (L / 2 + 0.2), H / 2, 0.25, { uv: true })
    k.extras.zebradaTunel ??= () => {
      const t = k.tex('listras', '#e8b923', '#121216').clone()
      t.wrapS = THREE.RepeatWrapping
      t.repeat.set(6, 1)
      t.needsUpdate = true
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })
    }
    k.plano(g, L + 0.8, 0.22, k.m('zebradaTunel'), 0, H + 0.12, 0.51)
    // interior: paredes e teto escuros (lado de dentro), chão de asfalto
    k.extras.dentroTunel ??= () => new THREE.MeshStandardMaterial({ color: 0x2a2a32, roughness: 0.9 })
    const dentro = k.m('dentroTunel')
    for (const s of [-1, 1]) {
      const parede = k.plano(g, P, H, dentro, s * (L / 2 - 0.01), H / 2, -P / 2)
      parede.rotation.y = -s * (Math.PI / 2)
    }
    const teto = k.plano(g, L, P, dentro, 0, H - 0.01, -P / 2)
    teto.rotation.x = Math.PI / 2
    const chao = k.plano(g, L, P, k.m('borracha'), 0, 0.005, -P / 2)
    chao.rotation.x = -Math.PI / 2
    // luminárias no teto, duas fileiras, sumindo no escuro
    for (let z = -1.5; z > -P + 2; z -= 2.6) {
      for (const s of [-1, 1]) k.caixa(g, 0.9, 0.08, 0.22, k.basico(k.neon(0xffb35a, 0.9)), s * (L / 2 - 1.2), H - 0.06, z, { sombra: false })
    }
    // escuro: véus pretos cada vez mais fechados, e o fundo preto
    const veu = (z, opacidade) => {
      const m = k.plano(g, L, H, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: opacidade, depthWrite: false }), 0, H / 2, z)
      m.renderOrder = 2
      return m
    }
    veu(-4, 0.35)
    veu(-7.5, 0.5)
    veu(-11, 0.7)
    k.plano(g, L, H, k.basico(0x000000), 0, H / 2, -P + 0.05)
    // chão e fundo com colisão (quem entra anda no escuro e dá de cara com a parede… e com os carros)
    k.colisor(g, 0, -0.5, -P / 2, L, 1, P)
    k.colisor(g, 0, H / 2, -P - 0.5, L, H, 1)
    // letreiro em cima da boca e duas arandelas
    const placa = k.usar(letreiroNeonLocal, { texto: 'TÚNEL', cor: 0xffd23f }, g, { y: H + 1.5, z: 0.52 })
    placa.scale.setScalar(1.1)
    for (const s of [-1, 1]) {
      k.caixa(g, 0.3, 0.18, 0.2, k.basico(k.neon(0xffe2a8, 1)), s * (L / 2 + 0.9), H - 0.4, 0.6, { sombra: false })
      const cone = k.cone(g, H - 0.5, 0.12, 1.4, 0xffd9a0, 0.07)
      cone.position.set(s * (L / 2 + 0.9), H - 0.5, 0.75)
    }
    // sombra da boca no chão da pista
    k.sombraBlob(g, 0, 0.8, L + 1, 2.4, 0.7)
    return g
  }
}
