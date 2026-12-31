import { afterEach, describe, expect, it, vi } from 'vitest'
import { Graphics } from 'pixi.js'
import { ESPERAS_DA_TENTATIVA_MS } from '../lib/tentarDeNovo'
import type { Prop } from '../types/map'
import { drawPropSilhouettes, trocarCarregadorDoRasterNoTeste } from './drawPropSilhouettes'
import { RasterDosMoveis, trocarRasterNoTeste } from './rasterDosMoveis'

/**
 * O chunk do Meio-Termo dos móveis (o import dinâmico de `rasterDosMoveis.ts`)
 * pode falhar ao carregar: rede caindo, versão nova publicada no meio da
 * sessão. A peça nova (MT4) pede esse chunk em todo mapa, com a chave de obra
 * desligada. Falhou: o pedido se repete sozinho, cada vez mais espaçado, e quem
 * se pintou na mancha se repinta quando ele chega ou quando se desiste (fica o
 * desenho de linhas). Antes, a falha soltava quem esperava: no mapa parado a
 * mancha ficava para sempre (25/12/2026).
 */

type ModuloDoRaster = typeof import('./rasterDosMoveis')

function vaso(extra: Partial<Prop> = {}): Prop {
  return { id: 'v', src: '', x: 100, y: 100, width: 25, height: 25, linkedMapPath: null, mobilia: 'vaso', mobiliaCor: '#8a5a46', ...extra }
}

function acoes(g: Graphics): string[] {
  return g.context.instructions.map((i) => i.action)
}

function rasterComFila(): () => void {
  const fatias: (() => void)[] = []
  trocarRasterNoTeste(new RasterDosMoveis({ agendar: (fatia) => fatias.push(fatia) }))
  return () => {
    while (fatias.length > 0) fatias.shift()?.()
  }
}

const falhaDoChunk = (): Promise<ModuloDoRaster> => Promise.reject(new Error('Failed to fetch dynamically imported module'))

afterEach(() => {
  trocarCarregadorDoRasterNoTeste(null)
  trocarRasterNoTeste(null)
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it.each([
  ['um desenho por peça (o mestre)', 12, 1],
  ['um desenho com todas (o jogador)', 1, 30],
])('um mapa cheio de peças novas se pinta um tanto por quadro, e nenhuma fica para trás: %s', async (_quem, desenhos, pecas) => {
  rasterComFila()
  const modulo = await import('./rasterDosMoveis')
  let agora = 0
  let contas = 0
  const contadas = new Set<string>()
  vi.spyOn(performance, 'now').mockImplementation(() => agora)
  const quadros: FrameRequestCallback[] = []
  vi.stubGlobal('requestAnimationFrame', (passo: FrameRequestCallback) => quadros.push(passo))
  // No relógio de mentira, a mancha nova custa 5 ms, e repintar a que já foi contada, 1 ms.
  const manchaDoMovel: ModuloDoRaster['manchaDoMovel'] = (prop, cabe) => {
    const nome = prop.id ?? ''
    if (!contadas.has(nome) && cabe?.() === false) return 'depois'
    agora += contadas.has(nome) ? 1 : 5
    contas += contadas.has(nome) ? 0 : 1
    contadas.add(nome)
    return modulo.manchaDoMovel(prop)
  }
  trocarCarregadorDoRasterNoTeste(() => Promise.resolve({ ...modulo, manchaDoMovel }))
  for (let i = 0; i < desenhos; i += 1) drawPropSilhouettes(new Graphics(), Array.from({ length: pecas }, (_, j) => vaso({ id: `v${i}-${j}` })), 1, 1)
  await vi.waitFor(() => expect(contas).toBeGreaterThan(0))
  const porQuadro = [contas]
  while (quadros.length > 0 && porQuadro.length < 100) {
    const antes = contas
    agora += 16
    for (const passo of quadros.splice(0)) passo(agora)
    porQuadro.push(contas - antes)
  }
  vi.unstubAllGlobals()
  expect(contas).toBe(desenhos * pecas)
  expect(Math.max(...porQuadro)).toBeLessThanOrEqual(2)
})

describe('drawPropSilhouettes quando o chunk do raster falha', () => {
  it('falhou uma vez e ninguém mexeu no mapa: chega sozinho e a mancha vira imagem', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const rodar = rasterComFila()
    const modulo = await import('./rasterDosMoveis')
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    const carregar = vi.fn<() => Promise<ModuloDoRaster>>().mockImplementationOnce(falhaDoChunk).mockResolvedValue(modulo)
    trocarCarregadorDoRasterNoTeste(carregar)
    const g = new Graphics()
    drawPropSilhouettes(g, [vaso()], 1, 1)
    await vi.advanceTimersByTimeAsync(0)
    // A mancha de quem espera o motor, nenhuma imagem.
    expect(acoes(g)).toEqual(['fill'])

    await vi.advanceTimersByTimeAsync(ESPERAS_DA_TENTATIVA_MS[0])
    expect(carregar).toHaveBeenCalledTimes(2)
    rodar()
    expect(acoes(g)).toEqual(['texture'])
  })

  it('falha sempre: tenta um tanto de vezes, sai da mancha para as linhas e não martela a rede', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    rasterComFila()
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    const carregar = vi.fn<() => Promise<ModuloDoRaster>>(falhaDoChunk)
    trocarCarregadorDoRasterNoTeste(carregar)
    const g = new Graphics()
    // A câmera anda e repinta: nenhuma pintura gasta tentativa.
    for (let pintura = 0; pintura < 6; pintura += 1) {
      drawPropSilhouettes(g, [vaso(), vaso({ id: 'w', x: 200 })], 1, 1)
      await vi.advanceTimersByTimeAsync(0)
    }
    expect(carregar).toHaveBeenCalledTimes(1)
    expect(acoes(g)).not.toContain('stroke')

    for (const espera of ESPERAS_DA_TENTATIVA_MS) await vi.advanceTimersByTimeAsync(espera)
    expect(carregar).toHaveBeenCalledTimes(ESPERAS_DA_TENTATIVA_MS.length + 1)
    expect(acoes(g)).toContain('stroke')

    drawPropSilhouettes(g, [vaso()], 1, 1)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(carregar).toHaveBeenCalledTimes(ESPERAS_DA_TENTATIVA_MS.length + 1)
  })
})
