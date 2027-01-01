/**
 * FAZER A BASE: a planta sai fora da tela (o worker) e as peças entram no mapa em levas, um quadro para cada uma, num passo só do desfazer. A planta
 * não depende do mapa: se o mestre mexeu enquanto ela era feita, a base se acerta ao mapa de agora. Trocou de cena, ela não entra. O clique ou a
 * tecla dele no meio das levas põe o resto na hora: gesto nenhum começa num mapa pela metade.
 */
import type { PedidoDaBase, VoltaDaBase } from '../../regras/marinha/conta.worker'
import type { PlantaDaBase } from '../../regras/marinha/obra'
import type { OndeCai } from '../../regras/lugares/terrenoLivre'
import { nomeDaBase } from '../../regras/marinha/escolhas'
import { ladosVirados } from '../../regras/marinha/levantar'
import { plantaDaBase } from '../../regras/marinha/planta'
import type { EscolhasDaBase } from '../../types/mapa/marinha'
import { ENTRADAS_DO_LUGAR } from '../../types/mapa/lugares'
import { useFerramentaDaMarinha } from '../ferramentaDaMarinha'
import type { BaseFeita, RecusaDaBase } from '../mapa/fatiaDaMarinha'
import { levarAoFim, umQuadro } from '../mapa/levasNaTela'
import { useMapStore } from '../mapStore'
import { useSombraDoLugar, type LugarNaMao } from '../sombraDoLugarStore'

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

export const porABase = (escolhas: EscolhasDaBase, onde: OndeCai, nome: string): Promise<VoltaDoPedido> =>
  naMesmaCena(escolhas, (planta) => useMapStore.getState().porBase(escolhas, planta, onde, nome, true))

export const refazerABase = (id: string, escolhas: EscolhasDaBase, nome?: string): Promise<VoltaDoPedido> =>
  naMesmaCena(escolhas, (planta) => useMapStore.getState().refazerBase(id, escolhas, planta, nome, true))

/** A base das escolhas da tela vai para a mão, do tamanho que ela terá; `por` a põe onde ele clicar. */
export async function pegarABase(por: LugarNaMao['por']): Promise<void> {
  const { escolhas, nome, mudar } = useFerramentaDaMarinha.getState()
  const { map: { id: cena }, activeTool } = useMapStore.getState()
  const jaNaMao = useSombraDoLugar.getState().naMao?.dono === 'base'
  const planta = await planejar(escolhas)
  const agora = useMapStore.getState()
  // No meio da conta ele desistiu, trocou de cena ou mudou outra escolha: a sombra de agora é outra.
  if (useFerramentaDaMarinha.getState().escolhas !== escolhas || agora.map.id !== cena || agora.activeTool !== activeTool || (jaNaMao && useSombraDoLugar.getState().naMao?.dono !== 'base')) return
  useSombraDoLugar.getState().pegar({
    dono: 'base', nome: nome.trim() === '' ? nomeDaBase(escolhas) : nome.trim(), lados: ladosVirados(planta, escolhas.entrada), porta: { lado: escolhas.entrada, nome: 'portão' }, desniveis: [0], por,
    girar: () => mudar({ entrada: ENTRADAS_DO_LUGAR[(escolhas.entrada + 1) % ENTRADAS_DO_LUGAR.length] }),
  })
}

// Mudar uma escolha com a base na mão muda a sombra.
useFerramentaDaMarinha.subscribe((agora, antes) => {
  const { naMao } = useSombraDoLugar.getState()
  if (agora.escolhas !== antes.escolhas && naMao?.dono === 'base') void pegarABase(naMao.por)
})
