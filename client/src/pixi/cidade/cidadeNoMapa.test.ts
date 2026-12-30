/** A ONDA DO PRIMEIRO BAIRRO (P45): ele também se abre a partir da mão, como todo gesto seguinte. A cena que abre com cidade, não. */
import { Ticker, type Container } from 'pixi.js'
import { expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { EventoDeSomDaPorta } from '../../portas/somDePorta'
import { mapaDeUmBairro } from '../../regras/cidade/cidadeGrande.testkit'
import { ESCOLHAS_PADRAO } from '../../regras/cidade/gestos'
import { MURALHA_PADRAO } from '../../regras/cidade/muralha'
import { cenaDoMapa, comACidade, contaDoGesto } from '../../regras/cidade/noMapa'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { marcarOnda } from '../../stores/cidade/onda'
import { useMapStore } from '../../stores/mapStore'
import type { DoorState, MapData } from '../../types/map'
import { criarCidadeNoMapa } from './cidadeNoMapa'

// Quem pinta fica de fora: aqui só se olha se a onda começou.
vi.mock('../../texturas/cidade/azulejosNoWorker', () => ({ abrirMaosDaCidade: () => ({ trocarCena: () => undefined, repartir: () => [], destruir: () => undefined }) }))

const quadro = (): Promise<void> => new Promise((pronto) => { requestAnimationFrame(() => pronto()) })
const temOnda = (no: Container): boolean => no.children.some((filho) => filho.label === 'ondaNovos' || temOnda(filho))

it('o primeiro bairro da cena abre em onda; a cena que abre já com cidade aparece inteira', async () => {
  useMapStore.setState({ map: createEmptyMap('vazia', 'Vazia', 64, 60, 64), past: [], future: [] })
  const { telhados, ruas } = criarCidadeNoMapa({ el: document.createElement('div'), pedirQuadro: () => undefined })
  fazerNaCidade({ tipo: 'contornar', contorno: [[8, 10], [54, 9], [55, 50], [9, 51]], semente: 3, escolhas: ESCOLHAS_PADRAO, paleta: 'barro' }, { onda: { x: 30, y: 30 } })
  await quadro()
  expect(useMapStore.getState().map.cidade?.casas.length).toBeGreaterThan(10)
  expect(temOnda(telhados)).toBe(true)
  // A rua lisa não espera a onda das casas: está no chão desde o primeiro quadro em que existe.
  await vi.waitFor(() => expect(ruas.children[0]?.children[0]?.visible).toBe(true))
  expect(temOnda(telhados)).toBe(true)
  telhados.destroy({ children: true })

  useMapStore.setState({ map: createEmptyMap('outra', 'Outra', 64, 60, 64) })
  const outro = criarCidadeNoMapa({ el: document.createElement('div'), pedirQuadro: () => undefined })
  // O gesto de antes ainda não tinha pegado a onda dele quando a cena trocou.
  marcarOnda({ x: 30, y: 30, dura: 540 })
  useMapStore.setState({ map: mapaDeUmBairro(3) })
  await quadro()
  expect(temOnda(outro.telhados)).toBe(false)
  outro.telhados.destroy({ children: true })
})

it('o portão da muralha abre, fecha e tranca com a animação e o som das outras portas; outra cena com um igual não toca', () => {
  const bairro = mapaDeUmBairro(3)
  const murada = comACidade(bairro, contaDoGesto(cenaDoMapa(bairro), { tipo: 'puxarMuralha', traco: [[4, 20], [60, 20]], medidas: MURALHA_PADRAO }))
  const comPorta = (door: Partial<DoorState>, id = murada.id): MapData => ({ ...murada, id, walls: murada.walls.map((w) => (w.door === null ? w : { ...w, door: { ...w.door, animacao: 'girar', ...door } })) })
  const quantos = murada.walls.filter((w) => w.door !== null).length
  expect(quantos).toBeGreaterThan(0)
  const sons: EventoDeSomDaPorta['tipo'][] = []
  useMapStore.setState({ map: comPorta({ open: true }) })
  const { telhados } = criarCidadeNoMapa({ el: document.createElement('div'), pedirQuadro: () => undefined, movimento: { ticker: new Ticker(), reducedMotion: () => false, som: (evento) => sons.push(evento.tipo) } })
  const andando = (): boolean => telhados.children.some((no) => no.label === 'portasEmMovimento')
  expect([sons, andando()]).toEqual([[], false])
  useMapStore.setState({ map: comPorta({ open: false }) })
  expect([sons, andando()]).toEqual([Array.from({ length: quantos }, () => 'fechar'), true])
  useMapStore.setState({ map: comPorta({ open: false, locked: true }) })
  expect(sons.slice(quantos)).toEqual(Array.from({ length: quantos }, () => 'trancar'))
  useMapStore.setState({ map: comPorta({ open: true }, 'outra') })
  expect([sons.length, andando()]).toEqual([quantos * 2, false])
  telhados.destroy({ children: true })
})
