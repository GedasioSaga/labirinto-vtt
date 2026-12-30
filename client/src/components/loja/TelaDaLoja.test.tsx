/** A TELA DO MESTRE pelos gestos dele: a loja antiga abre cheia sem mudar nada; o Acervo, o preço e a prateleira; o Ctrl+Z; salvar e reabrir. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { novoItemDoCatalogo, type ItemDoCatalogo } from '../../lib/acervoDeItens'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { createEmptyMap } from '../../lib/mapFactory'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { useMapStore } from '../../stores/mapStore'
import type { Pin } from '../../types/map'
import TelaDaLoja from './TelaDaLoja'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined), isTauri: () => false, convertFileSrc: (caminho: string) => caminho }))

const doAcervo = (id: string, nome: string, preco: number, pasta: string): ItemDoCatalogo => ({ ...novoItemDoCatalogo('Arma'), id, nome, preco, pasta })
/** Uma loja de antes da vitrine: preço em número, sem conta de estoque, e um preço que ficou em texto. */
const ANTIGA: Pin = {
  id: 'banca', x: 200, y: 200, kind: 'exclamacao', nome: 'Armazém', description: 'Cheira a corda nova.', image: null,
  loja: [{ id: 'm1', nome: 'Corda', preco: '20', estoque: 3 }, { id: 'm2', nome: 'Lampião', preco: '40' }, { id: 'm3', nome: 'Mapa velho', preco: 'a combinar', estoque: 1 }],
}

let container: HTMLDivElement
let root: Root
beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  // O jsdom não tem `CSS.escape`; os ids daqui não têm nada a escapar.
  vi.stubGlobal('CSS', { escape: (texto: string) => texto })
  useAcervoDeItensStore.setState({
    pastas: [{ id: 'armas', nome: 'Armas' }, { id: 'pocoes', nome: 'Poções' }],
    itens: [doAcervo('espada', 'Espada curta', 90, 'armas'), doAcervo('cura', 'Poção de cura', 25, 'pocoes'), doAcervo('forca', 'Poção de força', 60, 'pocoes')],
  })
  useMapStore.getState().loadMap(deserializeMap(serializeMap({ ...createEmptyMap('m', 'Vila', 1000, 1000, 50), pins: [ANTIGA] })))
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
})

/** O gesto, e o quadro seguinte: a vitrine acha a coisa e leva o cursor depois de se refazer. */
const fazer = (gesto: () => void): Promise<void> =>
  act(async () => {
    gesto()
    await new Promise((segue) => setTimeout(segue, 50))
  })
const achar = <T extends HTMLElement>(seletor: string, texto = ''): T => {
  const no = [...container.querySelectorAll<T>(seletor)].find((x) => x.textContent?.includes(texto) === true)
  if (no === undefined) throw new Error(`não achei ${seletor} com "${texto}"`)
  return no
}
const nomes = (): string[] => [...container.querySelectorAll<HTMLInputElement>('.plaqueta__nome')].map((campo) => campo.value)
const loja = () => useMapStore.getState().map.pins[0].loja ?? []
const gravado = (): string => serializeMap(useMapStore.getState().map)
const teclar = (tecla: KeyboardEventInit): Promise<void> => fazer(() => achar('.loja-do-mestre').dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...tecla })))

it('a loja antiga abre na vitrine sem mudar nada; o Acervo, o preço e a prateleira por gesto; o Ctrl+Z volta ao texto de antes; salvar e reabrir guarda tudo', async () => {
  const antes = gravado()
  await fazer(() => root.render(<TelaDaLoja pinId="banca" aoFechar={() => undefined} />))
  expect(nomes()).toEqual(['Corda', 'Lampião', 'Mapa velho'])
  expect(gravado(), 'só abrir não muda o arquivo').toBe(antes)

  // Uma coisa por clique, e a pasta inteira, que vira uma prateleira com o nome dela.
  await fazer(() => achar<HTMLButtonElement>('.pasta__nome', 'Armas').click())
  await fazer(() => achar<HTMLButtonElement>('.ladrilho__coisa', 'Espada curta').click())
  await fazer(() => achar<HTMLButtonElement>('[aria-label="Pôr todas de Poções"]').click())
  expect(loja().map((item) => [item.nome, item.preco, item.acervo?.itemId])).toEqual([
    ['Corda', '20', undefined], ['Lampião', '40', undefined], ['Mapa velho', 'a combinar', undefined], ['Espada curta', '', 'espada'], ['Poção de cura', '', 'cura'], ['Poção de força', '', 'forca'],
  ])
  const { prateleiras = [], regras } = useMapStore.getState().map.pins[0].vitrine ?? {}
  expect(prateleiras.map((s) => s.nome)).toEqual(['Vitrine', 'Poções'])
  expect(loja().map((item) => prateleiras.find((s) => s.id === item.prateleira)?.nome)).toEqual(['Vitrine', 'Vitrine', 'Vitrine', 'Vitrine', 'Poções', 'Poções'])
  expect(regras?.esperaVoce, 'a loja antiga segue esperando o mestre em cada compra').toEqual({ liga: true })

  // O preço muda na própria plaqueta, com Enter.
  await fazer(() => achar<HTMLElement>('.aba-loja__nome', 'Tudo').click())
  const preco = achar<HTMLInputElement>('[aria-label="Preço de Espada curta"]')
  expect(preco.value, 'sem preço próprio, mostra o do Acervo').toBe('90')
  await fazer(() => {
    preco.value = '75'
    preco.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  })
  expect(loja()[3].preco).toBe('75')

  // Salvar e reabrir guarda a loja inteira.
  const montada = useMapStore.getState().map.pins[0]
  expect(deserializeMap(gravado()).pins[0]).toEqual(montada)

  // Três gestos, três Ctrl+Z; o quarto não passa do que foi feito aqui.
  for (let i = 0; i < 3; i++) await teclar({ key: 'z', ctrlKey: true })
  expect(gravado(), 'de volta ao texto de antes').toBe(antes)
  await teclar({ key: 'z', ctrlKey: true })
  expect(gravado()).toBe(antes)
  for (let i = 0; i < 3; i++) await teclar({ key: 'z', ctrlKey: true, shiftKey: true })
  expect(useMapStore.getState().map.pins[0]).toEqual(montada)
})
