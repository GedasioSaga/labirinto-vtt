/** O EDITOR DO PUZZLE DIZ A VERDADE (25/12/2026): a nota de "Se errar" em cada tipo, e o nome que acompanha a escolha. */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { balancaPadrao, comAPronta, PRONTAS_DA_BALANCA } from '../../puzzles/balanca/balanca'
import { puzzleDoModelo } from '../../puzzles/padroes'
import { CASTIGO_A_CADA_MIN, type Puzzle } from '../../puzzles/tipos'
import { comMecanica, comModelo, comVisual, type MecanicaDoEditor } from './edicao'
import { EditorDoPuzzleNaTela } from './EditorDoPuzzle'
import { useEditorDoPuzzleStore } from './editorDoPuzzleStore'
import { CampoDoCastigoACada } from './FichaDoEditor/comum'
import { SecaoCastigo } from './FichaDoEditor/SecaoDesfecho'

const nota = (puzzle: Puzzle): string => {
  const caixa = document.createElement('div')
  caixa.innerHTML = renderToStaticMarkup(<SecaoCastigo puzzle={puzzle} mudar={() => undefined} />)
  return [...caixa.querySelectorAll('.pze-nota')].at(-1)?.textContent ?? ''
}
const altar = puzzleDoModelo('altar')
const noTipo = (mecanica: MecanicaDoEditor): Puzzle => comMecanica(altar, mecanica)
const balanca = (id: string, limite?: number): Puzzle => {
  const pronta = PRONTAS_DA_BALANCA.find((p) => p.id === id)
  const jogo = comAPronta(balancaPadrao(), pronta ?? PRONTAS_DA_BALANCA[0])
  return { ...noTipo('balanca'), futuro: limite === undefined ? jogo : { ...jogo, limite } }
}

describe('o editor do puzzle diz a verdade', () => {
  it('a nota de "Se errar" fala do que castiga no tipo escolhido', () => {
    expect(nota(altar)).toContain('não castiga')
    expect(nota(noTipo('ordem'))).toBe('Vale a cada tentativa errada.')
    expect(nota(puzzleDoModelo('cofre'))).toBe('Vale a cada tentativa errada.')
    expect(nota(noTipo('mistura'))).toContain('mistura errada')
    expect(nota(noTipo('olhares'))).toContain('tecla errada')
    expect(nota(balanca('nove'))).toContain('peça errada apontada')
    expect(nota(balanca('feira'))).toContain('pesagens acabam')
    expect(nota(balanca('feira', 0))).toContain('não castiga')
    for (const puzzle of [noTipo('ordem'), noTipo('mistura'), noTipo('olhares'), balanca('nove'), puzzleDoModelo('cofre')]) expect(nota(puzzle)).not.toContain('No Encaixe')
  })

  it('Estátuas e Xadrez: com o castigo a cada N ligado, o "Se errar" que a ajuda promete "logo abaixo" está na tela; desligado, não', () => {
    const naTela = (puzzle: Puzzle): { promete: boolean; temSecao: boolean } => {
      const caixa = document.createElement('div')
      document.body.append(caixa)
      const raiz = createRoot(caixa)
      useEditorDoPuzzleStore.getState().abrir({ tipo: 'rascunho', puzzle })
      act(() => raiz.render(<EditorDoPuzzleNaTela />))
      const titulos = [...document.querySelectorAll('.pze h3, .pze h4, .pze summary, .pze legend')].map((el) => el.textContent?.trim())
      const lido = { promete: document.body.textContent?.includes('leva o castigo de "Se errar", logo abaixo') === true, temSecao: titulos.includes('Se errar') }
      act(() => raiz.unmount())
      caixa.remove()
      return lido
    }
    for (const mecanica of ['estatuas', 'xadrez'] as const) {
      const puzzle = noTipo(mecanica)
      const { futuro } = puzzle
      if (futuro?.tipo !== mecanica) throw new Error(`sem ${mecanica}`)
      expect(naTela(puzzle), `${mecanica} sem castigo`).toEqual({ promete: false, temSecao: false })
      expect(naTela({ ...puzzle, futuro: { ...futuro, castigoACada: 3 } }), `${mecanica} com castigo`).toEqual({ promete: true, temSecao: true })
    }
  })

  it('"Castigar a cada" diz o mínimo ali mesmo: o número menor que ele volta ao de antes', () => {
    const campo = renderToStaticMarkup(<CampoDoCastigoACada aCada={12} movimentos="giros" onChange={() => undefined} />)
    expect(campo).toContain(`Castigar a cada quantos giros (mínimo ${CASTIGO_A_CADA_MIN})`)
  })

  it('o nome que ninguém mexeu acompanha o tipo e o visual; o que o mestre escreveu fica', () => {
    const novo = puzzleDoModelo('fonte')
    const comTipo = comMecanica(novo, 'balanca')
    expect([comTipo.nomePublico, comTipo.nome]).toEqual(['Balança', 'Puzzle novo (Balança)'])
    const farol = comModelo(comTipo, 'farol', {})
    expect([farol.nomePublico, farol.nome]).toEqual(['Farol', 'Puzzle novo (Farol)'])
    expect(comMecanica(farol, 'ordem').nomePublico).toBe('Farol')
    expect(comMecanica(comMecanica(novo, 'camadas'), 'encaixe').nomePublico).toBe('Fonte')
    expect(comVisual(novo, { tipo: 'imagem', imagem: 'data:,' }).nomePublico).toBe('')

    const doMestre = comMecanica({ ...novo, nomePublico: 'A dívida do mercador' }, 'balanca')
    expect([doMestre.nomePublico, doMestre.nome]).toEqual(['A dívida do mercador', 'Puzzle novo (Balança)'])
    expect(comModelo({ ...comTipo, nome: 'Sala 3' }, 'farol', {}).nome).toBe('Sala 3')
    // Escolher o que já estava escolhido não é escolha: o guardado não muda.
    const guardado = { ...comTipo, nomePublico: 'Fonte' }
    expect(comMecanica(guardado, 'balanca')).toBe(guardado)
    expect(comVisual(guardado, { ...guardado.visual }).nomePublico).toBe('Fonte')
    expect(comModelo(guardado, 'farol', {}).nomePublico).toBe('Farol')
  })
})
