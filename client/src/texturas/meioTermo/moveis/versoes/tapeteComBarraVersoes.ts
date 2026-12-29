/** Os outros TAPETES COM BARRA: o liso, o gasto e o da imagem do mestre, que é o liso por baixo dela. */
import { tapeteComBarra } from '../tapeteComBarra'
import type { VersoesDesenhadas } from '.'

export const versoesDoTapeteComBarra = {
  liso: tapeteComBarra({ emblema: false }),
  gasto: tapeteComBarra({ emblema: true, gasto: true }),
  imagemSua: tapeteComBarra({ emblema: false }),
} as const satisfies VersoesDesenhadas
