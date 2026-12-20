import { afterEach, describe, expect, it, vi } from 'vitest'
import { Ticker, type Renderer } from 'pixi.js'
import { criarAguaDoMapa, ESPERA_DO_CAMPO_MS } from './aguaDoMapa'
import type { Agua } from '../types/map'

/**
 * A ÁGUA NO ARRASTO (20/12/2026, "a agua ta desaparecendo" e a imagem 24 do dono: o retângulo da seleção num lugar e
 * a água desenhada ~1,5 casa acima). O arrasto muda a água a cada movimento da mão, e a espera do campo recomeçava a
 * cada mudança: enquanto a mão mexia, o campo nunca era refeito e a água ficava no lugar antigo.
 */

vi.mock('./aquecerPrograma', () => ({
  // A placa do teste não compila: o campo é feito e "sobe" (conta em `medidas.campos`) sem textura nenhuma.
  aquecerPrograma: () => Promise.resolve(false),
  programaPronto: () => false,
}))

/** Um passo do arrasto ao vivo (`moveSelectionLive`): a mão manda um a cada ~50 ms. */
const PASSO_DO_ARRASTO_MS = 50
/** Quanto dura o arrasto do teste. */
const ARRASTO_MS = 1000

const rioEm = (y: number): Agua => ({ id: 'rio', tipo: 'rio', cor: '#336699', largura: 2, pontos: [{ x: 0, y }, { x: 400, y }] })

afterEach(() => {
  vi.useRealTimers()
})

describe('aguaDoMapa: a água acompanha o arrasto', () => {
  it('com a mão mexendo sem parar, o campo é refeito durante o arrasto (não só depois de soltar)', async () => {
    vi.useFakeTimers()
    const renderer = {} as Renderer // teste: o renderer só passa adiante para o `aquecerPrograma`, trocado acima
    const ticker = new Ticker()
    const agua = criarAguaDoMapa({ renderer, ticker, pedir: () => undefined, reducedMotion: () => true })
    agua.atualizar({ cena: 'c1', aguas: [rioEm(100)], grid: 50 })
    await vi.advanceTimersByTimeAsync(ESPERA_DO_CAMPO_MS)
    expect(agua.medidas.campos, 'premissa: a cena nova faz o primeiro campo').toBe(1)
    for (let t = PASSO_DO_ARRASTO_MS; t <= ARRASTO_MS; t += PASSO_DO_ARRASTO_MS) {
      agua.atualizar({ cena: 'c1', aguas: [rioEm(100 + t / 10)], grid: 50 })
      await vi.advanceTimersByTimeAsync(PASSO_DO_ARRASTO_MS)
    }
    const noArrasto = agua.medidas.campos - 1
    // Soltou: o último lugar chega depois da espera.
    await vi.advanceTimersByTimeAsync(ESPERA_DO_CAMPO_MS * 2)
    const depois = agua.medidas.campos
    agua.destruir()
    ticker.destroy()
    expect(noArrasto, 'campos refeitos durante 1 s de arrasto').toBeGreaterThanOrEqual(2)
    expect(depois, 'ao soltar, mais um com o lugar final').toBeGreaterThan(1 + noArrasto)
  })
})
