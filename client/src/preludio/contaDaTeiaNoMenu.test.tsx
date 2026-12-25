/**
 * A CONTA DA TEIA NO MENU é a mesma do alto da parede: com um personagem na
 * Lixeira, o menu dizia 8 ligações e a parede mostrava 2. Dados inventados.
 *
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { verbeteNovo } from '../lib/preparo/enciclopedia'
import { useLigacoes } from './estado/ligacoes'
import { usePreludio } from './estado/preludio'
import { Lado } from './Lado'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)

it('não conta o laço de quem está na Lixeira, nem o de outra campanha', () => {
  const de = (id: string, campanha: string, lixeira?: string) => [id, { ...verbeteNovo('personagem', `Inventado ${id}`, { campanhas: [campanha] }), id, ...(lixeira === undefined ? {} : { lixeira }) }] as const
  usePreludio.setState({ carga: { t: 'pronta' }, campanhaId: 'mar', verbetes: new Map([de('ana', 'mar'), de('bia', 'mar'), de('caio', 'mar', '2026-12-25T12:00:00.000Z'), de('duda', 'serra')]) })
  useLigacoes.setState({ lista: [['ana', 'bia'], ['ana', 'caio'], ['caio', 'bia'], ['duda', 'ana']].map(([a = '', b = '']) => ({ id: `${a}-${b}`, de: a, para: b, tipo: 'conhece', notas: '', segredo: false })) })
  const casa = document.body.appendChild(document.createElement('div'))
  const raiz = createRoot(casa)
  act(() => raiz.render(<Lado aoBuscar={() => undefined} />))
  const item = [...casa.querySelectorAll('.pr-nav__item')].find((botao) => botao.textContent?.startsWith('Teia'))
  expect(item?.querySelector('.pr-nav__conta')?.textContent).toBe('1')
  act(() => raiz.unmount())
})
