// @vitest-environment node
/**
 * Transformações, etapa M3b (docs/design/transformacoes/PLANO.md, pendência 7, D4): o campo `primeiroDano` da peça Invocação.
 * Opcional (ausente = o de antes), da mecânica 15, lido e gravado igual, e dito na frase do quadro MECÂNICA.
 */
import { describe, expect, it } from 'vitest'
import { precisaDaVersao15 } from './mecanica/modelo'
import { lerPecas, pecasParaGuardar, PECA_DE_PARTIDA, type PecaInvocacao } from './mecanica/pecas'
import { fraseDaPeca } from './mecanica/resumo'
import { mecanicaDoModeloNovo } from './mecanica/modelos'
import { SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'

const LOBO: PecaInvocacao = { ...PECA_DE_PARTIDA.invocacao, nome: 'Lobo', vida: 40, dano: 20, casas: 3, max: 3 }

describe('M3b: o 1º dano do invocado na peça', () => {
  it('o leitor aceita "primeiroDano" (fórmula ou número), pede a mecânica 15, e a frase diz o 1º golpe; ausente = o de antes', () => {
    const comPrimeiro: PecaInvocacao = { ...LOBO, primeiroDano: { formula: 'Percepção' } }
    const lidas = lerPecas(pecasParaGuardar([comPrimeiro]))
    const mecanica = mecanicaDoModeloNovo('aCacadaComeca', SISTEMA_DO_LABORATORIO)
    const frase = fraseDaPeca(comPrimeiro, { ...mecanica, pecas: [comPrimeiro] })
    expect([
      lidas.ok ? lidas.pecas[0] : lidas.motivo,
      lerPecas(pecasParaGuardar([{ ...LOBO, primeiroDano: 35 }])).ok,
      precisaDaVersao15({ pecas: [comPrimeiro] }),
      precisaDaVersao15({ pecas: [LOBO] }),
      frase.includes('20 de dano (o 1º golpe de cada um: Percepção)'),
      fraseDaPeca(LOBO, { ...mecanica, pecas: [LOBO] }).includes('1º golpe'),
    ]).toEqual([comPrimeiro, true, true, false, true, false])
  })
})
