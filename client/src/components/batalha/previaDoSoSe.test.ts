// @vitest-environment node
/**
 * L4 do laboratório (SOS 3, docs/design/laboratorio-de-mecanicas/PLANO.md §6, "Ficou da L4-SOS" item 3): a prévia da
 * mira por alvo. O x2 da Execução ("só se o alvo estiver abaixo de 30%") aparece só no alvo que cumpre, e o "+N" sem
 * "só se" entra na conta, somado à base antes de multiplicar (como no host).
 */
import { describe, expect, it } from 'vitest'
import type { MultiplicadorExtra } from '../../lib/batalha/mecanica/modelo'
import type { SoSe } from '../../lib/batalha/requisitos/soSe'
import { contaDoGolpe, extrasNoAlvo } from './dadosDoMenu'

const EXECUCAO: MultiplicadorExtra = { nome: 'Execução', vezes: 2, soSe: [{ id: 's1', tipo: 'alvoVida', porcento: 30, lado: 'abaixo' }] }
const PESO = { nome: 'Peso', vezes: 1, soma: 20 }

describe('a prévia da mira com o "Só se" (L4, SOS 3)', () => {
  it('o x2 só no alvo que cumpre, e o "+N" na conta de todos', () => {
    const golpe = { multiplicadores: [PESO], multiplicadoresSoSe: [EXECUCAO] }
    // O alvo "ferido" cumpre; o "cheio" não.
    const cumpre = (_soSe: SoSe, tokenId: string): boolean => tokenId === 'ferido'
    const conta = (tokenId: string) => contaDoGolpe(100, 0, false, extrasNoAlvo(golpe, tokenId, cumpre))
    expect([conta('ferido'), conta('cheio')]).toEqual([
      { valor: 240, conta: '(100 + 20 Peso) × 2 Execução = 240' },
      { valor: 120, conta: '(100 + 20 Peso) = 120' },
    ])
  })
})
