import * as THREE from 'three'

// Portais e peças mágicas. Todos se animam sozinhos (k.animar).

// Redemoinho de loja: moldura neon no vão da porta e o vórtice lá no fundo do vão.
// userData.luz: ponto (local) onde uma luz de portal liberado deve ficar.
export const portalLoja = {
  id: 'portalLoja',
  nome: 'Portal de loja',
  categoria: 'Portais',
  // soleira: altura do piso no vão (o degrau da fachada); a luz por baixo da porta fica em cima dele
  opcoes: { cor: 0xf72585, liberado: true, largura: 2.4, altura: 3.2, fundo: 1.4, soleira: 0 },
  variantes: [{ nome: 'Portal trancado', opcoes: { liberado: false } }],
  criar(k, o) {
    const g = k.grupo()
    const { largura: W, altura: H } = o
    const moldura = k.brilho(o.cor, 0.72, o.liberado)
    const e = 0.07
    k.caixa(g, e, H, e, moldura, -W / 2 - e / 2, H / 2, 0.04, { sombra: false })
    k.caixa(g, e, H, e, moldura, W / 2 + e / 2, H / 2, 0.04, { sombra: false })
    k.caixa(g, W + 2 * e, e, e, moldura, 0, H + e / 2, 0.04, { sombra: false })

    // Vórtice do tamanho exato do vão (não vaza pros lados nem desce do chão): quem gira é a
    // textura, em volta do centro; o quadrado da textura cobre 4 m (a diagonal do vão)
    let mapa = null
    if (o.liberado) {
      mapa = k.tex('vortice').clone()
      mapa.needsUpdate = true
      mapa.center.set(0.5, 0.5)
      mapa.repeat.set(W / 4, H / 4)
    }
    const superficie = new THREE.Mesh(
      new THREE.PlaneGeometry(W, H),
      new THREE.MeshBasicMaterial({ color: o.liberado ? k.neon(o.cor, 0.62) : 0x0c0a10, map: mapa, transparent: true, opacity: 0.85 })
    )
    superficie.position.set(0, H / 2, -o.fundo + 0.02)
    g.add(k.dinamico(superficie))
    if (o.liberado) {
      k.plano(g, W - 0.1, 0.05, k.basico(k.neon(o.cor, 0.9)), 0, o.soleira + 0.03, 0.02) // luz vazando por baixo da porta
      k.reflexo(g, 0, 1.4, k.neon(o.cor, 0.8), 3.4, 2.6, 0.1)
      g.userData.luz = new THREE.Vector3(0, 2.8, 0.5) // recuada e alta: o jogador não encosta nela
      k.animar(g, (t) => {
        superficie.material.opacity = 0.7 + Math.sin(t * 3) * 0.15
        mapa.rotation = -t * 1.2
      })
    }
    return g
  }
}

// Cristal de fase concluída, flutuando e girando
export const cristal = {
  id: 'cristal',
  nome: 'Cristal',
  categoria: 'Portais',
  opcoes: { cor: 0xb5e48c, tamanho: 0.38 },
  criar(k, o) {
    const g = k.dinamico(k.grupo())
    const m = k.malha(g, new THREE.OctahedronGeometry(o.tamanho, 0), new THREE.MeshStandardMaterial({ color: k.neon(o.cor, 0.5), emissive: o.cor, emissiveIntensity: 0.6, flatShading: true, roughness: 0.25 }))
    k.animar(g, (t) => {
      m.rotation.y = t * 1.5
      m.position.y = Math.sin(t * 2) * 0.15
    })
    return g
  }
}

// Escotilha do chefão: porta de cofre deitada no chão, com volante, mostrador do segredo,
// dobradiça e uma fresta vermelha pulsando. Um ferrolho por fase, apontando pro portal dela:
// trancado = o pino entra no batente; concluído = pino recolhido.
// aberta: a porta some e aparece o poço vermelho.
export const escotilhaChefao = {
  id: 'escotilhaChefao',
  nome: 'Escotilha do chefão (cofre)',
  categoria: 'Portais',
  opcoes: {
    raio: 2.8,
    aberta: false,
    travas: [0, 1, 2, 3, 4, 5].map((i) => ({ angulo: Math.PI + (i * Math.PI) / 3, cor: [0xf72585, 0x4cc9f0, 0xb5e48c, 0xa64dff, 0xff8a2b, 0xff3b5c][i], acesa: i < 3 }))
  },
  variantes: [{ nome: 'Escotilha aberta', opcoes: { aberta: true } }],
  criar(k, o) {
    const g = k.grupo()
    const R = o.raio
    const aco = k.m('aco')
    const acoAro = k.m('acoAro')
    k.malha(g, new THREE.CylinderGeometry(R + 0.4, R + 0.55, 0.24, 48), acoAro, 0, 0.12, 0)
    k.colisorCilindro(g, 0, 0.13, 0, R + 0.55, 0.26)
    // Aço polido (ferrolhos, volante) e latão: sem mapa de ambiente, metal demais fica preto
    const acoPolido = new THREE.MeshStandardMaterial({ color: 0xa4a8b4, roughness: 0.28, metalness: 0.6 })
    const lataoCofre = new THREE.MeshStandardMaterial({ color: 0xb08a3e, roughness: 0.35, metalness: 0.6 })
    const borrachaPreta = new THREE.MeshStandardMaterial({ color: 0x18161a, roughness: 0.85 })
    const RP = R - 0.08 // raio da porta: a folga até o batente é a fresta que brilha

    if (o.aberta) {
      k.malha(g, new THREE.CircleGeometry(R, 48), new THREE.MeshBasicMaterial({ map: k.tex('poco') }), 0, 0.25, 0, { sombra: false }).rotation.x = -Math.PI / 2
      k.reflexo(g, 0, 0, 0xff2a4a, 9, 9, 0.3)
    } else {
      // Porta do cofre: tampa grossa em degraus (perfil girado no torno)
      const perfil = [
        [0, 0.5], [0.95, 0.5], [1.0, 0.48], [1.06, 0.43], [1.72, 0.43], [1.78, 0.41], [1.84, 0.36],
        [RP - 0.14, 0.36], [RP - 0.08, 0.34], [RP, 0.3], [RP, 0.2]
      ]
        .reverse() // de baixo pra cima: assim as faces do torno apontam pra fora
        .map(([r, y]) => new THREE.Vector2(r, y))
      k.malha(g, new THREE.LatheGeometry(perfil, 96), aco)
      const disco = (r1, r2, y, material) => {
        const m = k.malha(g, new THREE.RingGeometry(r1, r2, 96), material, 0, y, 0, { sombra: false })
        m.rotation.x = -Math.PI / 2
        return m
      }
      // faixa de fora: chapa xadrez gasta; faixa do meio e miolo: aço usinado
      const chapa = k.tex('chapaCofre')
      disco(1.84, RP - 0.14, 0.362, new THREE.MeshStandardMaterial({ color: 0xd8dce6, map: chapa, bumpMap: chapa, bumpScale: 3, roughness: 0.58, metalness: 0.45 }))
      const texUsinado = k.tex('usinado')
      const usinado = new THREE.MeshStandardMaterial({ color: 0xc8ccd6, map: texUsinado, bumpMap: texUsinado, bumpScale: 1.2, roughness: 0.35, metalness: 0.55 })
      disco(1.06, 1.72, 0.432, usinado)
      disco(0.001, 0.95, 0.502, usinado)
      // fresta entre a porta e o batente: brilho vermelho fino pulsando
      const brilhoFenda = new THREE.MeshBasicMaterial({ color: 0x5a0814 })
      k.malha(g, new THREE.TorusGeometry(RP + 0.04, 0.025, 6, 128), brilhoFenda, 0, 0.235, 0, { sombra: false }).rotation.x = -Math.PI / 2
      k.animar(g, (t) => brilhoFenda.color.setRGB(0.3 + Math.sin(t * 1.6) * 0.12, 0.02, 0.06))

      // Volante central: cubo, quatro raios com manoplas e o aro
      k.cilindro(g, 0.22, 0.26, 0.22, acoPolido, 0, 0.6, 0, 24)
      k.cilindro(g, 0.12, 0.14, 0.05, lataoCofre, 0, 0.73, 0, 20)
      k.malha(g, new THREE.TorusGeometry(0.78, 0.055, 10, 64), acoPolido, 0, 0.64, 0).rotation.x = -Math.PI / 2
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4
        const raio = k.cilindro(g, 0.045, 0.045, 0.6, acoPolido, Math.sin(a) * 0.5, 0.63, Math.cos(a) * 0.5, 10)
        raio.rotation.set(Math.PI / 2, a, 0, 'YXZ')
        k.cilindro(g, 0.06, 0.07, 0.24, borrachaPreta, Math.sin(a) * 0.78, 0.78, Math.cos(a) * 0.78, 12)
      }

      // Mostrador do segredo, fora do centro, com o ponteiro fixo na porta
      const aM = (Math.PI * 5) / 6 // a dobradiça (aM + π) cai entre dois ferrolhos (300° e 0°)
      const pM = new THREE.Vector3(Math.sin(aM) * 1.38, 0, Math.cos(aM) * 1.38)
      k.cilindro(g, 0.3, 0.33, 0.06, acoPolido, pM.x, 0.46, pM.z, 32)
      const mostrador = k.malha(g, new THREE.CylinderGeometry(0.25, 0.26, 0.08, 40), [lataoCofre, new THREE.MeshStandardMaterial({ map: k.tex('mostrador'), roughness: 0.45, metalness: 0.4 }), lataoCofre], pM.x, 0.52, pM.z)
      mostrador.rotation.y = aM + 0.7
      k.cilindro(g, 0.06, 0.07, 0.06, lataoCofre, pM.x, 0.59, pM.z, 16)
      const ponteiro = k.malha(g, new THREE.ConeGeometry(0.035, 0.08, 3), new THREE.MeshStandardMaterial({ color: 0xc82030, roughness: 0.5 }), Math.sin(aM) * 1.08, 0.51, Math.cos(aM) * 1.08)
      ponteiro.lookAt(pM.x, 0.51, pM.z) // (o grupo ainda está na origem: alvo local = mundo)
      ponteiro.rotateX(Math.PI / 2)

      // Dobradiça grossa no batente (do lado oposto ao mostrador)
      const aD = aM + Math.PI
      for (const d of [-0.55, 0, 0.55]) {
        const nodo = k.cilindro(g, 0.15, 0.15, d === 0 ? 0.42 : 0.36, d === 0 ? acoAro : acoPolido, Math.sin(aD) * (RP + 0.12) + Math.cos(aD) * d, 0.36, Math.cos(aD) * (RP + 0.12) - Math.sin(aD) * d, 16)
        nodo.rotation.z = Math.PI / 2
        nodo.rotation.y = aD
      }
      k.caixa(g, 1.3, 0.1, 0.5, acoAro, Math.sin(aD) * (RP - 0.25), 0.39, Math.cos(aD) * (RP - 0.25)).rotation.y = aD

      // colisão: pisa na porta e bate no volante
      k.colisorCilindro(g, 0, 0.19, 0, RP, 0.38)
      k.colisorCilindro(g, 0, 0.215, 0, 1.78, 0.43) // degrau usinado do meio
      k.colisorCilindro(g, 0, 0.6, 0, 0.85, 0.36)
    }

    // Ferrolhos: um por fase
    const geoPino = new THREE.CylinderGeometry(0.11, 0.11, 0.72, 16)
    const geoPonta = new THREE.SphereGeometry(0.11, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)
    for (const trava of o.travas) {
      const a = trava.angulo
      const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a))
      const no = (r, y) => new THREE.Vector3(dir.x * r, y, dir.z * r)
      const em = (m, p) => (m.position.copy(p), m)
      // encaixe no batente: alto o bastante pro pino (y 0,36..0,58) entrar no furo, não passar por cima
      em(k.caixa(g, 0.5, 0.36, 0.5, acoAro), no(R + 0.18, 0.42)).rotation.y = a
      em(k.malha(g, new THREE.CircleGeometry(0.13, 16), k.basico(0x050407), 0, 0, 0, { sombra: false }), no(R - 0.075, 0.47)).lookAt(0, 0.47, 0)
      // LED da fase em cima do encaixe: aceso na cor da loja quando a fase foi concluída
      em(k.malha(g, new THREE.SphereGeometry(0.06, 10, 8), k.brilho(trava.cor, 0.9, trava.acesa), 0, 0, 0, { sombra: false }), no(R + 0.18, 0.62))
      if (o.aberta) continue
      // pino: trancado atravessa a fresta; concluído fica recolhido na porta
      const centro = trava.acesa ? RP - 0.55 : RP - 0.05
      const pino = em(k.malha(g, geoPino, acoPolido), no(centro, 0.47))
      pino.rotation.set(0, a + Math.PI / 2, Math.PI / 2, 'YXZ')
      const ponta = em(k.malha(g, geoPonta, acoPolido), no(centro + 0.36, 0.47))
      ponta.lookAt(no(centro + 5, 0.47))
      ponta.rotateX(Math.PI / 2)
      // guia do pino: braçadeira por cima (tira + duas laterais) que o pino atravessa
      const guia = new THREE.Group()
      guia.position.copy(no(RP - 0.4, 0)) // o pino passa por ela recolhido (1,81..2,53) e trancado (2,31..3,03)
      guia.rotation.y = a
      g.add(guia)
      k.caixa(guia, 0.34, 0.06, 0.3, acoAro, 0, 0.61, 0)
      for (const s of [-1, 1]) k.caixa(guia, 0.05, 0.25, 0.3, acoAro, s * 0.145, 0.485, 0)
    }
    return g
  }
}

// Portal hexagonal no chão (tela inicial): moldura de aço, neon duplo, parafusos piscando,
// poço com redemoinho e uma escotilha com dobradiça que abre com um tranco.
// O chão com o furo é do mapa. API: { destacar(ligado), abrir(), fechar() }
export const portalChao = {
  id: 'portalChao',
  nome: 'Portal do chão',
  categoria: 'Portais',
  opcoes: { raio: 1.15, vapor: true, luz: true },
  criar(k, o) {
    const g = k.grupo()
    const R = o.raio
    const metal = k.m('metal')
    const hexagono = (raio) => Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * raio, Math.sin((i * Math.PI) / 3) * raio])
    const deitado = (obj, y) => {
      obj.rotation.x = Math.PI / 2
      obj.position.y = y
      g.add(obj)
      return obj
    }
    const moldura = deitado(new THREE.Mesh(new THREE.TorusGeometry(R + 0.14, 0.16, 4, 6), metal), 0.03)
    moldura.scale.z = 0.35
    moldura.receiveShadow = true
    const neonBorda = deitado(new THREE.Mesh(new THREE.TorusGeometry(R + 0.36, 0.035, 6, 6), new THREE.MeshBasicMaterial({ color: 0xb5e48c })), 0.05)
    const neonDentro = deitado(new THREE.Mesh(new THREE.TorusGeometry(R * 0.8, 0.03, 6, 6), new THREE.MeshBasicMaterial({ color: 0xf72585 })), -0.18)
    const parafusos = hexagono(R + 0.14).map(([hx, hz]) => k.malha(g, new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0x4cc9f0 }), hx, 0.1, hz, { sombra: false }))

    const poco = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R * 0.85, 14, 6, 1, true, Math.PI / 6),
      new THREE.MeshBasicMaterial({ map: k.tex('gradientePoco'), side: THREE.BackSide, fog: false })
    )
    poco.position.y = -7
    g.add(poco)

    // Redemoinho: duas camadas girando em sentidos opostos
    const camadas = [
      [0xb5e48c, -0.35, 0.5],
      [0x4cc9f0, -0.9, 0.35]
    ].map(([cor, y, opacidade]) => {
      const m = new THREE.Mesh(
        new THREE.CircleGeometry(R * 0.85, 40), // redondo e dentro do apótema: girando, não corta a parede
        new THREE.MeshBasicMaterial({ map: k.tex('vortice'), color: cor, transparent: true, opacity: opacidade, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
      )
      m.rotation.x = -Math.PI / 2
      m.position.y = y
      g.add(m)
      return m
    })
    const luz = o.luz ? new THREE.PointLight(0x7dffb0, 5, 4.5, 2) : null
    if (luz) {
      luz.position.y = -0.6
      g.add(luz)
    }
    // halo verde no chão em volta da boca
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(R + 0.3, R + 1.6, 48),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { cor: { value: new THREE.Color(0xb5e48c) }, r0: { value: R + 0.3 }, r1: { value: R + 1.6 } },
        vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 cor; uniform float r0; uniform float r1; varying vec2 p; void main(){ float t = (length(p) - r0) / (r1 - r0); gl_FragColor = vec4(cor * pow(1.0 - t, 2.0) * 0.18, 1.0); }'
      })
    )
    halo.rotation.x = -Math.PI / 2
    halo.position.y = 0.025
    g.add(halo)

    // Escotilha: chapa hexagonal com dobradiça na borda de trás; abre pra longe da frente (+z)
    const apotema = R * Math.cos(Math.PI / 6)
    const forma = new THREE.Shape()
    hexagono(R * 0.97).forEach(([hx, hy], i) => (i ? forma.lineTo(hx, hy) : forma.moveTo(hx, hy)))
    forma.closePath()
    const tex = k.tex('escotilha').clone()
    tex.repeat.set(1 / (R * 2), 1 / (R * 2))
    tex.offset.set(0.5, 0.5)
    tex.needsUpdate = true
    const chapa = new THREE.Mesh(
      new THREE.ExtrudeGeometry(forma, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }),
      [new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.7 }), metal]
    )
    chapa.rotation.x = -Math.PI / 2
    chapa.position.z = apotema
    chapa.castShadow = true
    chapa.receiveShadow = true
    const dobradica = k.dinamico(new THREE.Group())
    dobradica.position.set(0, 0.02, -apotema)
    dobradica.add(chapa)
    for (const dx of [-0.35, 0.35]) k.cilindro(dobradica, 0.05, 0.05, 0.28, metal, dx, 0.05, 0, 10).rotation.z = Math.PI / 2
    k.malha(dobradica, new THREE.TorusGeometry(0.12, 0.025, 6, 16, Math.PI), metal, 0, 0.1, apotema * 2 - 0.12)
    g.add(dobradica)
    // luz verde vazando pelas frestas da escotilha fechada
    const fresta = new THREE.Mesh(
      new THREE.RingGeometry(R * 0.9, R * 1.02, 6, 1, Math.PI / 6),
      new THREE.MeshBasicMaterial({ color: 0xb5e48c, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
    )
    fresta.rotation.set(-Math.PI / 2, 0, -Math.PI / 6)
    fresta.position.y = 0.12 // 1 cm acima da tampa da chapa (0,11): sem z-fighting
    g.add(fresta)

    // vapor saindo do buraco
    const vapor = []
    if (o.vapor) {
      const materialVapor = new THREE.SpriteMaterial({ map: k.mancha(), color: 0x9ee8c4, transparent: true, depthWrite: false })
      for (let i = 0; i < 10; i++) {
        const s = new THREE.Sprite(materialVapor.clone())
        s.renderOrder = 2
        g.add(s)
        vapor.push({ s, fase: i / 10, deriva: k.rand() - 0.5 })
      }
    }

    const porta = { aberta: 0, abrindo: false, tempo: 0 }
    let destaque = 0
    let destaqueAlvo = 0
    k.animar(g, (t, dt) => {
      destaque += (destaqueAlvo - destaque) * 0.08
      for (const p of vapor) {
        const vida = (t * 0.28 + p.fase) % 1
        p.s.position.set(p.deriva * vida * 1.2, -0.3 + vida * 1.8, Math.sin(t + p.fase * 6) * 0.25 * vida)
        p.s.scale.setScalar(0.6 + vida * 1.4)
        p.s.material.opacity = Math.sin(vida * Math.PI) * (0.07 + destaque * 0.1)
      }
      if (luz) luz.intensity = 5 + Math.sin(t * 2.2) * 1.2 + destaque * 9
      neonBorda.material.color.setHSL(0.26, 0.6, 0.5 + Math.sin(t * (3 + destaque * 9)) * 0.05 + destaque * 0.15)
      neonBorda.scale.setScalar(1 + destaque * 0.04 * (1 + Math.sin(t * 10)))
      neonDentro.rotation.z = -t * (0.4 + destaque * 1.6)
      // escotilha: treme com o destaque; abre com um tranco (passa um pouco e volta)
      if (porta.abrindo) {
        porta.tempo += dt || 1 / 60
        const p = Math.min(1, porta.tempo / 0.5)
        porta.aberta = 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2)
        fresta.material.opacity = Math.max(0, 0.55 * (1 - p * 3))
      }
      const tremida = porta.abrindo ? 0 : destaque * 0.035 * Math.max(0, Math.sin(t * 31)) * (Math.sin(t * 3) > 0 ? 1 : 0.3)
      dobradica.rotation.x = -(porta.aberta * 1.95 + tremida)
      if (!porta.abrindo) fresta.material.opacity = 0.35 + Math.sin(t * 2.2) * 0.1 + destaque * 0.35
      camadas[0].rotation.z = t * (1.2 + destaque * 3)
      camadas[1].rotation.z = -t * (0.8 + destaque * 2)
      camadas[0].material.opacity = 0.45 + Math.sin(t * 2) * 0.08 + destaque * 0.3
      parafusos.forEach((p, i) => p.material.color.setHSL(0.53, 0.85, 0.55 + 0.25 * Math.max(0, Math.sin(t * 4 - i))))
    })

    g.userData.api = {
      destacar(ligado) {
        destaqueAlvo = ligado ? 1 : 0
      },
      abrir() {
        porta.abrindo = true
        porta.tempo = 0
        destaqueAlvo = 1
      },
      fechar() {
        porta.abrindo = false
        porta.aberta = 0
        destaqueAlvo = 0
      },
      alternar() {
        if (porta.abrindo) this.fechar()
        else this.abrir()
        return true
      }
    }
    return g
  }
}
