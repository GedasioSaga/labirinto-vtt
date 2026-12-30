/**
 * A ILHA, O CAIS E AS LUZES PELO CARTÃO (P58), só por botões e réguas: cada mudança é um Ctrl+Z e o cartão volta com ela; o que não se
 * escolheu não se mexe; e a cidade acesa continua sendo a mesma cidade.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cidadeErguida, comIlhas } from '../../regras/cidade/mar/mar.testkit'
import { ilhaDaTela, terrasDaTela } from '../../regras/cidade/mar/ilhas/noMapa'
import { pontoNaTerra } from '../../regras/cidade/mar/ilhas/terras'
import { ESCOLHAS_DA_CIDADE } from '../../regras/cidade/pronta/escolhas'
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
const chave = (nome: string): HTMLInputElement => {
  const achada = [...caixa.querySelectorAll('label')].find((l) => l.textContent === nome)?.querySelector('input') ?? null
  if (achada === null) throw new Error(`sem a chave ${nome}: ${caixa.textContent}`)
  return achada
}
const clicar = (nome: string): void => act(() => botao(nome).click())
/** Arrasta a régua até o valor e solta. */
function arrastar(id: string, valor: number): void {
  const regua = caixa.querySelector<HTMLInputElement>(`#${id}`)
  if (regua === null) throw new Error(`sem a régua ${id}: ${caixa.textContent}`)
  act(() => {
    regua.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(regua, String(valor))
    regua.dispatchEvent(new Event('input', { bubbles: true }))
    regua.dispatchEvent(new Event('pointerup', { bubbles: true }))
  })
}
/** Espera o mapa mudar, confere que foi um passo só, e o desfaz e refaz: tem de voltar ao mesmo mapa. */
async function umCtrlZ(mudar: () => void): Promise<void> {
  const [antes, passos] = [agora().map, agora().past.length]
  mudar()
  await act(async () => { await vi.waitFor(() => expect(agora().map).not.toBe(antes), { timeout: 90_000, interval: 5 }) })
  expect(agora().past.length).toBe(passos + 1)
  const depois = agora().map
  act(() => agora().undo())
  expect(agora().map).toBe(antes)
  act(() => agora().redo())
  expect(agora().map).toBe(depois)
}

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
  useObraDaCidade.setState({ escolhas: ESCOLHAS_DA_CIDADE, deOutroTipo: {}, semente: 11, obra: null, pergunta: null })
  act(() => {
    agora().loadMap(cidadeErguida(comIlhas({ quantas: 5, ligacao: 'pontes' }), 4))
    useMapStore.setState({ activeTool: 'bairro', past: [], future: [] })
    useFerramentaDoBairro.setState({ modo: 'mover', escolhido: null })
    raiz.render(<CartaoDoBairro />)
  })
})
afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
})

it('a ilha muda pelo cartão dela e as outras não; as luzes acendem, dizem quando não vão aparecer, e a cidade segue sendo a mesma; cada um, um Ctrl+Z', async () => {
  const terras = terrasDaTela(agora().map)
  const menor = [...(terras?.todas ?? [])].filter((t) => t.ehIlha).sort((a, b) => a.area - b.area)[0]
  if (terras === null) throw new Error('sem mar')
  const [x, y] = pontoNaTerra(terras, menor)
  const daqui = () => {
    const { escolhido } = useFerramentaDoBairro.getState()
    return escolhido?.tipo === 'ilha' ? ilhaDaTela(agora().map, [escolhido.x, escolhido.y]) : null
  }
  act(() => useFerramentaDoBairro.getState().escolher({ tipo: 'ilha', x, y }))
  await umCtrlZ(() => clicar('Meia-lua'))
  expect(daqui()?.medida.forma).toBe('lua')
  await umCtrlZ(() => clicar('Mata fechada'))
  expect([daqui()?.tem, daqui()?.casas]).toEqual(['mata', 0])

  act(() => useFerramentaDoBairro.getState().escolher(null))
  const casas = agora().map.cidade?.casas
  // A cidade de antes das luzes está apagada, e a cena de mapa novo é sempre de dia: o cartão diz e resolve.
  expect(chave('Luzes acesas à tarde e à noite').checked).toBe(false)
  await umCtrlZ(() => act(() => chave('Luzes acesas à tarde e à noite').click()))
  expect(agora().map.cidade?.luzes).toBe(0.7)
  await umCtrlZ(() => arrastar('lb-cidade-luzes', 0.4))
  expect(agora().map.cidade?.luzes).toBe(0.4)
  expect(agora().map.cidade?.casas).toBe(casas)
  await umCtrlZ(() => clicar('Fazer esta cena seguir o Período'))
  expect(agora().map.externa).toBe(true)
  expect(caixa.textContent).not.toContain('Fazer esta cena seguir')
  await umCtrlZ(() => act(() => chave('Luzes acesas à tarde e à noite').click()))
  expect(agora().map.cidade?.luzes).toBe(0)
}, TETO_DA_PROVA_MS)

