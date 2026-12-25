/**
 * NADA MUDO NO TEXTO: a menção, a citação do quadro e o endereço da internet
 * agem ao clique, no Livro do mestre e no cartão do quadro. Dados inventados.
 *
 * @vitest-environment jsdom
 */
import { act, type ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import type { TextoRico } from '../../lib/preparo/tipos'
import { TextoDoRoteiro } from './TextoDoRoteiro'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)

const TEXTO: TextoRico = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'mencao', attrs: { verbeteId: 'v1', rotulo: 'Vila Inventada' } },
        { type: 'citacaoQuadro', attrs: { quadroId: 'q1', formaId: 'shape:cena', rotulo: 'Cena 3' } },
        { type: 'text', text: 'um mapa', marks: [{ type: 'link', attrs: { href: 'https://exemplo.test/mapa' } }] },
        // Nada que não seja da internet vira clique.
        { type: 'text', text: 'torto', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] },
      ],
    },
  ],
}

it('a menção abre o verbete, a citação abre o quadro no ponto citado e o endereço é copiado', async () => {
  const abriu: unknown[] = []
  const writeText = vi.fn((texto: string) => Promise.resolve(abriu.push(['copiou', texto])))
  vi.stubGlobal('navigator', { ...window.navigator, clipboard: { writeText } })
  const contexto: ComponentProps<typeof TextoDoRoteiro>['contexto'] = {
    raiz: null,
    tituloDe: () => 'Vila Inventada',
    aoAbrirLink: () => undefined,
    aoAbrirVerbete: (id) => abriu.push(['verbete', id]),
    aoAbrirQuadro: (alvo) => abriu.push(['quadro', alvo]),
  }
  const caixa = document.createElement('div')
  const raiz = createRoot(caixa)
  act(() => raiz.render(<TextoDoRoteiro texto={TEXTO} contexto={contexto} />))
  const agem = [...caixa.querySelectorAll<HTMLElement>('button, [role="button"]')]
  expect(agem.map((um) => um.textContent)).toEqual(['@Vila Inventada', 'Cena 3', 'um mapa'])
  for (const um of agem) await act(async () => um.click())
  expect(abriu).toEqual([
    ['verbete', 'v1'],
    ['quadro', { quadroId: 'q1', formaId: 'shape:cena' }],
    ['copiou', 'https://exemplo.test/mapa'],
  ])
  expect(caixa.querySelector('[role="status"]')?.textContent).toBe('endereço copiado')
  act(() => raiz.unmount())
})
