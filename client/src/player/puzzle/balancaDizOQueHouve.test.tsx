/**
 * O QUE A TELA DO PUZZLE DIZ AO GRUPO (25/12/2026): a balança que recomeça avisa também quem não puxou a alavanca, o
 * quadro diz que o peso pode ir com a carga, e a mochila do lado não pede peça nos puzzles que não usam peça.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { balancaPadrao, comAPronta, comecoDaBalanca, pesar, porNoPrato, PRONTAS_DA_BALANCA } from '../../puzzles/balanca/balanca'
import { progressoInicial } from '../../puzzles/motor'
import { puzzleDoModelo } from '../../puzzles/padroes'
import { vistaDoPuzzle } from '../../puzzles/recorte'
import type { BalancaDoPuzzle, BalancaNoProgresso, Puzzle } from '../../puzzles/tipos'
import { TelaDoPuzzle } from './TelaDoPuzzle'

// No jsdom imagem nenhuma carrega, e o painel esperaria por elas.
vi.mock('../../puzzles/esperarImagens', () => ({ useImagensProntas: () => ({ pronto: true, demora: false }) }))

let raiz: Root
let caixa: HTMLDivElement
beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
})
afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
})

const comBalanca = (id: string, extra: Partial<BalancaDoPuzzle> = {}): { puzzle: Puzzle; balanca: BalancaDoPuzzle } => {
  const pronta = PRONTAS_DA_BALANCA.find((p) => p.id === id)
  if (pronta === undefined) throw new Error(`sem a pronta ${id}`)
  const balanca = { ...comAPronta(balancaPadrao(), pronta), ...extra }
  return { puzzle: { ...puzzleDoModelo('fonte'), encaixes: [], futuro: balanca }, balanca }
}

/** A tela da Bia, que só olhou. */
function telaDaBia(puzzle: Puzzle, balanca?: BalancaNoProgresso): HTMLElement {
  const progresso = { ...progressoInicial(puzzle), ...(balanca === undefined ? {} : { balanca }) }
  const vista = vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso, mochila: [] })
  act(() => raiz.render(<TelaDoPuzzle raiz={caixa} vista={vista} eu="Bia" acontecimentos={[]} onAgir={() => undefined} onSair={() => undefined} />))
  return caixa
}

describe('a tela do puzzle conta o que houve', () => {
  it('acabaram as pesagens: quem não puxou a alavanca lê por que o quadro zerou, e continua lendo com o prato mexido', () => {
    const { puzzle, balanca } = comBalanca('feira', { limite: 1 })
    const posto = porNoPrato(balanca, comecoDaBalanca(balanca), 0, 'direita')
    if (posto === null) throw new Error('o peso não foi')
    const pesou = pesar(balanca, posto, { personagemId: null, tokenId: 't-ana', nome: 'Ana' })
    if (typeof pesou === 'string') throw new Error(pesou)
    expect(pesou.acabaram).toBe(true)
    const mexido = porNoPrato(balanca, pesou.jogo, 1, 'direita')
    if (mexido === null) throw new Error('o outro peso não foi')
    for (const jogo of [pesou.jogo, mexido]) {
      const tela = telaDaBia(puzzle, jogo)
      expect(tela.querySelector('.qpz-ba__contas')?.textContent).toContain('Acabaram as pesagens. A conta recomeçou do zero.')
      expect(tela.querySelector('.tpz__estado')?.textContent).toBe('Acabaram as pesagens. A conta recomeçou: 1 pesagem.')
      expect(tela.querySelector('.qpz-ba__relato')?.textContent).not.toContain('iguais')
    }
  })

  it('só com pesos dos dois lados o quadro diz que o peso pode ir no prato da carga', () => {
    expect(telaDaBia(comBalanca('doisPratos').puzzle).querySelector('.qpz-ba__pedido')?.textContent).toContain('prato da carga')
    expect(telaDaBia(comBalanca('feira').puzzle).querySelector('.qpz-ba__pedido')?.textContent).not.toContain('prato da carga')
  })

  it('a mochila só pede uma peça quando o puzzle usa peça', () => {
    expect(telaDaBia(comBalanca('nove').puzzle).querySelector('.tpz-mochila')?.textContent).not.toContain('Escolha uma peça')
    expect(telaDaBia(puzzleDoModelo('cofre')).querySelector('.tpz-mochila')?.textContent).not.toContain('Escolha uma peça')
    expect(telaDaBia(puzzleDoModelo('altar')).querySelector('.tpz-mochila')?.textContent).toContain('Escolha uma peça')
  })
})
