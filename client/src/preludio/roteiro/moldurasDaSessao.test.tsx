/**
 * AS MOLDURAS DO QUADRO NA ABA ROTEIRO, só com cliques: a do mapa aberto em primeiro e já aberta, os cartões com o
 * resumo e o Mostrar de sempre, e a lista que acompanha o quadro. O que a jogadora recebe sai do disco (de mentira): só o
 * que o mestre mandou, nunca a moldura nem a nota. Dados inventados (repositório público).
 *
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { verbeteNovo } from '../../lib/preparo/enciclopedia'
import { montarPacoteDoJogador } from '../../lib/preparo/pacoteDoJogador'
import { reveladoVazio } from '../../lib/preparo/revelado'
import type { IndiceDoPreparo, LigaCena, Quadro, Revelado, Verbete } from '../../lib/preparo/tipos'
import { useAdventureStore } from '../../stores/adventureStore'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import { usePainelAoLado } from '../aoLado/estado'
import { guardarMapaDaMoldura } from '../estado/mapasDasMolduras'
import { usePreludio } from '../estado/preludio'
import { relerOQueMudou } from '../janela/relerOQueMudou'
import { useCatalogoDaMesa } from '../mesa/catalogo'
import { useQuadros } from '../quadro/estadoDosQuadros'
import { PaginaRoteiro } from './PaginaRoteiro'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)

const disco = vi.hoisted(() => ({ indice: null as IndiceDoPreparo | null, verbetes: new Map<string, Verbete>(), revelado: null as Revelado | null, quadros: new Map<string, Quadro>() }))

vi.mock('../midia', () => ({ prepararMidia: async () => null, urlDaMidia: () => null, useRaizDaMidia: () => null }))
vi.mock('../../lib/preparo/disco', async (importar) => ({
  ...(await importar<typeof import('../../lib/preparo/disco')>()),
  lerIndiceDoPreparo: async () => ({ estado: 'ok', valor: structuredClone(disco.indice), aviso: null }),
  gravarIndiceDoPreparo: async (indice: IndiceDoPreparo) => void (disco.indice = structuredClone(indice)),
  listarNoPreparo: async (onde: string) => [...(onde === 'verbetes' ? disco.verbetes : disco.quadros).keys()],
  lerVerbete: async (id: string) => ({ estado: 'ok', valor: disco.verbetes.get(id), aviso: null }),
  lerRevelado: async () => (disco.revelado === null ? { estado: 'novo' } : { estado: 'ok', valor: disco.revelado, aviso: null }),
  gravarRevelado: async (_campanhaId: string, revelado: Revelado) => void (disco.revelado = revelado),
  lerTempo: async () => ({ estado: 'novo' }),
}))
vi.mock('../../lib/preparo/quadros', async (importar) => {
  const real = await importar<typeof import('../../lib/preparo/quadros')>()
  const ler = (id: string) => ({ estado: 'ok' as const, valor: structuredClone(disco.quadros.get(id)) as Quadro, aviso: null }) // `as`: só se pede o que está no disco
  return { ...real, lerQuadro: async (id: string) => ler(id), listarQuadros: async () => [...disco.quadros.keys()].map((id) => real.quadroNaLista(id, ler(id))) }
})

const moldura = (id: string, nome: string, x: number) => ({ id: `shape:${id}`, typeName: 'shape', type: 'frame', parentId: 'page:p', x, y: 0, props: { name: nome, w: 400, h: 300 } })
const cartao = (verbeteId: string, parentId: string, y = 10) => ({ id: `shape:${verbeteId}`, typeName: 'shape', type: 'character-card', parentId, x: 10, y, props: { personagemId: verbeteId, w: 100, h: 80 } })
/** A foto do quadro da sessão, com o Beto na moldura pedida. */
function quadroCom(beto: string): Quadro {
  const registros = [
    { id: 'page:p', typeName: 'page', index: 'a1' },
    moldura('taverna', 'ISCA-TAVERNA', 0),
    moldura('cais', 'ISCA-CAIS', 500),
    moldura('ponte', 'ISCA-PONTE', 1000),
    cartao('ana', 'shape:cais'),
    cartao('beto', beto, 120),
    cartao('jogado-fora', 'shape:cais'),
    cartao('caio', 'page:p', 5000),
    { id: 'shape:nota', typeName: 'shape', type: 'note', parentId: 'shape:cais', x: 0, y: 0, props: { text: 'ISCA-NOTA' } },
  ]
  return { formato: 1, nome: 'ISCA-QUADRO', campanhaId: 'mar', sessaoId: 'sessao', tldraw: { store: Object.fromEntries(registros.map((um) => [um.id, um])) } }
}
/** O quadro da outra sessão, com uma moldura só. */
const QUADRO_DA_OUTRA: Quadro = { formato: 1, nome: 'ISCA-OUTRO', campanhaId: 'mar', sessaoId: 'outra', tldraw: { store: { 'page:p': { id: 'page:p', typeName: 'page', index: 'a1' }, 'shape:farol': moldura('farol', 'ISCA-FAROL', 0) } } }

let raiz: Root
let casa: HTMLElement
const abertos: LigaCena[] = []
const linhas = () => [...casa.querySelectorAll<HTMLButtonElement>('.pr-no-quadro__abrir')]
const linhasNaTela = () => linhas().map((um) => [um.textContent, um.getAttribute('aria-expanded')])
const corpo = (linha: number) => linhas()[linha]?.closest('li')?.querySelector('.pr-no-quadro__corpo') ?? null
const clicar = (nome: string, dentro: ParentNode | null) =>
  act(async () => {
    const alvo = [...(dentro ?? casa).querySelectorAll('button')].find((um) => um.textContent?.trim() === nome)
    if (alvo === undefined) throw new Error(`o botão ${nome} não está na tela`)
    alvo.click()
  })
const abrirLinha = (linha: number) => act(async () => linhas()[linha]?.click())
/** O que o marcador do Livro faz. */
const irParaAPagina = (pagina: 'roteiro' | 'ficha') => act(async () => useLivroDoMestreStore.getState().abrirPagina(pagina))
const elaRecebe = () => JSON.stringify(montarPacoteDoJogador({ campanhaId: 'mar', contaId: null, verbetes: [...disco.verbetes.values()], revelado: disco.revelado ?? reveladoVazio() }))

async function montar(roteiro: string): Promise<void> {
  const novo = (id: string, tipo: Verbete['tipo']): Verbete => {
    const verbete = { ...verbeteNovo(tipo, `Inventado ${id}`, { campanhas: ['mar'] }), id }
    return { ...verbete, formas: verbete.formas.map((forma) => ({ ...forma, resumo: `resumo de ${id}` })) }
  }
  const sessao = novo('sessao', 'sessao')
  const comRoteiro: Verbete = { ...sessao, formas: sessao.formas.map((forma) => ({ ...forma, secoes: [{ id: 's', titulo: '', segredo: false, texto: { type: 'doc', content: roteiro === '' ? [] : [{ type: 'paragraph', content: [{ type: 'text', text: roteiro }] }] } }] })) }
  const verbetes = [comRoteiro, novo('outra', 'sessao'), novo('ana', 'personagem'), novo('beto', 'personagem'), novo('caio', 'personagem'), { ...novo('jogado-fora', 'personagem'), lixeira: '2026-12-01T10:00:00.000Z' }]
  disco.verbetes = new Map(verbetes.map((um) => [um.id, um]))
  disco.quadros = new Map([['q', quadroCom('shape:taverna')], ['q2', QUADRO_DA_OUTRA]])
  disco.revelado = null
  const chave = useMapStore.getState().map.id
  disco.indice = {
    formato: 1,
    campanhas: [{ id: 'mar', nome: 'Mar inventado' }],
    sessoesDosMapas: [{ chave, sessaoId: 'sessao' }],
    mapasDasMolduras: [
      { chave, quadroId: 'q', molduraId: 'shape:cais', moldura: 'ISCA-CAIS', itens: [] },
      { chave: 'map_ponte', quadroId: 'q', molduraId: 'shape:ponte', moldura: 'ISCA-PONTE', itens: [] },
    ],
    extras: {},
  }
  await usePreludio.getState().carregar()
  await act(async () => raiz.render(<PaginaRoteiro aoAbrirNaMesa={async (alvo) => (abertos.push(alvo), { t: 'abriu' })} />))
}

beforeEach(async () => {
  window.localStorage.setItem('lb-preparo:onde-abre', 'lado')
  useQuadros.setState({ lista: { t: 'nao-lida' } })
  useLivroDoMestreStore.setState({ pagina: 'roteiro', recolhido: false })
  abertos.length = 0
  casa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(casa)
})
afterEach(() => {
  act(() => raiz.unmount())
  casa.remove()
  useAdventureStore.setState({ adventure: null, activeSceneId: null, dir: null })
})

it('sem texto, o quadro é o roteiro: Este mapa em primeiro e aberta, o Mostrar manda só o nome, e a lista acompanha o cartão que mudou de moldura', async () => {
  await montar('')
  await vi.waitFor(() => expect(linhas()).toHaveLength(4))
  expect(linhasNaTela()).toEqual([
    ['Este mapaISCA-CAIS1 cartão', 'true'],
    ['ISCA-TAVERNA1 cartão', 'false'],
    ['ISCA-PONTEsem cartões', 'false'],
    ['Fora das molduras1 cartão', 'false'],
  ])
  expect(corpo(0)?.textContent).toMatch(/Inventado ana.*resumo de ana.*Mostrar nome e retrato/)
  expect(casa.textContent).not.toContain('jogado-fora')
  expect([...casa.querySelectorAll('h3')].map((um) => um.textContent)).not.toContain('Roteiro')

  // O Mostrar é o de sempre, e só ele sai: nem o resumo que está na tela, nem a moldura, a nota ou o nome do quadro.
  await clicar('Mostrar nome e retrato', corpo(0))
  await vi.waitFor(() => expect(elaRecebe()).toContain('Inventado ana'))
  expect(elaRecebe()).not.toMatch(/resumo de|ISCA|beto|caio/)

  // "Ver no quadro" pede aquela moldura; "Ir ao mapa" só existe na que tem outro mapa, e abre ele.
  expect(corpo(0)?.textContent).not.toContain('Ir ao mapa')
  await clicar('Ver no quadro', corpo(0))
  expect(usePainelAoLado.getState().pedido?.foco).toEqual({ quadroId: 'q', formaId: 'shape:cais' })
  await abrirLinha(2)
  act(() => useCatalogoDaMesa.setState({ mapas: { t: 'lido', valor: new Map([['map_ponte', { chave: 'map_ponte', nome: 'A ponte', caminho: '', cenas: null, abriu: true }]]) } }))
  await clicar('Ir ao mapa', corpo(2))
  expect(abertos).toEqual([{ chave: 'map_ponte', sceneId: '' }])
  // Os de fora não têm moldura: o botão leva ao primeiro cartão deles.
  await abrirLinha(3)
  await clicar('Ver no quadro', corpo(3))
  expect(usePainelAoLado.getState().pedido?.foco).toEqual({ quadroId: 'q', formaId: 'shape:caio' })

  // O mestre arrastou o Beto para a moldura do mapa: ao voltar à aba, a lista é a de agora.
  await irParaAPagina('ficha')
  disco.quadros.set('q', quadroCom('shape:cais'))
  await irParaAPagina('roteiro')
  await vi.waitFor(() => expect(linhasNaTela().slice(0, 2)).toEqual([['Este mapaISCA-CAIS2 cartões', 'true'], ['ISCA-TAVERNAsem cartões', 'false']]))
  expect(corpo(0)?.textContent).toMatch(/Inventado ana.*Inventado beto/)

  // Com a aba à vista e o Prelúdio na janela dele, o que ela grava aparece sem clique nenhum.
  disco.quadros.set('q', quadroCom('shape:taverna'))
  await act(() => relerOQueMudou({ o: 'quadro', id: 'q' }))
  expect(linhasNaTela().slice(0, 2)).toEqual([['Este mapaISCA-CAIS1 cartão', 'true'], ['ISCA-TAVERNA1 cartão', 'false']])
})

it('com texto escrito, ele continua em cima e as molduras vêm depois, fechadas', async () => {
  await montar('Eles chegam de noite.')
  await vi.waitFor(() => expect(linhas()).toHaveLength(4))
  const titulos = [...casa.querySelectorAll('h3')].map((um) => um.textContent)
  expect(titulos.slice(-2)).toEqual(['Roteiro', 'No quadro'])
  expect(casa.textContent).toContain('Eles chegam de noite.')
  expect(linhasNaTela().map(([, aberta]) => aberta)).toEqual(['false', 'false', 'false', 'false'])
  expect(linhas()[0]?.textContent).toMatch(/^Este mapa/)
})

it('molduras de sessões diferentes em cenas do mesmo mapa: cada cena abre na sessão da moldura dela, e a troca à mão fica só naquela cena', async () => {
  const chave = useMapStore.getState().map.id
  const cenas = [{ id: 'cena-cais', name: 'O cais', file: 'map.json' }, { id: 'cena-farol', name: 'O farol', file: 'cenas/farol/map.json' }]
  useAdventureStore.setState({ adventure: { version: 1, id: 'inventada', name: 'Inventada', startSceneId: 'cena-cais', scenes: cenas }, activeSceneId: 'cena-cais', dir: `C:/mapas/${chave}` })
  const irACena = (cena: string) => act(async () => useAdventureStore.setState({ activeSceneId: cena }))
  const lista = () => casa.querySelector('select')
  const escolher = (id: string) =>
    act(async () => {
      const aberta = lista()
      if (aberta === null) throw new Error('sem a lista de sessões')
      aberta.value = id
      aberta.dispatchEvent(new Event('change', { bubbles: true }))
    })
  // O mapa nasceu da moldura do cais (o elo dele vale no mapa inteiro); depois a outra sessão ligou o farol à cena nova.
  await montar('')
  expect(await act(() => guardarMapaDaMoldura({ chave, quadroId: 'q2', molduraId: 'shape:farol', moldura: 'ISCA-FAROL', itens: [], sceneId: 'cena-farol' }, 'outra', 'cena-cais'))).toBeNull()

  await vi.waitFor(() => expect([lista()?.value, linhas()[0]?.textContent]).toEqual(['sessao', 'Este mapaISCA-CAIS1 cartão']))
  await irACena('cena-farol')
  await vi.waitFor(() => expect([lista()?.value, linhas()[0]?.textContent]).toEqual(['outra', 'Este mapaISCA-FAROLsem cartões']))
  expect(casa.textContent).toContain('Guardada com esta cena.')

  await escolher('sessao')
  expect(lista()?.value).toBe('sessao')
  await irACena('cena-cais')
  expect(casa.textContent).toContain('Guardada com este mapa.')
  await escolher('outra')
  await irACena('cena-farol')
  expect(lista()?.value).toBe('sessao')
  await irACena('cena-cais')
  expect(lista()?.value).toBe('outra')
})
