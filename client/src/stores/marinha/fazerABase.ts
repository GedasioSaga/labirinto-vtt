/**
 * FAZER A BASE: a planta sai fora da tela (o worker) e as peças entram no mapa em levas, um quadro para cada uma, num passo só do desfazer. A planta
 * não depende do mapa: se o mestre mexeu enquanto ela era feita, a base se acerta ao mapa de agora. Trocou de cena, ela não entra. O clique ou a
 * tecla dele no meio das levas põe o resto na hora: gesto nenhum começa num mapa pela metade.
 */
import type { PedidoDaBase, VoltaDaBase } from '../../regras/marinha/conta.worker'
import type { PlantaDaBase } from '../../regras/marinha/obra'
import { plantaDaBase } from '../../regras/marinha/planta'
import type { EscolhasDaBase } from '../../types/mapa/marinha'
import type { BaseFeita, RecusaDaBase } from '../mapa/fatiaDaMarinha'
import { useMapStore } from '../mapStore'

let worker: Worker | null = null
let semWorker = typeof Worker === 'undefined'
let contador = 0
const esperando = new Map<number, { readonly escolhas: EscolhasDaBase; readonly entregar: (planta: PlantaDaBase) => void }>()

function abrir(): Worker | null {
  if (semWorker || worker !== null) return worker
  try {
    worker = new Worker(new URL('../../regras/marinha/conta.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    semWorker = true
    return null
  }
  worker.onmessage = ({ data: { numero, planta } }: MessageEvent<VoltaDaBase>) => {
    esperando.get(numero)?.entregar(planta)
    esperando.delete(numero)
  }
  worker.onerror = (evento) => {
    // O worker que não carrega não cala o botão: a mesma conta corre aqui (segura a tela, mas sai).
    evento.preventDefault()
    worker?.terminate()
    worker = null
    semWorker = true
    for (const { escolhas, entregar } of esperando.values()) entregar(plantaDaBase(escolhas))
    esperando.clear()
  }
  return worker
}

function planejar(escolhas: EscolhasDaBase): Promise<PlantaDaBase> {
  const fio = abrir()
  if (fio === null) return Promise.resolve(plantaDaBase(escolhas))
  contador += 1
  const numero = contador
  return new Promise((entregar) => {
    esperando.set(numero, { escolhas, entregar })
    fio.postMessage({ numero, escolhas } satisfies PedidoDaBase)
  })
}

export type VoltaDoPedido = BaseFeita | RecusaDaBase | 'cenaTrocada'

const SEM_QUADRO_MS = 120
/** Um quadro na tela e uma tarefa nova. A janela escondida não tem quadro: aí vale o relógio. */
const umQuadro = (): Promise<void> =>
  new Promise((pronto) => {
    const relogio = setTimeout(pronto, SEM_QUADRO_MS)
    requestAnimationFrame(() => {
      clearTimeout(relogio)
      setTimeout(pronto, 0)
    })
  })

async function levarAoFim(): Promise<void> {
  const { proximaLevaDaBase, acabarABase } = useMapStore.getState()
  const gestos = ['pointerdown', 'keydown'] as const // as const: nomes de evento da janela
  for (const gesto of gestos) window.addEventListener(gesto, acabarABase, { capture: true })
  try {
    await umQuadro()
    while (proximaLevaDaBase()) await umQuadro()
  } finally {
    for (const gesto of gestos) window.removeEventListener(gesto, acabarABase, { capture: true })
  }
}

async function naMesmaCena(escolhas: EscolhasDaBase, por: (planta: PlantaDaBase) => BaseFeita | RecusaDaBase): Promise<VoltaDoPedido> {
  const { map: { id: cena }, pisoAtivo } = useMapStore.getState()
  const planta = await planejar(escolhas)
  // A planta acabou de chegar do worker: levantá-la é outra tarefa.
  await umQuadro()
  const agora = useMapStore.getState()
  if (agora.map.id !== cena || agora.pisoAtivo !== pisoAtivo) return 'cenaTrocada'
  const volta = por(planta)
  if (typeof volta !== 'string') await levarAoFim()
  return volta
}

export const porABase = (escolhas: EscolhasDaBase, alvo: { readonly x: number; readonly y: number }, nome: string): Promise<VoltaDoPedido> =>
  naMesmaCena(escolhas, (planta) => useMapStore.getState().porBase(escolhas, planta, alvo, nome, true))

export const refazerABase = (id: string, escolhas: EscolhasDaBase, nome?: string): Promise<VoltaDoPedido> =>
  naMesmaCena(escolhas, (planta) => useMapStore.getState().refazerBase(id, escolhas, planta, nome, true))
