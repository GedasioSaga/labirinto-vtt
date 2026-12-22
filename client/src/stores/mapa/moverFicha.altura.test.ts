/** O ARRASTO DO MESTRE E O JEITO DE ANDAR (goal de 22/12/2026, item 22): o barranco segura quem anda, não quem voa ou escala. */
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { BarrancoDoMapa, Token } from '../../types/map'
import type { MovimentoDaFicha } from '../../types/mapa/movimento'
import { andarDoMestreNaBatalha } from '../batalha/arrastoDoMestre'
import { useMapStore } from '../mapStore'

const G = 64
const DE = { x: 2.5 * G, y: 4.5 * G }
const PARA = { x: 8.5 * G, y: 4.5 * G }
const BARRANCO: BarrancoDoMapa = { quadrado: G, origem: { x: 0, y: 0 }, riscos: [{ id: 'r', pontos: [{ x: 5 * G, y: 0 }, { x: 5 * G, y: 12 * G }], lado: 1 }], quadrados: [], rampas: [] }
const PAREDE = { id: 'p', x1: 7 * G, y1: 0, x2: 7 * G, y2: 12 * G, blocksLight: true, blocksMove: true, door: null }

const loja = () => useMapStore.getState()
const onde = () => loja().map.tokens.map(({ x, y }) => ({ x, y }))[0]

function abrir(movimento: MovimentoDaFicha | undefined, comParede = false): void {
  const ficha: Token = { id: 'f', characterId: null, name: 'Ficha', ...DE, size: 1, image: null, ...(movimento === undefined ? {} : { movimento }) }
  loja().loadMap({ ...createEmptyMap('m', 'M', 20, 12, G), tokens: [ficha], barranco: BARRANCO, walls: comParede ? [PAREDE] : [], movement: { terreno: {} } })
}

describe('o mestre arrasta a ficha pelo barranco', () => {
  beforeEach(() => abrir(undefined))

  it('andando ela fica; escalando ou voando passa; a parede segura quem voa; um Ctrl+Z desfaz o jeito', () => {
    loja().moveTokenLive('f', PARA.x, PARA.y)
    expect(onde()).toEqual(DE)

    loja().mudarMovimentoDaFicha('f', { jeito: 'escalar' })
    loja().moveTokenLive('f', PARA.x, PARA.y)
    expect(onde()).toEqual(PARA)

    abrir({ jeito: 'voar', altura: 3 })
    loja().moveTokenLive('f', PARA.x, PARA.y)
    expect(onde()).toEqual(PARA)
    abrir({ jeito: 'voar', altura: 3 }, true)
    loja().moveTokenLive('f', PARA.x, PARA.y)
    expect(onde()).toEqual(DE)

    abrir(undefined)
    loja().mudarMovimentoDaFicha('f', { jeito: 'voar', altura: 2 })
    expect(loja().map.tokens[0]?.movimento).toEqual({ jeito: 'voar', altura: 2 })
    loja().undo()
    expect(loja().map.tokens[0]?.movimento).toBeUndefined()
  })

  it('na batalha, o arrasto do mestre gasta do Movimento o custo do terreno', () => {
    abrir({ jeito: 'escalar' })
    const antes = loja().map
    loja().moveTokenLive('f', PARA.x, PARA.y)
    const somados: number[] = []
    andarDoMestreNaBatalha(antes, loja().map, 'cena', 'f', {
      batalha: () => ({ cenas: {}, ligada: () => false, somarCaminho: () => undefined, arrastarOsAgarrados: () => undefined }),
      // Só o que o arrasto lê da batalha: a ficha está na luta.
      dbt: () => ({ cenas: { cena: { combatentes: { f: {} } } } as never, somarCaminho: (_cena, _ficha, blocos) => void somados.push(blocos) }),
    })
    // Seis casas, e a que sobe o barranco custa duas.
    expect(somados).toEqual([7])
  })
})
