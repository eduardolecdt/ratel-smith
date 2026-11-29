// Modelos 3D, trilhas e sons do jogo NÃO ficam no git (passam dos 100 MB que a UnicPages aceita):
// vêm SEMPRE da CDN da Unic (dev, preview e produção), pra sentir o jogo como o jogador vai sentir.
// Os originais moram em public/modelos, public/musica e public/sons só na sua máquina; o mapa
// game/assets-cdn.json liga o caminho à URL e é gerado por `node ferramentas/assets/subir.mjs`.
// Exportou um modelo novo? Rode o script pra ele aparecer no jogo.
import MAPA from './assets-cdn.json'

export function asset(caminho) {
  return MAPA[caminho]?.url || caminho
}
