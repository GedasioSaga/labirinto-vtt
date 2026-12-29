/**
 * O BAIRRO DE MENTIRA (P45): umas trinta casas que ninguém vê. Com a ferramenta Bairro na mão, quem faz as casas e quem as
 * pinta treina nele: o primeiro bairro do mestre nasce no tempo do segundo.
 */
import { createEmptyMap } from '../../lib/mapFactory'
import type { Ponto } from '../../regras/cidade/contas'
import { ESCOLHAS_PADRAO, PALETA_PADRAO, type GestoDaCidade } from '../../regras/cidade/gestos'
import { MATERIAL_DA_RUA, MATERIAL_DO_BECO, pecaDaRua } from '../../regras/cidade/ruas'
import type { MapData } from '../../types/map'

const GRADE = 64
/** O lado do terreno, em casas da grade. */
const LADO = 40
const CONTORNO: readonly Ponto[] = [[4, 4], [36, 4], [36, 36], [4, 36]]

/** O terreno vazio, com uma rua de cada chão que o bairro usa. */
export function terrenoDeMentira(): MapData {
  const ruas = [
    pecaDaRua('rua-de-mentira', [[0, 20], [LADO, 20]], 3, MATERIAL_DA_RUA, GRADE),
    pecaDaRua('beco-de-mentira', [[20, 0], [20, LADO]], 2, MATERIAL_DO_BECO, GRADE),
  ]
  return { ...createEmptyMap('bairro-de-mentira', '', LADO, LADO, GRADE), floor: ruas.flatMap((r) => r ?? []) }
}

export const gestoDeMentira: GestoDaCidade = { tipo: 'contornar', contorno: CONTORNO, semente: 1, escolhas: ESCOLHAS_PADRAO, paleta: PALETA_PADRAO }
