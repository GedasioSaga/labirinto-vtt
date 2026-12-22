/** O QUE SE LÊ DO MOVIMENTO (22/12/2026, item 30): o selo da altura, o resumo do menu e o que vai a cada jogador. Pura. */
import type { Token } from '../../types/map'
import type { MovimentoDaFicha } from '../../types/mapa/movimento'

/** Põe a altura na primeira linha dos selos da ficha. NEUTRO até a frente F1 encher: o MESMO texto. */
export function textoComAltura(selos: string, _ficha: Pick<Token, 'movimento'>): string {
  return selos
}

export function resumoDoMovimento(_ficha: Pick<Token, 'movimento'>): string {
  return 'No chão'
}

/**
 * O movimento da ficha como um jogador o recebe. A dona recebe tudo (a tela dela troca o jeito); os outros, só a altura,
 * que todos veem na ficha: o jeito e o que a dona pode ligar são dela e do mestre.
 */
export function movimentoParaOJogador(movimento: MovimentoDaFicha | undefined, daDona: boolean): MovimentoDaFicha | undefined {
  if (movimento === undefined) return undefined
  const { jeito, altura, doDono } = movimento
  if (!daDona) return altura === undefined ? undefined : { altura }
  return { ...(jeito === undefined ? {} : { jeito }), ...(altura === undefined ? {} : { altura }), ...(doDono === undefined ? {} : { doDono: [...doDono] }) }
}
