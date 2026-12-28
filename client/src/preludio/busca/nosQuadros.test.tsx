/**
 * O CTRL+K ACHA O QUE ESTÁ ESCRITO NOS QUADROS, só com teclas e cliques: a nota da sessão 1 aparece com a sessão 3 na
 * tela, e o Enter leva a câmera até ela; no quadro que já está na tela, vale o que ele tem agora. E a página do verbete
 * diz em que quadros o cartão dele está. Dados inventados (repositório público).
 *
 * @vitest-environment jsdom
 */
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { verbeteNovo } from '../../lib/preparo/enciclopedia'
import { lerFoto } from '../../lib/preparo/leituraDoQuadro'
import type { Quadro, Verbete } from '../../lib/preparo/tipos'
import { PaginaDoVerbete } from '../enciclopedia/PaginaDoVerbete'
import { usePreludio } from '../estado/preludio'
import { resumir, useQuadros } from '../quadro/estadoDosQuadros'
import { definirQuadroAberto } from '../quadro/quadroAtivo'
import { BuscaGeral } from './BuscaGeral'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
vi.mock('../midia', () => ({ prepararMidia: async () => null, urlDaMidia: () => null, useRaizDaMidia: () => null }))
vi.mock('../editor/sobDemanda', () => ({ precarregarEditor: () => undefined, TextoDoPreludio: () => null, BarraDoTexto: () => null }))

type Forma = Record<string, unknown> & { id: string }
const forma = (id: string, type: string, parentId: string, props: Record<string, unknown>): Forma => ({ id: `shape:${id}`, typeName: 'shape', type, parentId, x: 0, y: 0, props })
const rico = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
const foto = (...formas: Forma[]) => ({ store: Object.fromEntries([{ id: 'page:1', typeName: 'page', index: 'a1' }, { id: 'page:2', typeName: 'page', index: 'a2' }, ...formas].map((um) => [um.id, um])) })
const quadro = (nome: string, tldraw: unknown, resto: Partial<Quadro> = {}): Quadro => ({ formato: 1, nome, tldraw, ...resto })

const ROTAS = foto(
  forma('nota', 'note', 'page:1', { richText: rico('O taverneiro Bento sabe da chave') }),
  forma('na-dois', 'text', 'page:2', { richText: rico('Bento, de novo') }),
  forma('porao', 'frame', 'page:1', { name: 'O porão', w: 400, h: 300 }),
  forma('mia-1', 'character-card', 'shape:porao', { personagemId: 'mia', w: 10, h: 10 }),
)
const QUADROS: Readonly<Record<string, Quadro>> = {
  rotas: quadro('Rotas', ROTAS, { sessaoId: 'sessao-1' }),
  // O do Grimório guarda o texto em `text`, e o cartão com o id que o verbete tinha lá.
  antigo: quadro('Do Grimório', foto(forma('velha', 'note', 'page:1', { text: 'A casa do Bento' }), forma('mia-2', 'character-card', 'page:1', { personagemId: 'mia-no-grimorio', w: 10, h: 10 })), { campanhaId: 'serra' }),
  fora: quadro('Bento jogado fora', foto(forma('some', 'note', 'page:1', { richText: rico('Bento') }), forma('mia-3', 'character-card', 'page:1', { personagemId: 'mia', w: 10, h: 10 })), { lixeira: '2026-12-01T10:00:00.000Z' }),
}

let raiz: Root
const naTela = (que: ReactNode) => act(async () => raiz.render(que))
const opcoes = () => [...document.querySelectorAll('.pr-busca__casca')].map((um) => um.textContent)
const fechou = vi.fn()
const procurar = (texto: string) =>
  act(async () => {
    const campo = document.querySelector<HTMLInputElement>('.pr-busca__campo')
    // O React só vê a mudança pelo setter do próprio campo.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(campo, texto)
    campo?.dispatchEvent(new Event('input', { bubbles: true }))
  })
const teclar = (key: string) => act(async () => void document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })))

beforeEach(() => {
  const novo = (id: string, tipo: Verbete['tipo'], titulo: string): Verbete => ({ ...verbeteNovo(tipo, titulo, { campanhas: [] }), id })
  const verbetes = [novo('sessao-1', 'sessao', 'Sessão 1'), novo('sessao-3', 'sessao', 'Sessão 3'), { ...novo('mia', 'personagem', 'Mia'), origem: { grimorio: { id: 'mia-no-grimorio', caminho: 'mia.json' } } }]
  usePreludio.setState({ carga: { t: 'pronta' }, verbetes: new Map(verbetes.map((um) => [um.id, um])), lugar: { secao: 'sessoes', sessaoId: 'sessao-3' } })
  useQuadros.setState({ lista: { t: 'pronta', quadros: Object.entries(QUADROS).map(([id, um]) => resumir(id, um, null)) } })
  fechou.mockClear()
  raiz = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(() => {
  act(() => raiz.unmount())
  document.body.replaceChildren()
  definirQuadroAberto(null)
})

it('com a sessão 3 na tela, "bento" acha a nota da sessão 1, a segunda página e o quadro do Grimório, e Enter vai até a nota', async () => {
  await naTela(<BuscaGeral aoFechar={fechou} />)
  await procurar('bento')
  expect(opcoes()).toEqual([
    'Nos quadrosO taverneiro Bento sabe da chavenotaRotas (Sessão 1)',
    'Bento, de novotextoRotas (Sessão 1)',
    'A casa do BentonotaDo Grimório',
  ])
  await teclar('Enter')
  expect(fechou).toHaveBeenCalledOnce()
  expect(usePreludio.getState().lugar).toEqual({ secao: 'sessoes', sessaoId: 'sessao-1', aba: 'quadro', alvo: 'shape:nota' })

  await procurar('porao')
  expect(opcoes()).toEqual(['Nos quadrosO porãomolduraRotas (Sessão 1)'])
  await procurar('rotas')
  expect(opcoes()).toEqual(['Nos quadrosRotasquadroRotas (Sessão 1)'])
})

it('com o quadro na tela, vale o que está escrito nele agora, o nome também, e o Enter só leva a câmera', async () => {
  const [irAoCartao, verTudo] = [vi.fn(), vi.fn()]
  definirQuadroAberto({ id: 'rotas', nome: 'Rotas', editavel: true, cartoes: () => [], leitura: () => lerFoto(foto(forma('agora', 'note', 'page:1', { richText: rico('Bento acabou de fugir') }))), irAoCartao, verTudo, porNoQuadro: vi.fn() })
  await naTela(<BuscaGeral aoFechar={fechou} />)
  await procurar('bento')
  expect(opcoes()).toEqual(['Neste quadroBento acabou de fugirnota', 'Nos quadrosA casa do BentonotaDo Grimório'])
  await teclar('Enter')
  expect(irAoCartao).toHaveBeenCalledExactlyOnceWith('shape:agora')
  await procurar('rotas')
  expect(opcoes()).toEqual(['Neste quadroRotasquadro'])
  await teclar('Enter')
  expect(verTudo).toHaveBeenCalledOnce()
  expect(usePreludio.getState().lugar).toEqual({ secao: 'sessoes', sessaoId: 'sessao-3' })
})

it('a página do verbete lista os dois quadros que têm o cartão dele, e o clique leva ao lugar', async () => {
  await naTela(<PaginaDoVerbete id="mia" />)
  const itens = () => [...document.querySelectorAll<HTMLButtonElement>('.pr-nos-quadros__item')]
  expect(itens().map((um) => um.textContent)).toEqual(['Rotas (Sessão 1)na moldura O porão', 'Do Grimóriofora das molduras'])
  await act(async () => itens()[1]?.click())
  expect(usePreludio.getState().lugar).toEqual({ secao: 'quadros', quadroId: 'antigo', alvo: 'shape:mia-2' })
})
