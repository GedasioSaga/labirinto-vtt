/**
 * O BLOCO DAS BORDAS VIVAS (22/12/2026, itens 6 e 7): as peças de 8 x 8 casas em texto, 5 bytes por peça. É a forma em que
 * elas ficam guardadas, vão para a jogadora e chegam ao desenho. Pura.
 *
 * Do bit mais alto ao mais baixo: x (12), y (12), tipo (5), giro (4), escala (3), variante (3), um livre. A posição é
 * medida no bloco com uma casa de folga em volta, então a mesma peça pousa no mesmo lugar em qualquer tela.
 */
import type { BlocoDeBordas } from '../../types/mapa/bordas'
import { gravarBits } from '../gas'
import { TIPOS_DE_PECA, type PecaDaBorda } from './tipos'

/** Lado do bloco, em casas. */
export const CASAS_DO_BLOCO = 8
export const BYTES_DA_PECA = 5
/** No máximo por bloco e por piso: passou, a cena já está cheia de mato. */
export const PECAS_POR_BLOCO = 256
export const PECAS_POR_PISO = 20_000

const PASSOS_DA_POSICAO = 4096
const CASAS_NA_POSICAO = CASAS_DO_BLOCO + 2
export const PASSOS_DO_GIRO = 16
export const PASSO_DO_GIRO = (Math.PI * 2) / PASSOS_DO_GIRO
const PASSOS_DA_ESCALA = 8
export const ESCALA_DA_PECA = { minima: 0.6, maxima: 1.4 } as const
const ID_DO_BLOCO = /^(-?\d{1,5}),(-?\d{1,5})$/

function limitar(v: number, ate: number): number {
  return Math.min(ate, Math.max(0, Math.round(v)))
}

function origemDoBloco(indice: number, grid: number): number {
  return (indice * CASAS_DO_BLOCO - 1) * grid
}

/** A posição que o bloco consegue guardar: arredondar ANTES de conferir se a peça toca a trilha. */
export function posicaoGuardada(v: number, indice: number, grid: number): number {
  const passo = (CASAS_NA_POSICAO * grid) / PASSOS_DA_POSICAO
  return origemDoBloco(indice, grid) + limitar((v - origemDoBloco(indice, grid)) / passo, PASSOS_DA_POSICAO - 1) * passo
}

/** A escala que o bloco consegue guardar. */
export function escalaGuardada(v: number): number {
  const passo = (ESCALA_DA_PECA.maxima - ESCALA_DA_PECA.minima) / (PASSOS_DA_ESCALA - 1)
  return ESCALA_DA_PECA.minima + limitar((v - ESCALA_DA_PECA.minima) / passo, PASSOS_DA_ESCALA - 1) * passo
}

export function gravarBloco(coluna: number, linha: number, pecas: readonly PecaDaBorda[], grid: number): BlocoDeBordas {
  const bytes = new Uint8Array(pecas.length * BYTES_DA_PECA)
  const passo = (CASAS_NA_POSICAO * grid) / PASSOS_DA_POSICAO
  pecas.forEach((p, i) => {
    const x = limitar((p.x - origemDoBloco(coluna, grid)) / passo, PASSOS_DA_POSICAO - 1)
    const y = limitar((p.y - origemDoBloco(linha, grid)) / passo, PASSOS_DA_POSICAO - 1)
    const giro = Math.round(p.giro / PASSO_DO_GIRO) & (PASSOS_DO_GIRO - 1)
    const escala = limitar(((p.escala - ESCALA_DA_PECA.minima) / (ESCALA_DA_PECA.maxima - ESCALA_DA_PECA.minima)) * (PASSOS_DA_ESCALA - 1), PASSOS_DA_ESCALA - 1)
    const resto = (TIPOS_DE_PECA.indexOf(p.tipo) << 11) | (giro << 7) | (escala << 4) | ((p.variante & 7) << 1)
    bytes.set([x >> 4, ((x & 15) << 4) | (y >> 8), y & 255, resto >> 8, resto & 255], i * BYTES_DA_PECA)
  })
  return { id: `${coluna},${linha}`, p: gravarBits(bytes) }
}

/** Lê um bloco. Torto = lista vazia; peça de um tipo que este app não conhece fica de fora. */
export function lerBloco(bloco: BlocoDeBordas, grid: number): readonly PecaDaBorda[] {
  const lugar = ID_DO_BLOCO.exec(bloco.id)
  if (lugar === null) return []
  let cru: string
  try {
    cru = atob(bloco.p)
  } catch {
    return []
  }
  if (cru.length % BYTES_DA_PECA !== 0) return []
  const x0 = origemDoBloco(Number(lugar[1]), grid)
  const y0 = origemDoBloco(Number(lugar[2]), grid)
  const passo = (CASAS_NA_POSICAO * grid) / PASSOS_DA_POSICAO
  const pecas: PecaDaBorda[] = []
  for (let i = 0; i < cru.length && pecas.length < PECAS_POR_BLOCO; i += BYTES_DA_PECA) {
    const b = (k: number): number => cru.charCodeAt(i + k)
    const resto = (b(3) << 8) | b(4)
    const tipo = TIPOS_DE_PECA.at(resto >> 11)
    // O `.at` de um número de tipo além da lista devolve `undefined`: a peça de um app mais novo.
    if (tipo === undefined) continue
    pecas.push({
      tipo,
      x: x0 + ((b(0) << 4) | (b(1) >> 4)) * passo,
      y: y0 + (((b(1) & 15) << 8) | b(2)) * passo,
      giro: ((resto >> 7) & 15) * PASSO_DO_GIRO,
      escala: ESCALA_DA_PECA.minima + (((resto >> 4) & 7) * (ESCALA_DA_PECA.maxima - ESCALA_DA_PECA.minima)) / (PASSOS_DA_ESCALA - 1),
      variante: (resto >> 1) & 7,
    })
  }
  return pecas
}
