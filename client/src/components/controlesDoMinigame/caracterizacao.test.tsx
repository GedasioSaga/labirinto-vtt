import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ORDEM_DOS_JOGOS, padraoDoJogo } from '../../minigames/registro'
import type { MinigameDoPino } from '../../minigames/tipos'
import { MinigameControls, type MinigameControlsProps } from '../MinigameControls'

/**
 * CARACTERIZAÇÃO da Fase 3 (corte do `MinigameControls.tsx`): o HTML do painel
 * de cada jogo, inteiro e na ficha, gravado no código de antes do corte. Mover
 * os painéis para `controlesDoMinigame/` não pode mudar um caractere.
 */

// Com a chave do cassino ligada: o retrato é de todos os jogos, e não muda quando a chave muda.
vi.mock('../../regras/cassino/chave', () => ({ CASSINO_COM_JOGO: true }))

const PORTA = { value: null, options: [{ id: 'w1', label: 'Porta da cripta' }], onChange: vi.fn() }

/** O id de `useId` muda com a ordem dos testes; o resto do HTML é o que importa. */
function semIds(html: string): string {
  return html.replace(/(:|«|_)r[0-9a-z]+(:|»|_)/g, 'ID')
}

describe('MinigameControls: o HTML de cada painel', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  function render(minigame: MinigameDoPino, naFicha: boolean): string {
    const props: MinigameControlsProps = { pinId: 'pin-jogo', minigame, onChange: vi.fn(), porta: PORTA, aoVivo: null, naFicha }
    act(() => root.render(<MinigameControls {...props} />))
    return semIds(container.innerHTML)
  }

  for (const jogo of ORDEM_DOS_JOGOS) {
    it(`${jogo}: o painel inteiro`, () => {
      expect(render(padraoDoJogo(jogo), false)).toMatchSnapshot()
    })
    it(`${jogo}: na ficha`, () => {
      expect(render(padraoDoJogo(jogo), true)).toMatchSnapshot()
    })
  }
})
