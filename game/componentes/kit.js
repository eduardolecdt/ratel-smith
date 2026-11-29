import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { texturaMenu, triplanar } from '../fases/recursosMenu'
import { texturaHub, GRAFITES } from '../fases/recursosHub'
import { texturaMancha, texturaTijolo } from '../fases/texturasNeon'
import * as TEX from './texturas'

// Kit dos componentes: materiais, texturas e primitivas que todo componente usa.
// Um kit por cena (o jogo descarta materiais e texturas ao trocar de local).
//
// Contrato de um componente (ver game/componentes/index.js):
//   { id, nome, categoria, opcoes, variantes?, criar(k, o) → THREE.Group }
// - fica em pé no y = 0; a frente aponta pra +z
// - de parede (janela, grafite, letreiro…): a parede é o plano z = 0
// - de chão (caixote, hidrante…): centrado no próprio pé
// - colisão e animação são DECLARADAS (k.colisor / k.animar); quem liga é o colocar.js

export const PALETA = { lima: 0xb5e48c, rosa: 0xf72585, azul: 0x4cc9f0, teal: 0x1f6f6b, concreto: 0x2b2d42, noite: 0x12131c }

export const LOJAS = [
  { nome: 'ARCADE', cor: PALETA.rosa },
  { nome: 'NOODLES', cor: PALETA.azul },
  { nome: 'GARAGE', cor: PALETA.lima },
  { nome: 'HOTEL', cor: 0xa64dff },
  { nome: 'BAR', cor: 0xff8a2b },
  { nome: 'CLUB', cor: 0xff3b5c }
]

const MSM = (p) => new THREE.MeshStandardMaterial(p)

// Textura da Magnific projetada pelo mundo (triplanar). Sem a imagem, fica a cor lisa.
function texturizado(material, nome, corComTextura, opcoes) {
  if (!texturaMenu(nome)) return material
  material.color.set(corComTextura)
  return triplanar(material, nome, opcoes)
}

// Biblioteca de materiais: mudar aqui muda em todo componente que usa
const MATERIAIS = {
  concreto: () => texturizado(MSM({ color: 0x3c3d4c, roughness: 0.85 }), 'concreto', 0x8a8c9c, { metros: 2, relevo: 1.2 }),
  metal: () => texturizado(MSM({ color: 0x2a2b33, roughness: 0.4, metalness: 0.75 }), 'ferrugem', 0x5c5d6a, { metros: 1, relevo: 0.8 }),
  ferrugemLisa: () => MSM({ color: 0x6e3b22, roughness: 0.55, metalness: 0.6 }), // barras instanciadas (triplanar não vê a instância)
  ferrugem: () => texturizado(MSM({ color: 0x6e3b22, roughness: 0.6, metalness: 0.5 }), 'ferrugem', 0xffffff, { metros: 0.8, relevo: 1 }),
  ferro: () => texturizado(MSM({ color: 0x4a4b58, roughness: 0.55, metalness: 0.6 }), 'ferrugem', 0x8a8b98, { metros: 0.6 }),
  aco: () => texturizado(MSM({ color: 0x3d404c, roughness: 0.5, metalness: 0.7 }), 'metalCacamba', 0x6a6e7c, { metros: 1.4, relevo: 1.4 }),
  acoAro: () => texturizado(MSM({ color: 0x2a2b33, roughness: 0.55, metalness: 0.6 }), 'ferrugem', 0x7a6a62, { metros: 0.9, relevo: 1.2 }),
  aluminio: () => MSM({ color: 0xa4a8b4, roughness: 0.3, metalness: 0.6 }),
  // metal claro com metalness moderado: o jogo não tem mapa de ambiente, e metal "de verdade" (0,9) sai quase preto
  inox: () => MSM({ color: 0xc4c8d2, roughness: 0.28, metalness: 0.6 }),
  latao: () => MSM({ color: 0xc89b3c, roughness: 0.32, metalness: 0.6 }),
  fio: () => MSM({ color: 0x0a0a0e, roughness: 0.6 }),
  borracha: () => MSM({ color: 0x141418, roughness: 0.9 }),
  escuro: () => new THREE.MeshBasicMaterial({ color: 0x07070b }),
  plasticoAc: () => texturizado(MSM({ color: 0xb8bcc4, roughness: 0.5, metalness: 0.35 }), 'metalCacamba', 0xb8bcc4, { metros: 1.2, relevo: 0.3 }),
  plasticoArcade: () => texturizado(MSM({ color: 0x24143a, roughness: 0.5 }), 'plastico', 0x5a3a8a, { metros: 0.7, relevo: 0.5 }),
  madeira: () => texturizado(MSM({ color: 0x5a4028, roughness: 0.9 }), 'madeira', 0xb08a68, { metros: 0.9, relevo: 1.2 }),
  madeiraEscura: () => texturizado(MSM({ color: 0x4a301c, roughness: 0.85 }), 'madeira', 0x9a7a62, { metros: 1, relevo: 1.2 }),
  madeiraCaixote: () => texturizado(MSM({ color: 0x4a3524, roughness: 0.9 }), 'madeira', 0xc9b9a3, { metros: 0.8, relevo: 1.4 }),
  madeiraPorta: () => texturizado(MSM({ color: 0x3b2418, roughness: 0.7 }), 'madeira', 0x8a6248, { metros: 0.9 }),
  lataLixo: () => texturizado(MSM({ color: 0x3a4a40, roughness: 0.45, metalness: 0.6 }), 'metalCacamba', 0x7a9a86, { metros: 0.8, relevo: 1 }),
  cacamba: () => texturizado(MSM({ color: 0x1f6f6b, roughness: 0.55, metalness: 0.5 }), 'metalCacamba', 0xffffff, { metros: 1.2, relevo: 0.8 }),
  tampaCacamba: () => texturizado(MSM({ color: 0x15151b, roughness: 0.6 }), 'plastico', 0x55555f, { metros: 0.8, relevo: 1.2 }),
  sacoLixo: () => texturizado(MSM({ color: 0x111118, roughness: 0.25, metalness: 0.1, flatShading: true }), 'plastico', 0x77778a, { metros: 0.6, relevo: 1.5, aspereza: 0.8 }),
  tintaVermelha: () => texturizado(MSM({ color: 0xb3262e, roughness: 0.45, metalness: 0.3 }), 'tintaVermelha', 0xffffff, { metros: 0.5, relevo: 0.8 }),
  ferramentas: () => texturizado(MSM({ color: 0xb8202c, roughness: 0.4, metalness: 0.5 }), 'tintaVermelha', 0xffffff, { metros: 0.5, relevo: 0.8 }),
  tambor: () => texturizado(MSM({ color: 0x1f5fa8, roughness: 0.5, metalness: 0.5 }), 'metalCacamba', 0x5a8ad8, { metros: 0.7, relevo: 1 }),
  planta: () => MSM({ color: 0x1f4a2c, roughness: 0.8, flatShading: true }),
  estofado: () => MSM({ color: 0x8a1c2b, roughness: 0.6 })
}

// Mancha macia no chão (sombra ou reflexo de neon)
function deitar(m, x, z, y) {
  m.rotation.x = -Math.PI / 2
  m.position.set(x, y, z)
  m.renderOrder = 1
  return m
}

export function criarKit({ rand = Math.random } = {}) {
  const materiais = new Map()
  const texturas = new Map()
  const basicos = new Map()

  const k = {
    rand,
    PALETA,
    LOJAS,

    // Material da biblioteca, um por cena
    m(nome) {
      if (!materiais.has(nome)) {
        const def = MATERIAIS[nome] ?? k.extras[nome]
        if (!def) throw new Error(`material desconhecido: ${nome}`)
        materiais.set(nome, def())
      }
      return materiais.get(nome)
    },
    extras: {
      tijolo0: () => tijolo(0xffffff),
      tijolo1: () => tijolo(0xd6c2bb),
      tijolo2: () => tijolo(0xb3adc0),
      janelaAcesa: () => janela(0xffffff, 0xd89448),
      janelaApagada: () => janela(0x22232e, 0x0d0e17)
    },

    // Textura de canvas (game/componentes/texturas.js), uma por combinação de argumentos
    tex(nome, ...args) {
      const chave = nome + JSON.stringify(args)
      if (!texturas.has(chave)) texturas.set(chave, TEX[nome](...args))
      return texturas.get(chave)
    },
    mancha() {
      if (!texturas.has('mancha')) texturas.set('mancha', texturaMancha())
      return texturas.get('mancha')
    },
    // Imagem da Magnific em public/hub (sem repetir: a original, que não é descartada ao trocar de cena)
    hub(nome, repetir = null) {
      const t = texturaHub(nome, repetir)
      if (t && !repetir) t.userData.compartilhada = true
      return t
    },
    // Cópia de uma textura da Magnific (public/menu) com repetição própria, pra usar por UV
    // (o que se mexe não pode usar triplanar: a textura "escorregaria")
    texUV(nome, rx = 1, ry = 1) {
      const chave = `uv:${nome}:${rx}:${ry}`
      if (!texturas.has(chave)) {
        const base = texturaMenu(nome)
        let t = null
        if (base) {
          t = base.clone()
          t.repeat.set(rx, ry)
          t.needsUpdate = true
        }
        texturas.set(chave, t)
      }
      return texturas.get(chave)
    },
    tijoloRelevo() {
      return k.m('tijolo0').bumpMap
    },

    // Cor "neon aceso mas contido": a cor pura estoura no bloom
    neon(cor, forca = 0.72) {
      return new THREE.Color(cor).multiplyScalar(forca)
    },
    basico(cor) {
      const chave = new THREE.Color(cor).getHexString()
      if (!basicos.has(chave)) basicos.set(chave, new THREE.MeshBasicMaterial({ color: cor }))
      return basicos.get(chave)
    },
    // Material que brilha quando aceso e fica apagado quando não
    brilho(cor, forca = 0.8, aceso = true) {
      return k.basico(aceso ? k.neon(cor, forca) : 0x24222c)
    },

    // Grafite da Magnific (nome de GRAFITES ou índice)
    grafite(qual) {
      const nome = typeof qual === 'number' ? GRAFITES[qual % GRAFITES.length] : qual
      const chave = 'grafite:' + nome
      if (!materiais.has(chave)) {
        const map = k.hub(nome)
        materiais.set(
          chave,
          map ? new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }) : null
        )
      }
      return materiais.get(chave)
    },

    // ---- primitivas (todas adicionam no "pai" e devolvem a malha)
    malha(pai, geo, material, x = 0, y = 0, z = 0, { sombra = true } = {}) {
      const m = new THREE.Mesh(geo, material)
      m.position.set(x, y, z)
      m.castShadow = sombra
      m.receiveShadow = true
      pai.add(m)
      return m
    },
    caixa(pai, w, h, d, material, x = 0, y = 0, z = 0, { sombra = true, uv = false } = {}) {
      const geo = new THREE.BoxGeometry(w, h, d)
      if (uv) uvMundo(geo, w, h, d)
      return k.malha(pai, geo, material, x, y, z, { sombra })
    },
    plano(pai, w, h, material, x = 0, y = 0, z = 0) {
      const m = k.malha(pai, new THREE.PlaneGeometry(w, h), material, x, y, z, { sombra: false })
      return m
    },
    cilindro(pai, rTopo, rBase, h, material, x = 0, y = 0, z = 0, segmentos = 12) {
      return k.malha(pai, new THREE.CylinderGeometry(rTopo, rBase, h, segmentos), material, x, y, z)
    },
    // Tubo por uma curva (cano, fio, corda)
    tubo(pai, curva, raio, material, segmentos = 24, lados = 6) {
      const m = new THREE.Mesh(new THREE.TubeGeometry(curva, segmentos, raio, lados, false), material)
      m.castShadow = true
      pai.add(m)
      return m
    },

    // Barras de ferro (corrimão, grade, escada) num InstancedMesh só por componente.
    // const b = k.barras(grupo); b(x1,y1,z1, x2,y2,z2, espessura); … ; b.fim()
    barras(pai, material = k.m('ferrugemLisa')) {
      const matrizes = []
      const a = new THREE.Vector3()
      const b = new THREE.Vector3()
      const q = new THREE.Quaternion()
      const cima = new THREE.Vector3(0, 1, 0)
      const barra = (x1, y1, z1, x2, y2, z2, esp = 0.04) => {
        a.set(x1, y1, z1)
        b.set(x2, y2, z2)
        const comprimento = a.distanceTo(b)
        q.setFromUnitVectors(cima, b.clone().sub(a).normalize())
        matrizes.push(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(esp, comprimento, esp)))
      }
      barra.fim = () => {
        if (!matrizes.length) return null
        const ferros = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, matrizes.length)
        matrizes.forEach((m, i) => ferros.setMatrixAt(i, m))
        ferros.castShadow = true
        ferros.receiveShadow = true
        ferros.computeBoundingSphere()
        pai.add(ferros)
        return ferros
      }
      return barra
    },

    // Sombra macia no chão, embaixo do objeto
    sombraBlob(pai, x, z, sx, sz = sx, forca = 1) {
      if (!materiais.has('sombraBlob')) {
        materiais.set('sombraBlob', new THREE.MeshBasicMaterial({ map: k.tex('sombra'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }))
      }
      let mat = materiais.get('sombraBlob')
      if (forca !== 1) {
        mat = mat.clone()
        mat.opacity = forca
      }
      const m = deitar(new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), mat), x, z, 0.013)
      pai.add(m)
      return m
    },
    // Brilho colorido no chão molhado (reflexo de neon / poça de luz)
    reflexo(pai, x, z, cor, sx, sz, opacidade = 0.35, angulo = 0) {
      const m = deitar(
        new THREE.Mesh(
          new THREE.PlaneGeometry(sx, sz),
          new THREE.MeshBasicMaterial({ map: k.mancha(), color: cor, transparent: true, opacity: opacidade, blending: THREE.AdditiveBlending, depthWrite: false })
        ),
        x,
        z,
        0.02
      )
      m.rotation.z = angulo
      m.renderOrder = 0
      pai.add(m)
      return m
    },

    // Feixe de luz "no ar" (cone de poste, lanterna): aditivo, some nas bordas e no fim do cone.
    // Use num CylinderGeometry aberto com o topo (uv.y = 1) na lâmpada.
    feixe(cor, opacidade = 0.12) {
      const chave = 'feixe:' + new THREE.Color(cor).getHexString() + ':' + opacidade
      if (!materiais.has(chave)) materiais.set(chave, materialFeixe(cor, opacidade))
      return materiais.get(chave)
    },
    // Cone de luz pronto: da lâmpada (y = 0) até "comprimento" pra baixo (-y), abrindo até raioFim
    cone(pai, comprimento, raioInicio, raioFim, cor, opacidade = 0.12) {
      const geo = new THREE.CylinderGeometry(raioInicio, raioFim, comprimento, 28, 1, true).translate(0, -comprimento / 2, 0)
      const m = k.malha(pai, geo, k.feixe(cor, opacidade), 0, 0, 0, { sombra: false })
      m.receiveShadow = false
      m.renderOrder = 3
      return m
    },

    // ---- declarações (o colocar.js transforma em física e em animação de verdade)
    colisor(pai, x, y, z, w, h, d, chave = null) {
      ;(pai.userData.colisores ??= []).push({ tipo: 'caixa', x, y, z, w, h, d, chave })
    },
    colisorCilindro(pai, x, y, z, raio, altura) {
      ;(pai.userData.colisores ??= []).push({ tipo: 'cilindro', x, y, z, raio, altura })
    },
    // fn(tempo, dt): roda todo quadro enquanto o componente estiver na cena
    animar(obj, fn) {
      ;(obj.userData.animacoes ??= []).push(fn)
    },
    // Marca o que se mexe: fica de fora da mesclagem de estáticos
    dinamico(obj) {
      obj.userData.dinamico = true
      return obj
    },

    // Usa um componente dentro de outro (ou num mapa, sem ligar física: veja colocar.js)
    usar(componente, opcoes = {}, pai = null, { x = 0, y = 0, z = 0, rotY = 0 } = {}) {
      const g = componente.criar(k, { ...componente.opcoes, ...opcoes })
      g.name = componente.id
      g.userData.componente = componente.id
      g.position.set(x, y, z)
      g.rotation.y = rotY
      if (pai) pai.add(g)
      return g
    },

    grupo() {
      return new THREE.Group()
    },

    // Junta as malhas filhas diretas de um grupo que se move numa malha por material
    mesclarGrupo
  }

  function tijolo(cor) {
    const hub = k.hub('tijolo', [1 / 1.8, 1 / 1.8])
    let mapa = hub
    let forca = 1.2
    if (!hub) {
      const t = texturaTijolo()
      for (const m of [t.mapa, t.relevo]) m.repeat.set(0.5, 0.5)
      mapa = t.mapa
      forca = 2
      return MSM({ color: cor, map: mapa, bumpMap: t.relevo, bumpScale: forca, roughness: 0.92 })
    }
    return MSM({ color: cor, map: mapa, bumpMap: mapa, bumpScale: forca, roughness: 0.92 })
  }
  function janela(cor, corSemTextura) {
    const map = k.hub('janela')
    return map ? new THREE.MeshBasicMaterial({ map, color: cor }) : new THREE.MeshBasicMaterial({ color: corSemTextura })
  }

  return k
}

// Feixe volumétrico falso: mais forte de frente (borda do cone some), apagando até a ponta,
// e some na neblina (aditivo: a neblina escurece em vez de pintar de roxo)
function materialFeixe(cor, opacidade) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { cor: { value: new THREE.Color(cor) }, opacidade: { value: opacidade } }]),
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vNormal;
      varying vec3 vVista;
      varying float vAltura;
      void main() {
        vAltura = uv.y;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vVista = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform vec3 cor;
      uniform float opacidade;
      varying vec3 vNormal;
      varying vec3 vVista;
      varying float vAltura;
      void main() {
        float frente = abs(dot(normalize(vNormal), normalize(vVista)));
        float a = pow(frente, 1.8) * pow(vAltura, 1.6) * opacidade;
        #if defined(USE_FOG) && !defined(FOG_EXP2)
          a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
        #endif
        gl_FragColor = vec4(cor * a, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: true
  })
}

// UVs em metros: a mesma textura serve pra caixa de qualquer tamanho
export function uvMundo(geo, w, h, d) {
  const uv = geo.attributes.uv
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  for (let face = 0; face < 6; face++) {
    for (let i = 0; i < 4; i++) {
      const n = face * 4 + i
      uv.setXY(n, uv.getX(n) * dims[face][0], uv.getY(n) * dims[face][1])
    }
  }
  uv.needsUpdate = true
  return geo
}

function mesclarGrupo(grupo) {
  const porMaterial = new Map()
  for (const o of [...grupo.children]) {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.children.length) continue
    o.updateMatrix()
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    for (const nome of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(nome)) geo.deleteAttribute(nome)
    if (!geo.attributes.uv) continue
    geo.applyMatrix4(o.matrix)
    if (!porMaterial.has(o.material)) porMaterial.set(o.material, [])
    porMaterial.get(o.material).push(geo)
    grupo.remove(o)
    o.geometry.dispose()
  }
  for (const [material, geos] of porMaterial) {
    const geo = mergeGeometries(geos, false)
    for (const g of geos) g.dispose()
    const m = new THREE.Mesh(geo, material)
    m.castShadow = true
    m.receiveShadow = true
    grupo.add(m)
  }
}
