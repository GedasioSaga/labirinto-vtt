import type { SolDaCena } from '../regras/sombra/sol'
import type { Periodo } from '../types/map'
import type { SombrasDoMapa } from '../types/mapa/sombras'

/**
 * A SOMBRA DO MAPA, num lugar só (Fase 6, 16/11/2026; decisão do mestre de 12/11:
 * a sombra fica FIXA, de cima à esquerda para baixo à direita). Antes eram sete
 * famílias, cada uma com os seus números (carimbo 28%, móvel e telhado e parede
 * 25%, cor do telhado quase preta, deslocamento do telhado 6 × 8). Agora:
 * UMA direção, UMA cor e UMA força para a sombra que um objeto joga no chão, e a
 * força cai à tarde e à noite (o sol baixo e a noite apagam a sombra dura).
 *
 * Quem lê: o carimbo (Atual e Desenhado), o móvel do Desenhado, o telhado e a
 * parede do Desenhado. O relevo e o penhasco seguem a mesma direção e a mesma cor,
 * com a força dele (é a sombra de um rochedo, não de um objeto). Ficam de fora,
 * de propósito: o móvel do Atual (a sombra vem pintada no desenho, `texturas/
 * meioTermo/moveis/motor.ts`), as faixas do barranco (é o declive, não sombra
 * jogada) e a nuvem (é a sombra do céu, com a cor dela).
 *
 * MUDA A CARA DO MAPA: espera o mestre ver a folha antes/depois
 * (`tmp/melhorias-2026-11-15/fase-6/`).
 */

/** O vetor de sempre do relevo (7, 11), de comprimento 1: de cima à esquerda para baixo à direita. */
export const DIRECAO_DA_SOMBRA: { readonly x: number; readonly y: number } = { x: 7 / Math.hypot(7, 11), y: 11 / Math.hypot(7, 11) }

/** `#0a1c28`: o azul-noite do protótipo Diorama, já usado pelo carimbo e pelo móvel. */
export const COR_DA_SOMBRA = 0x0a1c28
export const COR_DA_SOMBRA_RGB: readonly [number, number, number] = [10, 28, 40]

/** A força da sombra de objeto ao meio-dia (entre os 28% do carimbo e os 25% do resto). */
export const FORCA_DA_SOMBRA = 0.26

/** Quanto da força fica em cada período: à tarde o sol está baixo, à noite a sombra quase some. */
export const FATOR_DA_SOMBRA_NO_PERIODO: Readonly<Record<Periodo, number>> = { dia: 1, tarde: 0.7, noite: 0.4 }

/** A força no período; `base` = a força de uma família que não é a do objeto (o relevo). */
export function forcaDaSombra(periodo: Periodo, base: number = FORCA_DA_SOMBRA): number {
  return base * FATOR_DA_SOMBRA_NO_PERIODO[periodo]
}

// ---------------------------------------------------------------------------
// O período que a tela mostra agora (editor ou jogador: cada janela tem o seu).

let periodoNaTela: Periodo = 'dia'
const ouvintes = new Set<() => void>()

/** A força da sombra de objeto no período que a tela mostra agora. */
export function forcaDaSombraAgora(base: number = FORCA_DA_SOMBRA): number {
  return forcaDaSombra(periodoNaTela, base)
}

/** Chamado pelo quadro que pinta a tinta do período (`PixiCanvas`, `PlayerView`); só avisa quando muda. */
export function definirPeriodoDaSombra(periodo: Periodo): void {
  if (periodo === periodoNaTela) return
  periodoNaTela = periodo
  for (const ouvinte of ouvintes) ouvinte()
}

/** Avisa quando o período muda; devolve quem desliga. */
export function assinarPeriodoDaSombra(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}

// ---------------------------------------------------------------------------
// AS SOMBRAS NOVAS DA CENA (22/12/2026, itens 1 a 5; `MapData.sombras`), também uma por janela. Quem as desenha é
// `pixi/sombra/`; aqui só se sabe se estão ligadas. Ligadas, a parede e o móvel deixam de trazer a sombra pintada
// neles, que ficaria somada com a nova.

let novasLigadas = false

/** As sombras da cena desta janela. `true` quando liga ou desliga: a parede, o móvel e o carimbo repintam. */
export function definirSombrasDaCena(sombras: SombrasDoMapa | undefined): boolean {
  const ligadas = sombras?.ligado === true
  if (ligadas === novasLigadas) return false
  novasLigadas = ligadas
  return true
}

export function sombrasNovasLigadas(): boolean {
  return novasLigadas
}

/** Entra nas chaves de desenho guardado. '' desligada: as chaves de antes não mudam. */
export function versaoDaSombraPintada(): '' | '|c0' {
  return novasLigadas ? '|c0' : ''
}

let solNaTela: SolDaCena | null = null

const mesmoSol = (a: SolDaCena, b: SolDaCena): boolean => a.x === b.x && a.y === b.y && a.comprimento === b.comprimento && a.desfoque === b.desfoque && a.forca === b.forca

/**
 * O sol do quadro; quando muda, avisa os mesmos ouvintes do período. `null` = sem sol, ou sombras desligadas. Quem tem a
 * sombra dele assada no desenho (o carimbo, o telhado) lê daqui.
 */
export function definirSolDaCena(sol: SolDaCena | null): void {
  if (sol === solNaTela || (sol !== null && solNaTela !== null && mesmoSol(sol, solNaTela))) return
  solNaTela = sol
  for (const ouvinte of ouvintes) ouvinte()
}

export function solDaCenaAgora(): SolDaCena | null {
  return solNaTela
}
