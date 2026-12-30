import { Container, type Renderer } from 'pixi.js'
import { describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { mapaDoPiso } from '../../lib/pisos'
import type { MapData, Prop, Wall } from '../../types/map'
import type { TexturasRenderer } from '../drawTexturas'
import { montarCenaDoAndar, type OpcoesDaCena, type PintoresDoAndar } from './cenaDoAndar'

const movel = (id: string, extra: Partial<Prop> = {}): Prop => ({ id, src: '', x: 64, y: 64, width: 64, height: 64, linkedMapPath: null, mobilia: 'mesa', ...extra })
const parede = (id: string, x: number, extra: Partial<Wall> = {}): Wall => ({ id, x1: x, y1: 0, x2: x, y2: 320, blocksLight: true, blocksMove: true, door: null, ...extra })

/** O WebGL fica de fora: as pinturas caras são dublês, e a prova é o que entra na cena, com o quê e em que ordem. */
function montar(mapa: MapData, opcoes: Partial<OpcoesDaCena> = {}) {
  const soltar = vi.fn()
  const pintarPorPartes = vi.fn<TexturasRenderer['pintarPorPartes']>().mockImplementation(async () => ({ camada: new Container({ label: 'chao-pintado' }), preparar: async () => undefined, soltar }))
  const pintores: PintoresDoAndar = {
    // Só a água o usa, e este mapa não tem água.
    renderer: {} as Renderer, // dublê: nenhum método é chamado neste teste
    relevo: { gerarAParte: async () => null },
    texturas: { pintarPorPartes, cacheDoChao: () => { throw new Error('o piso do Desenhado não entra aqui') } },
    terreno: { pintarPorPartes: async () => null },
    pinturaDeCima: { pintarPorPartes: async () => ({ sobreOChao: null, naCaverna: null }) },
    bordas: { pintarAParte: async () => null },
  }
  return { cena: montarCenaDoAndar(pintores, mapa, { piso: 0, nitido: false, escala: 0.5, ceder: async () => true, ...opcoes }), pintarPorPartes, soltar }
}

describe('cenaDoAndar', () => {
  it('leva as texturas pintadas, as paredes e os móveis só do andar de baixo, com o móvel por cima do chão pintado', async () => {
    const mapa: MapData = {
      ...createEmptyMap('m', 'Mapa', 10, 10, 64),
      texturas: [{ id: 'verde', tipo: 'pincel', textura: 'grama', forca: 1, raio: 64, pontos: [{ x: 64, y: 64 }] }],
      props: [movel('caixa'), movel('de-cima', { piso: 1, x: 448 })],
      walls: [parede('w', 128), parede('w-cima', 256, { piso: 1 })],
    }
    const { cena, pintarPorPartes, soltar } = montar(mapaDoPiso(mapa, 0))
    const pronta = await cena
    if (pronta === null) throw new Error('a cena não ficou pronta')
    expect(pintarPorPartes).toHaveBeenCalledTimes(1)
    expect(pintarPorPartes.mock.calls[0]?.[0].passos).toHaveLength(1)
    const camadas = pronta.no.children.map((c) => c.label)
    expect(camadas.indexOf('texturas')).toBeLessThan(camadas.indexOf('paredes'))
    expect(camadas.indexOf('paredes')).toBeLessThan(camadas.indexOf('objetos'))
    expect(pronta.no.getChildByLabel('texturas')?.children.map((c) => c.label)).toEqual(['chao-pintado'])
    // O que é do andar está aqui; a parede (x 256) e o móvel (x 448) do andar de cima, não.
    for (const camada of ['paredes', 'objetos']) {
      const caixa = pronta.no.getChildByLabel(camada)?.getLocalBounds()
      expect(caixa?.width, camada).toBeGreaterThan(0)
      expect(caixa?.maxX, camada).toBeLessThan(200)
    }
    pronta.soltar()
    expect(soltar).toHaveBeenCalledTimes(1)
    expect(pronta.no.destroyed).toBe(true)

    // Trocou de andar no meio: a cena para e devolve o que já tinha montado.
    const cancelada = montar(mapaDoPiso(mapa, 0), { ceder: vi.fn<OpcoesDaCena['ceder']>().mockResolvedValueOnce(true).mockResolvedValue(false) })
    expect(await cancelada.cena).toBeNull()
  })
})
