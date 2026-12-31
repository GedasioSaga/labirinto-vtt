/** O DANO A CÉU ABERTO da cena: o da chuva de fogo mais o das pedras de um vulcão em erupção. Os dois nascem desligados. Puro. */
import { DANO_DO_CEU } from '../lib/ambiente'
import type { MapData, Token } from '../types/map'
import { danoDaChuvaDeFogo, danoDoCeuNaFicha } from './chuvaDeFogo'
import { danoDaErupcaoNaFicha, danoDasErupcoes } from './erupcao'

export interface DanoQueCai {
  readonly dano: number
  /** De onde ele veio, para a linha da luta. */
  readonly de: string
}

const DE_ONDE = { chuva: 'Chuva de fogo', vulcao: 'Pedras do vulcão', ambos: 'Chuva de fogo e pedras do vulcão' } as const

/** Quanto a ficha perde no começo da vez dela. Os dois juntos têm o mesmo teto de um só, na mesa e no balanceador. */
export function danoQueCaiNaFicha(map: MapData, token: Pick<Token, 'x' | 'y' | 'piso'>): DanoQueCai {
  const [chuva, vulcao] = [danoDoCeuNaFicha(map, token), danoDaErupcaoNaFicha(map, token)]
  return { dano: Math.min(DANO_DO_CEU.maximo, chuva + vulcao), de: vulcao === 0 ? DE_ONDE.chuva : chuva === 0 ? DE_ONDE.vulcao : DE_ONDE.ambos }
}

/** O mesmo para a arena do balanceador, que é toda a céu aberto. */
export const danoQueCaiDoCeu = (map: Pick<MapData, 'ambiente' | 'alturas'>): number => Math.min(DANO_DO_CEU.maximo, danoDaChuvaDeFogo(map) + danoDasErupcoes(map))
