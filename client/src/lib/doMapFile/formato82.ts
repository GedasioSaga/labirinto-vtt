/**
 * O FORMATO 82 DO MAPA (31/12/2026): o Construtor de cidade (`MapData.cidade.construtor`) e a casa de medida, telhado ou cor livres. O app
 * de antes leria a cidade sem o que só o Construtor sabe e tiraria as casas de número que ele não conhece, sem aviso. Com o 82 ele abre só
 * para leitura e avisa. Cidade em que o Construtor nunca mexeu grava igual ao que era. Quem lê é `cidadeDoArquivo.ts`.
 */
import { COR, MODELO, MODELOS, PINTURA, PINTURAS, TONS } from '../../regras/cidade/modelos'
import type { MapData } from '../../types/map'
import type { CasaLeve } from '../../types/mapa/cidade'

export type MapaDoFormato82 = Pick<MapData, 'cidade'>

const livre = (c: CasaLeve): boolean => c[MODELO] >= MODELOS.length || c[PINTURA] >= PINTURAS || c[COR] >= TONS

export const usaCampoDoFormato82 = ({ cidade }: MapaDoFormato82): boolean =>
  cidade !== undefined && (cidade.construtor !== undefined || cidade.casas.some(livre) || (cidade.abertas ?? []).some((a) => livre(a.c)))
