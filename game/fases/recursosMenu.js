import * as THREE from 'three'

// Texturas dos objetos da tela inicial (geradas na Magnific, em public/menu).
// Carregadas antes do jogo começar, junto com as do hub.

const ARQUIVOS = {
  concreto: '/menu/tex-concreto.webp',
  metalCacamba: '/menu/tex-metal-cacamba.webp',
  madeira: '/menu/tex-madeira.webp',
  tintaVermelha: '/menu/tex-tinta-vermelha.webp',
  ferrugem: '/menu/tex-ferrugem.webp',
  plastico: '/menu/tex-plastico.webp'
}

const texturas = {}
let carregando = null

export function carregarRecursosMenu() {
  if (carregando) return carregando
  const loader = new THREE.TextureLoader()
  carregando = Promise.all(
    Object.entries(ARQUIVOS).map(([nome, url]) =>
      loader
        .loadAsync(url)
        .then((t) => {
          t.colorSpace = THREE.SRGBColorSpace
          t.wrapS = t.wrapT = THREE.RepeatWrapping
          t.anisotropy = 8
          texturas[nome] = t
        })
        .catch(() => {}) // sem a imagem o objeto fica com a cor lisa
    )
  )
  return carregando
}

export function texturaMenu(nome) {
  return texturas[nome] || null
}

// Aplica a textura em coordenadas do mundo (projeção triplanar): serve pra qualquer forma
// (caixa, cilindro, toro) sem esticar, e a mesma imagem vira relevo e variação de aspereza.
// metros = tamanho de uma repetição da imagem; relevo = força do relevo.
export function triplanar(material, nome, { metros = 1.5, relevo = 1, aspereza = 0.5 } = {}) {
  const mapa = texturas[nome]
  if (!mapa) return material
  material.customProgramCacheKey = () => `triplanar-${nome}`
  material.onBeforeCompile = (shader) => {
    shader.uniforms.mapaTri = { value: mapa }
    shader.uniforms.escalaTri = { value: 1 / metros }
    shader.uniforms.relevoTri = { value: relevo * 0.3 }
    shader.uniforms.asperezaTri = { value: aspereza }

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPosMundo;\nvarying vec3 vNormalMundo;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvPosMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvNormalMundo = normalize(mat3(modelMatrix) * objectNormal);'
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vPosMundo;\nvarying vec3 vNormalMundo;\nuniform sampler2D mapaTri;\nuniform float escalaTri;\nuniform float relevoTri;\nuniform float asperezaTri;'
      )
      .replace(
        '#include <map_fragment>',
        `vec3 pesosTri = pow(abs(normalize(vNormalMundo)), vec3(4.0));
        pesosTri /= (pesosTri.x + pesosTri.y + pesosTri.z);
        vec2 uvX = vPosMundo.zy * escalaTri;
        vec2 uvY = vPosMundo.xz * escalaTri;
        vec2 uvZ = vPosMundo.xy * escalaTri;
        vec4 tri = texture2D(mapaTri, uvX) * pesosTri.x + texture2D(mapaTri, uvY) * pesosTri.y + texture2D(mapaTri, uvZ) * pesosTri.z;
        diffuseColor *= tri;
        // relevo vem de uma leitura borrada (mipmap mais baixo): sem isso vira chuvisco de pixel
        vec3 triSuave = (texture2D(mapaTri, uvX, 2.5) * pesosTri.x + texture2D(mapaTri, uvY, 2.5) * pesosTri.y + texture2D(mapaTri, uvZ, 2.5) * pesosTri.z).rgb;
        float alturaTri = dot(triSuave, vec3(0.333));`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness * mix(1.0, 0.7 + 0.6 * (1.0 - alturaTri), asperezaTri);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // relevo a partir do brilho da textura (mesma conta do bumpMap do three)
          vec3 dpx = dFdx(-vViewPosition);
          vec3 dpy = dFdy(-vViewPosition);
          float dhx = dFdx(alturaTri) * relevoTri;
          float dhy = dFdy(alturaTri) * relevoTri;
          vec3 r1 = cross(dpy, normal);
          vec3 r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
          normal = normalize(abs(det) * normal - grad);
        }`
      )
  }
  material.needsUpdate = true
  return material
}
