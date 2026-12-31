/**
 * RAIOS NUMA ÁREA, do botão ao raio: o mestre arma no cartão, arrasta no mapa, e ali fica caindo até ele parar. O aperto entra pelo gesto do
 * mapa, como no programa; o resto é o ponteiro de verdade.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useRaiosNaArea } from '../../doApp/useRaiosNaArea'
import { createEmptyMap } from '../../lib/mapFactory'
import { ouvirRaios } from '../../lib/raiosNaTela'
import type { RaioNaCena } from '../../net/sessao/raiosNaSessao'
import { createNoiseGesture } from '../../pixi/noiseGesture'
import { comORaioNaMao } from '../../pixi/raioGesture'
import { useCanhaoStore } from '../../stores/canhaoStore'
import { useMapStore } from '../../stores/mapStore'
import { useRaiosNaAreaStore } from '../../stores/raiosNaAreaStore'
import type { Token } from '../../types/map'
import type { RaioNaTela } from '../../types/mapa/atmosfera'
import { AreasDeRaiosNoMapa } from './AreasDeRaiosNoMapa'
import { BotaoDosRaiosNumaArea, RaiosNumaArea } from './RaiosNumaArea'

let raiz: Root
let palco: HTMLDivElement
let parar: () => void
let raios: RaioNaTela[]
const naPonte: RaioNaCena[] = []
const gesto = comORaioNaMao(createNoiseGesture(() => {}))

function Cena() {
  // A ponte de mentira guarda o que iria à sessão: `useRaiosNaArea` só chama `cairRaio` nela.
  useRaiosNaArea((avisar) => avisar(Object.assign(Object.create(null), { cairRaio: (_mapId: string, raio: RaioNaCena) => naPonte.push(raio) })))
  return (
    <>
      <BotaoDosRaiosNumaArea descritoPor="dica" />
      <RaiosNumaArea />
      <AreasDeRaiosNoMapa />
    </>
  )
}

const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null })

beforeEach(() => {
  vi.useFakeTimers()
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  naPonte.length = 0
  raios = []
  parar = ouvirRaios((r) => raios.push(r))
  useCanhaoStore.setState({ cartas: [], desfaziveis: [] })
  useRaiosNaAreaStore.setState({ naMao: null, traco: null, escolhida: null, chovendo: [] })
  useMapStore.getState().loadMap({ ...createEmptyMap('m', 'M', 40, 40, 50), externa: true, tokens: [ficha('Lia', 500, 500), ficha('Rui', 1900, 1900)] })
  palco = document.createElement('div')
  // A câmera de fora do zero, com zoom: o ponto do mundo não é o da tela.
  palco.innerHTML = '<div class="lb-editor__canvas"><canvas data-camera="100 40 0.5"></canvas></div><div id="cartao"></div>'
  document.body.appendChild(palco)
  const cartao = palco.querySelector('#cartao')
  if (cartao === null) throw new Error('sem cartão')
  raiz = createRoot(cartao)
  act(() => raiz.render(<Cena />))
})

afterEach(() => {
  act(() => raiz.unmount())
  parar()
  palco.remove()
  vi.useRealTimers()
})

const botao = (nome: string): HTMLButtonElement => {
  const achado = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === nome)
  if (achado === undefined) throw new Error(`sem o botão "${nome}"`)
  return achado
}
const clicar = (nome: string): void => act(() => botao(nome).click())
const ponteiro = (tipo: string, x: number, y: number): void => act(() => { window.dispatchEvent(new MouseEvent(tipo, { clientX: 100 + x * 0.5, clientY: 40 + y * 0.5, button: 0 })) })
function arrastar(de: readonly [number, number], ate: readonly [number, number]): void {
  act(() => { gesto.pointerDown(0, { x: de[0], y: de[1] }) })
  ponteiro('pointermove', ate[0], ate[1])
  ponteiro('pointerup', ate[0], ate[1])
  gesto.pointerUp()
}
const passar = (segundos: number): void => act(() => { vi.advanceTimersByTime(segundos * 1000) })
const areas = () => useMapStore.getState().map.areasDeRaios ?? []

it('arma, arrasta e a área nasce chovendo; o Parar do mapa segura, o Ctrl+Z tira, e o clique solto não faz nada', () => {
  clicar('Raios numa área')
  arrastar([500, 500], [505, 503])
  expect(areas(), 'um clique solto').toEqual([])
  arrastar([400, 400], [600, 700])
  expect(areas()).toMatchObject([{ forma: { tipo: 'retangulo', x: 400, y: 400, largura: 200, altura: 300 }, porMinuto: 12 }])
  expect(areas()[0].fere, 'o dano nasce desligado').toBeUndefined()

  passar(60)
  expect(raios.length).toBeGreaterThan(7)
  for (const { ponto } of raios) expect(ponto !== undefined && ponto.x >= 400 && ponto.x <= 600 && ponto.y >= 400 && ponto.y <= 700).toBe(true)
  expect(naPonte.map(({ ponto }) => ponto)).toEqual(raios.map(({ ponto }) => ponto))
  expect(JSON.stringify(naPonte), 'a área não vai junto').not.toContain(areas()[0].id)
  expect(useCanhaoStore.getState().cartas).toEqual([])

  clicar('Parar os raios da Área 1')
  const antes = raios.length
  passar(60)
  expect(raios).toHaveLength(antes)
  act(() => useMapStore.getState().undo())
  expect(areas()).toEqual([])
})

it('com o dano ligado, os raios seguidos somam numa carta só; o tempo acaba sozinho e "Parar todas" vale para as duas áreas', () => {
  clicar('Raios numa área')
  arrastar([400, 400], [600, 600])
  act(() => useMapStore.getState().mudarAreasDeRaios((antes) => antes.map((a) => ({ ...a, porMinuto: 40, duraS: 30, fere: { dano: 5, casas: 3 } }))))
  const { id } = areas()[0]
  act(() => useRaiosNaAreaStore.getState().comecar('m', { id, duraS: 30 }))
  passar(29)
  const { cartas } = useCanhaoStore.getState()
  expect(cartas, 'uma carta').toHaveLength(1)
  expect(cartas[0].titulo).toBe(`${raios.length} raios na área`)
  expect(cartas[0].atingidos).toMatchObject([{ id: 'Lia', dano: 5 * raios.length }])

  passar(3)
  const parou = raios.length
  passar(30)
  expect(raios, 'o tempo acabou').toHaveLength(parou)

  clicar('Raios numa área')
  arrastar([1000, 1000], [1200, 1200])
  act(() => useRaiosNaAreaStore.getState().comecar('m', { id }))
  // Duas áreas a 40 e a 12 por minuto: nunca dois clarões em menos de um segundo.
  const horas: number[] = []
  const ouvir = ouvirRaios(() => horas.push(Date.now()))
  passar(60)
  ouvir()
  for (let i = 1; i < horas.length; i += 1) expect(horas[i] - horas[i - 1]).toBeGreaterThanOrEqual(1000)
  clicar('Parar todas (2)')
  const fim = raios.length
  passar(30)
  expect(raios).toHaveLength(fim)
})
