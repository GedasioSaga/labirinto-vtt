/**
 * FAZER A BASE: a planta sai fora da tela (o worker) e as peças entram no mapa em levas, um quadro para cada uma, num passo só do desfazer. A planta
 * não depende do mapa: se o mestre mexeu enquanto ela era feita, a base se acerta ao mapa de agora. Trocou de cena, ela não entra. O clique ou a
 * tecla dele no meio das levas põe o resto na hora: gesto nenhum começa num mapa pela metade.
 */
import type { PedidoDaBase, VoltaDaBase } from '../../regras/marinha/conta.worker'
import type { PlantaDaBase } from '../../regras/marinha/obra'
import type { OndeCai } from '../../regras/lugares/terrenoLivre'
import { nomeDaBase } from '../../regras/marinha/escolhas'
import { baseDeNovo } from '../../regras/marinha/guardando'
import { ladosVirados } from '../../regras/marinha/levantar'
import { plantaDaBase } from '../../regras/marinha/planta'
import type { EscolhasDaBase } from '../../types/mapa/marinha'
import { escolhasDaBase, useFerramentaDaMarinha } from '../ferramentaDaMarinha'
import { criarPegada } from '../lugares/naMaoComConta'
import type { ModoDeRefazer } from '../mapa/fatiaDosLugares'
import type { BaseFeita, RecusaDaBase } from '../mapa/fatiaDaMarinha'
import { levarAoFim, umQuadro } from '../mapa/levasNaTela'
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

async function naMesmaCena(escolhas: EscolhasDaBase, por: (planta: PlantaDaBase) => BaseFeita | RecusaDaBase | Promise<VoltaDoPedido>): Promise<VoltaDoPedido> {
  const { map: { id: cena }, pisoAtivo } = useMapStore.getState()
  const planta = await planejar(escolhas)
  // A planta acabou de chegar do worker: levantá-la é outra tarefa.
  await umQuadro()
  const agora = useMapStore.getState()
  if (agora.map.id !== cena || agora.pisoAtivo !== pisoAtivo) return 'cenaTrocada'
  const volta = await por(planta)
  if (typeof volta !== 'string') await levarAoFim()
  return volta
}

export const porABase = (escolhas: EscolhasDaBase, onde: OndeCai, nome: string): Promise<VoltaDoPedido> =>
  naMesmaCena(escolhas, (planta) => useMapStore.getState().porBase(escolhas, planta, onde, nome, true))

/**
 * De novo com estas escolhas. Guardando, a planta de antes também é feita, e a base de antes se levanta num quadro só dela: é com ela que se vê o que o
 * mestre mexeu.
 */
export async function refazerABase(id: string, escolhas: EscolhasDaBase, nome?: string, modo: ModoDeRefazer = 'guardando'): Promise<VoltaDoPedido> {
  const { map } = useMapStore.getState()
  const era = modo === 'guardando' ? map.basesDaMarinha?.find((b) => b.id === id) : undefined
  const deAntes = era === undefined ? null : planejar(escolhasDaBase(era))
  return naMesmaCena(escolhas, async (planta) => {
    const nasceu = era === undefined || deAntes === null ? undefined : baseDeNovo(map, era, await deAntes)
    if (nasceu !== undefined) await umQuadro()
    if (useMapStore.getState().map.id !== map.id) return 'cenaTrocada'
    return useMapStore.getState().refazerBase(id, escolhas, planta, nome, true, nasceu)
  })
}

/** A base das escolhas da tela vai para a mão, do tamanho que ela terá; o que se passa aqui a põe onde ele clicar. */
export const pegarABase = criarPegada({
  dono: 'base',
  ferramenta: useFerramentaDaMarinha,
  medir: async (escolhas: EscolhasDaBase) => {
    const { largura, altura } = await planejar(escolhas)
    return { largura, altura }
  },
  sombraDe: ({ entrada }, medidas) => ({ lados: ladosVirados(medidas, entrada), porta: { lado: entrada, nome: 'portão' }, desniveis: [0] }),
  nomeDe: nomeDaBase,
  virarPara: (entrada) => useFerramentaDaMarinha.getState().mudar({ entrada }),
})
