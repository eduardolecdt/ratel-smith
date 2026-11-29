import * as THREE from 'three'

// Física secundária ("spring bones") pra cauda e pontas do lenço.
// Depois que o mixer aplica a animação, cada osso da cadeia ganha uma ponta simulada que:
//   - tem inércia (fica pra trás quando o corpo acelera, vira ou pula),
//   - perde velocidade pro ar (arrasto → o pano escorre pra trás na corrida),
//   - cai com a gravidade (o pano pende quando ele está parado),
//   - volta pra pose animada com uma rigidez (cauda dura, pano mole),
//   - não atravessa o corpo (esferas de colisão presas nos ossos).
// O osso é então girado pra apontar pra essa ponta. Roda em passos fixos de 1/120 s.

export const CADEIAS_RATEL = [
  // rigidez: quanto volta pra pose animada · arrasto: perda de velocidade por passo · gravidade: quanto pende
  // raio: grossura (com o pelo) — é o quanto a ponta fica acima do chão
  { ossos: ['cauda1', 'cauda2', 'cauda3', 'cauda4'], ponta: 'cauda5', rigidez: [6, 4.8, 3.8, 3.2], arrasto: 0.2, gravidade: 0.3, vento: 0.15, raio: [0.12, 0.16, 0.16, 0.12] },
  { ossos: ['fitaA1', 'fitaA2', 'fitaA3', 'fitaA4'], ponta: 'fitaA5', rigidez: [2.4, 1.6, 1.2, 1.0], arrasto: 0.16, gravidade: 0.75, vento: 1, raio: [0.03] },
  { ossos: ['fitaB1', 'fitaB2', 'fitaB3', 'fitaB4'], ponta: 'fitaB5', rigidez: [2.2, 1.5, 1.1, 0.9], arrasto: 0.17, gravidade: 0.8, vento: 1.1, raio: [0.03] }
]

// Esferas de colisão (centro no espaço do modelo: x direita, y cima, z frente) presas a um osso
export const COLISORES_RATEL = [
  { osso: 'peito', centro: [0, 1.0, -0.01], raio: 0.27 },
  { osso: 'peito', centro: [0, 1.2, -0.03], raio: 0.2 },
  { osso: 'quadril', centro: [0, 0.68, -0.03], raio: 0.29 },
  { osso: 'quadril', centro: [0, 0.48, -0.03], raio: 0.24 },
  { osso: 'cabeca', centro: [0, 1.45, 0.0], raio: 0.22 }
]

const PASSO = 1 / 120
const _a = new THREE.Vector3()
const _b = new THREE.Vector3()
const _c = new THREE.Vector3()
const _d = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _qPai = new THREE.Quaternion()
const _gravidade = new THREE.Vector3(0, -1, 0)

export class OssosMola {
  // raiz: a cena do modelo (já adicionada na cena e na pose de repouso)
  constructor(raiz, cadeias = CADEIAS_RATEL, colisores = COLISORES_RATEL) {
    this.raiz = raiz
    this.ligado = true
    this.escala = 1
    this.tempo = 0
    this.sobra = 0
    this.iniciado = false

    const ossos = {}
    raiz.traverse((o) => {
      if (o.isBone) ossos[o.name] = o
    })
    raiz.updateMatrixWorld(true)
    const escalaMundo = new THREE.Vector3()
    raiz.getWorldScale(escalaMundo)
    this.escala = escalaMundo.y || 1

    this.cadeias = cadeias
      .filter((c) => c.ossos.every((n) => ossos[n]) && ossos[c.ponta])
      .map((c, ic) =>
        c.ossos.map((nome, i) => {
          const osso = ossos[nome]
          const filho = i + 1 < c.ossos.length ? ossos[c.ossos[i + 1]] : ossos[c.ponta]
          return {
            osso,
            cauda: filho.position.clone(), // ponta do osso no espaço dele
            comprimento: filho.position.length(),
            rigidez: c.rigidez[i] ?? c.rigidez.at(-1),
            raio: c.raio?.[i] ?? c.raio?.at(-1) ?? 0.03,
            arrasto: c.arrasto,
            gravidade: c.gravidade,
            vento: c.vento,
            fase: ic * 1.7 + i * 0.9,
            qAnim: new THREE.Quaternion(),
            qRepouso: osso.quaternion.clone(), // o exportador tira faixas constantes: sem faixa, o alvo é o repouso
            qEscrito: new THREE.Quaternion(NaN, NaN, NaN, NaN),
            atual: new THREE.Vector3(),
            anterior: new THREE.Vector3()
          }
        })
      )

    // colisores: guarda o centro no espaço do osso
    this.colisores = colisores
      .filter((c) => ossos[c.osso])
      .map((c) => {
        const osso = ossos[c.osso]
        const mundo = raiz.localToWorld(new THREE.Vector3(...c.centro))
        return { osso, local: osso.worldToLocal(mundo.clone()), raio: c.raio, mundo: new THREE.Vector3() }
      })
  }

  reiniciar() {
    this.iniciado = false
  }

  // velocidade: Vector3 do personagem no mundo (só pra força a tremulação do pano)
  atualizar(dt, velocidade = null) {
    if (!this.ligado || !this.cadeias.length) return
    dt = Math.min(dt, 0.1)
    this.raiz.updateMatrixWorld(true)
    const s = new THREE.Vector3()
    this.raiz.getWorldScale(s)
    this.escala = s.y || 1

    // teleporte (morreu, trocou de fase): recomeça sem chicotada.
    // Compara a base da 1ª cadeia com onde ela estava no quadro anterior. (Antes comparava com a
    // PONTA do osso e chamava a si mesma: osso maior que 3x a escala → recursão infinita.)
    const raiz0 = this.cadeias[0][0]
    raiz0.osso.getWorldPosition(_a)
    if (this.iniciado && this.baseAntes && _a.distanceTo(this.baseAntes) > 3 * this.escala) this.iniciado = false
    ;(this.baseAntes ??= new THREE.Vector3()).copy(_a)

    if (!this.iniciado) {
      for (const cadeia of this.cadeias)
        for (const j of cadeia) {
          j.osso.localToWorld(j.atual.copy(j.cauda))
          j.anterior.copy(j.atual)
        }
      this.iniciado = true
      dt = 0
    }

    for (const c of this.colisores) c.osso.localToWorld(c.mundo.copy(c.local))
    // chão = altura dos pés (origem do modelo) · chaoExtra: o jogo pode informar o chão real (raycast)
    this.chao = this.raiz.getWorldPosition(_a).y

    // pose que a animação deixou (cada sub-passo parte dela)
    for (const cadeia of this.cadeias)
      for (const j of cadeia) j.qAnim.copy(j.osso.quaternion.equals(j.qEscrito) ? j.qRepouso : j.osso.quaternion)

    const rapidez = velocidade ? Math.hypot(velocidade.x, velocidade.z) : 0
    this.sobra += dt
    const passos = Math.min(8, Math.floor(this.sobra / PASSO))
    this.sobra -= passos * PASSO
    // a pose animada é a mesma nos sub-passos; o último deixa os ossos girados
    for (let p = 0; p < Math.max(passos, 1); p++) {
      this.tempo += passos ? PASSO : 0
      for (const cadeia of this.cadeias) this.simularCadeia(cadeia, passos ? PASSO : 0, rapidez)
    }
  }

  simularCadeia(cadeia, h, rapidez) {
    const e = this.escala
    for (const j of cadeia) {
      const osso = j.osso
      osso.quaternion.copy(j.qAnim)
      osso.updateWorldMatrix(true, false)
      const cabeca = osso.getWorldPosition(_a)
      // direção que a animação quer
      const alvo = osso.localToWorld(_b.copy(j.cauda))
      const dirAnim = _c.subVectors(alvo, cabeca).normalize()
      const L = j.comprimento * e

      if (h > 0) {
        // Verlet (modelo dos spring bones do VRM): inércia com arrasto + volta pra pose + gravidade + tremulação
        const vel = _d.subVectors(j.atual, j.anterior).multiplyScalar(1 - j.arrasto)
        j.anterior.copy(j.atual)
        j.atual.add(vel)
        j.atual.addScaledVector(dirAnim, j.rigidez * h * e)
        j.atual.addScaledVector(_gravidade, j.gravidade * h * e)
        if (j.vento) {
          const t = this.tempo
          const forca = (0.04 + Math.min(rapidez, 10) * 0.025) * j.vento * h * e
          j.atual.x += Math.sin(t * 9.3 + j.fase) * forca
          j.atual.y += Math.sin(t * 13.1 + j.fase * 1.3) * forca * 0.8
          j.atual.z += Math.cos(t * 7.7 + j.fase) * forca
        }
        // mantém o comprimento do osso
        j.atual.sub(cabeca).setLength(L).add(cabeca)
        // não atravessa o chão
        const piso = this.chao + j.raio * e
        if (j.atual.y < piso) {
          j.atual.y = piso
          j.anterior.y = Math.min(j.anterior.y, piso) // perde a velocidade pra baixo
          j.atual.sub(cabeca).setLength(L).add(cabeca)
          if (j.atual.y < piso - 1e-4) j.atual.y = piso // cabeça muito baixa: prende no chão mesmo
        }
        // não entra no corpo
        for (const c of this.colisores) {
          const r = c.raio * e
          _d.subVectors(j.atual, c.mundo)
          const dist = _d.length()
          if (dist < r && dist > 1e-5) {
            j.atual.copy(c.mundo).addScaledVector(_d, r / dist)
            j.atual.sub(cabeca).setLength(L).add(cabeca)
          }
        }
      }

      // gira o osso: da direção animada pra direção simulada (no mundo) → converte pro espaço do pai
      const dirSim = _d.subVectors(j.atual, cabeca).normalize()
      _q.setFromUnitVectors(dirAnim, dirSim)
      osso.getWorldQuaternion(_qPai) // rotação atual do osso no mundo
      _qPai.premultiply(_q)
      const pai = osso.parent
      const qPaiMundo = pai.getWorldQuaternion(new THREE.Quaternion())
      osso.quaternion.copy(qPaiMundo.invert().multiply(_qPai))
      j.qEscrito.copy(osso.quaternion)
      osso.updateMatrixWorld(true)
    }
  }
}
