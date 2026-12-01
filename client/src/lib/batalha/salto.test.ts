/**
 * L8 do laboratório (SAL): o salto do 2º golpe vai ao inimigo mais perto do último alvo À VISTA dele. A parede do mapa e a
 * Muralha "passagem e visão" cortam (a regra da mira); a Muralha só de passagem não corta (o tiro passa por cima).
 */
import { describe, expect, it } from 'vitest'
import { MAPA_SEM_PAREDES, type MapaDoAlcance } from './alcance/quemEntra'
import { alvosDosSaltos, type CandidatoDoSalto } from './salto'
import { mapaComAsMuralhas } from './zona'

const GRADE = 10
const ficha = (col: number, row: number) => ({ col, row, tamanho: 1 })
/** O alvo na casa 5,5; a Yume a 1 casa à direita (6,5) e a Sombra a 2 casas acima (5,3). */
const ALVO = ficha(5, 5)
const SOMBRA: CandidatoDoSalto = { tokenId: 'sombra', ficha: ficha(5, 3) }
const CANDIDATOS: readonly CandidatoDoSalto[] = [SOMBRA, { tokenId: 'yume', ficha: ficha(6, 5) }]
const SALTO = { casas: 3, saltos: 1 }
const MAPA: MapaDoAlcance = { ...MAPA_SEM_PAREDES, grade: GRADE }

describe('L8 (SAL): a parede e a Muralha no salto', () => {
  it('sem nada no meio salta para a Yume (a mais perto); a parede ou a Muralha Alta entre o alvo e ela levam o salto à Sombra', () => {
    // A parede na linha da grade entre a coluna 5 e a 6 (x = 60), da altura da linha 5.
    const comParede: MapaDoAlcance = { ...MAPA, segmentos: [{ x1: 6 * GRADE, y1: 5 * GRADE, x2: 6 * GRADE, y2: 6 * GRADE }] }
    const muralha = (visao: boolean) => mapaComAsMuralhas(MAPA, [{ casas: [{ col: 6, row: 4 }, { col: 6, row: 5 }, { col: 6, row: 6 }], visao }]) ?? MAPA
    expect([alvosDosSaltos(ALVO, CANDIDATOS, SALTO, MAPA), alvosDosSaltos(ALVO, CANDIDATOS, SALTO, comParede)]).toEqual([['yume'], ['sombra']])
    // A Muralha na coluna 6, entre o alvo e a Yume na 7,5 (empatada com a Sombra, a 2 casas): a Alta corta; a de passagem deixa o tiro passar.
    expect([alvosDosSaltos(ALVO, [{ tokenId: 'yume', ficha: ficha(7, 5) }, SOMBRA], SALTO, muralha(true)), alvosDosSaltos(ALVO, [{ tokenId: 'yume', ficha: ficha(7, 5) }], SALTO, muralha(false))]).toEqual([['sombra'], ['yume']])
  })
})
