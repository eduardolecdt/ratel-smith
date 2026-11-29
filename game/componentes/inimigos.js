import * as THREE from 'three'

// Peças dos personagens-desafio das fases 2–6 (a regra de cada um mora em fases/inimigos.js):
// casco da tartaruga girando, skate da coelha, alvo no chão (onde a lata/pulo vai cair),
// faixa de aviso (por onde a investida vai passar) e as estrelinhas de quem ficou tonto.

function cache(k, chave, criar) {
  const c = (k.inimigos ??= new Map())
  if (!c.has(chave)) c.set(chave, criar())
  return c.get(chave)
}

function texturaCanvas(w, h, desenhar) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  desenhar(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// Casco do Casco Duro recolhido: domo verde com placas, borda clara. Pé em y = 0.
export const cascoTartaruga = {
  id: 'cascoTartaruga',
  nome: 'Casco girando',
  categoria: 'Inimigos',
  opcoes: { cor: 0x3f7a35, borda: 0xd8c68a, bandana: 0xb5e48c },
  criar(k, o) {
    const g = k.dinamico(k.grupo())
    const placas = cache(k, 'placas', () =>
      texturaCanvas(256, 128, (ctx, w, h) => {
        ctx.fillStyle = '#' + new THREE.Color(o.cor).getHexString()
        ctx.fillRect(0, 0, w, h)
        ctx.strokeStyle = 'rgba(20,40,15,0.9)'
        ctx.lineWidth = 6
        for (let y = 0; y < h; y += 42) {
          for (let x = (y / 42) % 2 ? 24 : 0; x < w + 48; x += 48) {
            ctx.beginPath()
            for (let i = 0; i < 6; i++) ctx.lineTo(x + Math.cos((i / 6) * Math.PI * 2) * 22, y + Math.sin((i / 6) * Math.PI * 2) * 22)
            ctx.closePath()
            ctx.stroke()
          }
        }
      })
    )
    const domo = new THREE.MeshStandardMaterial({ map: placas, roughness: 0.55 })
    const corpo = new THREE.Group()
    corpo.position.y = 0.05
    g.add(corpo)
    const topo = k.malha(corpo, new THREE.SphereGeometry(0.62, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), domo, 0, 0.14, 0)
    topo.scale.set(1, 0.85, 1.1)
    const aro = k.malha(corpo, new THREE.TorusGeometry(0.62, 0.1, 8, 28), new THREE.MeshStandardMaterial({ color: o.borda, roughness: 0.7 }), 0, 0.14, 0)
    aro.rotation.x = Math.PI / 2
    aro.scale.set(1, 1.1, 1)
    k.cilindro(corpo, 0.6, 0.5, 0.14, new THREE.MeshStandardMaterial({ color: o.borda, roughness: 0.8 }), 0, 0.07, 0, 24)
    // a ponta da bandana neon pra fora do casco (dá pra ver o giro)
    k.caixa(corpo, 0.08, 0.05, 0.4, k.brilho(o.bandana, 0.7), 0, 0.3, 0.72, { sombra: false })
    g.userData.api = { girar: (a) => (corpo.rotation.y = a) }
    return g
  }
}

// Skate da Zica: shape com nose/tail levantados, rodas neon. Pé em y = 0 (o topo da tábua a 0,13).
export const skate = {
  id: 'skate',
  nome: 'Skate',
  categoria: 'Inimigos',
  opcoes: { cor: 0x4cc9f0, rodas: 0xf72585 },
  criar(k, o) {
    const g = k.dinamico(k.grupo())
    const tabua = new THREE.MeshStandardMaterial({ color: o.cor, roughness: 0.5 })
    const lixa = new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.95 })
    k.caixa(g, 0.26, 0.03, 0.62, tabua, 0, 0.12, 0)
    k.caixa(g, 0.24, 0.006, 0.6, lixa, 0, 0.138, 0, { sombra: false })
    for (const lado of [-1, 1]) {
      const ponta = k.caixa(g, 0.26, 0.03, 0.18, tabua, 0, 0.15, lado * 0.38)
      ponta.rotation.x = -lado * 0.35
      for (const x of [-0.11, 0.11]) {
        const roda = k.cilindro(g, 0.04, 0.04, 0.045, k.brilho(o.rodas, 0.75), x, 0.045, lado * 0.22, 12)
        roda.rotation.z = Math.PI / 2
      }
      k.caixa(g, 0.2, 0.03, 0.05, k.m('aluminio'), 0, 0.085, lado * 0.22)
    }
    return g
  }
}

// Alvo no chão: anel e miolo vermelhos que acendem (api.mostrar(0..1)). Deitado em y = 0.
export const alvoChao = {
  id: 'alvoChao',
  nome: 'Alvo no chão',
  categoria: 'Inimigos',
  opcoes: { raio: 1.2, cor: 0xff2030 },
  variantes: [{ nome: 'Alvo grande', opcoes: { raio: 1.7 } }],
  criar(k, o) {
    const g = k.dinamico(k.grupo())
    const tex = cache(k, 'alvo', () =>
      texturaCanvas(128, 128, (ctx, w) => {
        const r = w / 2
        const grad = ctx.createRadialGradient(r, r, 0, r, r, r)
        grad.addColorStop(0, 'rgba(255,255,255,0.55)')
        grad.addColorStop(0.55, 'rgba(255,255,255,0.15)')
        grad.addColorStop(0.8, 'rgba(255,255,255,1)')
        grad.addColorStop(0.9, 'rgba(255,255,255,1)')
        grad.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, w, w)
      })
    )
    const material = new THREE.MeshBasicMaterial({ map: tex, color: o.cor, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    const disco = k.malha(g, new THREE.CircleGeometry(o.raio, 36), material, 0, 0.04, 0, { sombra: false })
    disco.rotation.x = -Math.PI / 2
    disco.renderOrder = 2
    g.userData.api = {
      mostrar(forca, escala = 1) {
        material.opacity = 0.85 * forca
        disco.scale.setScalar(escala)
      }
    }
    return g
  }
}

// Faixa de aviso no chão: tira vermelha listrada pra frente (+z) de quem vai investir.
export const faixaAviso = {
  id: 'faixaAviso',
  nome: 'Faixa de investida',
  categoria: 'Inimigos',
  opcoes: { comprimento: 12, largura: 1.6, cor: 0xff2030 },
  criar(k, o) {
    const g = k.dinamico(k.grupo())
    const tex = cache(k, 'faixa', () => {
      const t = texturaCanvas(64, 128, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h)
        ctx.fillStyle = 'rgba(255,255,255,0.35)'
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = 'rgba(255,255,255,1)'
        ctx.beginPath() // chevron apontando pra frente
        ctx.moveTo(4, 40)
        ctx.lineTo(w / 2, 12)
        ctx.lineTo(w - 4, 40)
        ctx.lineTo(w - 4, 64)
        ctx.lineTo(w / 2, 36)
        ctx.lineTo(4, 64)
        ctx.fill()
      })
      t.wrapT = THREE.RepeatWrapping
      return t
    })
    const mapa = tex.clone()
    mapa.needsUpdate = true
    mapa.repeat.set(1, o.comprimento / o.largura / 1.5)
    const material = new THREE.MeshBasicMaterial({ map: mapa, color: o.cor, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    const plano = k.malha(g, new THREE.PlaneGeometry(o.largura, o.comprimento), material, 0, 0.05, o.comprimento / 2, { sombra: false })
    plano.rotation.x = -Math.PI / 2
    plano.rotation.z = Math.PI // chevrons pra +z
    plano.renderOrder = 2
    k.animar(g, (t) => (mapa.offset.y = -t * 2.5))
    g.userData.api = { mostrar: (forca) => (material.opacity = 0.75 * forca) }
    return g
  }
}

// Estrelinhas rodando em volta da cabeça de quem ficou tonto (api.ligar(sim))
export const estrelasTonto = {
  id: 'estrelasTonto',
  nome: 'Estrelinhas de tontura',
  categoria: 'Inimigos',
  opcoes: { raio: 0.42, cor: 0xffd23f },
  criar(k, o) {
    const g = k.dinamico(k.grupo())
    const roda = new THREE.Group()
    g.add(roda)
    const material = k.brilho(o.cor, 0.9)
    const geo = cache(k, 'estrela', () => new THREE.OctahedronGeometry(0.09, 0))
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2
      k.malha(roda, geo, material, Math.cos(a) * o.raio, 0, Math.sin(a) * o.raio, { sombra: false })
    }
    let ligado = true
    k.animar(g, (t) => {
      roda.visible = ligado
      roda.rotation.y = t * 6
      roda.position.y = Math.sin(t * 9) * 0.04
    })
    g.userData.api = { ligar: (sim) => (ligado = sim) }
    return g
  }
}
