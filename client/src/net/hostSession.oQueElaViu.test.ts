/**
 * O QUE A JOGADORA VIU (30/12/2026): cada tipo de peça da cena em cada situação, todas juntas. A tela dela depende só do que ela viu:
 * duas mesas iguais nisso mandam as mesmas mensagens, e o que ela viu continua como ela viu até ela voltar lá.
 */
import { describe, expect, it } from 'vitest'
import { NOMES_DOS_TIPOS } from './oQueElaViu.fixture'
import { errosDaMesa, errosDoTipo } from './oQueElaViu.situacoes'

/** Dezenas de mesas por teste: com a máquina cheia, os 5 s de fábrica não bastam. */
const SEM_PRESSA_MS = 120_000

describe('a tela da jogadora segue só o que ela viu', () => {
  it.each(NOMES_DOS_TIPOS)('%s', { timeout: SEM_PRESSA_MS }, (tipo) => {
    expect(errosDoTipo(tipo)).toEqual([])
  })

  it('quarenta mesas sorteadas: as mensagens não dizem nada do que ela não viu, e o que ela viu não some', { timeout: SEM_PRESSA_MS }, () => {
    expect(Array.from({ length: 40 }, (_, semente) => semente + 1).flatMap(errosDaMesa)).toEqual([])
  })
})
