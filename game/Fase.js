import * as THREE from 'three'

// Tons de cinza da versão "wireframe" (sem estilo)
const CINZA = {
  chao: 0x8e8e8e,
  bloco: 0x777777,
  penhasco: 0x6a6a6a,
  morro: 0x7d7d7d,
  escuro: 0x555555,
  fundo: 0x3c3c3c,
  claro: 0xc4c4c4,
  tronco: 0x5e5e5e,
  copa: 0x8a8a8a,
  pedra: 0x737373,
  mato: 0x9a9a9a,
  caixa: 0xa8a8a8,
  caixaPulo: 0x8c8c8c,
  caixaFerro: 0x4e4e4e
}

const LARGURA = 9 // largura da trilha
const METADE = LARGURA / 2
const FUNDO = -12 // fundo do abismo
const TAM_CAIXA = 0.9

export { LARGURA, METADE, FUNDO, TAM_CAIXA }

// Aleatório com semente: o cenário sai igual toda vez
function aleatorio(semente) {
  return () => {
    semente |= 0
    semente = (semente + 0x6d2b79f5) | 0
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function texturaQuadriculada() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 128, 128)
  ctx.fillStyle = '#dedede'
  ctx.fillRect(0, 0, 64, 64)
  ctx.fillRect(64, 64, 64, 64)
  const textura = new THREE.CanvasTexture(canvas)
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping
  textura.colorSpace = THREE.SRGBColorSpace
  return textura
}

// Redemoinho do portal neon: centro claro, espiral e borda na cor (o material tinge)
let vortice = null
function texturaVortice() {
  if (vortice) return vortice
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.25, '#9a9a9a')
  g.addColorStop(0.7, '#3a3a3a')
  g.addColorStop(1, '#bdbdbd')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = 6
  for (let braco = 0; braco < 4; braco++) {
    ctx.beginPath()
    for (let k = 0; k < 60; k++) {
      const r = k * 2
      const a = braco * (Math.PI / 2) + k * 0.09
      const x = 128 + Math.cos(a) * r
      const y = 128 + Math.sin(a) * r
      k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
    }
    ctx.stroke()
  }
  vortice = new THREE.CanvasTexture(canvas)
  vortice.colorSpace = THREE.SRGBColorSpace
  return vortice
}

export class Fase {
  constructor(RAPIER, mundo, cena, semente = 7) {
    this.RAPIER = RAPIER
    this.mundo = mundo
    this.cena = cena
    this.rand = aleatorio(semente)
    this.perfil = [[10, 0], [-100, 0]] // [z, altura do chão] ao longo da trilha
    this.portais = []
    this.efeitosFixos = [] // animações simples do cenário: (tempo) => {}
    this.textura = texturaQuadriculada()
    this.materiais = new Map()
    this.materialAresta = new THREE.LineBasicMaterial({ color: 0x2f2f2f, transparent: true, opacity: 0.55 })

    this.plataformasMoveis = []
    this.colisoresMoveis = new Map() // handle → plataforma
    this.caixas = []
    this.colisoresCaixas = new Map() // handle → caixa
    this.fragmentos = []
    this.efeitos = []
    this.frutas = []
    this.checkpoints = []
    this.perigos = [] // { atualizar(t, dt), testar(p, ctx) → null | 'morte' | 'pego' } — ver fases/perigos.js
    // Visual próprio da fase (componentes). Sem ele, tudo sai no cinza "wireframe".
    // { caixa(tipo) → Object3D, moeda() → Object3D, plataforma(sx, sy, sz) → Object3D,
    //   checkpoint() → Object3D com userData.api.ativar(), materialFragmento }
    this.visual = {}
    this.tempo = 0
  }

  // Altura do chão num ponto da trilha (pra posicionar paredões e enfeites)
  topoEm(z) {
    const P = this.perfil
    for (let i = 0; i < P.length - 1; i++) {
      const [z1, y1] = P[i]
      const [z2, y2] = P[i + 1]
      if (z <= z1 && z >= z2) return y1 + ((z1 - z) / (z1 - z2 || 1)) * (y2 - y1)
    }
    return z > P[0][0] ? P[0][1] : P[P.length - 1][1]
  }

  // ---------- utilidades ----------

  material(cor) {
    if (!this.materiais.has(cor)) {
      this.materiais.set(cor, new THREE.MeshStandardMaterial({ color: cor, roughness: 0.95, flatShading: true }))
    }
    return this.materiais.get(cor)
  }

  materialChao(sx, sz) {
    const t = this.textura.clone()
    t.needsUpdate = true
    t.repeat.set(sx / 2, sz / 2)
    return new THREE.MeshStandardMaterial({ color: CINZA.chao, map: t, roughness: 0.95 })
  }

  malha(geometria, material, { sombra = true, arestas = true } = {}) {
    const m = new THREE.Mesh(geometria, material)
    m.castShadow = sombra
    m.receiveShadow = true
    if (arestas) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometria, 25), this.materialAresta))
    this.cena.add(m)
    return m
  }

  adicionar(obj) {
    this.cena.add(obj)
    return obj
  }

  colisorFixo(x, y, z, sx, sy, sz, quaternion = null) {
    const desc = this.RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z)
    if (quaternion) desc.setRotation({ x: quaternion.x, y: quaternion.y, z: quaternion.z, w: quaternion.w })
    const corpo = this.mundo.createRigidBody(desc)
    this.mundo.createCollider(this.RAPIER.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2), corpo)
  }

  // Chão que vai do fundo do abismo até "topo" (nada flutua)
  chao(zInicio, zFim, topo, { largura = LARGURA, x = 0 } = {}) {
    const sz = zInicio - zFim
    const sy = topo - FUNDO
    const z = (zInicio + zFim) / 2
    const y = FUNDO + sy / 2
    const m = this.malha(new THREE.BoxGeometry(largura, sy, sz), [
      this.material(CINZA.bloco), this.material(CINZA.bloco),
      this.materialChao(largura, sz), this.material(CINZA.bloco),
      this.material(CINZA.bloco), this.material(CINZA.bloco)
    ])
    m.position.set(x, y, z)
    this.colisorFixo(x, y, z, largura, sy, sz)
  }

  // Coluna de pedra saindo do abismo
  pilar(x, z, topo, tamanho = 3) {
    this.chao(z + tamanho / 2, z - tamanho / 2, topo, { largura: tamanho, x })
  }

  rampa(zInicio, topoInicio, comprimento, inclinacao) {
    const subida = Math.sin(inclinacao) * comprimento
    const avanco = Math.cos(inclinacao) * comprimento
    const y = topoInicio + subida / 2 - 0.25
    const z = zInicio - avanco / 2
    const m = this.malha(new THREE.BoxGeometry(LARGURA, 0.5, comprimento), this.materialChao(LARGURA, comprimento))
    m.position.set(0, y, z)
    m.rotation.x = inclinacao
    this.colisorFixo(0, y, z, LARGURA, 0.5, comprimento, m.quaternion)

    // Base embaixo da rampa (escalonada, fica escondida)
    const partes = 6
    for (let i = 0; i < partes; i++) {
      const z1 = zInicio - (avanco * i) / partes
      const z2 = zInicio - (avanco * (i + 1)) / partes
      const topo = topoInicio + (subida * i) / partes - 0.35
      const sy = topo - FUNDO
      const b = this.malha(new THREE.BoxGeometry(LARGURA - 0.02, sy, z1 - z2), this.material(CINZA.bloco), { arestas: false })
      b.position.set(0, FUNDO + sy / 2, (z1 + z2) / 2)
    }
    return { topo: topoInicio + subida, fim: zInicio - avanco }
  }

  // ---------- cenário ----------

  paredoes(zInicio, zFim) {
    for (const lado of [-1, 1]) {
      let z = zInicio
      while (z > zFim) {
        const comprimento = 2.5 + this.rand() * 2.5
        const zc = z - comprimento / 2
        const topo = this.topoEm(zc) + 2.5 + this.rand() * 4.5
        const largura = 3 + this.rand() * 1.5
        const x = lado * (METADE + largura / 2 - 0.05)
        const sy = topo - FUNDO
        const m = this.malha(new THREE.BoxGeometry(largura, sy, comprimento + 0.4), this.material(CINZA.penhasco))
        m.position.set(x, FUNDO + sy / 2, zc)
        m.rotation.y = (this.rand() - 0.5) * 0.08
        this.colisorFixo(x, FUNDO + sy / 2, zc, largura, sy, comprimento + 0.4, m.quaternion)

        // Árvores em cima do paredão (algumas inclinadas por cima da trilha)
        if (this.rand() < 0.75) {
          const inclina = this.rand() < 0.45 ? -lado * (0.18 + this.rand() * 0.2) : (this.rand() - 0.5) * 0.15
          this.arvore(lado * (METADE + 0.6 + this.rand() * 1.4), topo, zc + (this.rand() - 0.5) * comprimento, inclina)
        }
        if (this.rand() < 0.5) this.mato(lado * (METADE + 1 + this.rand() * 2), topo, zc)

        z -= comprimento
      }
    }
  }

  arvore(x, y, z, inclinacaoZ = 0, escala = 1) {
    const altura = (3 + this.rand() * 3) * escala
    const grupo = new THREE.Group()
    const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * escala, 0.3 * escala, altura, 6), this.material(CINZA.tronco))
    tronco.position.y = altura / 2
    tronco.castShadow = true
    tronco.add(new THREE.LineSegments(new THREE.EdgesGeometry(tronco.geometry, 25), this.materialAresta))
    grupo.add(tronco)

    const copas = 2 + Math.floor(this.rand() * 2)
    for (let i = 0; i < copas; i++) {
      const raio = (1.6 - i * 0.35) * escala * (0.8 + this.rand() * 0.4)
      const geo = this.rand() < 0.5 ? new THREE.IcosahedronGeometry(raio, 0) : new THREE.ConeGeometry(raio, raio * 1.6, 7)
      const copa = new THREE.Mesh(geo, this.material(CINZA.copa))
      copa.position.set((this.rand() - 0.5) * 0.6, altura + i * raio * 0.7, (this.rand() - 0.5) * 0.6)
      copa.rotation.y = this.rand() * Math.PI
      copa.castShadow = true
      copa.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), this.materialAresta))
      grupo.add(copa)
    }
    grupo.position.set(x, y, z)
    grupo.rotation.z = inclinacaoZ
    this.cena.add(grupo)
    return grupo
  }

  pedra(x, y, z, raio) {
    const geo = new THREE.DodecahedronGeometry(raio, 0)
    const m = this.malha(geo, this.material(CINZA.pedra))
    m.position.set(x, y + raio * 0.3, z)
    m.rotation.set(this.rand() * 3, this.rand() * 3, this.rand() * 3)
    m.scale.y = 0.7
  }

  mato(x, y, z) {
    const n = 3 + Math.floor(this.rand() * 4)
    for (let i = 0; i < n; i++) {
      const h = 0.3 + this.rand() * 0.4
      const geo = new THREE.ConeGeometry(0.08, h, 4)
      const m = new THREE.Mesh(geo, this.material(CINZA.mato))
      m.position.set(x + (this.rand() - 0.5) * 0.8, y + h / 2, z + (this.rand() - 0.5) * 0.8)
      m.rotation.z = (this.rand() - 0.5) * 0.5
      this.cena.add(m)
    }
  }

  // Enfeites nas bordas da trilha (sem colisão: não atrapalham o movimento)
  bordas(zInicio, zFim) {
    for (let z = zInicio; z > zFim; z -= 1.2 + this.rand() * 1.5) {
      const lado = this.rand() < 0.5 ? -1 : 1
      const topo = this.topoEm(z)
      if (this.rand() < 0.5) this.pedra(lado * (METADE - 0.3 - this.rand() * 0.3), topo, z, 0.25 + this.rand() * 0.35)
      else this.mato(lado * (METADE - 0.5), topo, z)
    }
  }

  // Morros e árvores grandes no fundo (fecham o horizonte)
  fundo(zFim) {
    for (const lado of [-1, 1]) {
      for (let z = 12; z > zFim - 10; z -= 6 + this.rand() * 4) {
        const raio = 6 + this.rand() * 6
        const altura = this.topoEm(z) + 6 + this.rand() * 10
        const geo = new THREE.ConeGeometry(raio, altura - FUNDO, 7)
        const m = this.malha(geo, this.material(CINZA.morro), { sombra: false })
        m.position.set(lado * (METADE + 6 + raio * 0.6 + this.rand() * 3), FUNDO + (altura - FUNDO) / 2, z)
        m.rotation.y = this.rand() * Math.PI
        if (this.rand() < 0.8) {
          this.arvore(lado * (METADE + 4 + this.rand() * 3), this.topoEm(z) + 6 + this.rand() * 2, z + 2, 0, 1.6)
        }
      }
    }

    // Abismo: fundo escuro
    const fundo = new THREE.Mesh(new THREE.PlaneGeometry(80, 40 - zFim), new THREE.MeshStandardMaterial({ color: CINZA.fundo }))
    fundo.rotation.x = -Math.PI / 2
    fundo.position.set(0, FUNDO, (20 + zFim) / 2)
    this.cena.add(fundo)
  }

  // Parede de trás (início) e portal do fim
  fechamentos(zFinal, topoFinal) {
    const tras = this.malha(new THREE.BoxGeometry(30, 22, 3), this.material(CINZA.penhasco))
    tras.position.set(0, -1, 11.5)
    this.colisorFixo(0, -1, 11.5, 30, 22, 3)
    for (let i = -3; i <= 3; i++) this.arvore(i * 2.6, 10, 11 + this.rand(), (this.rand() - 0.5) * 0.3)

    const fim = this.malha(new THREE.BoxGeometry(30, 14, 3), this.material(CINZA.penhasco))
    fim.position.set(0, topoFinal + 5, zFinal - 1.5)
    this.colisorFixo(0, topoFinal + 5, zFinal - 1.5, 30, 14, 3)

    this.portal(0, topoFinal, zFinal + 0.5, 0, { destino: 'hub', rotulo: 'HUB' })
  }

  // Portal: moldura + superfície. Entrar nele leva ao "destino".
  // neon: cor (hex) opcional — portal no estilo beco neon (hub noturno)
  portal(x, y, z, anguloY, { destino, rotulo, liberado = true, concluido = false, neon = null }) {
    const grupo = new THREE.Group()
    grupo.position.set(x, y, z)
    grupo.rotation.y = anguloY
    this.cena.add(grupo)
    const metal = neon ? new THREE.MeshStandardMaterial({ color: 0x23232c, roughness: 0.45, metalness: 0.7, flatShading: true }) : null
    const add = (geo, cor, px, py, pz) => {
      const m = new THREE.Mesh(geo, metal ?? this.material(cor))
      m.position.set(px, py, pz)
      m.castShadow = true
      m.receiveShadow = true
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), this.materialAresta))
      grupo.add(m)
      return m
    }

    // Moldura (colunas com colisão, a passagem fica livre)
    for (const lado of [-1, 1]) {
      add(new THREE.BoxGeometry(0.9, 4.6, 0.9), CINZA.escuro, lado * 1.85, 2.3, 0)
      const mundo = new THREE.Vector3(lado * 1.85, 2.3, 0).applyEuler(grupo.rotation).add(grupo.position)
      this.colisorFixo(mundo.x, mundo.y, mundo.z, 0.9, 4.6, 0.9, grupo.quaternion)
    }
    add(new THREE.BoxGeometry(4.8, 0.8, 1.1), CINZA.escuro, 0, 4.9, 0)
    add(new THREE.CylinderGeometry(1.9, 2.1, 0.2, 24), CINZA.bloco, 0, 0.1, 0.9)

    // Superfície do portal
    const superficie = new THREE.Mesh(
      new THREE.CircleGeometry(1.35, 32),
      new THREE.MeshBasicMaterial({
        color: liberado ? (neon ?? 0xf2f2f2) : neon ? 0x1a0d14 : 0x3a3a3a,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        map: neon && liberado ? texturaVortice() : null
      })
    )
    superficie.position.set(0, 2.1, 0)
    grupo.add(superficie)
    const anel = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.08, 6, 6),
      neon
        ? new THREE.MeshBasicMaterial({ color: liberado ? neon : 0x5a2430 })
        : new THREE.MeshStandardMaterial({ color: 0x444444, flatShading: true })
    )
    anel.position.copy(superficie.position)
    grupo.add(anel)

    // Bloqueado: grades
    if (!liberado) {
      for (let i = -2; i <= 2; i++) add(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 5), 0x333333, i * 0.55, 2.1, 0.15)
    }

    // Concluído: cristal flutuando em cima
    let cristal = null
    if (concluido) {
      cristal = add(new THREE.OctahedronGeometry(0.45, 0), 0xf5f5f5, 0, 6.1, 0)
      cristal.material = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: neon ?? 0x888888, flatShading: true })
    }
    if (neon && liberado) {
      const luz = new THREE.PointLight(neon, 14, 11, 2)
      luz.position.set(0, 2.4, 1.6)
      grupo.add(luz)
    }

    // Placa com o rótulo
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 128
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = neon ? '#0d0d14' : '#2b2b2b'
    ctx.fillRect(0, 0, 256, 128)
    const corTexto = neon ? (liberado ? '#' + new THREE.Color(neon).getHexString() : '#5a2430') : liberado ? '#f0f0f0' : '#7a7a7a'
    ctx.font = 'bold 76px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (neon && liberado) {
      ctx.shadowColor = corTexto
      ctx.shadowBlur = 18
      ctx.fillStyle = corTexto
      ctx.fillText(rotulo, 128, 68)
      ctx.shadowBlur = 0
      ctx.fillStyle = '#ffffff'
      ctx.globalAlpha = 0.7
    } else ctx.fillStyle = corTexto
    ctx.fillText(rotulo, 128, 68)
    ctx.globalAlpha = 1
    const textura = new THREE.CanvasTexture(canvas)
    textura.colorSpace = THREE.SRGBColorSpace
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: textura }))
    placa.position.set(0, 4.9, 0.56)
    grupo.add(placa)

    // Ponto de entrada (no meio da passagem, altura do personagem)
    const posicao = new THREE.Vector3(0, 0.9, 0).applyEuler(grupo.rotation).add(grupo.position)
    this.portais.push({ posicao, destino, liberado, superficie, anel, cristal })
  }

  // ---------- objetos de jogo ----------

  plataformaMovel(x, y, z, sx, sy, sz, eixo, amplitude, velocidade) {
    const m = this.visual.plataforma ? this.adicionar(this.visual.plataforma(sx, sy, sz)) : this.malha(new THREE.BoxGeometry(sx, sy, sz), this.materialChao(sx, sz))
    m.position.set(x, y, z)
    const corpo = this.mundo.createRigidBody(this.RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z))
    const colisor = this.mundo.createCollider(this.RAPIER.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2), corpo)
    const plataforma = {
      corpo,
      malha: m,
      origem: new THREE.Vector3(x, y, z),
      atual: new THREE.Vector3(x, y, z),
      eixo: new THREE.Vector3(...eixo).normalize(),
      amplitude,
      velocidade,
      delta: new THREE.Vector3()
    }
    this.plataformasMoveis.push(plataforma)
    this.colisoresMoveis.set(colisor.handle, plataforma)
  }

  // tipo: 'normal' (quebra, dá fruta) · 'pulo' (lança alto) · 'ferro' (não quebra)
  caixa(x, chaoY, z, tipo = 'normal', andar = 0) {
    const y = chaoY + TAM_CAIXA / 2 + andar * TAM_CAIXA
    const m = this.visual.caixa ? this.visual.caixa(tipo) : this.caixaCinza(tipo)
    m.position.set(x, y, z)
    this.cena.add(m)
    const corpo = this.mundo.createRigidBody(this.RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z))
    const colisor = this.mundo.createCollider(
      this.RAPIER.ColliderDesc.cuboid(TAM_CAIXA / 2, TAM_CAIXA / 2, TAM_CAIXA / 2),
      corpo
    )
    const caixa = { tipo, corpo, colisor, malha: m, y, alvoY: y, quedaVel: 0, quebrada: false, mola: 0 }
    this.caixas.push(caixa)
    this.colisoresCaixas.set(colisor.handle, caixa)
    return caixa
  }

  // Caixa da versão sem estilo: cinza com marcas desenhadas
  caixaCinza(tipo) {
    const cor = tipo === 'pulo' ? CINZA.caixaPulo : tipo === 'ferro' ? CINZA.caixaFerro : CINZA.caixa
    const geo = new THREE.BoxGeometry(TAM_CAIXA, TAM_CAIXA, TAM_CAIXA)
    const m = this.malha(geo, this.material(cor))

    // Marcas pra diferenciar os tipos (ainda tudo cinza)
    const marca = new THREE.LineBasicMaterial({ color: 0x222222 })
    const s = TAM_CAIXA / 2 + 0.001
    const pontos = []
    if (tipo === 'normal') {
      // "X" nas faces laterais
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ex = a !== 0 ? a * s : 0
        const ez = b !== 0 ? b * s : 0
        const ux = a !== 0 ? 0 : 1
        const uz = a !== 0 ? 1 : 0
        const r = TAM_CAIXA / 2 - 0.08
        pontos.push(ex - ux * r, -r, ez - uz * r, ex + ux * r, r, ez + uz * r)
        pontos.push(ex - ux * r, r, ez - uz * r, ex + ux * r, -r, ez + uz * r)
      }
    } else if (tipo === 'pulo') {
      // Seta pra cima nas faces laterais
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ex = a !== 0 ? a * s : 0
        const ez = b !== 0 ? b * s : 0
        const ux = a !== 0 ? 0 : 1
        const uz = a !== 0 ? 1 : 0
        pontos.push(ex, -0.3, ez, ex, 0.3, ez)
        pontos.push(ex - ux * 0.2, 0.1, ez - uz * 0.2, ex, 0.3, ez)
        pontos.push(ex + ux * 0.2, 0.1, ez + uz * 0.2, ex, 0.3, ez)
      }
    } else {
      // Rebites nos cantos
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        pontos.push(sx * 0.32, -s, sz * 0.32, sx * 0.32, s, sz * 0.32)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3))
    m.add(new THREE.LineSegments(g, marca))
    return m
  }

  // Pilha: lista de tipos de baixo pra cima
  pilha(x, chaoY, z, tipos) {
    tipos.forEach((tipo, andar) => this.caixa(x, chaoY, z, tipo, andar))
  }

  get caixasQuebraveis() {
    return this.caixas.filter((c) => c.tipo === 'normal').length
  }

  get caixasQuebradas() {
    return this.caixas.filter((c) => c.quebrada).length
  }

  // Quebra a caixa: some, solta pedaços, dá fruta, e as de cima caem
  quebrarCaixa(caixa) {
    if (caixa.quebrada || caixa.tipo !== 'normal') return 0 // pulo e ferro não quebram
    caixa.quebrada = true
    const p = caixa.malha.position.clone()
    this.colisoresCaixas.delete(caixa.colisor.handle)
    this.mundo.removeRigidBody(caixa.corpo)
    this.cena.remove(caixa.malha)

    // Caixas de cima descem um andar
    for (const outra of this.caixas) {
      if (outra.quebrada) continue
      if (Math.abs(outra.malha.position.x - p.x) < 0.3 && Math.abs(outra.malha.position.z - p.z) < 0.3 && outra.alvoY > p.y) {
        outra.alvoY -= TAM_CAIXA
      }
    }

    // Pedaços com física
    const geo = new THREE.BoxGeometry(0.22, 0.22, 0.22)
    for (let i = 0; i < 8; i++) {
      const m = this.visual.materialFragmento ? this.adicionar(new THREE.Mesh(geo, this.visual.materialFragmento)) : this.malha(geo, this.material(CINZA.caixa))
      const o = new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6)
      m.position.copy(p).add(o)
      const corpo = this.mundo.createRigidBody(
        this.RAPIER.RigidBodyDesc.dynamic().setTranslation(m.position.x, m.position.y, m.position.z)
      )
      // Grupo de colisão próprio: pedaço não empurra o personagem
      this.mundo.createCollider(
        this.RAPIER.ColliderDesc.cuboid(0.11, 0.11, 0.11).setDensity(0.5).setCollisionGroups(0x00020001),
        corpo
      )
      corpo.applyImpulse({ x: o.x * 0.25, y: 0.04 + Math.random() * 0.05, z: o.z * 0.25 }, true)
      corpo.applyTorqueImpulse({ x: Math.random() * 0.002, y: Math.random() * 0.002, z: Math.random() * 0.002 }, true)
      this.fragmentos.push({ corpo, malha: m, vida: 1.6 + Math.random() * 0.6 })
    }

    // Moeda (ou fruta) pulando pra fora
    const fruta = this.visual.moeda ? this.visual.moeda() : new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), this.material(CINZA.claro))
    fruta.position.copy(p)
    this.cena.add(fruta)
    this.efeitos.push({ malha: fruta, vida: 0.6, vel: new THREE.Vector3(0, 6, 0) })
    return 1
  }

  // Coletável: moeda no visual da fase (ou a fruta cinza)
  fruta(x, y, z) {
    const m = this.visual.moeda ? this.visual.moeda() : this.malha(new THREE.IcosahedronGeometry(0.25, 0), this.material(CINZA.claro))
    if (this.visual.moeda) this.cena.add(m)
    m.position.set(x, y, z)
    this.frutas.push({ malha: m, base: y, pegou: false })
  }

  // Moeda acertada pelo giro: sai voando girando, some e fica perdida (não conta)
  espantarMoeda(fruta, dx, dz) {
    fruta.pegou = true
    fruta.perdida = true
    const d = Math.hypot(dx, dz) || 1 // continua na lista: conta no total, mas não dá mais pra pegar
    this.efeitos.push({ malha: fruta.malha, vida: 0.9, vel: new THREE.Vector3((dx / d) * 11, 7, (dz / d) * 11) })
  }

  linhaDeFrutas(x1, z1, x2, z2, y, n) {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : i / (n - 1)
      this.fruta(x1 + (x2 - x1) * t, y, z1 + (z2 - z1) * t)
    }
  }

  checkpoint(x, chaoY, z) {
    if (this.visual.checkpoint) {
      const m = this.visual.checkpoint()
      m.position.set(x, chaoY, z)
      this.cena.add(m)
      this.checkpoints.push({ posicao: new THREE.Vector3(x, chaoY + 1.5, z), malha: m, ativo: false, aoAtivar: () => m.userData.api?.ativar() })
      return
    }
    const m = this.malha(new THREE.CylinderGeometry(0.15, 0.15, 2, 8), this.material(CINZA.escuro))
    m.position.set(x, chaoY + 1, z)
    this.checkpoints.push({ posicao: new THREE.Vector3(x, chaoY + 1.5, z), malha: m, ativo: false })
  }

  // ---------- atualização ----------

  atualizar(dt) {
    this.tempo += dt
    for (const perigo of this.perigos) perigo.atualizar(this.tempo, dt)
    for (const p of this.plataformasMoveis) {
      const desloc = Math.sin(this.tempo * p.velocidade) * p.amplitude
      const nova = p.origem.clone().addScaledVector(p.eixo, desloc)
      p.delta.subVectors(nova, p.atual)
      p.atual.copy(nova)
      p.corpo.setNextKinematicTranslation({ x: nova.x, y: nova.y, z: nova.z })
    }

    // Caixas caindo depois que a de baixo quebrou
    for (const c of this.caixas) {
      if (c.quebrada || c.y <= c.alvoY) continue
      c.quedaVel += 30 * dt
      c.y = Math.max(c.alvoY, c.y - c.quedaVel * dt)
      if (c.y === c.alvoY) c.quedaVel = 0
      const t = c.corpo.translation()
      c.corpo.setNextKinematicTranslation({ x: t.x, y: c.y, z: t.z })
    }

    // Pedaços somem depois de um tempo
    for (let i = this.fragmentos.length - 1; i >= 0; i--) {
      const f = this.fragmentos[i]
      f.vida -= dt
      if (f.vida <= 0) {
        this.mundo.removeRigidBody(f.corpo)
        this.cena.remove(f.malha)
        this.fragmentos.splice(i, 1)
      }
    }
  }

  sincronizar(tempo, dt) {
    for (const p of this.plataformasMoveis) {
      const t = p.corpo.translation()
      p.malha.position.set(t.x, t.y, t.z)
    }
    for (const c of this.caixas) {
      if (c.quebrada) continue
      c.malha.position.y = c.y
      // "Mola" da caixa de pulo
      c.mola = Math.max(0, c.mola - dt * 4)
      const s = 1 - Math.sin(c.mola * Math.PI) * 0.3
      c.malha.scale.set(1 + (1 - s) * 0.5, s, 1 + (1 - s) * 0.5)
    }
    for (const f of this.fragmentos) {
      const t = f.corpo.translation()
      const r = f.corpo.rotation()
      f.malha.position.set(t.x, t.y, t.z)
      f.malha.quaternion.set(r.x, r.y, r.z, r.w)
      const s = Math.min(1, f.vida * 2)
      f.malha.scale.setScalar(s)
    }
    for (let i = this.efeitos.length - 1; i >= 0; i--) {
      const e = this.efeitos[i]
      e.vida -= dt
      e.vel.y -= 20 * dt
      e.malha.position.addScaledVector(e.vel, dt)
      e.malha.rotation.y += dt * 10
      if (e.vida <= 0) {
        this.cena.remove(e.malha)
        this.efeitos.splice(i, 1)
      }
    }
    for (const efeito of this.efeitosFixos) efeito(tempo)
    for (const p of this.portais) {
      if (!p.anel) continue // portal feito com componente: ele mesmo se anima
      p.anel.rotation.z = tempo * (p.liberado ? 1.5 : 0.2)
      if (p.liberado) p.superficie.material.opacity = 0.7 + Math.sin(tempo * 3) * 0.15
      if (p.superficie.material.map) p.superficie.rotation.z = -tempo * 1.2
      if (p.cristal) {
        p.cristal.rotation.y = tempo * 1.5
        p.cristal.position.y = 6.1 + Math.sin(tempo * 2) * 0.15
      }
    }
    for (const f of this.frutas) {
      if (f.pegou) continue
      f.malha.rotation.y = tempo * 2
      f.malha.position.y = f.base + Math.sin(tempo * 3 + f.malha.position.x) * 0.1
    }
  }
}
