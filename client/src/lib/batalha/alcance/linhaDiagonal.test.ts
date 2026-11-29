// A Rosa Fúnebre em diagonal (pedido do dono, auditoria de 29/11/2026): a Linha reta com "Inclui diagonal" acende as 4
// diagonais na mira e o host aceita o alvo na diagonal; a linha de antes (sem a opção) continua só nos 4 lados.
import { describe, expect, it } from 'vitest'
import { formaDoAlcanceGuardada } from '../alcanceDoCartao'
import { casasDoAlcance } from './casas'
import type { FormaDoAlcance } from './forma'
import { foraDasCasas } from './quemEntra'

const GRADE = { segmentos: [], colunas: 12, linhas: 12, grade: 50 }
const VINCENT = { col: 5, row: 5, tamanho: 1 }
const COM_DIAGONAL: FormaDoAlcance = { tipo: 'linha', ate: 3, diagonal: true }
const SEM_DIAGONAL: FormaDoAlcance = { tipo: 'linha', ate: 3 }

describe('linha reta com "Inclui diagonal"', () => {
  it('acende a diagonal, o host aceita o alvo nela, e a linha de antes segue nos 4 lados', () => {
    expect(casasDoAlcance({ ...GRADE, forma: COM_DIAGONAL, quemUsa: VINCENT, direcao: 'nordeste' })).toEqual([
      { col: 8, row: 2 },
      { col: 7, row: 3 },
      { col: 6, row: 4 },
    ])
    // Sem a opção, a diagonal que chegar vira o lado reto (nordeste = norte): nunca acende fora da forma.
    expect(casasDoAlcance({ ...GRADE, forma: SEM_DIAGONAL, quemUsa: VINCENT, direcao: 'nordeste' })).toEqual([
      { col: 5, row: 2 },
      { col: 5, row: 3 },
      { col: 5, row: 4 },
    ])
    // O Hector a 2 casas na diagonal de baixo e à esquerda: dentro com a opção, fora sem ela.
    const tiro = { quemUsa: VINCENT, quemUsaTokenId: 'vincent', mapa: GRADE, centro: null, alvos: [{ tokenId: 'hector', ficha: { col: 3, row: 7, tamanho: 1 } }] }
    expect(foraDasCasas({ ...tiro, forma: COM_DIAGONAL, direcao: 'sudoeste' })).toBeNull()
    expect(foraDasCasas({ ...tiro, forma: COM_DIAGONAL, direcao: null })).toBeNull()
    expect(foraDasCasas({ ...tiro, forma: SEM_DIAGONAL, direcao: null })).toBe('hector')
    // O disco: só `true` vale; ausente = a linha de antes; outro valor = torto.
    expect(formaDoAlcanceGuardada({ tipo: 'linha', ate: 4, diagonal: true })).toEqual({ tipo: 'linha', ate: 4, diagonal: true })
    expect(formaDoAlcanceGuardada({ tipo: 'linha', ate: 4 })).toEqual({ tipo: 'linha', ate: 4 })
    expect(formaDoAlcanceGuardada({ tipo: 'linha', ate: 4, diagonal: false })).toBeNull()
  })
})
