/**
 * FAZER O VULCÃO sem segurar a tela (31/12/2026): a conta corre no worker e entra no mapa num passo só do desfazer. Se o relevo, a água ou os
 * carimbos mudaram enquanto ela corria, é refeita sobre o de agora: o vulcão não apaga o que o mestre acabou de pôr.
 */
import { alturasDoAndar, type RelevoNoMapa } from '../regras/relevo/noMapa'
import type { VulcaoAoFio, VulcaoDoFio } from '../regras/relevo/vulcao.worker'
import { porVulcao, type OndeNasce, type PedidoDoVulcao } from '../regras/relevo/vulcao'
import type { MapData } from '../types/map'
import { useMapStore } from './mapStore'
import { plantasEmVigor, usePlantasDoRelevo } from './plantasDoRelevo'

/** O que o vulcão muda no mapa, e só isso volta do worker. */
const MUDA = ['alturas', 'aguas', 'carimbos'] as const // `as const`: cada nome é o de um campo do mapa, e não texto solto
/** Quantas vezes a conta recomeça se o mapa muda no meio dela. */
const TENTATIVAS = 3

type Onde = Pick<OndeNasce, 'lugar' | 'semente'>

let fio: Worker | null = null
let semWorker = typeof Worker === 'undefined'
let numero = 0

function abrir(): Worker | null {
  if (semWorker || fio !== null) return fio
  try {
    fio = new Worker(new URL('../regras/relevo/vulcao.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    semWorker = true
  }
  return fio
}

/** O que a conta não lê e pesa para copiar: o retrato das fichas e a tinta do chão. */
const leve = (map: MapData): MapData => ({ ...map, tokens: map.tokens.map((t) => ({ ...t, image: null })), texturas: undefined })

/** O que não mudou volta a ser o MESMO objeto de antes: quem guarda desenho pela referência não refaz o mapa inteiro. */
function oMesmo<T extends { readonly id: string }>(antes: readonly T[] | undefined, depois: readonly T[]): T[] {
  const deAntes = new Map((antes ?? []).map((v) => [v.id, v]))
  return depois.map((v) => {
    const velho = deAntes.get(v.id)
    return velho !== undefined && JSON.stringify(velho) === JSON.stringify(v) ? velho : v
  })
}

function osMesmosAndares(antes: MapData['alturas'], depois: NonNullable<MapData['alturas']>): NonNullable<MapData['alturas']> {
  return depois.map((andar) => {
    const velho = antes?.find((v) => (v.piso ?? 0) === (andar.piso ?? 0))
    if (velho === undefined) return andar
    return JSON.stringify(velho) === JSON.stringify(andar) ? velho : { ...andar, formas: oMesmo(velho.formas, andar.formas) }
  })
}

/** O mapa de agora com o que a conta mudou. */
function comOFeito(map: MapData, { map: feito }: RelevoNoMapa): MapData {
  const { alturas, aguas, carimbos } = feito
  return {
    ...map,
    ...(alturas === undefined ? {} : { alturas: osMesmosAndares(map.alturas, alturas) }),
    ...(aguas === undefined ? {} : { aguas: oMesmo(map.aguas, aguas) }),
    ...(carimbos === undefined ? {} : { carimbos: oMesmo(map.carimbos, carimbos) }),
  }
}

function contar(map: MapData, piso: number, pedido: PedidoDoVulcao, onde: Onde): Promise<RelevoNoMapa> {
  const naPagina = (): RelevoNoMapa => porVulcao(map, piso, pedido, onde)
  const worker = abrir()
  if (worker === null) return Promise.resolve().then(naPagina)
  numero += 1
  const meu = numero
  return new Promise((entregar, falhar) => {
    worker.addEventListener('message', function chegou({ data }: MessageEvent<VulcaoDoFio>) {
      if (data.numero !== meu) return
      worker.removeEventListener('message', chegou)
      entregar({ ...data.feito, map: comOFeito(map, data.feito) })
    })
    worker.onerror = (evento) => {
      // O worker que não carrega não cala o botão: a mesma conta corre aqui (segura a tela, mas sai).
      evento.preventDefault()
      worker.terminate()
      fio = null
      semWorker = true
      try {
        entregar(naPagina())
      } catch (erro) {
        falhar(erro)
      }
    }
    worker.postMessage({ numero: meu, map: leve(map), piso, pedido, onde } satisfies VulcaoAoFio)
  })
}

/** Com a chave das árvores desligada neste andar, o vulcão também nasce sem as queimadas. */
const semArvoresAqui = (map: MapData, piso: number): boolean => plantasEmVigor(alturasDoAndar(map, piso)?.cara, usePlantasDoRelevo.getState().escolhidas).arvores === 0

/** O vulcão no andar em edição. `null` = o cadeado segurou, o mestre trocou de cena ou o mapa não parou de mudar. */
export async function fazerOVulcao(pedido: PedidoDoVulcao, onde: Onde): Promise<Omit<RelevoNoMapa, 'map'> | null> {
  const { map: noComeco, pisoAtivo: piso } = useMapStore.getState()
  for (let tenta = 0; tenta < TENTATIVAS; tenta += 1) {
    const { map } = useMapStore.getState()
    const feito = await contar(map, piso, semArvoresAqui(map, piso) ? { ...pedido, arvores: 0 } : pedido, onde)
    const agora = useMapStore.getState()
    if (agora.map.id !== noComeco.id || agora.pisoAtivo !== piso) return null
    if (MUDA.some((campo) => agora.map[campo] !== map[campo])) continue
    return agora.noRelevo((m) => ({ ...feito, map: { ...m, alturas: feito.map.alturas, ...(feito.map.aguas === undefined ? {} : { aguas: feito.map.aguas }), ...(feito.map.carimbos === undefined ? {} : { carimbos: feito.map.carimbos }) } }))
  }
  return null
}
