import { describe, expect, it } from 'vitest'
import { largurasNoCabecalho } from './avisosNoJogo'
import { lerCss, lerPlayerCss, regraBase, regraNaMidia } from './cssDoJogador.testkit'

/*
 * OS AVISOS COM UM JOGO DE MESA ABERTO (25/12/2026): na mesa do Uno, "1 pista nova… Ver" ficava atrás da janela, no pé da
 * tela. A prova na tela, com as caixas de verdade dos sete jogos em 1280 e 1920, é medida no navegador.
 */
const AVISO = '.pp-notice:not(.pp-notice--por-cima):not(.pp-notice--no-cartao):not(.pp-jogo-de-mesa-cartoes *)'
const DE_CARTAS = `body:has(.pp-jogo-de-mesa > .jm-janela--cartas) ${AVISO}`
const TABULEIRO = `body:has(.pp-jogo-de-mesa > .jm-janela:not(.jm-janela--cartas)) ${AVISO}`
const NO_PC = '(min-width: 1000px) and (min-height: 481px)'

describe('os avisos com um jogo de mesa aberto', () => {
  it('ficam na frente da janela e dos convites, e ao lado do tabuleiro sem passar por cima dele', async () => {
    const [player, jogo] = [await lerPlayerCss(), await lerCss('avisosNoJogo.css')]
    const z = Math.max(...['.pp-jogo-de-mesa', '.pp-jogo-de-mesa-cartoes'].map((um) => Number(regraBase(player, um).get('z-index'))))
    for (const seletor of [DE_CARTAS, TABULEIRO]) expect(Number(regraNaMidia(jogo, NO_PC, seletor).get('z-index'))).toBeGreaterThan(z)
    // Meia janela de tabuleiro e o vão de 12 px: se a janela mudar de largura, a conta muda junto.
    const meia = Number(/min\((\d+)px/.exec(regraBase(player, '.pp-jogo-de-mesa > .jm-janela').get('width') ?? '')?.[1]) / 2
    expect(regraNaMidia(jogo, NO_PC, TABULEIRO).get('max-width')).toBe(`calc(50% - ${meia + 12}px - var(--pp-coluna-de-pedra))`)
  })

  // Medido em 1280 x 720: entre o nome do jogo e o "Chat" do Uno sobram 509 px.
  it('no cabeçalho dos jogos de cartas dividem a faixa: um fica como é, dois cabem lado a lado, e o curto não encolhe', () => {
    expect(largurasNoCabecalho([255], 509)).toEqual([255])
    expect(largurasNoCabecalho([255, 246], 509)).toEqual([255, 246])
    expect(largurasNoCabecalho([380, 120, 380], 509)).toEqual([186, 120, 187])
  })
})
