/**
 * A TEIA GUARDADA NUMA TELA E REABERTA NOUTRA (R05): a vista era guardada em px
 * da tela grande, e na pequena os rostos caíam no canto, atrás da legenda.
 *
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { verbeteNovo } from '../../lib/preparo/enciclopedia'
import type { Teia as TeiaNoDisco } from '../../lib/preparo/tipos'
import { useLigacoes } from '../estado/ligacoes'
import { usePreludio } from '../estado/preludio'
import { Teia } from './Teia'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))

const LUGARES = { ana: { x: 0, y: 0 }, bia: { x: 1300, y: 0 }, caio: { x: 0, y: 700 }, davi: { x: 1300, y: 700 } }
vi.mock('../../lib/preparo/disco', async (original) => ({
  ...(await original<typeof import('../../lib/preparo/disco')>()),
  lerTeia: async () => ({ estado: 'ok', valor: { formato: 1, porEscopo: {}, posicoes: LUGARES } satisfies TeiaNoDisco, aviso: null }),
  gravarTeia: async () => undefined,
}))

const GUARDADA = 'lb-preparo:vista:teia:vista'
let raiz: Root | null = null
let tela = { width: 900, height: 600 }

beforeEach(() => {
  localStorage.clear()
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, tela.width, tela.height))
  usePreludio.setState({ campanhaId: null, verbetes: new Map(Object.keys(LUGARES).map((id) => [id, verbeteNovo('personagem', id, { campanhas: [] }, () => id)])) })
  useLigacoes.setState({ lista: [], bloqueio: null })
})
afterEach(() => {
  fechar()
  vi.restoreAllMocks()
})

function fechar(): void {
  act(() => raiz?.unmount())
  raiz = null
  document.body.replaceChildren()
}

async function abrir(noTamanho: typeof tela): Promise<void> {
  tela = noTamanho
  raiz = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => {
    raiz?.render(<Teia />)
    await new Promise((pronto) => setTimeout(pronto, 20))
  })
}

const naTela = (): number[] => document.querySelector<HTMLElement>('.tp-mundo')?.style.transform.match(/-?[\d.]+/g)?.map(Number) ?? []

/** Quem ficou com o meio do retrato fora da parede. */
function foraDaTela(): string[] {
  const [dx = 0, dy = 0, z = 1] = naTela()
  return Object.entries(LUGARES).flatMap(([id, { x, y }]) => (x * z + dx > 0 && x * z + dx < tela.width && y * z + dy > 0 && y * z + dy < tela.height ? [] : [id]))
}

it('guardada em 1600 x 900 e reaberta em 900 x 600, deixa todos à vista; a de antes, sem tamanho, enquadra tudo', async () => {
  await abrir({ width: 1600, height: 900 })
  expect(foraDaTela()).toEqual([])
  act(() => document.querySelector<HTMLButtonElement>('[aria-label="Aproximar"]')?.click())
  const [, , zDaGrande = 0] = naTela()
  await act(() => new Promise((pronto) => setTimeout(pronto, 450)))
  fechar()

  // O mesmo olhar, mais de longe na mesma medida em que a tela encolheu.
  await abrir({ width: 900, height: 600 })
  expect(foraDaTela()).toEqual([])
  expect(naTela()[2]).toBeCloseTo((zDaGrande * 900) / 1600)
  fechar()

  // Guardada antes de haver tamanho, olhando para longe de todos.
  localStorage.setItem(GUARDADA, JSON.stringify({ x: 5000, y: 5000, z: 1 }))
  await abrir({ width: 900, height: 600 })
  expect(foraDaTela()).toEqual([])
})
