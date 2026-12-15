import { quadroDeDisjuntoresNo } from '../quadroDeDisjuntores'
import type { VersoesDesenhadas } from '.'

/** As versões do quadro de disjuntores além da ligada: as chaves caídas, e as duas derretidas com a fuligem. */
export const versoesDoQuadroDeDisjuntores: VersoesDesenhadas = {
  desligado: quadroDeDisjuntoresNo('desligado'),
  queimado: quadroDeDisjuntoresNo('queimado'),
}
