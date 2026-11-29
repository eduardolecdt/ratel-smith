import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { criarKit } from './kit'

// Ponte entre os componentes e um mapa (Fase): põe o componente na cena e liga o que ele
// declarou — colisores viram corpos do Rapier e animações entram no loop da fase.

// O kit da fase (materiais e texturas compartilhados por todos os componentes dela)
export function kitDaFase(f) {
  return (f.kit ??= criarKit({ rand: f.rand }))
}

// Cria, posiciona e registra. pos: { x, y, z, rotY, pai }
export function colocar(f, componente, opcoes = {}, pos = {}) {
  const k = kitDaFase(f)
  const g = k.usar(componente, opcoes, pos.pai ?? f.cena, pos)
  registrar(f, g)
  return g
}

// Liga física e animação de tudo dentro de "raiz" (uma vez só por objeto)
export function registrar(f, raiz) {
  const { RAPIER, mundo } = f
  raiz.updateMatrixWorld(true)
  raiz.traverse((o) => {
    if (o.userData.registrado) return
    o.userData.registrado = true

    const colisores = o.userData.colisores
    if (colisores?.length) {
      const q = o.getWorldQuaternion(new THREE.Quaternion())
      const corpos = colisores.map((c) => {
        const p = o.localToWorld(new THREE.Vector3(c.x, c.y, c.z))
        const desc = RAPIER.RigidBodyDesc.fixed().setTranslation(p.x, p.y, p.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
        const corpo = mundo.createRigidBody(desc)
        const forma = c.tipo === 'cilindro' ? RAPIER.ColliderDesc.cylinder(c.altura / 2, c.raio) : RAPIER.ColliderDesc.cuboid(c.w / 2, c.h / 2, c.d / 2)
        mundo.createCollider(forma, corpo)
        return { chave: c.chave, corpo }
      })
      // o componente pode tirar a própria colisão (ex.: porta que abre)
      o.userData.removerColisores = (chave = null) => {
        for (let i = corpos.length - 1; i >= 0; i--) {
          if (chave !== null && corpos[i].chave !== chave) continue
          mundo.removeRigidBody(corpos[i].corpo)
          corpos.splice(i, 1)
        }
      }
    }

    for (const fn of o.userData.animacoes ?? []) {
      let ultimo = null
      f.efeitosFixos.push((t) => {
        const dt = ultimo === null ? 0 : Math.min(0.1, t - ultimo)
        ultimo = t
        fn(t, dt)
      })
    }
  })
}

// Pra quem roda animações sem Fase (a vitrine): junta todas as funções declaradas
export function coletarAnimacoes(raiz) {
  const lista = []
  raiz.traverse((o) => lista.push(...(o.userData.animacoes ?? [])))
  return lista
}

// Junta tudo que não se mexe numa malha por material: centenas de draw calls viram dezenas.
// Fica de fora o que anima (userData.dinamico, também nos pais), instanced, sprites e multimaterial.
export function mesclarEstaticos(cena) {
  cena.updateMatrixWorld(true)
  const grupos = new Map()
  const remover = []
  cena.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.dinamico || Array.isArray(o.material)) return
    let p = o.parent
    while (p) {
      if (p.userData.dinamico) return
      p = p.parent
    }
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    for (const nome of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(nome)) geo.deleteAttribute(nome)
    if (!geo.attributes.normal || !geo.attributes.uv) return
    geo.applyMatrix4(o.matrixWorld)
    const chave = `${o.material.uuid}|${o.castShadow}|${o.renderOrder}`
    if (!grupos.has(chave)) grupos.set(chave, { material: o.material, sombra: o.castShadow, ordem: o.renderOrder, geos: [] })
    grupos.get(chave).geos.push(geo)
    remover.push(o)
  })
  for (const o of remover) {
    o.parent?.remove(o)
    o.geometry.dispose()
  }
  for (const g of grupos.values()) {
    const geo = mergeGeometries(g.geos, false)
    for (const parcial of g.geos) parcial.dispose()
    if (!geo) continue
    const m = new THREE.Mesh(geo, g.material)
    m.castShadow = g.sombra
    m.receiveShadow = true
    m.renderOrder = g.ordem
    cena.add(m)
  }
}
