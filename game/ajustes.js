// Ajustes do jogador (tela inicial e menu de pausa), salvos no navegador.
// Quem usa: Som (volumes), Jogo (câmera e gráficos) e a página (HUD).

const CHAVE = 'ratel-smith:ajustes'

export const PADRAO = {
  musica: 0.8, // 0–1
  efeitos: 0.9, // 0–1
  sensibilidade: 1, // multiplica o giro da câmera com o mouse (0.3–2)
  inverterY: false,
  cameraAutomatica: true, // celular: a câmera vai sozinha pra trás do Ratel
  graficos: 'alto', // 'alto' (bloom + mais pixels) ou 'leve'
  mostrarDicas: true, // caixa de controles no canto
  mostrarTecnico: true // FPS, posição, draw calls
}

export function lerAjustes() {
  try {
    return { ...PADRAO, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }
  } catch {
    return { ...PADRAO }
  }
}

export function salvarAjustes(ajustes) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(ajustes))
  } catch {
    // sem storage: vale só nesta sessão
  }
  return ajustes
}
