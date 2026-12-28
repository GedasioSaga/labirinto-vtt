/**
 * O ECO DO MECANISMO de ponta a ponta (27/12/2026): a ponte, o app do mestre (lista, mundo que muda, portas) e as páginas de
 * verdade. A Bia puxa e vê a porta; o Caio está atrás de uma parede. Os três caminhos (a porta direta, a lista com atraso e o
 * "Muda o mundo") chegam iguais: o lugar para quem vê, o lado para quem só ouve, a frase para quem puxou. Desfazer não ecoa.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { automacaoNoApp } from '../../doApp/automacaoNoApp'
import { ecoNoApp } from '../../doApp/ecoNoApp'
import { mundoQueMudaNoApp } from '../../doApp/mundoQueMudaNoApp'
import { buildPin, createEmptyMap } from '../../lib/mapFactory'
import { hostPlayerChanges } from '../../net/playerChanges'
import { DOOR_TOGGLE_MIN_INTERVAL_MS } from '../../net/sessao/limitesDaSessao'
import { hostWorldOf, useAdventureStore } from '../../stores/adventureStore'
import { useEcoStore } from '../../stores/ecoStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { DoorState, MapData, Prop, Token, Wall } from '../../types/map'
import { ponteComPaginas } from './ponteComPaginas.fixture'

const parede = (id: string, x: number, y1: number, y2: number, door: DoorState | null = null): Wall => ({ id, x1: x, y1, x2: x, y2, blocksLight: true, blocksMove: true, door })
const FECHADA: DoorState = { open: false, locked: false, kind: 'normal' }
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null })
const manivela = (id: string, y: number, resto: Partial<Prop>): Prop => ({ id, src: '', x: 350, y, width: 50, height: 50, linkedMapPath: null, mobilia: 'alavancaDeParede', ...resto })

/** Três portas na parede da frente da Bia, cada uma de um caminho; o Caio do outro lado do muro. */
const casa = (estadoId: string): Partial<MapData> => ({
  walls: [
    parede('a', 500, 0, 100),
    parede('direta', 500, 100, 150, FECHADA),
    parede('b', 500, 150, 200),
    parede('daLista', 500, 200, 250, FECHADA),
    parede('c', 500, 250, 300),
    parede('doMundo', 500, 300, 350, { ...FECHADA, porEstado: { estadoId, efeitos: [{ valor: 'Desligada', efeito: 'aberta' }, { valor: 'Ligada', efeito: 'fechada' }] } }),
    parede('d', 500, 350, 800),
    parede('muro', 650, 0, 800),
  ],
  pins: [{ ...buildPin('alavanca', { x: 400, y: 275 }, 'alavanca'), portaLigada: 'direta', eco: { frase: 'A corrente corre na parede.' } }],
  props: [
    manivela('lista', 175, { eco: { oQue: 'Pedra arrasta' }, automacao: { quem: 'sozinho', soDePerto: false, deNovo: 'volta', travaS: 0, efeitos: [{ ligado: true, tipo: 'porta', alvo: 'daLista', valor: 'abrir', atrasoS: 1 }] } }),
    manivela('mundo', 225, { eco: {}, mudaOMundo: { estadoId, valor: 'Desligada', perguntar: false, deNovo: 'volta' } }),
  ],
  tokens: [ficha('bia', 400, 225), ficha('caio', 725, 225)],
})

const abertas: { stop(): Promise<void> }[] = []
afterEach(async () => {
  for (const ponte of abertas.splice(0)) await ponte.stop()
})
beforeEach(() => {
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(createEmptyMap('m', 'Entrada', 30, 16, 50))
  useAdventureStore.getState().createScene('Casa de máquinas', null)
  const estadoId = useAdventureStore.getState().criarEstadoDoMundo('Energia', 'Ligada, Desligada')
  if (estadoId === null) throw new Error('não criou o estado')
  useMapStore.getState().applyPlayerChange((map) => ({ ...map, ...casa(estadoId) }))
})

it('a porta direta, a lista com atraso e o mundo que muda chegam às páginas, uma vez cada, e o Desfazer não ecoa', async () => {
  const m = await ponteComPaginas(() => hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map), { ...hostPlayerChanges, ...mundoQueMudaNoApp, ...automacaoNoApp, ...ecoNoApp })
  abertas.push(m.bridge)
  const [bia, caio] = ['bia', 'caio'].map((nome) => {
    const pagina = m.pagina(nome)
    pagina.abre()
    return pagina
  })
  for (const [pagina, token] of [[bia, 'bia'], [caio, 'caio']] as const) {
    await vi.waitFor(() => expect(pagina.estado().playerId).toBeDefined())
    m.bridge.assignToken(pagina.estado().playerId ?? '', token)
    await vi.waitFor(() => expect(pagina.estado().map?.tokens.map((t) => t.id)).toContain(token))
  }
  const vaos = () => bia.estado().ecos?.map((eco) => eco.vaos)
  /** A sessão só ouve um puxão a cada tanto. */
  const respirar = () => new Promise((resolve) => setTimeout(resolve, DOOR_TOGGLE_MIN_INTERVAL_MS + 20))
  const noMestre = () => useEcoStore.getState().ecos.map((eco) => eco.vaos)

  expect(bia.conexao.pullLever('alavanca')).toBe(true)
  await vi.waitFor(() => expect(vaos()).toEqual([[[500, 100, 500, 150]]]))
  expect(bia.estado().lever).toMatchObject({ phase: 'pulled', frase: 'A corrente corre na parede.' })
  expect(bia.estado().noise).toBeUndefined()
  expect(caio.estado().noise).toMatchObject({ dir: 'nw', oQue: 'Algo pesado se moveu' })
  expect(caio.estado().ecos).toBeUndefined()
  expect(noMestre()).toEqual([[[500, 100, 500, 150]]])

  await respirar()
  // A lista: na hora nada se move; o eco sai com a porta, um segundo depois.
  expect(bia.conexao.acionarObjeto('lista')).toBe(true)
  await vi.waitFor(() => expect(useMapStore.getState().map.props.find((p) => p.id === 'lista')?.automacao?.puxada).toBe(true))
  expect(vaos()).toHaveLength(1)
  await vi.waitFor(() => expect(vaos()).toHaveLength(2), { timeout: 4_000 })
  expect(vaos()?.[1]).toEqual([[500, 200, 500, 250]])
  expect(caio.estado().noise?.oQue).toBe('Pedra arrasta')

  m.esquecerEnviadas()
  expect(bia.conexao.acionarObjeto('mundo')).toBe(true)
  await vi.waitFor(() => expect(vaos()).toHaveLength(3))
  expect(vaos()?.[2]).toEqual([[500, 300, 500, 350]])
  expect(m.tiposPara(caio.clientId()).filter((tipo) => tipo === 'noise')).toHaveLength(1)
  expect(m.tudoPara(caio.clientId()), 'o lado já diz: sem "Você ouve uma porta abrir" por cima').not.toContain('Você ouve')

  // Desfazer devolve a porta e não faz barulho nenhum.
  const desfazer = useToastStore.getState().toasts.flatMap((toast) => toast.actions ?? []).filter((acao) => acao.label === 'Desfazer').at(-1)
  m.esquecerEnviadas()
  desfazer?.run()
  await vi.waitFor(() => expect(useMapStore.getState().map.walls.find((w) => w.id === 'doMundo')?.door?.open).toBe(false))
  await vi.waitFor(() => expect(m.tiposPara(bia.clientId())).not.toEqual([]))
  expect(m.tiposPara(caio.clientId()).concat(m.tiposPara(bia.clientId())).filter((tipo) => tipo === 'noise' || tipo === 'eco.lugar')).toEqual([])
  expect(noMestre()).toHaveLength(3)

  // Mensagem torta: a tela fica como estava.
  m.paraAPagina(bia.clientId(), { type: 'eco.lugar', id: 'torto', vaos: [[1, 2, 'três', 4]] })
  m.paraAPagina(bia.clientId(), { type: 'eco.lugar', id: 'torto', vaos: [] })
  expect(vaos()).toHaveLength(3)
}, 20_000)
