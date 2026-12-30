/** O DANO A CÉU ABERTO da cena: o da chuva de fogo mais o das pedras de um vulcão em erupção. Os dois nascem desligados. Puro. */
import { DANO_DO_CEU } from '../lib/ambiente'
import type { MapData, Token } from '../types/map'
import { danoDaChuvaDeFogo, danoDoCeuNaFicha } from './chuvaDeFogo'
import { danoDaErupcaoNaFicha, danoDasErupcoes } from './erupcao'

/** Quanto a ficha perde no começo da vez dela. */
export const danoQueCaiNaFicha = (map: MapData, token: Pick<Token, 'x' | 'y' | 'piso'>): number => danoDoCeuNaFicha(map, token) + danoDaErupcaoNaFicha(map, token)

/** O mesmo para a arena do balanceador, que é toda a céu aberto. */
export const danoQueCaiDoCeu = (map: Pick<MapData, 'ambiente' | 'alturas'>): number => Math.min(DANO_DO_CEU.maximo, danoDaChuvaDeFogo(map) + danoDasErupcoes(map))
