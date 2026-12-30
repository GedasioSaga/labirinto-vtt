/** A IMAGEM EXPORTADA ESPERA O DESENHO DAS PEÇAS: só sai com todas prontas, avisa se demora e não fica presa na que não vem. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { avisarMoveisDesenhados } from '../../texturas/desenhado/moveis'
import { pedirImagemDoMovel } from '../../texturas/moveisDeImagem/carregador'
import type { Prop } from '../../types/map'
import { RasterDosMoveis } from '../rasterDosMoveis'
import { comAsPecasProntas } from './esperaDasPecas'

vi.mock('../../texturas/moveisDeImagem/carregador', () => ({ pedirImagemDoMovel: vi.fn(), pedirImagemPintada: vi.fn() }))

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const ESCALA_DA_IMAGEM = 3
const barril: Prop = { id: 'b', src: '', x: 0, y: 0, width: 35, height: 35, linkedMapPath: null, mobilia: 'barril' }
/** O móvel de imagem: o desenho dele é um arquivo que chega pela rede. */
const mesaDaTaverna: Prop = { id: 'm', src: '', x: 90, y: 0, width: 100, height: 100, linkedMapPath: null, mobilia: 'mesaRedondaDeSeis' }

/** Exporta com o raster de verdade, um barril e uma mesa cujo arquivo chega no segundo dito (`Infinity` = nunca). */
function comAMesaNoSegundo(chegaEm: number) {
  const comeco = Date.now()
  const passou = (): number => (Date.now() - comeco) / 1000
  vi.mocked(pedirImagemDoMovel).mockImplementation(() => (passou() >= chegaEm ? { w: 4, h: 4, px: new Uint8ClampedArray(64).fill(255) } : 'esperando'))
  if (Number.isFinite(chegaEm)) setTimeout(avisarMoveisDesenhados, chegaEm * 1000)
  const raster = new RasterDosMoveis()
  const donos = [barril, mesaDaTaverna].map((peca) => ({ peca }))
  /** Uma passada por peça, como no editor; devolve quantas têm o desenho pronto nesta escala. */
  const pintar = (escala: number): number =>
    donos.filter((dono) => {
      raster.abrirPassada(dono, () => void pintar(1))
      const imagem = raster.imagemParaDesenhar(dono.peca, escala, 1)
      raster.fecharPassada()
      return imagem !== null && imagem.pedida.pronta
    }).length
  const ensaiar = (noMeio: () => void): void => {
    pintar(ESCALA_DA_IMAGEM)
    noMeio()
    pintar(1)
  }
  const aviso = { esperando: vi.fn(), faltaram: vi.fn() }
  const saiu: { em: number | null; prontas: number } = { em: null, prontas: 0 }
  const exportar = comAsPecasProntas({ carregar: async () => raster, ensaiar, fechou: () => false }, aviso, async () => {
    saiu.em = passou()
    saiu.prontas = pintar(ESCALA_DA_IMAGEM)
  })
  return { aviso, saiu, exportar }
}

describe('comAsPecasProntas', () => {
  it('a imagem sai quando a última peça fica pronta, também a que é um arquivo; o aviso só vem depois de 3 segundos', async () => {
    const rapida = comAMesaNoSegundo(1)
    await vi.advanceTimersByTimeAsync(2_900)
    await rapida.exportar
    expect(rapida.saiu.em).toBeGreaterThanOrEqual(1)
    expect(rapida.saiu.prontas).toBe(2)
    expect(rapida.aviso.esperando).not.toHaveBeenCalled()
    // Perto do limite de 15 segundos parada: o arquivo que chegou ainda tem o tempo dele para virar desenho.
    const lenta = comAMesaNoSegundo(14.9)
    await vi.advanceTimersByTimeAsync(14_000)
    expect([lenta.saiu.em, lenta.aviso.esperando.mock.calls.length]).toEqual([null, 1])
    await vi.advanceTimersByTimeAsync(3_000)
    await lenta.exportar
    expect(lenta.saiu.em).toBeGreaterThanOrEqual(14.9)
    expect(lenta.saiu.prontas).toBe(2)
    expect(lenta.aviso.faltaram).not.toHaveBeenCalled()
  })

  it('a peça que não vem não prende a imagem: ela sai e conta quantas faltaram', async () => {
    const presa = comAMesaNoSegundo(Infinity)
    await vi.advanceTimersByTimeAsync(14_000)
    expect(presa.saiu.em).toBeNull()
    await vi.advanceTimersByTimeAsync(4_000)
    await presa.exportar
    expect(presa.saiu.em).toBeLessThan(18)
    expect(presa.saiu.prontas).toBe(1)
    expect(presa.aviso.faltaram).toHaveBeenCalledWith(1)
  })
})
