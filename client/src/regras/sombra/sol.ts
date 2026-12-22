/**
 * O SOL DA CENA (22/12/2026, itens 1, 2 e 13): para onde a sombra cai, quanto ela estica e com que força. Um sol só por
 * cena, lido pela sombra (frente A1) e pelo claro da janela (frente A2). Pura. NEUTRO até a frente A1 encher.
 */
import { DIRECAO_DA_SOMBRA } from '../../lib/sombra'
import type { Periodo } from '../../types/map'
import type { SombrasDoMapa } from '../../types/mapa/sombras'
import { SOMBRAS_PADRAO } from './leitura'

export interface SolDaCena {
  /** Vetor unitário para onde a sombra cai. */
  readonly x: number
  readonly y: number
  /** Casas de sombra por casa de altura. */
  readonly comprimento: number
  readonly desfoque: number
  readonly forca: number
}

/** `hora` é a solar, 0 a 24 (6 = nascer, 18 = pôr). Sem ela, a do período: dia = 9, tarde = 17, noite = 0. */
export interface QuandoDoSol {
  readonly periodo: Periodo
  readonly hora?: number
}

const SOL_DE_HOJE: SolDaCena = {
  x: DIRECAO_DA_SOMBRA.x,
  y: DIRECAO_DA_SOMBRA.y,
  comprimento: SOMBRAS_PADRAO.sol.comprimento,
  desfoque: SOMBRAS_PADRAO.sol.desfoque,
  forca: SOMBRAS_PADRAO.sol.forca,
}

/** `null` = sem sol (modo 'nenhum' ou sombras desligadas). Sol 'fixo' ou 'nenhum' vence o calendário. */
export function solDaCena(_sombras: SombrasDoMapa, _quando: QuandoDoSol): SolDaCena | null {
  return null
}

/** Para o claro da janela: mapa sem `sombras` usa a direção de hoje e o comprimento padrão. */
export function solParaAJanela(_sombras: SombrasDoMapa | undefined, _quando: QuandoDoSol): SolDaCena | null {
  return SOL_DE_HOJE
}
