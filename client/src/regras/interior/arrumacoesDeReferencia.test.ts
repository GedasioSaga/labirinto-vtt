import { describe, it } from 'vitest'
import { aceiteDaCela } from './arrumacaoCela.testkit'
import { aceiteDaDelegacia } from './arrumacaoDelegacia.testkit'
import { aceiteDoDeposito } from './arrumacaoDeposito.testkit'
import { aceiteDoEscritorio } from './arrumacaoEscritorio.testkit'
import { aceiteDoEstabulo } from './arrumacaoEstabulo.testkit'
import { aceiteDoPaiol } from './arrumacaoPaiol.testkit'
import { aceiteDoQuintal } from './arrumacaoQuintal.testkit'
import { aceiteDoTemplo } from './arrumacaoTemplo.testkit'

/*
 * OS OITO CÔMODOS QUE SAÍRAM DO SORTEIO PEÇA A PEÇA (22 a 24/12/2026, item 17): cada um pela referência dele
 * (`docs/design/referencias-casas/`) e pela régua do Mobiliar. O que cada aceite confere, com os limites conhecidos e
 * quanto dava antes, está no `arrumacao<Cômodo>.testkit.ts` dele.
 */
describe('as arrumações de referência', () => {
  it('cela, delegacia, depósito, escritório, estábulo, paiol, quintal e templo seguem a referência e passam na régua', { timeout: 300_000 }, () => {
    aceiteDaCela()
    aceiteDaDelegacia()
    aceiteDoDeposito()
    aceiteDoEscritorio()
    aceiteDoEstabulo()
    aceiteDoPaiol()
    aceiteDoQuintal()
    aceiteDoTemplo()
  })
})
