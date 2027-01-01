/** O GESTO FORA DA TELA: entra na hora, volta quando a conta acaba, e o último sempre ganha. */
import { beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { criarAtendente, type PedidoDoConstrutor, type VoltaDoConstrutor } from '../../regras/construtor/atender'
import type { Ponto } from '../../regras/cidade/contas'
import { useMapStore } from '../mapStore'
import { useConstrutorStore } from './construtorStore'
import { dadosDoConstrutor, fazerNoConstrutor } from './fazerNoConstrutor'
import { porAqui } from './muroNaTela'

const fio = vi.hoisted(() => ({ pedidos: [] as unknown[], voltar: (_volta: unknown): void => undefined })) // as unknown[]: a lista nasce vazia, e quem lê confere
vi.mock('../cidade/fioDaConta', () => ({
  mandarAoFio: (pedido: unknown) => {
    fio.pedidos.push(pedido)
    return true
  },
  ouvirOFio: ({ aoVoltar }: { aoVoltar: (volta: unknown) => void }) => {
    fio.voltar = aoVoltar
  },
}))

const atender = criarAtendente()
const daVez = (): PedidoDoConstrutor => fio.pedidos.shift() as PedidoDoConstrutor // as PedidoDoConstrutor: só o Construtor manda ao fio neste teste
const atravessar = (volta: VoltaDoConstrutor): void => fio.voltar(structuredClone(volta))
const quadrado = (x0: number, y0: number, lado: number): readonly Ponto[] => [[x0, y0], [x0 + lado, y0], [x0 + lado, y0 + lado], [x0, y0 + lado]]
const aperto = (): number | undefined => dadosDoConstrutor(useMapStore.getState().map)?.tabelas.zonas[0]?.aperto

beforeEach(() => {
  fio.pedidos.length = 0
  useMapStore.setState({ map: createEmptyMap(`m-${Math.random()}`, 'Mapa', 90, 70, 50), past: [], future: [] })
})

/** Um bairro de 50 x 50, já no mapa. */
function comUmBairro(): number {
  fazerNoConstrutor({ tipo: 'desenharBairro', traco: { como: 'forma', contorno: quadrado(10, 10, 50) }, jeito: { tipo: 'simples', estilo: 'medieval' } })
  expect(useConstrutorStore.getState().esperando.map((g) => g.tipo)).toEqual(['desenharBairro'])
  atravessar(atender(daVez()))
  expect(useConstrutorStore.getState().esperando).toEqual([])
  return useMapStore.getState().map.cidade?.bairros[0]?.id ?? 0
}

it('o último passo do arrasto ganha da resposta atrasada, e o arrasto inteiro é um Ctrl+Z só', () => {
  const id = comUmBairro()
  const { map: antes, past } = useMapStore.getState()
  expect(antes.cidade?.casas.length).toBeGreaterThan(20)
  expect(past.length).toBe(1)

  const passo = (v: number): void => fazerNoConstrutor({ tipo: 'mudarBairro', id, partes: { aperto: v } }, { juntar: 'régua' })
  passo(0.2)
  passo(0.9)
  const [velho, novo] = [daVez(), daVez()]
  // A cidade continua aberta do outro lado: o segundo gesto não leva o mapa de novo.
  expect([velho, novo].map((p) => p.construtor.abre)).toEqual([undefined, undefined])
  const [atrasada, boa] = [atender(velho), atender(novo)]
  atravessar(atrasada)
  expect(useMapStore.getState().map).toBe(antes)
  atravessar(boa)
  expect(aperto()).toBe(0.9)
  passo(0.7)
  atravessar(atender(daVez()))
  expect(aperto()).toBe(0.7)
  expect(useMapStore.getState().past.length).toBe(2)

  useMapStore.getState().undo()
  expect(useMapStore.getState().map.cidade).toBe(antes.cidade)
  // Depois do Ctrl+Z o gesto novo parte do mapa da tela, sem ler tudo de novo.
  fazerNoConstrutor({ tipo: 'apagarBairro', id })
  const apaga = daVez()
  expect(apaga.construtor.abre).toBeUndefined()
  atravessar(atender(apaga))
  expect(useMapStore.getState().map.cidade?.bairros ?? []).toEqual([])
})

it('outra ferramenta mexeu no meio da conta: o gesto se refaz em cima do mapa de agora', () => {
  comUmBairro()
  fazerNoConstrutor({ tipo: 'desenharArea', area: 'praca', onde: { como: 'forma', contorno: quadrado(66, 10, 12) } })
  const primeiro = atender(daVez())
  const { map } = useMapStore.getState()
  const walls = [...map.walls, { id: 'dele', x1: 0, y1: 0, x2: 100, y2: 0, kind: 'wall' as const }] // as const: o tipo da parede
  useMapStore.setState({ map: { ...map, walls } as typeof map }) // as typeof map: a parede mais curta que o leitor aceita
  atravessar(primeiro)
  expect(dadosDoConstrutor(useMapStore.getState().map)?.tabelas.areas ?? []).toEqual([])
  const denovo = daVez()
  expect(denovo.construtor.abre).toBeDefined()
  atravessar(atender(denovo))
  const depois = useMapStore.getState().map
  expect(depois.walls.some((w) => w.id === 'dele')).toBe(true)
  expect(dadosDoConstrutor(depois)?.tabelas.areas.length).toBe(1)
  expect(useConstrutorStore.getState().selecao.itens).toEqual([{ tabela: 'areas', id: dadosDoConstrutor(depois)?.tabelas.areas[0].id }])
})

it('dois cliques seguidos no muro, antes de o primeiro chegar ao mapa, deixam dois canhões, e cada um é um Ctrl+Z', () => {
  fazerNoConstrutor({ tipo: 'porMuro', linha: [[10, 20], [80, 20]] })
  atravessar(atender(daVez()))
  const canhoes = (): readonly string[] => dadosDoConstrutor(useMapStore.getState().map)?.tabelas.muros[0]?.canhoes?.map(({ peca }) => peca) ?? []
  const muro = dadosDoConstrutor(useMapStore.getState().map)?.tabelas.muros[0]
  if (muro === undefined) throw new Error('sem muro')
  porAqui(muro, 'canhao', [30, 20])
  porAqui(muro, 'canhao', [60, 20])
  expect(useConstrutorStore.getState().esperando.map((g) => g.tipo)).toEqual(['mexerNoMuro', 'mexerNoMuro'])
  for (let k = 0; k < 2; k += 1) atravessar(atender(daVez()))
  expect(canhoes()).toHaveLength(2)
  expect(useMapStore.getState().map.props.map(({ id }) => id)).toEqual(canhoes())
  useMapStore.getState().undo()
  expect([canhoes().length, useMapStore.getState().map.props.length]).toEqual([1, 1])
})

it('trancar várias casas é um passo só do desfazer, e a beira arredondada muda a forma do bairro', () => {
  const id = comUmBairro()
  const casas = (): readonly { readonly id: number; readonly trancada: boolean }[] => dadosDoConstrutor(useMapStore.getState().map)?.tabelas.casas ?? []
  const ids = casas().slice(0, 4).map((c) => c.id)
  expect(ids).toHaveLength(4)
  fazerNoConstrutor({ tipo: 'trancarCasas', ids, trancada: true })
  atravessar(atender(daVez()))
  expect(casas().filter((c) => c.trancada).map((c) => c.id).sort()).toEqual([...ids].sort())
  useMapStore.getState().undo()
  expect(casas().filter((c) => c.trancada)).toEqual([])

  fazerNoConstrutor({ tipo: 'mudarBairro', id, partes: { curva: true } })
  atravessar(atender(daVez()))
  const [cantos] = useMapStore.getState().map.cidade?.bairros.map((b) => b.contorno) ?? []
  expect(cantos.length).toBeGreaterThan(8)
})
