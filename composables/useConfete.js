export const useConfete = () => {
  let canvasElement = null
  let animacaoAtiva = false

  const criarCanvas = () => {
    if (canvasElement) return canvasElement

    canvasElement = document.createElement('canvas')
    canvasElement.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 99999;
    `
    document.body.appendChild(canvasElement)
    return canvasElement
  }

  const removerCanvas = () => {
    if (canvasElement && canvasElement.parentNode) {
      canvasElement.parentNode.removeChild(canvasElement)
      canvasElement = null
    }
  }

  const dispararConfete = (opcoes = {}) => {
    if (animacaoAtiva) return

    const {
      quantidade = 150,
      cores = ['#6217EC', '#7E3CFF', '#9560FF', '#B68CFF', '#4E11BD', '#3A0D8C', '#C9A8FF', '#E0CCFF'],
      duracao = 180,
      origem = 'topo'
    } = opcoes

    const canvas = criarCanvas()
    const ctx = canvas.getContext('2d')
    canvas.width = window.innerWidth
    canvas.height = window.innerHeight

    animacaoAtiva = true

    const confetes = []

    for (let i = 0; i < quantidade; i++) {
      let x, y, velocidadeY

      if (origem === 'topo') {
        x = Math.random() * canvas.width
        y = Math.random() * canvas.height - canvas.height
        velocidadeY = Math.random() * 3 + 2
      } else if (origem === 'centro') {
        x = canvas.width / 2
        y = canvas.height / 2
        velocidadeY = Math.random() * -10 - 2
      } else if (origem === 'baixo') {
        x = Math.random() * canvas.width
        y = canvas.height + 50
        velocidadeY = Math.random() * -8 - 4
      }

      confetes.push({
        x,
        y,
        r: Math.random() * 6 + 4,
        cor: cores[Math.floor(Math.random() * cores.length)],
        velocidadeX: Math.random() * 6 - 3,
        velocidadeY,
        rotacao: Math.random() * 360,
        velocidadeRotacao: Math.random() * 10 - 5,
        tipo: Math.random() > 0.5 ? 'circulo' : 'retangulo',
        oscilacao: Math.random() * Math.PI * 2
      })
    }

    let frame = 0

    const animar = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      confetes.forEach((confete) => {
        ctx.save()
        ctx.translate(confete.x, confete.y)
        ctx.rotate((confete.rotacao * Math.PI) / 180)

        const opacidade = Math.max(0, 1 - frame / duracao)
        ctx.globalAlpha = opacidade
        ctx.fillStyle = confete.cor

        if (confete.tipo === 'circulo') {
          ctx.beginPath()
          ctx.arc(0, 0, confete.r, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.fillRect(-confete.r, -confete.r / 2, confete.r * 2, confete.r)
        }

        ctx.restore()

        confete.oscilacao += 0.1
        confete.x += confete.velocidadeX + Math.sin(confete.oscilacao) * 0.5
        confete.y += confete.velocidadeY
        confete.rotacao += confete.velocidadeRotacao
        confete.velocidadeY += 0.1
      })

      frame++
      if (frame < duracao) {
        requestAnimationFrame(animar)
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        removerCanvas()
        animacaoAtiva = false
      }
    }

    animar()
  }

  const dispararMiniConfete = (opcoes = {}) => {
    if (animacaoAtiva) return

    const { quantidade = 30, cores = ['#6217EC', '#7E3CFF', '#B68CFF'], duracao = 60 } = opcoes

    const canvas = criarCanvas()
    const ctx = canvas.getContext('2d')
    canvas.width = window.innerWidth
    canvas.height = window.innerHeight

    animacaoAtiva = true

    const confetes = []

    for (let i = 0; i < quantidade; i++) {
      confetes.push({
        x: canvas.width / 2,
        y: canvas.height / 2,
        r: Math.random() * 4 + 2,
        cor: cores[Math.floor(Math.random() * cores.length)],
        velocidadeX: Math.random() * 10 - 5,
        velocidadeY: Math.random() * -10 - 2,
        rotacao: Math.random() * 360,
        velocidadeRotacao: Math.random() * 10 - 5
      })
    }

    let frame = 0

    const animar = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      confetes.forEach((confete) => {
        ctx.save()
        ctx.translate(confete.x, confete.y)
        ctx.rotate((confete.rotacao * Math.PI) / 180)
        ctx.globalAlpha = 1 - frame / duracao
        ctx.fillStyle = confete.cor
        ctx.beginPath()
        ctx.arc(0, 0, confete.r, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()

        confete.x += confete.velocidadeX
        confete.y += confete.velocidadeY
        confete.velocidadeY += 0.3
        confete.rotacao += confete.velocidadeRotacao
      })

      frame++
      if (frame < duracao) {
        requestAnimationFrame(animar)
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        removerCanvas()
        animacaoAtiva = false
      }
    }

    animar()
  }

  const dispararFogos = () => {
    if (animacaoAtiva) return

    const canvas = criarCanvas()
    const ctx = canvas.getContext('2d')
    canvas.width = window.innerWidth
    canvas.height = window.innerHeight

    animacaoAtiva = true

    const cores = ['#6217EC', '#7E3CFF', '#9560FF', '#B68CFF', '#4E11BD', '#C9A8FF', '#E0CCFF']
    const fogos = []

    const criarFogo = () => {
      const cor = cores[Math.floor(Math.random() * cores.length)]
      const x = Math.random() * canvas.width * 0.6 + canvas.width * 0.2
      const targetY = Math.random() * canvas.height * 0.4 + canvas.height * 0.1

      fogos.push({
        tipo: 'subindo',
        x,
        y: canvas.height,
        targetY,
        velocidadeY: -15,
        cor,
        particulas: []
      })
    }

    let frame = 0
    const maxFrames = 200
    let ultimoFogo = 0

    const animar = () => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.1)'
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      if (frame - ultimoFogo > 30 && frame < 100) {
        criarFogo()
        ultimoFogo = frame
      }

      fogos.forEach((fogo, index) => {
        if (fogo.tipo === 'subindo') {
          ctx.beginPath()
          ctx.arc(fogo.x, fogo.y, 3, 0, Math.PI * 2)
          ctx.fillStyle = fogo.cor
          ctx.fill()

          fogo.y += fogo.velocidadeY
          fogo.velocidadeY += 0.3

          if (fogo.y <= fogo.targetY || fogo.velocidadeY >= 0) {
            fogo.tipo = 'explodindo'
            for (let i = 0; i < 50; i++) {
              const angulo = (Math.PI * 2 * i) / 50
              const velocidade = Math.random() * 5 + 3
              fogo.particulas.push({
                x: fogo.x,
                y: fogo.y,
                velocidadeX: Math.cos(angulo) * velocidade,
                velocidadeY: Math.sin(angulo) * velocidade,
                vida: 1,
                cor: fogo.cor
              })
            }
          }
        } else if (fogo.tipo === 'explodindo') {
          fogo.particulas.forEach((p) => {
            ctx.beginPath()
            ctx.arc(p.x, p.y, 2, 0, Math.PI * 2)
            ctx.fillStyle = p.cor
            ctx.globalAlpha = p.vida
            ctx.fill()
            ctx.globalAlpha = 1

            p.x += p.velocidadeX
            p.y += p.velocidadeY
            p.velocidadeY += 0.1
            p.vida -= 0.02
          })

          fogo.particulas = fogo.particulas.filter((p) => p.vida > 0)

          if (fogo.particulas.length === 0) {
            fogos.splice(index, 1)
          }
        }
      })

      frame++
      if (frame < maxFrames) {
        requestAnimationFrame(animar)
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        removerCanvas()
        animacaoAtiva = false
      }
    }

    animar()
  }

  return {
    dispararConfete,
    dispararMiniConfete,
    dispararFogos
  }
}
