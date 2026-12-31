import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { criarMovel } from '../lib/mobilia'
import { corridaDaPista } from '../lib/mobilia/relogioECorrida'
import { podeMexer } from '../pixi/pecasQueMexem'
import { fimDaCorridaMs, vencedorDaCorrida } from '../regras/corrida/corrida'
import { comOLugar, foiMexido } from '../regras/lugares/montar'
import type { EscolhasDoLugar } from '../types/mapa/lugares'
import type { Prop, TipoMobilia } from '../types/map'
import { darALargada, ligarCorridas } from './corridasEmCurso'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

/** AS CORRIDAS EM CURSO: a pista que o lugar pôs, do jeito que o mestre a usa. */
const G = 50
const ESCOLHAS: EscolhasDoLugar = { tipo: 'pistaDeCorrida', tamanho: 'pequeno', cor: 'azul', entrada: 0, gente: 'nenhuma', semente: 4242 }

let desligar: () => void
beforeAll(() => {
  vi.useFakeTimers()
  desligar = ligarCorridas()
})
afterAll(() => {
  desligar()
  vi.useRealTimers()
})

describe('as corridas em curso', () => {
  it('correr de novo no sorteio é outra corrida, a ficha acerta quem ganha antes da largada, e nada disso conta como mexer na pista', () => {
    let n = 0
    const feita = comOLugar(createEmptyMap('cena', 'Pista', 80, 70, G), 0, ESCOLHAS, { em: [10, 10] }, () => `p${(n += 1)}`)
    if (feita === null) throw new Error('a pista não coube')
    useMapStore.setState({ map: feita.map, past: [], future: [] })
    const pista = (): Prop => {
      const achada = useMapStore.getState().map.props.find((p) => p.mobilia === 'corridaDeAnimais')
      if (achada === undefined) throw new Error('sem pista')
      return achada
    }
    expect(pista().corrida?.semente, 'a semente é a do lugar').toBe(ESCOLHAS.semente)

    const vencedores: number[] = []
    const sementes = new Set<number>()
    for (let vez = 0; vez < 12; vez += 1) {
      const prometido = vencedorDaCorrida(corridaDaPista(pista()))
      darALargada(pista().id)
      const { largada } = pista()
      if (largada === undefined) throw new Error('sem largada')
      sementes.add(largada.corrida.semente)
      vi.advanceTimersByTime(fimDaCorridaMs(largada.corrida) + 3000)
      expect(useToastStore.getState().toasts.at(-1)?.text, `corrida ${vez + 1}`).toContain(`venceu o animal ${prometido + 1}.`)
      vencedores.push(prometido)
    }
    expect(sementes.size).toBe(12)
    expect(new Set(vencedores).size, 'ganhadores diferentes em 12 corridas').toBeGreaterThanOrEqual(4)
    expect(useMapStore.getState().past).toHaveLength(0)
    expect(foiMexido(useMapStore.getState().map, feita.lugar)).toBe(false)

    // Duas pistas postas à mão, sem nada na ficha, também não correm iguais.
    const [a, b] = ['uma', 'outra'].map((id) => corridaDaPista(criarMovel('corridaDeAnimais', { x: 0, y: 0 }, G, id)).semente)
    expect(a).not.toBe(b)
  })

  it('na vista 3/4 a corrida e os bichos andam; a roda e o resto que muda de desenho, não', () => {
    const andaEmTresQuartos = (tipo: TipoMobilia): boolean => podeMexer(criarMovel(tipo, { x: 100, y: 100 }, G, tipo), 'tres-quartos')
    expect(andaEmTresQuartos('corridaDeAnimais')).toBe(true)
    expect(andaEmTresQuartos('bichoDoZoologico')).toBe(true)
    expect(andaEmTresQuartos('rodaGigante')).toBe(false)
  })
})
