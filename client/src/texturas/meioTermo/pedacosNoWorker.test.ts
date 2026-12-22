import { afterEach, describe, expect, it, vi } from 'vitest'
import { pintarPedaco, type ChaoDaTextura, type Pedaco } from './chaoNoMundo'
import type { RecadoAosPedacos, RespostaDosPedacos } from './pedacosNoWorker'

/**
 * O PEDAÇO DO CHÃO NO WORKER (bug 104, 22/12/2026): o código do worker de
 * verdade, do outro lado de uma cópia estruturada, dá os mesmos bytes da
 * página; e o worker que quebra devolve a pintura à página, sem deixar pedido
 * sem resposta.
 */

/** A thread do outro lado, no mesmo processo: o que atravessa é uma cópia. */
class WorkerNoMesmoLugar {
  static aberto: WorkerNoMesmoLugar | null = null
  onmessage: ((evento: MessageEvent<RespostaDosPedacos>) => void) | null = null
  onerror: ((evento: ErrorEvent) => void) | null = null
  readonly recados: RecadoAosPedacos[] = []
  ouvir: ((evento: { data: RecadoAosPedacos }) => void) | null = null
  fechado = false
  constructor() {
    WorkerNoMesmoLugar.aberto = this
  }
  postMessage(recado: RecadoAosPedacos): void {
    this.recados.push(recado)
    this.ouvir?.({ data: structuredClone(recado) })
  }
  terminate(): void {
    this.fechado = true
  }
}

const PIXELS = Uint8ClampedArray.from({ length: 16 * 16 * 4 }, (_, i) => (i % 4 === 3 ? 255 : (i * 37) % 256))
const chao = (): ChaoDaTextura => ({ ladrilho: LADRILHO, ladoNoMundo: 192, semente: 7, torcao: 0.15, manchas: true })
const LADRILHO = { lado: 16, pixels: PIXELS }
const PEDACO: Pedaco = { i: 3, j: -2, nivel: 1 }

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
  WorkerNoMesmoLugar.aberto = null
})

describe('pedaço do chão no worker', () => {
  it('os bytes são os da página, o mesmo chão viaja uma vez só, e quebrado devolve null a quem espera e a quem pedir depois', async () => {
    vi.stubGlobal('Worker', WorkerNoMesmoLugar)
    const { pedacoNoWorker } = await import('./pedacosNoWorker')
    const primeiro = pedacoNoWorker(chao(), PEDACO)
    const worker = WorkerNoMesmoLugar.aberto
    if (worker === null) throw new Error('o worker não abriu')
    // O módulo do worker fala por `self`: aqui, as mensagens dele vão ao `onmessage` da página.
    vi.stubGlobal('self', {
      addEventListener: (_tipo: string, ouvir: (evento: { data: RecadoAosPedacos }) => void) => {
        worker.ouvir = ouvir
      },
      postMessage: (data: RespostaDosPedacos) => worker.onmessage?.(new MessageEvent('message', { data })),
    })
    await import('./pedacos.worker')
    for (const recado of worker.recados) worker.ouvir?.({ data: structuredClone(recado) })
    expect(await primeiro).toEqual(pintarPedaco(chao(), PEDACO))
    // Cada pintura do mapa monta o objeto do chão de novo: o ladrilho não viaja outra vez.
    expect(await pedacoNoWorker(chao(), { ...PEDACO, i: 4 })).toEqual(pintarPedaco(chao(), { ...PEDACO, i: 4 }))
    expect(worker.recados.map((r) => r.tipo)).toEqual(['chao', 'pedaco', 'pedaco'])

    worker.ouvir = null
    const semResposta = pedacoNoWorker(chao(), PEDACO)
    worker.onerror?.(new ErrorEvent('error', { cancelable: true }))
    expect(await semResposta).toBeNull()
    expect(worker.fechado).toBe(true)
    expect(pedacoNoWorker(chao(), PEDACO)).toBeNull()
  })
})
