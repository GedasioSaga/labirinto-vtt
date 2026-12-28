/**
 * TELEVISÃO (lote M9 da Cidade viva, 28/12/2026): a tela fina no pé baixo, deitada um pouco para trás para se ver de cima o que
 * passa nela: um jornal feito só de blocos. Sem canal, sem letra e sem rosto. Fica em cima do rack ou da estante.
 *
 * As outras versões (sem sinal, desligada, de tubo) moram em `versoes/televisaoVersoes.ts`.
 */
import { jornal, MOLDURA, noAparelho, PLASTICO_ESCURO, porLed, porTela, VERDE_LED, VERMELHO_LED, type Conteudo } from './apoioDosAparelhos'
import { bloco } from './apoioDosBlocos'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixa } from './formas'
import type { Cena } from './motor'

/** 1,3 x 0,6 casa. */
export function telaPlana(c: ContextoDoMovel, cena: Cena, mostra: Conteudo, acesa: boolean): void {
  noAparelho(c, cena, [36.4, 16.8], (k) => caixa(-15 * k, 3 * k, 15 * k, 14 * k, 2 * k), 14, (f, k) => {
    bloco(f, caixa(-15 * k, 4 * k, 15 * k, 14 * k, 2 * k), 0.4 * k, 2.4 * k, PLASTICO_ESCURO, k, 8400)
    bloco(f, caixa(-3.4 * k, 6 * k, 3.4 * k, 9 * k, 0.8 * k), 2.4 * k, 8 * k, PLASTICO_ESCURO, k, 8402)
    porTela(f, { x0: -35.4, x1: 35.4, y: 11, z0: 5, z1: 46, recuo: 24, espessura: 3, moldura: 1.7, queixo: 3, corpo: MOLDURA, mostra, semente: 8404 }, k)
    porLed(f, 31, 11.4, 6.6, 0.8, acesa ? VERDE_LED : VERMELHO_LED, true, k, 8406)
  })
}

export const montarTelevisao: MontarMovel = (c, cena) => telaPlana(c, cena, jornal, true)
