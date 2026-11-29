import * as THREE from 'three'
import { texturaPiso, texturaGrafite } from '../fases/texturasNeon'

// Peças do beco da tela inicial. Nenhuma sorteia nada (a capa depende da ordem do rand()).

// Materiais compartilhados por todas as cópias de um componente, um por kit (por cena)
const cache = new WeakMap()
function compartilhado(k, nome, criar) {
  if (!cache.has(k)) cache.set(k, new Map())
  const mapa = cache.get(k)
  if (!mapa.has(nome)) mapa.set(nome, criar())
  return mapa.get(nome)
}

// Logo pintado na parede: painel com o logo, dois brilhos de spray atrás e duas luzes
// (rosa e azul) pulsando. De parede: parede no plano z = 0, centro do logo na origem.
// A proporção vem da imagem: o painel começa quadrado e ajusta quando ela carrega.
export const logoParede = {
  id: 'logoParede',
  nome: 'Logo pintado na parede',
  categoria: 'Fachada',
  opcoes: { url: '/menu/logo.webp', largura: 3.1, aoCarregar: null },
  criar(k, o) {
    const g = k.grupo()
    const L = o.largura
    // relevo do tijolo no canal de UV 1, em metros (mesma escala da parede, que usa uvMundo)
    const uvMetros = (sv) => {
      const uv = painel.geometry.attributes.uv
      const uv1 = new THREE.BufferAttribute(new Float32Array(uv.count * 2), 2)
      for (let i = 0; i < uv.count; i++) uv1.setXY(i, uv.getX(i) * L, uv.getY(i) * L * sv)
      painel.geometry.setAttribute('uv1', uv1)
    }
    const logo = new THREE.TextureLoader().load(o.url, (t) => {
      const proporcao = t.image.height / t.image.width
      painel.scale.y = proporcao
      uvMetros(proporcao)
      g.userData.proporcao = proporcao
      o.aoCarregar?.(proporcao)
    })
    logo.colorSpace = THREE.SRGBColorSpace
    logo.anisotropy = 8
    const relevo = k.tijoloRelevo()?.clone() ?? null
    if (relevo) {
      relevo.channel = 1
      relevo.needsUpdate = true
    }
    const painel = k.plano(
      g,
      L,
      L,
      new THREE.MeshStandardMaterial({
        map: logo,
        emissiveMap: logo,
        emissive: 0xffffff,
        emissiveIntensity: 0.35,
        bumpMap: relevo,
        bumpScale: 1.2,
        transparent: true,
        alphaTest: 0.05,
        roughness: 0.85,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4
      }),
      0,
      0,
      0.04
    )
    painel.receiveShadow = false
    painel.renderOrder = 1
    uvMetros(1)
    // brilhos de spray: [cor, deslocamento x, y, escala, opacidade]
    for (const [cor, dx, dy, escala, opacidade] of [
      [0xf72585, -0.6, 0.3, 1.3, 0.16],
      [0x4cc9f0, 0.9, -0.4, 1.1, 0.13]
    ]) {
      const brilho = new THREE.Mesh(
        new THREE.PlaneGeometry(L * escala, L * escala * 0.8),
        new THREE.MeshBasicMaterial({ map: k.mancha(), color: cor, transparent: true, opacity: opacidade, blending: THREE.AdditiveBlending, depthWrite: false })
      )
      brilho.position.set(dx, dy, 0.03)
      g.add(brilho)
    }
    const luzRosa = new THREE.PointLight(0xf72585, 4, 5.5, 2)
    luzRosa.position.set(-L * 0.45, -0.6, 1.1)
    const luzAzul = new THREE.PointLight(0x4cc9f0, 3.5, 5.5, 2)
    luzAzul.position.set(L * 0.45, 0.8, 1.1)
    g.add(luzRosa, luzAzul)
    k.animar(g, (t) => {
      luzRosa.intensity = 4 + Math.sin(t * 1.3) * 1
      luzAzul.intensity = 3.5 + Math.sin(t * 1.1 + 2) * 1
    })
    return g
  }
}

// Sombra de contato: faixa escura no chão, encostada numa parede atrás (-z) e sumindo pra frente (+z).
// A origem fica no pé da parede, no meio da faixa.
export const sombraContato = {
  id: 'sombraContato',
  nome: 'Sombra de contato',
  categoria: 'Ambiente',
  opcoes: { comprimento: 4, largura: 0.9 },
  criar(k, o) {
    const g = k.grupo()
    const material = compartilhado(
      k,
      'contato',
      () => new THREE.MeshBasicMaterial({ map: k.tex('contato'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })
    )
    const m = new THREE.Mesh(new THREE.PlaneGeometry(o.comprimento, o.largura), material)
    m.rotation.x = -Math.PI / 2
    m.position.set(0, 0.012, o.largura / 2)
    m.renderOrder = 1
    g.add(m)
    return g
  }
}

// Parede de tijolo maciça (UV em metros). Base no y = 0, frente no plano z = 0, corpo em -z.
export const paredeTijolo = {
  id: 'paredeTijolo',
  nome: 'Parede de tijolo',
  categoria: 'Fachada',
  opcoes: { largura: 9.6, altura: 14, espessura: 1, tijolo: 2 },
  criar(k, o) {
    const g = k.grupo()
    k.caixa(g, o.largura, o.altura, o.espessura, k.m('tijolo' + (o.tijolo % 3)), 0, o.altura / 2, -o.espessura / 2, { uv: true })
    k.colisor(g, 0, o.altura / 2, -o.espessura / 2, o.largura, o.altura, o.espessura)
    return g
  }
}

// Luz de letreiro neon: PointLight na altura do letreiro e reflexo colorido no chão molhado.
// De parede, base no chão (y = 0): a fachada é o plano z = 0, a luz sai pra +z.
export const luzNeon = {
  id: 'luzNeon',
  nome: 'Luz de neon',
  categoria: 'Luz',
  opcoes: { cor: 0xf72585, altura: 4, luz: true, intensidade: 12, alcance: 10, reflexo: true },
  criar(k, o) {
    const g = k.grupo()
    if (o.reflexo) k.reflexo(g, 0, 2.3, o.cor, 2.6, 4.5, 0.35) // começa no pé da fachada, não vaza pra trás
    if (o.luz) {
      const luz = new THREE.PointLight(o.cor, o.intensidade, o.alcance, 2)
      luz.position.set(0, o.altura, 0.8)
      g.add(luz)
    }
    return g
  }
}

// Grafite de palavra gerado em canvas (quando faltam as imagens da Magnific). De parede, centrado.
export const grafitePalavra = {
  id: 'grafitePalavra',
  nome: 'Grafite de palavra',
  categoria: 'Fachada',
  opcoes: { largura: 3.6, altura: 1.8, cores: ['#f72585', '#4cc9f0', '#b5e48c', '#ff9a3c', '#b56bff', '#f4f4f4'] },
  criar(k, o) {
    const g = k.grupo()
    const mat = new THREE.MeshStandardMaterial({ map: texturaGrafite(o.cores), transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    k.plano(g, o.largura, o.altura, mat, 0, 0, 0.02)
    return g
  }
}

// Chão do beco: piso molhado de "de" (perto, +z) até "ate" (longe, -z), com um furo hexagonal
// pro portal e quatro placas de colisão em volta do vão (o jogador cai pelo buraco).
// buraco: [x, z] do centro do furo; raioBuraco: até a ponta do hexágono.
// contorno: [[x, z]…] em volta do centro do furo (troca o hexágono por uma borda qualquer).
export const chaoBeco = {
  id: 'chaoBeco',
  nome: 'Chão do beco',
  categoria: 'Ambiente',
  opcoes: { largura: 7.6, de: 8, ate: -46, buraco: [-0.5, -0.9], raioBuraco: 1.15, contorno: null },
  criar(k, o) {
    const g = k.grupo()
    const { largura, de, ate, raioBuraco } = o
    const [bx, bz] = o.buraco

    const pisoHub = k.hub('piso', [1 / 4, 1 / 4])
    let material
    if (pisoHub) {
      material = new THREE.MeshStandardMaterial({ color: 0xc8cce0, map: pisoHub, roughness: 0.5, metalness: 0.12 })
      // duas leituras da textura (uma girada) misturadas: quebra a repetição do piso
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#ifdef USE_MAP
          vec2 uvGirado = mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 0.61 + vec2(0.37, 0.71);
          vec4 leituraA = texture2D(map, vMapUv);
          vec4 leituraB = texture2D(map, uvGirado);
          float mistura = 0.5 + 0.35 * sin(vMapUv.x * 2.3 + vMapUv.y * 1.7);
          vec4 sampledDiffuseColor = mix(leituraA, leituraB, mistura);
          diffuseColor *= sampledDiffuseColor;
        #endif`
        )
      }
    } else {
      const piso = texturaPiso()
      for (const t of [piso.mapa, piso.aspereza]) t.repeat.set(1 / 4, 1 / 4)
      material = new THREE.MeshStandardMaterial({ color: 0xb4b8d0, map: piso.mapa, roughnessMap: piso.aspereza, roughness: 1, metalness: 0.08 })
    }

    // a forma é desenhada no plano xy e deitada: y da forma = -z do mundo
    const forma = new THREE.Shape()
    forma.moveTo(-largura / 2, -de)
    forma.lineTo(largura / 2, -de)
    forma.lineTo(largura / 2, -ate)
    forma.lineTo(-largura / 2, -ate)
    forma.closePath()
    const furo = new THREE.Path()
    const pontos = o.contorno ?? Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * raioBuraco, -Math.sin((i * Math.PI) / 3) * raioBuraco])
    pontos.forEach(([cx, cz], i) => {
      const px = bx + cx
      const py = -(bz + cz)
      if (i) furo.lineTo(px, py)
      else furo.moveTo(px, py)
    })
    furo.closePath()
    forma.holes.push(furo)
    const chao = k.malha(g, new THREE.ShapeGeometry(forma, 8), material, 0, 0, 0, { sombra: false })
    chao.rotation.x = -Math.PI / 2

    // placas de 1 m de espessura com o topo no y = 0, deixando um vão quadrado no buraco
    // quadrado inscrito no furo: nos cantos o chão visível tem colisão
    const menor = o.contorno ? Math.min(...o.contorno.map(([cx, cz]) => Math.hypot(cx, cz))) : raioBuraco
    const vao = menor * (o.contorno ? 0.7 : 0.63)
    const [x0, x1] = [-largura / 2, largura / 2]
    const placa = (xa, xb, za, zb) => k.colisor(g, (xa + xb) / 2, -0.5, (za + zb) / 2, xb - xa, 1, zb - za)
    placa(x0, bx - vao, ate, de)
    placa(bx + vao, x1, ate, de)
    placa(bx - vao, bx + vao, ate, bz - vao)
    placa(bx - vao, bx + vao, bz + vao, de)
    return g
  }
}
