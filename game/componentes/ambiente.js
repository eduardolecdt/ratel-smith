import * as THREE from 'three'

// Efeitos de ambiente compartilhados pelos mapas (hub, menu): chão do pátio, névoa e brilho no céu.

// Chão redondo do pátio: tampa de piso molhado, laterais de concreto. O topo fica no y = 0
// e o cilindro desce "profundidade" (o hub desce até o fundo do abismo).
export const chaoPatio = {
  id: 'chaoPatio',
  nome: 'Chão do pátio',
  categoria: 'Ambiente',
  opcoes: { raio: 12.4, profundidade: 12 },
  criar(k, o) {
    const g = k.grupo()
    const { raio, profundidade } = o
    const lado = (raio * 2) / 4 // a imagem do piso repete a cada 4 m
    const mapa = k.hub('piso', [lado, lado])
    const piso = new THREE.MeshStandardMaterial({ color: 0xc8cce0, map: mapa, roughness: 0.38, metalness: 0.16 })
    // Quebra a repetição de 4 m: mistura a imagem com uma cópia girada e deslocada (igual ao chão do beco)
    if (mapa) {
      piso.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#ifdef USE_MAP
          vec2 uvGirado = mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 0.61 + vec2(0.37, 0.71);
          float mistura = 0.5 + 0.35 * sin(vMapUv.x * 2.3 + vMapUv.y * 1.7);
          diffuseColor *= mix(texture2D(map, vMapUv), texture2D(map, uvGirado), mistura);
        #endif`
        )
      }
    }
    const concreto = k.m('concreto')
    k.malha(g, new THREE.CylinderGeometry(raio, raio, profundidade, 48), [concreto, piso, concreto], 0, -profundidade / 2, 0)
    k.colisorCilindro(g, 0, -profundidade / 2, 0, raio, profundidade)
    return g
  }
}

// Névoa baixa: manchas que andam devagar perto do chão.
// modo 'orbita': gira em volta da origem do componente (pátio do hub)
// modo 'deriva': enfileirada pra -z a cada "espacamento", balançando no x (beco do menu)
// Os sorteios seguem a ordem dos mapas: orbita = y, ângulo, raio; deriva = x, y, fase.
export const nevoaBaixa = {
  id: 'nevoaBaixa',
  nome: 'Névoa baixa',
  categoria: 'Ambiente',
  opcoes: {
    quantidade: 8,
    cor: 0x6c6aa8,
    opacidade: 0.06,
    largura: 7,
    altura: 2.4,
    modo: 'orbita',
    raioMin: 5.5,
    raioMax: 8,
    yMin: 0.7,
    yMax: 1.3,
    espacamento: 4.5,
    larguraFaixa: 7.6
  },
  variantes: [{ nome: 'Névoa do beco', opcoes: { modo: 'deriva', opacidade: 0.07, largura: 10, altura: 3, yMin: 0.8, yMax: 1.6 } }],
  criar(k, o) {
    const g = k.dinamico(k.grupo())
    const nevoas = []
    for (let i = 0; i < o.quantidade; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: k.mancha(), color: o.cor, transparent: true, opacity: o.opacidade, depthWrite: false }))
      s.scale.set(o.largura, o.altura, 1)
      g.add(s)
      if (o.modo === 'deriva') {
        s.position.set((k.rand() - 0.5) * o.larguraFaixa, o.yMin + k.rand() * (o.yMax - o.yMin), -i * o.espacamento)
        nevoas.push({ s, x: s.position.x, fase: k.rand() * 6 })
      } else {
        s.position.y = o.yMin + k.rand() * (o.yMax - o.yMin)
        nevoas.push({ s, base: k.rand() * Math.PI * 2, raio: o.raioMin + k.rand() * (o.raioMax - o.raioMin) })
      }
    }
    if (o.modo === 'deriva') {
      k.animar(g, (t) => {
        for (const n of nevoas) n.s.position.x = n.x + Math.sin(t * 0.1 + n.fase) * 1.5
      })
    } else {
      k.animar(g, (t) => {
        for (const n of nevoas) {
          const a = n.base + t * 0.02
          n.s.position.x = Math.sin(a) * n.raio
          n.s.position.z = Math.cos(a) * n.raio
        }
      })
    }
    return g
  }
}

// Brilho da cidade no céu: mancha aditiva enorme, fora da neblina. Fica na origem; o mapa posiciona.
export const brilhoCeu = {
  id: 'brilhoCeu',
  nome: 'Brilho da cidade no céu',
  categoria: 'Ambiente',
  opcoes: { cor: 0xf72585, opacidade: 0.14, largura: 50, altura: 24 },
  variantes: [{ nome: 'Brilho azul', opcoes: { cor: 0x4cc9f0 } }],
  criar(k, o) {
    const g = k.grupo()
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: k.mancha(), color: o.cor, transparent: true, opacity: o.opacidade, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })
    )
    s.scale.set(o.largura, o.altura, 1)
    g.add(s)
    return g
  }
}
