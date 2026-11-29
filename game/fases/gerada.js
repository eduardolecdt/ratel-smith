// Fases provisórias: montadas a partir de trechos prontos, com semente fixa.
// Servem pra testar a estrutura do jogo até cada fase ser desenhada à mão.
export function montarFaseGerada(f, { trechos = 6 } = {}) {
  const r = f.rand
  let z = 10
  let topo = 0
  const perfil = [[z, topo]]
  const marcar = () => perfil.push([z, topo])
  const bordas = []

  // Começo plano
  f.chao(z, -12, topo)
  bordas.push([z - 2, -11])
  z = -12
  marcar()
  f.linhaDeFrutas(-2, -5, 2, -5, topo + 1, 3)
  f.caixa(-2.5, topo, -8)

  const TIPOS = ['escada', 'colunas', 'moveis', 'rampa', 'caixas', 'descida']
  let ultimo = ''
  for (let i = 0; i < trechos; i++) {
    let tipo = TIPOS[Math.floor(r() * TIPOS.length)]
    if (tipo === ultimo) tipo = TIPOS[(TIPOS.indexOf(tipo) + 1) % TIPOS.length]
    ultimo = tipo

    if (tipo === 'escada') {
      const altura = 1 + r() * 0.6
      for (let d = 0; d < 5; d++) f.chao(z - d, z - d - 1, topo + ((d + 1) * altura) / 5)
      z -= 5
      topo += altura
      marcar()
      f.chao(z, z - 6, topo)
      bordas.push([z - 1, z - 5])
      f.caixa((r() - 0.5) * 5, topo, z - 3)
      z -= 6
    } else if (tipo === 'colunas') {
      const inicio = z
      for (let c = 0; c < 3; c++) {
        const zc = inicio - 3 - c * 5
        const x = (r() - 0.5) * 3
        const h = topo + c * 0.4
        f.pilar(x, zc, h)
        f.fruta(x, h + 1, zc)
      }
      topo += 0.8
      z = inicio - 16
      marcar()
      f.chao(z, z - 6, topo)
      bordas.push([z - 1, z - 5])
      f.checkpoint(3, topo, z - 3)
      z -= 6
    } else if (tipo === 'moveis') {
      const inicio = z
      f.plataformaMovel(0, topo - 0.25, inicio - 3, 3, 0.5, 3, [1, 0, 0], 2.5, 1 + r() * 0.6)
      f.plataformaMovel(0, topo - 0.25, inicio - 8, 3, 0.5, 3, [0, 1, 0], 1, 1.4)
      f.fruta(0, topo + 1.5, inicio - 8)
      z = inicio - 11
      marcar()
      f.chao(z, z - 6, topo)
      bordas.push([z - 1, z - 5])
      f.checkpoint(-3, topo, z - 3)
      z -= 6
    } else if (tipo === 'rampa') {
      const rampa = f.rampa(z, topo, 8, 0.28)
      z = rampa.fim
      topo = rampa.topo
      marcar()
      f.chao(z, z - 5, topo)
      bordas.push([z - 1, z - 4])
      z -= 5
    } else if (tipo === 'caixas') {
      f.chao(z, z - 10, topo)
      bordas.push([z - 1, z - 9])
      f.pilha(-1, topo, z - 4, ['normal', 'normal'])
      f.pilha(0, topo, z - 4, ['normal', 'normal', 'normal'])
      f.pilha(1, topo, z - 4, ['ferro'])
      f.caixa(3, topo, z - 7, 'pulo')
      f.fruta(3, topo + 5, z - 7)
      z -= 10
    } else {
      // descida: um degrau grande pra baixo
      topo -= 1.2
      marcar()
      f.chao(z, z - 8, topo)
      bordas.push([z - 1, z - 7])
      f.linhaDeFrutas(0, z - 2, 0, z - 6, topo + 1, 3)
      z -= 8
    }
    marcar()
  }

  // Final
  const zFinal = z - 10
  f.chao(z, zFinal, topo)
  bordas.push([z - 1, zFinal + 2])
  f.linhaDeFrutas(-2, z - 4, 2, z - 4, topo + 1, 3)
  perfil.push([zFinal - 10, topo])

  f.perfil = perfil
  f.paredoes(10, zFinal)
  for (const [a, b] of bordas) f.bordas(a, b)
  f.fundo(zFinal)
  f.fechamentos(zFinal, topo)
}
