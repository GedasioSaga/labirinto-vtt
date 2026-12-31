/**
 * OS FORMATOS PELO CARTÃO (P66), só por botões: cada tipo oferece os que cabem nele, a pronta nasce num passo só, o bairro sem casas fica
 * vazio, o terreno não tira casa do lugar, a receita guarda tudo e a cidade de sempre continua sem guardar formato nenhum.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { BAIRRO } from '../../regras/cidade/modelos'
import { ESCOLHAS_DA_CIDADE } from '../../regras/cidade/pronta/escolhas'
import { lerReceita, receitaEmTexto } from '../../regras/cidade/receita'
import { useObraDaCidade } from '../../stores/cidade/obra'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import { CartaoDoBairro } from './CartaoDoBairro'

/** As contas correm na própria página, sem worker: num PC ocupado passam dos 5 s de sempre. */
const TETO_DA_PROVA_MS = 180_000
let caixa: HTMLDivElement
let raiz: Root

const agora = () => useMapStore.getState()
const botao = (nome: string): HTMLButtonElement => {
  const achado = [...caixa.querySelectorAll('button')].find((b) => b.textContent === nome || b.getAttribute('aria-label') === nome)
  if (achado === undefined) throw new Error(`sem o botão ${nome}: ${caixa.textContent}`)
  return achado
}
const clicar = (nome: string): void => act(() => botao(nome).click())
const chave = (nome: string): void => act(() => [...caixa.querySelectorAll('label')].find((l) => l.textContent === nome)?.querySelector('input')?.click())
/** Espera o mapa mudar, confere que foi um passo só, e o desfaz e refaz. */
async function umCtrlZ(mudar: () => void): Promise<void> {
  const [antes, passos] = [agora().map, agora().past.length]
  mudar()
  await act(async () => { await vi.waitFor(() => { expect(agora().map).not.toBe(antes); expect(useObraDaCidade.getState().obra).toBeNull() }, { timeout: 90_000, interval: 5 }) })
  expect(agora().past.length).toBe(passos + 1)
  const depois = agora().map
  act(() => agora().undo())
  expect(agora().map).toBe(antes)
  act(() => agora().redo())
  expect(agora().map).toBe(depois)
}
const cidade = () => {
  const { cidade: daqui } = agora().map
  if (daqui?.pronta?.manchas === undefined) throw new Error('sem cidade com formato')
  return { ...daqui, pronta: daqui.pronta, manchas: daqui.pronta.manchas }
}
/** Quantas casas há nos bairros do mapa que ficam no pedaço `k` do quadro. */
function casasNoPedaco(k: number): number {
  const { bairros, casas, manchas, pronta } = cidade()
  const longe = ([x, y]: readonly [number, number], m: number): number => Math.hypot(manchas[m][0] + pronta.origem[0] - x, manchas[m][1] + pronta.origem[1] - y)
  const doPedaco = new Set(bairros.filter((b) => {
    const meio = [0, 1].map((i) => b.contorno.reduce((s, p) => s + p[i], 0) / b.contorno.length)
    return manchas.every((_m, m) => longe([meio[0], meio[1]], k) <= longe([meio[0], meio[1]], m))
  }).map((b) => b.id))
  return casas.filter((c) => doPedaco.has(c[BAIRRO])).length
}
const formatos = (): readonly (string | null)[] => [...caixa.querySelectorAll('[aria-label="Formato da cidade"] button')].map((b) => b.getAttribute('aria-label'))

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
  useObraDaCidade.setState({ escolhas: { ...ESCOLHAS_DA_CIDADE }, semente: 7, obra: null, pergunta: null, deOutroTipo: {} })
  useFerramentaDoBairro.setState({ modo: 'mover', escolhido: null, recado: '' })
  act(() => {
    useMapStore.getState().loadMap(createEmptyMap('daqui', 'Daqui', 60, 40, 64))
    useMapStore.setState({ activeTool: 'bairro', past: [], future: [] })
    raiz.render(<CartaoDoBairro />)
  })
})
afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
})

it('cada tipo mostra os formatos que cabem nele, e o que não cabe diz por quê; de volta a um centro, nada fica guardado', () => {
  expect(formatos()).toEqual(['Um centro', 'Rio no meio', 'Na volta do rio', 'Círculos', 'Em degraus', 'Ilha-fortaleza', 'Península', 'Entre canais'])
  clicar('Entre canais')
  expect(useObraDaCidade.getState().escolhas.formato?.qual).toBe('separados')
  clicar('Império')
  expect([formatos().length, formatos().includes('Entre canais'), caixa.textContent?.includes('o palácio não acha chão'), useObraDaCidade.getState().escolhas.formato]).toEqual([6, false, true, undefined])
  clicar('Costeira')
  expect([formatos().length, caixa.textContent?.includes('quem dá a forma é a costa')]).toEqual([0, true])
  clicar('Murada')
  expect(useObraDaCidade.getState().escolhas.formato?.qual).toBe('separados')
  clicar('Um centro')
  expect('formato' in useObraDaCidade.getState().escolhas).toBe(false)
  expect(agora().map.cidade).toBeUndefined()
})

it('a pronta nasce num passo, o bairro sem casas fica vazio, o terreno não tira casa do lugar e a receita ergue a mesma', async () => {
  await umCtrlZ(() => clicar('Duas margens'))
  expect([cidade().pronta.escolhas.formato?.qual, cidade().manchas.length, cidade().mar === undefined, casasNoPedaco(1) > 0]).toEqual(['rio', 6, false, true])
  clicar('Bairro 2')
  await umCtrlZ(() => chave('Tem casas'))
  expect(casasNoPedaco(1)).toBe(0)
  const { casas } = cidade()
  await umCtrlZ(() => clicar('Neve'))
  expect([cidade().terreno?.qual, cidade().casas.length === casas.length && cidade().casas.every((c, i) => c === casas[i])]).toEqual(['neve', true])
  const { semente, botao: qual, escolhas } = cidade().pronta
  const lida = lerReceita(receitaEmTexto({ semente, botao: qual, escolhas }))
  expect('erro' in lida ? lida.erro : lida.escolhas.formato).toEqual(escolhas.formato)
}, TETO_DA_PROVA_MS)
