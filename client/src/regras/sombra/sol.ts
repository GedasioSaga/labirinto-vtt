/**
 * O SOL DA CENA (22/12/2026, itens 1, 2 e 13): para onde a sombra cai, quanto ela estica e com que força. Um sol só por
 * cena, lido pela sombra (frente A1) e pelo claro da janela (frente A2). Pura.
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

/** A hora solar que representa cada período na cena sem calendário. */
export const HORA_DO_PERIODO: Readonly<Record<Periodo, number>> = { dia: 9, tarde: 17, noite: 0 }

const NASCER = 6
const POR = 18
const MEIO_DIA = 12
/** A `direcao` que o mestre escolhe é a desta hora. */
const HORA_DA_DIRECAO = 9
/** Quanto a sombra gira do nascer ao pôr do sol; a da lua volta pelo mesmo arco, e nada salta às 18h nem às 6h. */
const ARCO = 130
const GRAUS_POR_HORA = ARCO / (POR - NASCER)
/** O comprimento em vezes o que o mestre pôs: curto ao meio-dia, até o dobro com o sol rasante. */
const FATOR_AO_MEIO_DIA = 0.6
const FATOR_DO_SOL_RASANTE = 2
const FATOR_DA_LUA = 0.8
/** A quantas horas do meio-dia o fator volta a 1. */
const HORAS_ATE_O_NORMAL = 3
/** O arredondamento: a hora que anda um pouco não repinta o mapa. */
const PASSO_DO_ANGULO = 2
const PASSO_DO_COMPRIMENTO = 0.05

/**
 * Quanto da força do mestre vale com o sol alto, com o sol baixo e com a lua. Mais que na sombra de antes
 * (`FATOR_DA_SOMBRA_NO_PERIODO`): com 0,4 a da lua sumia embaixo da tinta da noite.
 */
const CLARO = 1
const BAIXO = 0.8
const LUA = 0.65
const FORCA_DO_PERIODO: Readonly<Record<Periodo, number>> = { dia: CLARO, tarde: BAIXO, noite: LUA }
/** A força pelos pontos do dia, em linha reta entre eles. */
const FORCA_NA_HORA: readonly (readonly [number, number])[] = [[0, LUA], [5, LUA], [7, BAIXO], [9, CLARO], [15, CLARO], [17, BAIXO], [19, LUA], [24, LUA]]

const arredondar = (v: number, passo: number): number => Math.round(v / passo) * passo

function forcaNaHora(hora: number): number {
  for (let i = 1; i < FORCA_NA_HORA.length; i += 1) {
    const [h1, f1] = FORCA_NA_HORA[i]
    if (hora > h1) continue
    const [h0, f0] = FORCA_NA_HORA[i - 1]
    return f0 + ((f1 - f0) * (hora - h0)) / (h1 - h0)
  }
  return LUA
}

/** Quanto o ângulo sai da `direcao`, em graus, e quanto o comprimento se multiplica. */
function posicaoNaHora(hora: number): { giro: number; fator: number } {
  if (hora >= NASCER && hora <= POR) {
    const doMeioDia = (hora - MEIO_DIA) / HORAS_ATE_O_NORMAL
    return { giro: (hora - HORA_DA_DIRECAO) * GRAUS_POR_HORA, fator: Math.min(FATOR_DO_SOL_RASANTE, FATOR_AO_MEIO_DIA + (1 - FATOR_AO_MEIO_DIA) * doMeioDia ** 2) }
  }
  const daNoite = (hora - POR + 24) % 24
  // Na primeira hora a sombra do pôr do sol encolhe até a da lua; na última, estica até a do nascer.
  const daPonta = Math.min(daNoite, 24 - POR + NASCER - daNoite, 1)
  return { giro: (POR - HORA_DA_DIRECAO) * GRAUS_POR_HORA - daNoite * GRAUS_POR_HORA, fator: FATOR_DO_SOL_RASANTE + (FATOR_DA_LUA - FATOR_DO_SOL_RASANTE) * daPonta }
}

/** `null` = sem sol (modo 'nenhum' ou sombras desligadas). Sol 'fixo' ou 'nenhum' vence o calendário. */
export function solDaCena(sombras: SombrasDoMapa, { periodo, hora }: QuandoDoSol): SolDaCena | null {
  const { modo, direcao, comprimento, desfoque, forca } = sombras.sol
  if (!sombras.ligado || modo === 'nenhum') return null
  const naHora = modo === 'fixo' ? null : (hora ?? HORA_DO_PERIODO[periodo])
  const { giro, fator } = naHora === null ? { giro: 0, fator: 1 } : posicaoNaHora(naHora)
  const angulo = (arredondar(direcao + giro, naHora === null ? 1 : PASSO_DO_ANGULO) * Math.PI) / 180
  const daForca = naHora === null ? CLARO : hora === undefined ? FORCA_DO_PERIODO[periodo] : forcaNaHora(hora)
  return { x: Math.cos(angulo), y: Math.sin(angulo), comprimento: arredondar(comprimento * fator, PASSO_DO_COMPRIMENTO), desfoque, forca: forca * daForca }
}

/** Para o claro da janela: mapa sem `sombras` (ou com elas desligadas) usa a direção de hoje e o comprimento padrão. */
export function solParaAJanela(sombras: SombrasDoMapa | undefined, quando: QuandoDoSol): SolDaCena | null {
  return sombras?.ligado === true ? solDaCena(sombras, quando) : SOL_DE_HOJE
}

export function mesmoSol(a: SolDaCena | null, b: SolDaCena | null): boolean {
  if (a === null || b === null) return a === b
  return a.x === b.x && a.y === b.y && a.comprimento === b.comprimento && a.desfoque === b.desfoque && a.forca === b.forca
}
