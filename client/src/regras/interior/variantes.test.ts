import { describe, expect, it } from 'vitest'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { gradeDaSala } from './gradeDaSala'
import { SALA_DE_ESTAR } from './modelos/casa'
import { TEMPLO } from './modelos/trabalho'
import type { ModeloDeInterior } from './modelos'
import { retangulo, salaDeProva } from './salasDeProva.fixture'
import { varianteDaVez, variantesQueServem } from './variantes'

/*
 * FORA DO SORTEIO (22/12/2026, item 17): a quitinete (0 de 99 salas sem falta na régua) e o templo-enfermaria (0 de 108)
 * não saem mais no clique do modelo, mas continuam na lista de versões da sala, à escolha do mestre.
 */
const CASOS: readonly { modelo: ModeloDeInterior; id: string; w: number; h: number; epoca: Epoca; padrao: PadraoDaZona }[] = [
  { modelo: SALA_DE_ESTAR, id: 'quitinete', w: 8, h: 5, epoca: 'moderno', padrao: 'medio' },
  { modelo: TEMPLO, id: 'enfermaria', w: 8, h: 14, epoca: 'medieval', padrao: 'rico' },
]

describe('a variante fora do sorteio', () => {
  it('não sai em semente nenhuma, segue na lista de versões e vale quando o mestre a escolhe', () => {
    for (const { modelo, id, w, h, epoca, padrao } of CASOS) {
      const sala = salaDeProva({ nome: id, pontos: retangulo(w, h), portas: [{ aresta: 2, casa: 3 }] })
      const grade = gradeDaSala(sala.mapa, 'sala')
      if (grade === null) throw new Error(`sem grade: ${id}`)
      const servem = variantesQueServem(grade, modelo, epoca, padrao).map((v) => v.id)
      expect(servem, id).toContain(id)
      const sorteadas = new Set(Array.from({ length: 40 }, (_, k) => varianteDaVez(grade, modelo, epoca, padrao, k + 1).id))
      // Todas as outras que servem continuam no sorteio, na mesma ordem.
      expect([...sorteadas], id).toEqual(servem.filter((v) => v !== id))
      expect(varianteDaVez(grade, modelo, epoca, padrao, 1, id).id).toBe(id)
    }
  })
})
