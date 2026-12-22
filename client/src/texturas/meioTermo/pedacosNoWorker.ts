import { LADO_DO_PEDACO, type ChaoDaTextura, type Pedaco } from './chaoNoMundo'

/**
 * O LADO DA PÁGINA DO WORKER DOS PEDAÇOS DO CHÃO (goal de 22/12/2026, bug 104).
 * Cada pedaço custa de 4 a 8 ms de conta, e o zoom troca de nível várias vezes:
 * no mapa grande, a página gastava 12 dos 16,7 ms do quadro pintando chão.
 * Aqui o pedaço é pintado em `pedacos.worker.ts`, com a MESMA conta
 * (`pintarPedaco`), byte a byte.
 *
 * Um worker só, aberto no primeiro pedido e mantido aberto. Sem `Worker` (o
 * teste no jsdom), ou se ele não abre, quebra ou não diz "pronto" em
 * `ESPERA_DO_WORKER_MS`, `pedacoNoWorker` devolve `null` e a fila de fatias da
 * página (`pixi/pedacosDoChao.ts`) pinta como sempre.
 */

/** O que a página manda: um chão novo, um chão que ela esqueceu, ou o pedido de um pedaço. */
export type RecadoAosPedacos =
  | { readonly tipo: 'chao'; readonly numero: number; readonly chao: ChaoDaTextura }
  | { readonly tipo: 'esquecer'; readonly numero: number }
  | { readonly tipo: 'pedaco'; readonly pedido: number; readonly numero: number; readonly pedaco: Pedaco }

/** O que o worker manda de volta: o aviso de que abriu, ou a resposta de um pedido. */
export type RespostaDosPedacos =
  | { readonly tipo: 'pronto' }
  | { readonly tipo: 'pedaco'; readonly pedido: number; readonly pixels: Uint8ClampedArray }
  | { readonly tipo: 'erro'; readonly pedido: number }

/** O que este arquivo usa do `Worker` do navegador. */
interface CanalDosPedacos {
  postMessage(recado: RecadoAosPedacos): void
  terminate(): void
  onmessage: ((evento: MessageEvent<RespostaDosPedacos>) => void) | null
  onerror: ((evento: ErrorEvent) => void) | null
}

/** Tempo para o worker carregar e dizer "pronto"; passou, ele é dado como quebrado (as fatias assumem). */
const ESPERA_DO_WORKER_MS = 8000
/**
 * Chãos guardados no worker (até 64 MB: o ladrilho maior tem 4). Passou, o mais antigo sai dele e volta se for pedido.
 * Um mapa com mais texturas reenvia chãos a cada volta da vista, e isso não se paga consertar: com 24, medido em
 * 22/12/2026, cada reenvio custa cerca de 1 ms e a CPU por quadro do zoom é a mesma com teto de 16 chãos, 64 ou 96 MB.
 */
export const CHAOS_NO_WORKER = 16

const BYTES_DOS_PIXELS = LADO_DO_PEDACO * LADO_DO_PEDACO * 4

let canal: CanalDosPedacos | null = null
let quebrado = false
let proximoPedido = 1
let proximoChao = 1
let relogioDaEspera: ReturnType<typeof setTimeout> | null = null
const esperando = new Map<number, (pixels: Uint8ClampedArray | null) => void>()
/** Os chãos que o worker tem agora, do mais antigo ao mais novo. */
const noWorker = new Map<ChaoDaTextura, number>()

/** O mesmo chão noutro objeto: cada pintura do mapa monta o dela, com o mesmo ladrilho lido. */
function mesmoChao(a: ChaoDaTextura, b: ChaoDaTextura): boolean {
  return a.ladrilho === b.ladrilho && a.ladoNoMundo === b.ladoNoMundo && a.semente === b.semente && a.torcao === b.torcao && a.manchas === b.manchas && a.vida === b.vida
}

/** O worker não serve: fecha, e todo pedido em espera recebe `null` (vai para as fatias). */
function desistir(): void {
  quebrado = true
  if (relogioDaEspera !== null) clearTimeout(relogioDaEspera)
  relogioDaEspera = null
  if (canal !== null) {
    canal.onmessage = null
    canal.onerror = null
    canal.terminate()
  }
  canal = null
  noWorker.clear()
  const pendentes = [...esperando.values()]
  esperando.clear()
  for (const resolver of pendentes) resolver(null)
}

function receber({ data: resposta }: MessageEvent<RespostaDosPedacos>): void {
  if (resposta.tipo === 'pronto') {
    if (relogioDaEspera !== null) clearTimeout(relogioDaEspera)
    relogioDaEspera = null
    return
  }
  const resolver = esperando.get(resposta.pedido)
  if (resolver === undefined) return
  esperando.delete(resposta.pedido)
  // Tamanho errado não vai à tela: as fatias refazem.
  resolver(resposta.tipo === 'pedaco' && resposta.pixels.length === BYTES_DOS_PIXELS ? resposta.pixels : null)
}

function canalAberto(): CanalDosPedacos | null {
  if (quebrado || canal !== null) return canal
  if (typeof Worker === 'undefined') {
    quebrado = true
    return null
  }
  try {
    // O `new URL(..., import.meta.url)` é o que o Vite reconhece para empacotar o worker à parte.
    const novo: CanalDosPedacos = new Worker(new URL('./pedacos.worker.ts', import.meta.url), { type: 'module' })
    novo.onmessage = receber
    novo.onerror = (evento) => {
      // O erro vira a volta às fatias: sem isto o navegador o repete no console como erro não tratado.
      evento.preventDefault()
      desistir()
    }
    canal = novo
    relogioDaEspera = setTimeout(desistir, ESPERA_DO_WORKER_MS)
  } catch {
    // Ex.: o navegador recusa o worker (CSP, arquivo que não carrega).
    quebrado = true
  }
  return canal
}

/** O número do chão no worker; o que ele ainda não tem vai junto, antes do pedido. */
function numeroDoChao(aberto: CanalDosPedacos, chao: ChaoDaTextura): number {
  for (const [outro, sabido] of noWorker) if (mesmoChao(outro, chao)) return sabido
  const numero = proximoChao
  proximoChao += 1
  aberto.postMessage({ tipo: 'chao', numero, chao })
  noWorker.set(chao, numero)
  if (noWorker.size > CHAOS_NO_WORKER) {
    const [maisAntigo] = noWorker
    noWorker.delete(maisAntigo[0])
    aberto.postMessage({ tipo: 'esquecer', numero: maisAntigo[1] })
  }
  return numero
}

/** Os bytes do pedaço, pintados no worker; `null` = sem worker: quem pediu pinta em fatias. */
export function pedacoNoWorker(chao: ChaoDaTextura, pedaco: Pedaco): Promise<Uint8ClampedArray | null> | null {
  const aberto = canalAberto()
  if (aberto === null) return null
  const pedido = proximoPedido
  proximoPedido += 1
  return new Promise((resolver) => {
    esperando.set(pedido, resolver)
    try {
      aberto.postMessage({ tipo: 'pedaco', pedido, numero: numeroDoChao(aberto, chao), pedaco })
    } catch {
      esperando.delete(pedido)
      resolver(null)
    }
  })
}
