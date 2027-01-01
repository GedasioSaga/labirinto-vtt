/** A PRAÇA E A PLANTAÇÃO NO AZULEJO: cortadas em quadrados, não mostram a emenda. */
import { expect, it } from 'vitest'
import { gravarQuintal } from '../../../regras/cidade/blocoDoQuintal'
import type { Ponto } from '../../../regras/cidade/contas'
import { emRetalhos, type ChaoDoRetalho } from '../../../regras/cidade/retalho'
import { LADO_DO_AZULEJO, criarPintor, ladoEmCasas } from '../pintor'

const NIVEL = 1
const QUADRADO: readonly Ponto[] = [[1, 1], [11, 1], [11, 11], [1, 11]]

it.each<[ChaoDoRetalho, number]>([['praca', 255], ['trigo', 230]])('%s: nenhum risco onde dois pedaços se encontram, e nada fora do contorno', (qual, cobre) => {
  const pintor = criarPintor()
  pintor.trocarCena({ casas: [], ruas: [], quintal: gravarQuintal(emRetalhos(QUADRADO, qual, 0.4)) })
  const azulejo = pintor.pintarAzulejo('quintal', NIVEL, 0, 0)
  if (azulejo === null) throw new Error('nada pintado')
  const passo = ladoEmCasas(NIVEL) / LADO_DO_AZULEJO
  const ponto = (x: number, y: number): readonly number[] => {
    const o = (Math.floor(y / passo) * LADO_DO_AZULEJO + Math.floor(x / passo)) * 4
    return [...azulejo.subarray(o, o + 4)]
  }
  // A média de uma coluna no corte (x = 4 e 8) e a de outra no meio do quadrado.
  const coluna = (x: number): readonly number[] => {
    const daqui = Array.from({ length: 70 }, (_, k) => ponto(x, 2 + k * 0.11))
    return [0, 1, 2, 3].map((c) => daqui.reduce((soma, p) => soma + p[c], 0) / daqui.length)
  }
  for (const corte of [4, 8]) {
    const [naEmenda, aoLado] = [coluna(corte), coluna(corte + 0.9)]
    expect(naEmenda[3]).toBeGreaterThan(cobre - 4)
    for (const c of [0, 1, 2]) expect(Math.abs(naEmenda[c] - aoLado[c]), `o canal ${c} em x = ${corte}`).toBeLessThan(14)
  }
  expect(ponto(0.2, 6)[3]).toBe(0)
  expect(ponto(12, 12)[3]).toBe(0)
})
