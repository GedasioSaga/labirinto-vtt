/**
 * SOM PELA PORTA no mestre: o Culto mora na zona oculta, que ele abriu só à Ana ("Revelar para…"). O que sai para cada
 * uma, embaixo do mapa, e o "Quem ouve agora" da ficha da sala têm de dizer o mesmo que o fio: a Ana ouve, a Lia não.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { useDonosDasFichasStore } from '../stores/donosDasFichasStore'
import { useMapStore } from '../stores/mapStore'
import { useRevelacoesDaMesaStore } from '../stores/revelacoesDaMesaStore'
import type { MapData, Region, Token } from '../types/map'
import { SomDaSalaControls } from './SomDaSalaControls'
import { SonsDaMesaNoMapa } from './SonsDaMesaNoMapa'

const quadro = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
const ficha = (id: string, name: string, y: number): Token => ({ id, characterId: null, name, x: 175, y, size: 1, image: null })
const CULTO: Region = { id: 'r-culto', tag: 'sala', fillColor: '#333333', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Culto' }, points: quadro(600, 100, 900, 400), som: { fonte: 'pronto:maquina', volume: 1, alcance: 40 } }
const mapa: MapData = {
  ...createEmptyMap('m-culto', 'Culto', 30, 10, 50),
  regions: [CULTO],
  concealZones: [{ id: 'z', name: 'Emboscada', points: quadro(590, 90, 910, 410), revealed: false }],
  tokens: [ficha('t-ana', 'Ana', 225), ficha('t-lia', 'Lia', 325)],
}

describe('o painel do som diz a zona aberta a uma jogadora só', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    useMapStore.setState({ map: mapa })
    useDonosDasFichasStore.setState({ posse: { 'j-ana': ['t-ana'], 'j-lia': ['t-lia'] } })
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    useDonosDasFichasStore.getState().clear()
    useRevelacoesDaMesaStore.setState({ porItem: {} })
  })

  const linhas = (seletor: string) => [...container.querySelectorAll(seletor)].map((el) => el.textContent ?? '')

  it('fechada, fica com o mestre; aberta à Ana, sai para ela e não para a Lia', () => {
    act(() =>
      root.render(
        <>
          <SonsDaMesaNoMapa fichasDosJogadores={['t-ana', 't-lia']} />
          <SomDaSalaControls sala={CULTO} />
        </>,
      ),
    )
    expect(linhas('.lb-sons-mesa__linha')).toEqual(['Sai para a Ananada', 'Sai para a Lianada', 'Fica com vocêCulto (na zona oculta)'])

    act(() => useRevelacoesDaMesaStore.setState({ porItem: { z: ['j-ana'] } }))
    expect(linhas('.lb-sons-mesa__linha')).toEqual(['Sai para a AnaCulto', 'Sai para a Lianada'])
    const [ana, lia] = linhas('.lb-som-da-sala__ficha')
    expect(ana).not.toContain('não ouve')
    expect(lia).toContain('não ouvena zona oculta')
  })
})
