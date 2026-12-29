/** A ONDA DO PRIMEIRO BAIRRO (P45): ele também se abre a partir da mão, como todo gesto seguinte. A cena que abre com cidade, não. */
import type { Container } from 'pixi.js'
import { expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { mapaDeUmBairro } from '../../regras/cidade/cidadeGrande.testkit'
import { ESCOLHAS_PADRAO } from '../../regras/cidade/gestos'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { marcarOnda } from '../../stores/cidade/onda'
import { useMapStore } from '../../stores/mapStore'
import { criarCidadeNoMapa } from './cidadeNoMapa'

// Quem pinta fica de fora: aqui só se olha se a onda começou.
vi.mock('../../texturas/cidade/azulejosNoWorker', () => ({ abrirMaosDaCidade: () => ({ trocarCena: () => undefined, repartir: () => [], destruir: () => undefined }) }))

const quadro = (): Promise<void> => new Promise((pronto) => { requestAnimationFrame(() => pronto()) })
const temOnda = (no: Container): boolean => no.children.some((filho) => filho.label === 'ondaNovos' || temOnda(filho))

it('o primeiro bairro da cena abre em onda; a cena que abre já com cidade aparece inteira', async () => {
  useMapStore.setState({ map: createEmptyMap('vazia', 'Vazia', 64, 60, 64), past: [], future: [] })
  const { telhados } = criarCidadeNoMapa({ el: document.createElement('div'), pedirQuadro: () => undefined })
  fazerNaCidade({ tipo: 'contornar', contorno: [[8, 10], [54, 9], [55, 50], [9, 51]], semente: 3, escolhas: ESCOLHAS_PADRAO, paleta: 'barro' }, { onda: { x: 30, y: 30 } })
  await quadro()
  expect(useMapStore.getState().map.cidade?.casas.length).toBeGreaterThan(10)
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
