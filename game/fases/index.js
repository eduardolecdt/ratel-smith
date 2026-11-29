import { montarFase1, ambienteFase1 } from './fase1'
import { montarFase2, ambienteFase2 } from './fase2'
import { montarFase3, ambienteFase3 } from './fase3'
import { montarFase4, ambienteFase4 } from './fase4'
import { montarFase5, ambienteFase5 } from './fase5'
import { montarFase6, ambienteFase6 } from './fase6'
import { montarHub, inicioVoltandoDe, ambienteHub } from './hub'

// As 6 fases do jogo (fases 2–6 montadas sobre cidadeRota.js, personagens em inimigos.js).
// ambiente(cena): céu/neblina/luz e o render da fase (bloom). montar(f) devolve { inicio }.
export const FASES = [
  { numero: 1, nome: 'Fliperama', semente: 7, montar: (f) => montarFase1(f), ambiente: ambienteFase1 },
  { numero: 2, nome: 'Noodles', semente: 21, montar: (f) => montarFase2(f), ambiente: ambienteFase2 },
  { numero: 3, nome: 'Garage', semente: 38, montar: (f) => montarFase3(f), ambiente: ambienteFase3 },
  { numero: 4, nome: 'Hotel', semente: 54, montar: (f) => montarFase4(f), ambiente: ambienteFase4 },
  { numero: 5, nome: 'Bar', semente: 77, montar: (f) => montarFase5(f), ambiente: ambienteFase5 },
  { numero: 6, nome: 'Club', semente: 93, montar: (f) => montarFase6(f), ambiente: ambienteFase6 }
]

export { montarHub, inicioVoltandoDe, ambienteHub }
