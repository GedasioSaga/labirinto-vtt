/**
 * DO MAPA DO MUNDO PARA A MESA, na mão do mestre: os dois botões da cidade, a cidade deixada no meio, o Ctrl+Z na volta e o mundo trocado.
 * Mutações que deixam vermelho: ler `map.cidade.semente` no lugar de `map.cidade.pronta.semente`; `porPinoDoLugar` como um passo do desfazer;
 * `voltarAoMundo` sem anotar a obra; `mudarMundo` sem tirar os pinos do mundo de antes.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { lerReceita } from '../regras/cidade/receita'
import { deFabrica } from '../regras/mundo/escolhas'
import { lerMundoDaCena } from '../regras/mundo/leitura'
import { trocarTipoDoLugar } from '../regras/mundo/lugarNaMao'
import { fazerMundo } from '../regras/mundo/mundo'
import { PLANTAS, plantaDoLugar } from '../regras/mundo/plantas'
import { subscribeToTravelLinks, useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { outroMundo } from '../stores/mundo/mundoNovo'
import { useTelaDoMundo } from '../stores/mundo/telaDoMundo'
import type { CidadePronta } from '../types/mapa/cidade'
import { abrirLugarDoMundo, guardarACidade, type OrigemNoMundo, origemNoMundo, sortearOutraCidade, voltarAoMundo } from './lugarDoMundo'

const SEMENTE = 20265, ESPERA = { timeout: 60_000, interval: 50 }
const mundo = fazerMundo({ semente: SEMENTE, escolhas: deFabrica() })
const agora = () => useMapStore.getState(), aventura = () => useAdventureStore.getState()
const cena = () => { const { mundo: m } = agora().map; if (!m) throw new Error('a cena aberta devia ser o mundo'); return m }
const origem = (): OrigemNoMundo => { const o = origemNoMundo(agora().map, aventura()); if (!o) throw new Error('esta cena devia lembrar o mundo'); return o }
/** A cidade nasce em pedaços, fora deste passo: espera a última casa. */
const cidadePronta = (vale: (p: CidadePronta) => boolean = () => true): Promise<CidadePronta> => vi.waitFor(() => { const p = agora().map.cidade?.pronta; if (!p || !vale(p)) throw new Error('a cidade ainda nasce'); return p }, ESPERA)
const vila = mundo.lugares.find((l) => l.tipo === 'vila' && plantaDoLugar(mundo, l).id === 'murada')
if (!vila) throw new Error('este mundo devia ter uma vila em terra firme')

let desligar = (): void => undefined
beforeEach(() => {
  desligar = subscribeToTravelLinks()
  useMapStore.setState({ map: createEmptyMap('m-antes', 'Estrada', 14, 8, 64), past: [], future: [] })
  aventura().criarMundo(null)
  agora().mudarMundo((c) => ({ ...c, semente: SEMENTE, escolhas: deFabrica() }))
  useTelaDoMundo.setState({ mundo })
})
afterEach(() => {
  desligar()
  useMapStore.setState(useMapStore.getInitialState())
  useAdventureStore.setState(useAdventureStore.getInitialState())
  useTelaDoMundo.setState({ mundo: null })
})

it('sortear outra troca a cidade, guardar esta grava no mundo, e o Ctrl+Z do desenho não esquece nem a cena nem a cidade', { timeout: 120_000 }, async () => {
  agora().gestoNoMundo({ tipo: 'terra', pts: [200, 1300], raio: 30 })
  expect(abrirLugarDoMundo(vila.id, null)).toBe(true)
  const primeira = await cidadePronta(), cenas = aventura().adventure?.scenes.length
  expect(primeira.semente).toBe(plantaDoLugar(mundo, vila).semente)

  sortearOutraCidade()
  const outra = await cidadePronta((p) => p.semente !== primeira.semente)
  expect(outra.escolhas).toEqual(primeira.escolhas)
  guardarACidade(origem())
  voltarAoMundo(origem())
  expect(cena().sementesDasCidades).toEqual({ [vila.id]: outra.semente })

  agora().undo()
  expect(cena().gestos ?? []).toEqual([])
  expect(cena().sementesDasCidades).toEqual({ [vila.id]: outra.semente })
  expect(abrirLugarDoMundo(vila.id, null)).toBe(true)
  expect([aventura().adventure?.scenes.length, agora().map.cidade?.pronta?.semente]).toEqual([cenas, outra.semente])
})

it('a cidade deixada no meio nasce inteira quando ele volta pelo mundo', { timeout: 120_000 }, async () => {
  abrirLugarDoMundo(vila.id, null)
  voltarAoMundo(origem())
  expect(cena().semente).toBe(SEMENTE)
  abrirLugarDoMundo(vila.id, null)
  expect((await cidadePronta()).semente).toBe(plantaDoLugar(mundo, vila).semente)
  expect(agora().map.cidade?.casas.length).toBeGreaterThan(50)
})

it('trocar de mundo leva os pinos dos lugares e deixa a volta; usar a receita do mesmo mundo não solta nada', () => {
  const lugar = mundo.lugares.find((l) => l.tipo === 'mina') ?? mundo.lugares.find((l) => l.tipo === 'ruina')
  if (!lugar) throw new Error('este mundo devia ter uma mina ou uma ruína')
  abrirLugarDoMundo(lugar.id, null)
  const daMina = aventura().activeSceneId ?? ''
  voltarAoMundo(origem())
  agora().mudarMundo((c) => outroMundo(c, { semente: SEMENTE, escolhas: { ...c.escolhas } }))
  expect([Object.keys(cena().pinos ?? {}), agora().map.pins.length]).toEqual([[lugar.id], 1])

  agora().mudarMundo((c) => outroMundo(c, { semente: SEMENTE + 1 }))
  expect([cena().pinos, agora().map.pins]).toEqual([undefined, []])
  aventura().switchScene(daMina)
  expect(origem()).toMatchObject({ lugarId: null, nomeDoMundo: 'Mapa do mundo' })
})

it('a mina que vira cidade guarda o nome, a nota e a cena, e leva o pino quando anda; cada gesto é um Ctrl+Z', () => {
  const lugar = mundo.lugares.find((l) => l.tipo === 'mina') ?? mundo.lugares.find((l) => l.tipo === 'ruina')
  if (!lugar) throw new Error('este mundo devia ter uma mina ou uma ruína')
  abrirLugarDoMundo(lugar.id, null)
  voltarAoMundo(origem())
  agora().mudarMundo((c) => ({ ...c, notas: { [lugar.id]: 'tem um túnel' } }))
  const antes = agora().map
  agora().mudarMundo((c) => trocarTipoDoLugar(c, mundo, lugar, 'cidade'))
  agora().mudarMundo((c) => ({ ...c, gestos: (c.gestos ?? []).map((g) => (g.tipo === 'lugar' ? { ...g, x: g.x + 20 } : g)) }))
  expect(agora().map.pins.map((p) => p.x), 'o pino anda no mesmo gesto').toEqual([lugar.x + 20])
  agora().gestoNoMundo({ tipo: 'estrada', a: lugar.id, b: vila.id, pts: [500, 500] })
  const gravado = serializeMap(agora().map), lido = deserializeMap(gravado)
  expect(JSON.parse(gravado).versaoDoFormato).toBe(87)
  expect(lido.mundo).toMatchObject({ pinos: antes.mundo?.pinos, notas: { [lugar.id]: 'tem um túnel' }, nomes: { [lugar.id]: lugar.nome } })
  expect(lido.pins.map((p) => p.x)).toEqual([lugar.x + 20])
  for (let i = 0; i < 3; i += 1) agora().undo()
  expect([agora().map.mundo, agora().map.pins]).toEqual([antes.mundo, antes.pins])
})

it('o traço que passou longe da folha volta do arquivo, preso na beira; e toda planta do mundo é receita que o gerador lê', () => {
  const lido = lerMundoDaCena({ semente: 1, escolhas: {}, estilo: 'atlas', gestos: [{ tipo: 'mar', pts: [100, 100, -900, 100], raio: 40 }, { tipo: 'mar', pts: ['x', 2], raio: 40 }] })
  expect(lido?.gestos).toEqual([{ tipo: 'mar', pts: [100, 100, -500, 100], raio: 40 }])
  for (const { nome, receita: [comeco, fim] } of Object.values(PLANTAS)) expect(lerReceita(`${comeco} 1234${fim}`), nome).not.toHaveProperty('erro')
})
