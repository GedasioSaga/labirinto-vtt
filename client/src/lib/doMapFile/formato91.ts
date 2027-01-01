/**
 * O FORMATO 91 DO MAPA (01/01/2027): a planta ou pedra do relevo e da caverna que o mestre pegou, uma de cada vez. A que ele mexeu é um carimbo de um
 * tipo que o app de antes não sabe desenhar, e a tirada da caverna é uma marca que ele jogaria fora ao gravar: tudo voltaria a nascer. Com o 91 ele
 * abre só para leitura e avisa. Mapa em que nada disso foi mexido grava igual ao que era. Quem lê são `lerCarimbos` e `cavernaDoArquivo.ts`.
 */
import { ENFEITES, TIPOS_DE_ENFEITE } from '../../regras/caverna/enfeites'
import { ehSolta } from '../../regras/soltas/tipos'
import type { MapData } from '../../types/map'

export type MapaDoFormato91 = Pick<MapData, 'carimbos' | 'cavernas'>

const TIRADAS_DE_UMA_EM_UMA = ENFEITES.filter((que) => !TIPOS_DE_ENFEITE.some((tipo) => tipo === que))

export const usaCampoDoFormato91 = ({ carimbos, cavernas }: MapaDoFormato91): boolean =>
  (carimbos ?? []).some((c) => ehSolta(c.tipo)) || (cavernas ?? []).some(({ enfeites }) => enfeites !== undefined && TIRADAS_DE_UMA_EM_UMA.some((que) => enfeites[que] !== undefined))
