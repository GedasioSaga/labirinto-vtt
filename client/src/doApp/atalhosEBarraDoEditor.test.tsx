/** Ctrl+S com o cursor num campo (26/12/2026): no chat, a campanha não salvava e abria o salvar do navegador. */
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { useAtalhosEBarraDoEditor } from './atalhosEBarraDoEditor'

it('Ctrl+S com o cursor num campo salva uma vez, com o que estava escrito nele, sem o salvar do navegador; o Ctrl+O no campo segue com o campo', () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  const passos: string[] = []
  const semBarra = { current: null }
  /** O campo de nome, como os do painel: o rascunho só vai ao mapa quando o cursor sai. */
  function Editor() {
    const [rascunho, setRascunho] = useState('Cais')
    useAtalhosEBarraDoEditor({
      screen: 'editor', handleSave: async () => { passos.push('salvou') }, handleOpen: () => { passos.push('abriu') }, procurarNoMapa: () => undefined,
      editorTopRef: semBarra, editorBaseRef: semBarra, editorRootRef: semBarra,
    })
    return <input value={rascunho} onChange={(e) => setRascunho(e.target.value)} onBlur={() => passos.push(`gravou ${rascunho}`)} />
  }
  const caixa = document.body.appendChild(document.createElement('div'))
  const raiz = createRoot(caixa)
  act(() => raiz.render(<Editor />))
  const campo = caixa.querySelector('input')
  if (campo === null) throw new Error('sem o campo')
  campo.focus()
  const tecla = (key: string): boolean => {
    const evento = new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true })
    act(() => void campo.dispatchEvent(evento))
    return evento.defaultPrevented
  }
  expect(tecla('s')).toBe(true)
  expect(passos).toEqual(['gravou Cais', 'salvou'])
  expect(document.activeElement, 'o cursor fica no campo').toBe(campo)
  expect(tecla('o')).toBe(false)
  expect(passos).toHaveLength(2)
  act(() => raiz.unmount())
  caixa.remove()
})
