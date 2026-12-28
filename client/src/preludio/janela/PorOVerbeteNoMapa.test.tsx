/** S3 (24/12/2026): pôr no mapa um verbete que os jogadores não conhecem pergunta antes, com três saídas. Dados inventados. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { verbeteNovo } from '../../lib/preparo/enciclopedia'
import { alvoDoVerbete, comRevelacoes, reveladoVazio } from '../../lib/preparo/revelado'
import type { Forma, Verbete } from '../../lib/preparo/tipos'

vi.mock('../midia', () => ({ prepararMidia: vi.fn(async () => null), urlDaMidia: () => null }))
vi.mock('./mesaNaJanela', async (original) => ({ ...(await original<object>()), porVerbeteNoMapa: vi.fn(async () => undefined) }))
const { porVerbeteNoMapa } = await import('./mesaNaJanela')
const { usePreludio } = await import('../estado/preludio')
const { PorOVerbeteNoMapa } = await import('./PorOVerbeteNoMapa')

const FORMA: Forma = { id: 'f', nome: '', resumo: '', imagens: [], secoes: [] }
const ESPADA: Verbete = { ...verbeteNovo('item', 'vb', { campanhas: ['camp'], ordem: 1 }), id: 'vb', titulo: 'Espada do Farol', formas: [FORMA], formaAtivaId: 'f' }
const revelar = vi.fn(async () => undefined)
let raiz: Root
let caixa: HTMLElement

const botao = (texto: string) => [...caixa.querySelectorAll('button')].find((um) => um.textContent === texto)
const clicar = (texto: string) => act(async () => botao(texto)?.click())

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.clearAllMocks()
  usePreludio.setState({
    campanhaId: 'camp',
    campanhas: [{ id: 'camp', nome: 'Campanha', cor: null }] as never, // só o id importa aqui
    verbetes: new Map([[ESPADA.id, ESPADA]]),
    revelados: new Map([['camp', { revelado: reveladoVazio(), soLeitura: null }]]) as never, // idem
    revelar,
  })
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
  act(() => raiz.render(<PorOVerbeteNoMapa verbete={ESPADA} forma={FORMA} />))
})
afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
})

it('verbete oculto: pergunta antes de pôr; "Pôr sem nome" põe, "Revelar o nome e pôr" revela primeiro, "Cancelar" não faz nada', async () => {
  await clicar('Pôr no mapa')
  expect(porVerbeteNoMapa).not.toHaveBeenCalled()
  await clicar('Cancelar')
  expect([botao('Pôr sem nome'), vi.mocked(porVerbeteNoMapa).mock.calls.length]).toEqual([undefined, 0])
  await clicar('Pôr no mapa')
  await clicar('Pôr sem nome')
  expect([vi.mocked(porVerbeteNoMapa).mock.calls.length, revelar.mock.calls.length]).toEqual([1, 0])
  await clicar('Pôr no mapa')
  // A linha ligada ao botão diz o que vai, antes do clique.
  const linhaDoBotao = botao('Revelar o nome e pôr')?.getAttribute('aria-describedby') ?? ''
  expect(document.getElementById(linhaDoBotao)?.textContent).toContain('vai: nome. A descrição, a imagem e o que ele faz continuam com você.')
  await clicar('Revelar o nome e pôr')
  expect(revelar).toHaveBeenCalledWith('camp', [{ alvo: alvoDoVerbete('vb'), para: 'todos', so: 'nomeERetrato' }])
  expect(porVerbeteNoMapa).toHaveBeenCalledTimes(2)
  // Já revelado: põe direto.
  act(() => usePreludio.setState({ revelados: new Map([['camp', { revelado: comRevelacoes(reveladoVazio(), [{ alvo: alvoDoVerbete('vb'), para: 'todos' }], '2026-12-24T10:00:00.000Z'), soLeitura: null }]]) as never })) // idem
  await clicar('Pôr no mapa')
  expect(porVerbeteNoMapa).toHaveBeenCalledTimes(3)
})
