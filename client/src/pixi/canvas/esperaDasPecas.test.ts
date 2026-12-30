/** A IMAGEM EXPORTADA ESPERA O DESENHO DAS PEÇAS: só sai com todas prontas, avisa se demora e não fica presa na que não vem. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { comAsPecasProntas } from './esperaDasPecas'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

/** Um raster falso em que cada peça fica pronta no segundo dito (`Infinity` = nunca). */
function comPecas(prontasEm: readonly number[]) {
  const comeco = Date.now()
  const passou = (): number => (Date.now() - comeco) / 1000
  const [aviso, soltarDono] = [{ esperando: vi.fn(), faltaram: vi.fn() }, vi.fn()]
  let segura = false
  const raster = { segurarPedidas: () => void (segura = true), faltam: () => (segura ? prontasEm.filter((s) => s > passou()).length : 0), soltarDono }
  const saiu: { em: number | null } = { em: null }
  const exportar = comAsPecasProntas({ carregar: async () => raster, ensaiar: (noMeio) => noMeio(), fechou: () => false }, aviso, async () => void (saiu.em = passou()))
  return { aviso, soltarDono, saiu, exportar }
}

describe('comAsPecasProntas', () => {
  it('a imagem sai quando a última peça fica pronta; o aviso só vem depois de 3 segundos', async () => {
    const rapida = comPecas([0.5, 2])
    await vi.advanceTimersByTimeAsync(2_500)
    await rapida.exportar
    expect(rapida.saiu.em).toBeGreaterThanOrEqual(2)
    expect(rapida.aviso.esperando).not.toHaveBeenCalled()
    const lenta = comPecas([1, 9])
    await vi.advanceTimersByTimeAsync(8_000)
    expect([lenta.saiu.em, lenta.aviso.esperando.mock.calls.length]).toEqual([null, 1])
    await vi.advanceTimersByTimeAsync(2_000)
    await lenta.exportar
    expect(lenta.saiu.em).toBeGreaterThanOrEqual(9)
    expect(lenta.aviso.faltaram).not.toHaveBeenCalled()
    expect(lenta.soltarDono).toHaveBeenCalledTimes(1)
  })

  it('a peça que não vem não prende a imagem: ela sai e conta quantas faltaram', async () => {
    const presa = comPecas([1, Infinity])
    await vi.advanceTimersByTimeAsync(15_000)
    expect(presa.saiu.em).toBeNull()
    await vi.advanceTimersByTimeAsync(2_000)
    await presa.exportar
    expect(presa.saiu.em).toBeLessThan(18)
    expect(presa.aviso.faltaram).toHaveBeenCalledWith(1)
    expect(presa.soltarDono).toHaveBeenCalledTimes(1)
  })
})
