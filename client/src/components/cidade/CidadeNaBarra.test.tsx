/**
 * COMO SE CRIA UMA CIDADE (31/12/2026): o dono procurou duas vezes e se perdeu. O botão mora na barra, abre sempre no cartão da cidade inteira, e os
 * botões que a fazem vêm antes das escolhas em detalhe.
 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { ESCOLHAS_DA_CIDADE } from '../../regras/cidade/pronta/escolhas'
import { useObraDaCidade } from '../../stores/cidade/obra'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import { pegarACidade } from '../../stores/pegarACidade'
import { TOOL_CLUSTERS, TOOL_LABELS, TOOLBAR_SLOTS } from '../labels'
import { CartaoDoBairro } from './CartaoDoBairro'
import { procuraACidade } from './CidadeNaBusca'

it('o botão Cidade fica ao lado da Sala, abre no cartão da cidade mesmo depois da Muralha, e os impérios prontos vêm antes do detalhe', () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  const construir = TOOLBAR_SLOTS.find((grupo) => grupo.includes('cluster:sala')) ?? []
  expect([construir[construir.indexOf('cluster:sala') + 1], TOOL_LABELS.construtor, TOOL_CLUSTERS.sala.tools.includes('bairro')]).toEqual(['construtor', 'Cidade', false])
  expect(['bairro', 'cidade', 'Impér', 'costeira', 'casas'].map(procuraACidade)).toEqual([true, true, true, true, true])
  expect(['po', 'taverna'].map(procuraACidade)).toEqual([false, false])

  const caixa = document.body.appendChild(document.createElement('div'))
  const raiz = createRoot(caixa)
  const ondeEsta = (texto: string): number => (caixa.textContent ?? '').indexOf(texto)
  const clicar = (nome: string): void => act(() => [...caixa.querySelectorAll('button')].find((b) => b.textContent === nome)?.click())
  useObraDaCidade.setState({ escolhas: { ...ESCOLHAS_DA_CIDADE }, semente: 7, obra: null, pergunta: null })
  useFerramentaDoBairro.setState({ modo: 'muralha', escolhido: null, recado: '' })
  act(() => raiz.render(<CartaoDoBairro />))
  expect(ondeEsta('Tipo de cidade')).toBe(-1)
  clicar('Fazer uma cidade pronta')
  expect(ondeEsta('Tipo de cidade')).toBeGreaterThan(0)

  act(() => useFerramentaDoBairro.getState().setModo('muralha'))
  act(pegarACidade)
  expect(useMapStore.getState().activeTool).toBe('bairro')
  clicar('Império')
  const ordem = ['Tipo de cidade', 'Capital imperial', 'Outra cidade pronta', 'Encher com', 'Escolhas em detalhe', 'Formato da cidade'].map(ondeEsta)
  expect(ordem.every((onde, i) => onde > (ordem[i - 1] ?? -1))).toBe(true)
  act(() => raiz.unmount())
  caixa.remove()
})
