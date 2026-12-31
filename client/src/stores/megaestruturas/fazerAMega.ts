/**
 * FAZER A MEGAESTRUTURA: a planta sai fora da tela (o worker) e as peças entram no mapa em levas, um quadro para cada uma, num passo só do desfazer.
 * O mesmo jeito das bases da Marinha (`../marinha/fazerABase.ts`): se a cena trocou enquanto ela era feita, ela não entra; o clique ou a tecla no
 * meio das levas põe o resto na hora, e gesto nenhum começa num mapa pela metade.
 */
import { TETO_DO_NOME_DA_MEGA } from '../../lib/doMapFile/megaestruturasDoArquivo'
import { escolhasDoVeiculo, type CidadeNoMapa } from '../../regras/megaestruturas/cidadeNoMapa'
import type { PedidoDaConta, VoltaDaConta } from '../../regras/megaestruturas/conta.worker'
import { comOTipoDeMega, nomeDaMega } from '../../regras/megaestruturas/escolhas'
import type { PlantaDaMega } from '../../regras/megaestruturas/obra'
import { plantaDaMega } from '../../regras/megaestruturas/planta'
import type { Token } from '../../types/map'
import type { EscolhasDaMega } from '../../types/mapa/megaestruturas'
import { useAdventureStore } from '../adventureStore'
import { useFerramentaDasMegas } from '../ferramentaDasMegas'
import type { MegaFeita, RecusaDaMega } from '../mapa/fatiaDasMegas'
import { useMapStore } from '../mapStore'

let worker: Worker | null = null
let semWorker = typeof Worker === 'undefined'
let contador = 0
const esperando = new Map<number, { readonly escolhas: EscolhasDaMega; readonly entregar: (planta: PlantaDaMega) => void }>()

function abrir(): Worker | null {
  if (semWorker || worker !== null) return worker
  try {
    worker = new Worker(new URL('../../regras/megaestruturas/conta.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    semWorker = true
    return null
  }
  worker.onmessage = ({ data: { numero, planta } }: MessageEvent<VoltaDaConta>) => {
    esperando.get(numero)?.entregar(planta)
    esperando.delete(numero)
  }
  worker.onerror = (evento) => {
    // O worker que não carrega não cala o botão: a mesma conta corre aqui (segura a tela, mas sai).
    evento.preventDefault()
    worker?.terminate()
    worker = null
    semWorker = true
    for (const { escolhas, entregar } of esperando.values()) entregar(plantaDaMega(escolhas))
    esperando.clear()
  }
  return worker
}

function planejar(escolhas: EscolhasDaMega): Promise<PlantaDaMega> {
  const fio = abrir()
  if (fio === null) return Promise.resolve(plantaDaMega(escolhas))
  contador += 1
  const numero = contador
  return new Promise((entregar) => {
    esperando.set(numero, { escolhas, entregar })
    fio.postMessage({ numero, escolhas } satisfies PedidoDaConta)
  })
}

export type VoltaDoPedidoDaMega = MegaFeita | RecusaDaMega | 'cenaTrocada'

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
  const { proximaLevaDaMega, acabarAMega } = useMapStore.getState()
  const gestos = ['pointerdown', 'keydown'] as const // as const: nomes de evento da janela
  for (const gesto of gestos) window.addEventListener(gesto, acabarAMega, { capture: true })
  try {
    await umQuadro()
    while (proximaLevaDaMega()) await umQuadro()
  } finally {
    for (const gesto of gestos) window.removeEventListener(gesto, acabarAMega, { capture: true })
  }
}

async function naMesmaCena(escolhas: EscolhasDaMega, por: (planta: PlantaDaMega) => MegaFeita | RecusaDaMega): Promise<VoltaDoPedidoDaMega> {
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

export type VoltaDaCidade = (Omit<CidadeNoMapa, 'map'> & { readonly comConves: boolean }) | RecusaDaMega | 'cenaTrocada'

/** A cidade que anda: o veículo neste mapa e o convés numa cena nova. Num mapa que ainda não é de uma aventura, só o veículo: criar cena ali pede o arquivo dele, e isso é da ficha. */
export async function porACidade(escolhas: EscolhasDaMega, alvo: { readonly x: number; readonly y: number }, nome: string): Promise<VoltaDaCidade> {
  const { id: cena } = useMapStore.getState().map
  const planta = await planejar(escolhas)
  await umQuadro()
  if (useMapStore.getState().map.id !== cena) return 'cenaTrocada'
  const posta = useMapStore.getState().porCidadeQueAnda(escolhas, alvo, nome)
  if (typeof posta === 'string') return posta
  const { adventure, criarMapaDeDentro } = useAdventureStore.getState()
  return { ...posta, comConves: adventure !== null && criarMapaDeDentro(posta.tokenId, `${posta.nome} por dentro`, null, { escolhas, planta, nome: posta.nome }) !== null }
}

/** O convés de uma cidade que já está no mapa, com o tamanho, o estado e a cor do veículo. `false` = não deu. */
export async function porOConves(token: Token, nome: string, caminhoDoMapa: string | null): Promise<boolean> {
  const escolhas = escolhasDoVeiculo(token, comOTipoDeMega(useFerramentaDasMegas.getState().escolhas, 'cidadeQueAnda'))
  if (escolhas === null) return false
  const { id: cena } = useMapStore.getState().map
  const planta = await planejar(escolhas)
  if (useMapStore.getState().map.id !== cena) return false
  const doNome = token.name.trim() === '' ? nomeDaMega(escolhas) : token.name.trim().slice(0, TETO_DO_NOME_DA_MEGA)
  return useAdventureStore.getState().criarMapaDeDentro(token.id, nome, caminhoDoMapa, { escolhas, planta, nome: doNome }) !== null
}

export const porAMega = (escolhas: EscolhasDaMega, alvo: { readonly x: number; readonly y: number }, nome: string): Promise<VoltaDoPedidoDaMega> =>
  naMesmaCena(escolhas, (planta) => useMapStore.getState().porMega(escolhas, planta, alvo, nome, true))

export const refazerAMega = (id: string, escolhas: EscolhasDaMega, nome?: string): Promise<VoltaDoPedidoDaMega> =>
  naMesmaCena(escolhas, (planta) => useMapStore.getState().refazerMega(id, escolhas, planta, nome, true))
