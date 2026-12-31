/**
 * O IMPÉRIO PELO CARTÃO (P57), só por botões: o tipo mostra os três prontos, cada um nasce num passo só, trocar o terreno não tira casa
 * nenhuma do lugar, e o cartão do monumento gira, leva com o que o mestre pôs dentro, troca, põe um novo e apaga. Cada um, um Ctrl+Z.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { cantosDoMonumento } from '../../regras/cidade/imperio/obstaculos'
import { ehPortaDeObra } from '../../regras/cidade/imperio/portasDasObras'
import { dentroDoContorno } from '../../regras/cidade/contas'
import { pontoDaIlha } from '../../regras/cidade/mar/ilhas/noMapa'
import { BAIRRO } from '../../regras/cidade/modelos'
import { ESCOLHAS_DA_CIDADE } from '../../regras/cidade/pronta/escolhas'
import { mudarTempestade } from '../../stores/cidade/aparencia'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { useObraDaCidade } from '../../stores/cidade/obra'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import type { Prop } from '../../types/map'
import type { MonumentoDoMapa } from '../../types/mapa/imperio'
import { CartaoDoBairro } from './CartaoDoBairro'

const G = 64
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
const temBotao = (nome: string): boolean => [...caixa.querySelectorAll('button')].some((b) => b.textContent === nome)
const clicar = (nome: string): void => act(() => botao(nome).click())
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
  if (daqui === undefined) throw new Error('sem cidade')
  return daqui
}
const monumento = (id: number): MonumentoDoMapa => {
  const m = cidade().monumentos?.find((o) => o.id === id)
  if (m === undefined) throw new Error(`sem o monumento ${id}`)
  return m
}

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
  useObraDaCidade.setState({ escolhas: { ...ESCOLHAS_DA_CIDADE }, semente: 7, obra: null, pergunta: null })
  useFerramentaDoBairro.setState({ modo: 'mover', escolhido: null, recado: '' })
  act(() => {
    useMapStore.getState().loadMap(createEmptyMap('daqui', 'Daqui', 60, 40, G))
    useMapStore.setState({ activeTool: 'bairro', past: [], future: [] })
    raiz.render(<CartaoDoBairro />)
  })
})
afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
})

it('o tipo mostra os três prontos, o da areia de ferro nasce com a tempestade, e o terreno e os monumentos mudam num Ctrl+Z cada', async () => {
  expect(temBotao('Monumento')).toBe(false)
  clicar('Império')
  expect(['Capital imperial', 'Império no deserto', 'Império na areia de ferro'].map(temBotao)).toEqual([true, true, true])
  expect(['Branca e azul', 'Moinhos'].some((t) => caixa.textContent?.includes(t))).toBe(false)
  await umCtrlZ(() => clicar('Império na areia de ferro'))
  const [casas, tipos] = [cidade().casas, cidade().monumentos?.map((m) => m.tipo)]
  expect([cidade().imperio?.estilo, cidade().terreno?.qual, agora().map.ambiente?.tempestadeDeFerro?.ligada, tipos?.[0]]).toEqual(['deserto', 'ferro', true, 'palacio'])

  // O canal não é mar: nem ilha, nem Cais, nem Água. E no cartão só está o que a capital lê.
  const [palacio] = cidade().monumentos ?? []
  expect([pontoDaIlha(agora().map, [palacio.x, palacio.y]), temBotao('Cais'), temBotao('Água'), temBotao('Monumento')]).toEqual([null, false, false, true])
  act(() => [...caixa.querySelectorAll('button')].find((b) => b.textContent?.startsWith('Escolhas da cidade'))?.click())
  expect(['Campo em volta', 'Praça no centro', 'Distância entre as casas'].map((t) => caixa.textContent?.includes(t))).toEqual([true, false, false])

  // A tempestade ligada volta com a areia de ferro, no mesmo passo; a que o mestre desligou, não.
  const chove = (): boolean => agora().map.ambiente?.tempestadeDeFerro?.ligada === true
  await umCtrlZ(() => clicar('Grama'))
  await umCtrlZ(() => clicar('Areia de ferro'))
  expect(chove()).toBe(true)
  act(() => mudarTempestade({ ligada: false }))
  await umCtrlZ(() => clicar('Grama'))
  await umCtrlZ(() => clicar('Areia de ferro'))
  expect([chove(), useObraDaCidade.getState().tempestade?.ligada ?? false]).toEqual([false, false])
  act(() => mudarTempestade({ ligada: true }))

  // O terreno não tira casa do lugar, e a tempestade sai com a areia de ferro.
  await umCtrlZ(() => clicar('Grama'))
  expect([cidade().casas.length === casas.length && cidade().casas.every((c, i) => c === casas[i]), cidade().terreno, agora().map.ambiente?.tempestadeDeFerro?.ligada ?? false]).toEqual([true, undefined, false])
  await umCtrlZ(() => clicar('Deserto'))
  expect(cidade().terreno?.qual).toBe('deserto')

  // O monumento leva o que o mestre pôs nele, e a porta aberta continua aberta.
  const { id, x, y } = cidade().monumentos?.find((m) => m.tipo === 'jardim') ?? monumento(-1)
  const doMestre: Prop = { id: 'bau', src: '', linkedMapPath: null, mobilia: 'bau', x: (x + 3) * G, y: y * G, width: G, height: G, rotation: 0 }
  const nele = (): readonly boolean[] => agora().map.walls.filter((w) => ehPortaDeObra(w.id) && dentroDoContorno(cantosDoMonumento(monumento(id), 1), (w.x1 + w.x2) / 2 / G, (w.y1 + w.y2) / 2 / G)).map((w) => w.door?.open === true)
  act(() => {
    const { map } = agora()
    useMapStore.setState({ map: { ...map, props: [...map.props, doMestre], walls: map.walls.map((w) => (ehPortaDeObra(w.id) && w.door !== null ? { ...w, door: { ...w.door, open: true } } : w)) }, past: [], future: [] })
    useFerramentaDoBairro.getState().escolher({ tipo: 'monumento', id })
  })
  expect(caixa.textContent).toContain('Jardim')
  await umCtrlZ(() => clicar('Girar um quarto de volta'))
  const bau = () => { const b = agora().map.props.find((p) => p.id === 'bau'); return b === undefined ? null : [Math.round(b.x / G - monumento(id).x), Math.round(b.y / G - monumento(id).y), b.rotation] }
  expect(bau()).toEqual([0, 3, 90])
  expect(nele().every(Boolean)).toBe(true)
  await umCtrlZ(() => clicar('Templo'))
  expect(monumento(id).tipo).toBe('templo')

  // A classe do bairro troca o telhado e o tamanho das casas dele, e só dele.
  const { id: nobre } = cidade().bairros.find((b) => b.classe === 'povo') ?? { id: -1 }
  const [dele, deOutros] = [true, false].map((sim) => () => cidade().casas.filter((c) => (c[BAIRRO] === nobre) === sim))
  const [antes, dosOutros] = [dele(), deOutros()]
  act(() => useFerramentaDoBairro.getState().escolher({ tipo: 'bairro', id: nobre }))
  await umCtrlZ(() => act(() => [...caixa.querySelectorAll<HTMLButtonElement>('[aria-label="Classe"] button')].find((b) => b.textContent === 'Nobres')?.click()))
  expect(cidade().bairros.find((b) => b.id === nobre)).toMatchObject({ classe: 'nobres', paleta: 'imperio-deserto-nobres' })
  expect([dele().length < antes.length, deOutros().length]).toEqual([true, dosOutros.length])
  act(() => useFerramentaDoBairro.getState().escolher({ tipo: 'monumento', id }))

  // Apagado, o lugar fica livre, e o modo Monumento põe outro ali, de frente para a rua.
  await umCtrlZ(() => clicar('Apagar o monumento'))
  expect(cidade().monumentos?.some((m) => m.id === id)).toBe(false)
  clicar('Monumento')
  await umCtrlZ(() => act(() => fazerNaCidade({ tipo: 'porMonumento', qual: 'biblioteca', em: [x, y] })))
  expect(cidade().monumentos?.at(-1)?.tipo).toBe('biblioteca')
  expect(caixa.textContent).toContain('Biblioteca')

  // Um mapa tem uma capital só: a segunda pergunta antes, e os monumentos desta ficam.
  clicar('A cidade')
  act(() => useFerramentaDoBairro.getState().escolher(null))
  const daqui = agora().map
  clicar('Capital imperial')
  expect([caixa.querySelector('[role="alertdialog"]')?.textContent?.startsWith('Um mapa tem uma capital só'), agora().map === daqui]).toEqual([true, true])
}, TETO_DA_PROVA_MS)
