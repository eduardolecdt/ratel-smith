import * as THREE from 'three'

// Portas que abrem (animadas). Origem: chão, no meio do vão; a fachada é z = 0 e a porta fica
// logo atrás dela. A colisão da porta fechada some quando ela abre.
// API em grupo.userData.api: { abrir(), fechar(), alternar(), aberta, liberado }

const ESTILOS = ['vidro', 'shoji', 'garagem', 'hotel', 'bar', 'club']

// Material próprio das portas, um por kit (cache em k.extras)
function material(k, nome, criar) {
  const chave = 'portas_' + nome
  k.extras[chave] ??= criar
  return k.m(chave)
}

export const porta = {
  id: 'porta',
  nome: 'Porta de vidro (fliperama)',
  categoria: 'Portas',
  opcoes: { estilo: 'vidro', cor: 0xf72585, liberado: true, largura: 2.4, altura: 3.2 },
  variantes: [
    { nome: 'Porta shoji (lámen)', opcoes: { estilo: 'shoji', cor: 0x4cc9f0 } },
    { nome: 'Porta de garagem', opcoes: { estilo: 'garagem', cor: 0xb5e48c } },
    { nome: 'Porta dupla (hotel)', opcoes: { estilo: 'hotel', cor: 0xa64dff } },
    { nome: 'Porta dupla (bar)', opcoes: { estilo: 'bar', cor: 0xff8a2b } },
    { nome: 'Porta capitonê (club)', opcoes: { estilo: 'club', cor: 0xff3b5c } }
  ],
  criar(k, o) {
    if (!ESTILOS.includes(o.estilo)) throw new Error(`porta: estilo desconhecido "${o.estilo}"`)
    const g = k.grupo()
    const W = o.largura
    const H = o.altura
    const raiz = k.dinamico(new THREE.Group()) // se mexe: fica fora da mesclagem
    g.add(raiz)
    // vidro dos dois lados (de trás ele também aparece)
    const vidro = (c, opacidade = 0.5) =>
      material(k, `vidro_${c.toString(16)}_${opacidade}`, () =>
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.08, metalness: 0.4, transparent: true, opacity: opacidade, side: THREE.DoubleSide })
      )
    let animar = () => {}

    if (o.estilo === 'vidro') {
      // Porta de vidro de correr, moldura de alumínio e faixas neon
      const al = k.m('aluminio')
      const lados = [-1, 1].map((s) => {
        const p = new THREE.Group()
        p.position.set((s * W) / 4, 0, -0.08)
        raiz.add(p)
        const w = W / 2
        k.caixa(p, w, 0.08, 0.08, al, 0, H - 0.04, 0)
        k.caixa(p, w, 0.12, 0.08, al, 0, 0.06, 0)
        k.caixa(p, 0.07, H, 0.08, al, (-s * w) / 2 + s * 0.035, H / 2, 0)
        k.caixa(p, 0.07, H, 0.08, al, (s * w) / 2 - s * 0.035, H / 2, 0)
        k.plano(p, w - 0.12, H - 0.18, vidro(0x2a0a24, 0.55), 0, H / 2, 0)
        k.plano(p, w - 0.14, 0.05, k.brilho(k.PALETA.rosa, 0.85, o.liberado), 0, 1.15, 0.045)
        k.plano(p, w - 0.14, 0.05, k.brilho(k.PALETA.azul, 0.85, o.liberado), 0, 1.3, 0.045)
        // puxador dos dois lados, na folga do montante do meio
        for (const z of [0.08, -0.08]) k.caixa(p, 0.04, 0.9, 0.06, al, (-s * w) / 2 + s * 0.18, 1.2, z)
        return { p, s }
      })
      // corre pra dentro da parede, mas o puxador para no batente (não fura a fachada)
      animar = (t) => lados.forEach(({ p, s }) => (p.position.x = (s * W) / 4 + s * t * (W / 2 - 0.2)))
    } else if (o.estilo === 'shoji') {
      // Shoji de correr (treliça de madeira com papel aceso) + cortina noren por cima
      const madeira = material(k, 'shojiMadeira', () => new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.8, map: k.texUV('madeira', 0.4, 1) }))
      const papel = material(k, `shojiPapel_${o.liberado ? 1 : 0}`, () =>
        new THREE.MeshStandardMaterial({ color: 0xcdb894, emissive: 0x3a2008, emissiveIntensity: o.liberado ? 0.35 : 0.08, roughness: 0.95, side: THREE.DoubleSide })
      )
      const fundo = k.basico(0x1a120c)
      const lados = [-1, 1].map((s) => {
        const p = new THREE.Group()
        p.position.set((s * W) / 4, 0, -0.08)
        raiz.add(p)
        const w = W / 2
        k.plano(p, w - 0.1, H - 0.2, papel, 0, H / 2, 0)
        k.caixa(p, w, 0.1, 0.07, madeira, 0, H - 0.05, 0)
        k.caixa(p, w, 0.1, 0.07, madeira, 0, 0.05, 0)
        k.caixa(p, 0.08, H, 0.07, madeira, -w / 2 + 0.04, H / 2, 0)
        k.caixa(p, 0.08, H, 0.07, madeira, w / 2 - 0.04, H / 2, 0)
        for (let y = 0.5; y < H - 0.2; y += 0.42) k.caixa(p, w - 0.1, 0.035, 0.04, madeira, 0, y, 0.01)
        for (const x of [-w / 6, w / 6]) k.caixa(p, 0.035, H - 0.2, 0.04, madeira, x, H / 2, 0.01)
        // hikite: puxador redondo embutido no montante do meio, dos dois lados
        const xh = -s * (w / 2 - 0.04)
        k.malha(p, new THREE.CircleGeometry(0.03, 14), fundo, xh, 1.0, 0.037, { sombra: false })
        k.malha(p, new THREE.CircleGeometry(0.03, 14), fundo, xh, 1.0, -0.037, { sombra: false }).rotation.y = Math.PI
        return { p, s }
      })
      animar = (t) => lados.forEach(({ p, s }) => (p.position.x = (s * W) / 4 + s * t * (W / 2 - 0.12)))
      const noren = material(k, 'noren', () => new THREE.MeshStandardMaterial({ color: 0x9a1a2a, roughness: 0.9, side: THREE.DoubleSide }))
      for (let i = 0; i < 4; i++) k.plano(g, W / 4 - 0.03, 0.7, noren, -W / 2 + W / 8 + (i * W) / 4, H - 0.37, 0.06)
      // vara da noren, presa na fachada por dois suportes
      k.cilindro(g, 0.02, 0.02, W + 0.3, madeira, 0, H - 0.02, 0.06, 8).rotation.z = Math.PI / 2
      for (const s of [-1, 1]) k.caixa(g, 0.04, 0.04, 0.06, madeira, s * (W / 2 + 0.12), H - 0.02, 0.03)
    } else if (o.estilo === 'garagem') {
      // Porta seccional de garagem: sobe pra dentro da parede
      const chapa = material(k, 'garagemChapa', () => new THREE.MeshStandardMaterial({ color: 0xa9ada3, roughness: 0.55, metalness: 0.45, bumpMap: k.texUV('metalCacamba', 3, 0.6), bumpScale: 0.6 }))
      const n = 5
      for (let i = 0; i < n; i++) {
        const y = (H / n) * (i + 0.5)
        k.caixa(raiz, W, H / n - 0.03, 0.07, chapa, 0, y, -0.08)
        k.caixa(raiz, W - 0.1, 0.025, 0.02, k.m('metal'), 0, y - H / n / 2 + 0.06, -0.035)
        if (i === 3) for (let j = 0; j < 4; j++) k.plano(raiz, 0.42, 0.26, vidro(0x0a1210, 0.85), -0.84 + j * 0.56, y, -0.04)
      }
      k.caixa(raiz, 0.4, 0.06, 0.06, k.m('metal'), 0, 0.35, -0.03)
      k.plano(raiz, W - 0.2, 0.04, k.brilho(o.cor, 0.6, o.liberado), 0, 0.55, -0.04) // faixa neon da loja
      animar = (t) => (raiz.position.y = t * (H - 0.3))
    } else {
      // Porta dupla de abrir (hotel: madeira e latão · bar: tábuas e ferragem · club: couro capitonê)
      const estilo = {
        hotel: { cor: 0x5a2e1a, mapa: () => k.texUV('madeira', 0.6, 1.6), vigia: false, faixas: false },
        bar: { cor: 0x3a2414, mapa: () => k.texUV('madeira', 1.2, 2), vigia: true, faixas: true },
        club: { cor: 0x7a0f22, mapa: () => k.tex('capitone'), vigia: true, faixas: false }
      }[o.estilo]
      const hFolha = H - 0.5
      const madeira = material(k, 'folha_' + o.estilo, () =>
        new THREE.MeshStandardMaterial({ color: estilo.cor, roughness: o.estilo === 'club' ? 0.55 : 0.75, map: estilo.mapa() })
      )
      const ferragem = o.estilo === 'bar' ? material(k, 'ferragemBar', () => new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.5, metalness: 0.8 })) : k.m('latao')
      const luzVigia = k.basico(o.liberado ? k.neon(o.cor, 0.55) : 0x15121a)
      const folhas = [-1, 1].map((s) => {
        // dobradiça na quina de dentro do batente: abrindo 90° a folha encosta no batente sem entrar nele
        const pivo = new THREE.Group()
        pivo.position.set((s * -W) / 2, 0, -0.145)
        raiz.add(pivo)
        const w = W / 2 - 0.02
        const cx = (s * w) / 2
        const zf = 0.045 // meio da espessura da folha (0,09)
        k.caixa(pivo, w, hFolha, 0.09, madeira, cx, hFolha / 2, zf)
        if (o.estilo === 'hotel') {
          for (const y of [0.5, 1.35, 2.2]) k.caixa(pivo, w - 0.3, 0.7, 0.03, madeira, cx, y, zf + 0.055) // almofadas
          k.caixa(pivo, 0.05, 0.3, 0.05, k.m('latao'), s * (w - 0.12), 1.05, zf + 0.08)
        }
        if (estilo.faixas) for (const y of [0.5, 1.4, 2.25]) k.caixa(pivo, w, 0.09, 0.03, ferragem, cx, y, zf + 0.055)
        if (estilo.vigia) {
          // vigia atravessa a folha: aro e vidro aceso dos dois lados
          for (const lado of [1, -1]) {
            k.malha(pivo, new THREE.TorusGeometry(0.2, 0.04, 8, 20), ferragem, cx, 1.85, zf + lado * 0.06)
            k.malha(pivo, new THREE.CircleGeometry(0.2, 20), luzVigia, cx, 1.85, zf + lado * 0.051, { sombra: false }).rotation.y = lado > 0 ? 0 : Math.PI
          }
        }
        if (o.estilo === 'club') k.caixa(pivo, 0.04, 0.7, 0.05, k.m('latao'), s * (w - 0.1), 1.05, zf + 0.07)
        if (o.estilo === 'bar') k.caixa(pivo, 0.12, 0.12, 0.06, ferragem, s * (w - 0.12), 1.05, zf + 0.07)
        return { pivo, s }
      })
      // travessa entre as folhas e a bandeira (vidro em leque, parte fixa)
      const hBandeira = H - hFolha - 0.06
      k.caixa(g, W, 0.06, 0.12, madeira, 0, hFolha + 0.03, -0.1)
      k.plano(g, W, hBandeira, vidro(o.estilo === 'hotel' ? 0x3a2a10 : 0x101018, 0.8), 0, hFolha + 0.06 + hBandeira / 2, -0.12)
      const b = k.barras(g, ferragem)
      for (let i = 0; i <= 6; i++) b(0, hFolha + 0.06, -0.08, Math.cos((i / 6) * Math.PI) * (W / 2 - 0.05), H - 0.02, -0.08, 0.025)
      b.fim()
      // abre pra dentro (−z): cada folha gira 90° pro lado da sua dobradiça
      animar = (t) => folhas.forEach(({ pivo, s }) => (pivo.rotation.y = s * t * (Math.PI / 2)))
    }

    // Cada parte que se move vira poucas malhas (por material)
    const moveis = raiz.children.filter((c) => c.isGroup)
    for (const parte of moveis.length ? moveis : [raiz]) k.mesclarGrupo(parte)

    k.colisor(g, 0, H / 2, -0.1, W, H, 0.2, 'porta')

    let t = 0
    const api = {
      liberado: o.liberado,
      aberta: false,
      abrir() {
        if (!o.liberado || api.aberta) return false
        api.aberta = true
        g.userData.removerColisores?.('porta')
        return true
      },
      // só pra vitrine: a colisão não volta
      fechar() {
        api.aberta = false
      },
      alternar() {
        if (api.aberta) api.fechar()
        else if (!o.liberado) return false
        else api.abrir()
        return true
      }
    }
    k.animar(g, (_, dt) => {
      const alvo = api.aberta ? 1 : 0
      if (t === alvo) return
      t = alvo > t ? Math.min(1, t + dt / 0.9) : Math.max(0, t - dt / 0.9)
      animar(t * t * (3 - 2 * t)) // suave no começo e no fim
    })
    g.userData.api = api
    return g
  }
}

// Corrente em X com cadeado: fase trancada. As pontas ficam presas por olhais na fachada,
// fora do vão de 2,4 m; o cadeado fecha no cruzamento das duas correntes.
export const correnteCadeado = {
  id: 'correnteCadeado',
  nome: 'Corrente com cadeado',
  categoria: 'Portas',
  opcoes: {},
  criar(k) {
    const g = k.grupo()
    const aco = material(k, 'corrente', () => new THREE.MeshStandardMaterial({ color: 0x6a6c76, roughness: 0.45, metalness: 0.7 }))
    const X = 1.4
    const Y0 = 0.45
    const Y1 = 2.85
    const yCruz = (Y0 + Y1) / 2
    const passo = 0.105
    const matrizes = []
    const e = new THREE.Vector3()
    const pl = new THREE.Vector3()
    const ez = new THREE.Vector3(0, 0, 1)
    const base = new THREE.Matrix4()
    const escala = new THREE.Matrix4().makeScale(1.6, 1, 1) // elo oval
    for (const s of [-1, 1]) {
      const a = new THREE.Vector3(-X * s, Y0, 0.12 + s * 0.02) // uma corrente passa por cima da outra
      const b = new THREE.Vector3(X * s, Y1, 0.12 + s * 0.02)
      const d = b.clone().sub(a)
      const n = Math.floor(d.length() / passo)
      d.normalize()
      pl.set(-d.y, d.x, 0)
      for (let i = 0; i <= n; i++) {
        const p = a.clone().addScaledVector(d, i * passo)
        if (Math.abs(p.x) < 0.12 && p.y > yCruz - 0.3 && p.y < yCruz - 0.02) continue // dentro do cadeado
        // elos alternados: um deitado na parede, o seguinte de pé (90° em volta da corrente)
        if (i % 2) base.makeBasis(d, ez, e.crossVectors(d, ez))
        else base.makeBasis(d, pl, ez)
        base.setPosition(p)
        matrizes.push(base.clone().multiply(escala))
      }
    }
    const elos = new THREE.InstancedMesh(new THREE.TorusGeometry(0.04, 0.011, 6, 12), aco, matrizes.length)
    matrizes.forEach((m, i) => elos.setMatrixAt(i, m))
    elos.castShadow = true
    elos.computeBoundingSphere()
    g.add(elos)
    // olhais chumbados na fachada
    for (const x of [-X, X]) {
      for (const y of [Y0, Y1]) {
        k.caixa(g, 0.1, 0.1, 0.02, k.m('metal'), x, y, 0.01)
        k.cilindro(g, 0.025, 0.025, 0.12, k.m('metal'), x, y, 0.07, 8).rotation.x = Math.PI / 2
      }
    }
    // cadeado: a alça abraça o cruzamento
    k.caixa(g, 0.22, 0.26, 0.1, k.m('latao'), 0, yCruz - 0.15, 0.12)
    k.malha(g, new THREE.TorusGeometry(0.075, 0.022, 6, 14, Math.PI), k.m('inox'), 0, yCruz - 0.02, 0.12)
    return g
  }
}
