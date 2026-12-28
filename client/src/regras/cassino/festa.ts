/**
 * A FESTA EM PARTES (26/12/2026): o que acontece depois do último rolo, em quanto tempo e com que força. O mestre liga, desliga
 * e dosa cada parte no painel; a tela dela, o mapa dos outros e o relógio do mestre leem os mesmos números daqui. Ausente = 100%.
 */
import type { TamanhoDaFesta } from './maquinas'

/** Som, festa e cada parte dela, em por cento. Zero = desligado. */
export const FORCA_CHEIA = 100

export const PARTES_DA_FESTA = ['pausa', 'clarao', 'tremor', 'contagem', 'fichas', 'luzes', 'mapa', 'somNoMapa'] as const
export type ParteDaFesta = (typeof PARTES_DA_FESTA)[number]
export type PartesDaFesta = Partial<Record<ParteDaFesta, number>>

export const NOME_DA_PARTE: Readonly<Record<ParteDaFesta, string>> = {
  pausa: 'Momento parado',
  clarao: 'Clarão',
  tremor: 'Tremor da tela',
  contagem: 'Contagem do valor',
  fichas: 'Fichas caindo',
  luzes: 'Máquina acesa',
  mapa: 'Festa no mapa',
  somNoMapa: 'Som no mapa',
}

/** Quanto vale uma parte, de 0 a 1: a força dela vezes a da festa inteira. */
export function forcaDaParte(festa: number, partes: PartesDaFesta | undefined, parte: ParteDaFesta): number {
  return (festa / FORCA_CHEIA) * ((partes?.[parte] ?? FORCA_CHEIA) / FORCA_CHEIA)
}

/** Do arquivo ou da rede: só as partes conhecidas, de 0 a 99 (100 é o padrão e não se grava). `undefined` = tudo no cheio. */
export function lerPartesDaFesta(valor: unknown): PartesDaFesta | undefined {
  if (typeof valor !== 'object' || valor === null) return undefined
  const lidas: PartesDaFesta = {}
  for (const parte of PARTES_DA_FESTA) {
    const forca: unknown = Reflect.get(valor, parte)
    if (typeof forca === 'number' && Number.isInteger(forca) && forca >= 0 && forca < FORCA_CHEIA) lidas[parte] = forca
  }
  return Object.keys(lidas).length === 0 ? undefined : lidas
}

/** Só no prêmio grande: tudo escurece e cala antes do clarão. */
const PAUSA_MS = 1000
/** O valor subindo até o prêmio, e o que a festa ainda dura depois de ele chegar lá. */
const CONTAGEM_MS: Readonly<Record<TamanhoDaFesta, number>> = { nada: 0, devolveu: 0, pequeno: 0, bom: 600, otimo: 1800, grande: 4400 }
const DEPOIS_DA_CONTAGEM_MS: Readonly<Record<TamanhoDaFesta, number>> = { nada: 0, devolveu: 0, pequeno: 700, bom: 1200, otimo: 2000, grande: 3800 }

/** Serve ao giro da máquina e à cartela do keno: os dois dizem `grande` só quando o prêmio grande saiu. */
export const pausaDaFestaMs = (giro: { readonly grande?: unknown }, forca: number): number => (giro.grande === undefined ? 0 : Math.round(PAUSA_MS * forca))
export const contagemMs = (tamanho: TamanhoDaFesta, forca: number): number => Math.round(CONTAGEM_MS[tamanho] * forca)
export const duracaoDaFesta = (tamanho: TamanhoDaFesta, contagem: number): number => contagemMs(tamanho, contagem) + DEPOIS_DA_CONTAGEM_MS[tamanho]

/** O valor na parte `s` (0 a 1) da contagem: começa devagar e acelera até o prêmio. */
export const valorContado = (premio: number, s: number): number => (s >= 1 ? premio : Math.floor(premio * (0.25 * s + 0.75 * s * s)))

/** A partir daqui quem vê a máquina no mapa também nota. */
const NO_MAPA_MS: Readonly<Partial<Record<TamanhoDaFesta, number>>> = { bom: 1800, otimo: 3400, grande: 5000 }
export const festaNoMapaMs = (tamanho: TamanhoDaFesta): number => NO_MAPA_MS[tamanho] ?? 0
