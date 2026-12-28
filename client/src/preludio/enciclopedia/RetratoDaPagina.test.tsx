/**
 * O RETRATO NA PÁGINA (28/12/2026): do arquivo e do colar até a forma, o que a troca muda na tela de quem já o via, e o Desfazer.
 * O disco é de mentira, e os dados são inventados (repositório público).
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { alternarPreparoNestePc } from '../../lib/preparo/chave'
import { verbeteNovo } from '../../lib/preparo/enciclopedia'
import { mudancasDoNomeERetrato } from '../../lib/preparo/mostrarOVerbete'
import { montarPreludioDaMesa } from '../../lib/preparo/preludioDaMesa'
import { comRevelacoes, reveladoVazio } from '../../lib/preparo/revelado'
import type { Forma, Revelado, Verbete } from '../../lib/preparo/tipos'
import { soONome } from '../../regras/reveladoNoPino'
import type { FioDoPreludio } from '../janela/fioDaJanela'
import { useMapaNaTela } from '../mesa/mapaNaTela'

const disco = vi.hoisted(() => new Map<string, Uint8Array>())
vi.mock('@tauri-apps/api/path', async (original) => ({ ...(await original<typeof import('@tauri-apps/api/path')>()), appDataDir: async () => 'C:/appdata', join: async (...partes: string[]) => partes.join('/') }))
vi.mock('../../lib/fsDaJanela', async (original) => ({
  ...(await original<typeof import('../../lib/fsDaJanela')>()),
  exists: async (caminho: string) => disco.has(caminho),
  mkdir: async () => undefined,
  writeFile: async (caminho: string, bytes: Uint8Array) => void disco.set(caminho, bytes),
  rename: async (de: string, para: string) => {
    disco.set(para, disco.get(de) ?? new Uint8Array())
    disco.delete(de)
  },
}))
vi.mock('../midia', () => ({ prepararMidia: vi.fn(async () => 'raiz'), useRaizDaMidia: () => 'raiz', urlDaMidia: (_raiz: string, midia: string | undefined) => midia ?? null }))

const { usePreludio } = await import('../estado/preludio')
const { RetratoDaPagina } = await import('./RetratoDaPagina')
const { definirFioDaMesa, porVerbeteNoMapa } = await import('../janela/mesaNaJanela')

const forma = (id: string): Forma => ({ id, nome: id, resumo: 'ISCA-RESUMO', secoes: [], imagens: [] })
const VIGIA: Verbete = { ...verbeteNovo('personagem', 'Vigia', { campanhas: ['camp'] }), id: 'vb', formas: [forma('Dia'), forma('Noite')], formaAtivaId: 'Dia' }

/** Um PNG de 200 x 200, só com o cabeçalho; `marca` faz dele outro arquivo. */
function png(marca: number): File {
  const bytes = new Uint8Array(32)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 200, 0, 0, 0, 200, marca])
  return arquivo(bytes, 'image/png')
}
/** O `File` do jsdom pode não ter `arrayBuffer`. */
function arquivo(bytes: Uint8Array<ArrayBuffer>, type: string): File {
  return Object.assign(new File([bytes], 'imagem', { type }), { arrayBuffer: async () => bytes.slice().buffer })
}

const naLoja = () => usePreludio.getState().verbetes.get('vb')?.formas.map((uma) => uma.retrato)
const revelar = (revelado: Revelado) => act(() => usePreludio.setState({ revelados: new Map([['camp', { revelado, soLeitura: null }]]) }))
const mesaDeAgora = () => {
  const { verbetes, revelados } = usePreludio.getState()
  return montarPreludioDaMesa({ campanhaId: 'camp', verbetes, revelados, imagemDe: (midia) => midia })
}
/** O cartão que cada jogadora lê; a imagem é o próprio endereço dela. */
const cartoesDe = (contaId: string) => mesaDeAgora().reveladosPara(contaId)
/** O que fica com o mestre do item deste verbete, na mochila da Ana: só o texto, ou a imagem também. */
const guardadoDaAna = () => mesaDeAgora().leitorDe('ana')(soONome('vb')).guarda

let desfazer: () => void = () => undefined
function Pagina() {
  const verbete = usePreludio((estado) => estado.verbetes.get('vb'))
  const primeira = verbete?.formas[0]
  return verbete === undefined || primeira === undefined ? null : <RetratoDaPagina verbete={verbete} forma={primeira} editavel aoTrocar={(troca) => (desfazer = troca.desfazer)} />
}

let onde: HTMLElement
let raiz: Root
const botao = (texto: string) => [...document.querySelectorAll('button')].find((um) => (um.getAttribute('aria-label') ?? um.textContent) === texto)
const clicar = (texto: string) => act(async () => botao(texto)?.click())
/** Preparar e gravar a imagem levam algumas voltas do relógio. */
const assentar = () => act(async () => new Promise((pronto) => setTimeout(pronto, 20)))
async function escolherArquivo(qual: File) {
  const campo = document.querySelector<HTMLInputElement>('input[type="file"]')
  if (campo === null) throw new Error('faltou o campo de arquivo')
  Object.defineProperty(campo, 'files', { configurable: true, value: [qual] })
  act(() => void campo.dispatchEvent(new Event('change', { bubbles: true })))
  await assentar()
}
async function colar(qual: File) {
  act(() => void document.body.dispatchEvent(Object.assign(new Event('paste', { bubbles: true, cancelable: true }), { clipboardData: { files: [qual], items: [] } })))
  await assentar()
}

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  window.localStorage.clear()
  alternarPreparoNestePc()
  vi.stubGlobal('createImageBitmap', async () => ({ width: 200, height: 200, close: () => undefined }))
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:inventado')
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined)
  usePreludio.setState({ carga: { t: 'pronta' }, verbetes: new Map([['vb', VIGIA]]), revelados: new Map([['camp', { revelado: reveladoVazio(), soLeitura: null }]]) })
  onde = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(onde)
  act(() => raiz.render(<Pagina />))
})
afterEach(() => {
  act(() => raiz.unmount())
  onde.remove()
  definirFioDaMesa(null)
  useMapaNaTela.setState({ editor: false })
  window.localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('põe por arquivo e troca colando, só na forma à vista; o que não abre diz por quê; o que já é visto só muda ao confirmar; o Desfazer devolve tudo', async () => {
  await clicar('Pôr um retrato')
  await escolherArquivo(arquivo(new Uint8Array([1, 2, 3, 4]), 'image/png'))
  expect(document.querySelector('[role="alert"]')?.textContent).toContain('não abriu como imagem')
  expect(naLoja()).toEqual([undefined, undefined])

  await escolherArquivo(png(1))
  const [primeiro] = naLoja() ?? []
  expect(primeiro).toMatch(/^midia\/[0-9a-f]{64}\.png$/)
  expect(disco.has(`C:/appdata/preparo/${primeiro}`)).toBe(true)
  expect(naLoja()).toEqual([primeiro, undefined])

  await clicar('Trocar o retrato')
  await colar(png(2))
  const [segundo] = naLoja() ?? []
  expect(segundo).toMatch(/^midia\/[0-9a-f]{64}\.png$/)
  expect(segundo).not.toBe(primeiro)
  expect(naLoja()).toEqual([segundo, undefined])

  // Mostrado só à Ana, só com o nome e o retrato: a troca avisa antes, e chega só a ela, sem mais nada.
  revelar(comRevelacoes(reveladoVazio(), mudancasDoNomeERetrato(VIGIA, {}, new Map(), ['ana']), '2026-12-28T10:00:00.000Z'))
  const [antes] = cartoesDe('ana')
  expect(antes?.imagem).toBe(segundo)
  await clicar('Trocar o retrato')
  await colar(png(3))
  const nota = () => document.querySelector('[role="note"]')?.textContent
  expect(nota()).toBe('Há jogadores que já veem este retrato. A imagem nova aparece no cartão deles, e no de mais ninguém.')
  // O item copia a imagem ao ir para o mapa: o aviso não promete que a cópia muda.
  const comTipo = (tipo: Verbete['tipo']) => act(() => usePreludio.setState(({ verbetes }) => ({ verbetes: new Map([...verbetes].map(([id, um]) => [id, { ...um, tipo }])) })))
  comTipo('item')
  expect(nota()).toMatch(/no cartão deles.* O item que já está no mapa ou na mochila não recebe a imagem nova\.$/)
  comTipo('personagem')
  expect(naLoja()).toEqual([segundo, undefined])
  await clicar('Usar e mostrar a eles')
  await assentar()
  const [terceiro] = naLoja() ?? []
  expect(terceiro).not.toBe(segundo)
  expect(cartoesDe('ana')).toEqual([{ ...antes, imagem: terceiro }])
  expect(cartoesDe('caio')).toEqual([])

  // Desfeita, a forma é a de antes da troca: a imagem do item que ela carrega não some da mochila.
  const nuncaTrocado: Verbete = { ...VIGIA, formas: [{ ...forma('Dia'), retrato: primeiro }, forma('Noite')] }
  act(() => usePreludio.setState({ verbetes: new Map([['vb', nuncaTrocado]]), salvarPendentes: async () => true }))
  expect(guardadoDaAna()).toBe('texto')
  const trocar = async () => {
    await clicar('Trocar o retrato')
    await colar(png(4))
    await clicar('Usar e mostrar a eles')
    await assentar()
    expect([naLoja()?.[0] === primeiro, guardadoDaAna()]).toEqual([false, 'textoEImagem'])
  }
  await trocar()
  act(() => desfazer())
  expect([usePreludio.getState().verbetes.get('vb')?.formas, guardadoDaAna()]).toEqual([nuncaTrocado.formas, 'texto'])

  // Posto no mapa no meio-tempo, ou com o mestre na outra janela, o item pode ter copiado a imagem que saiu: ela fica com o mestre.
  useMapaNaTela.setState({ editor: true })
  definirFioDaMesa({ porVerbete: () => 1 } as unknown as FioDoPreludio) // só o que o "Pôr no mapa" usa
  for (const noMeioTempo of [() => porVerbeteNoMapa({ verbeteId: 'vb', formaId: 'Dia' }, 'item', null), () => void window.dispatchEvent(new Event('blur'))]) {
    act(() => usePreludio.setState({ verbetes: new Map([['vb', nuncaTrocado]]) }))
    await trocar()
    await act(async () => noMeioTempo())
    act(() => desfazer())
    expect([naLoja()?.[0], guardadoDaAna()]).toEqual([primeiro, 'textoEImagem'])
  }
})
