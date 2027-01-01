/** O FIO DA CONTA (P35): o worker da cidade, um só, dividido entre os gestos do mestre (`fazerACidade.ts`), a cidade pronta (`obra.ts`) e o Construtor (`stores/construtor`). */
import type { PedidoDaCidade, VoltaDaConta } from '../../regras/cidade/conta.worker'
import type { PedidoDaObra } from '../../regras/cidade/pronta/atender'
import type { PedidoDoConstrutor } from '../../regras/construtor/atender'

interface OuvinteDoFio {
  readonly aoVoltar: (volta: VoltaDaConta) => void
  /** O worker quebrou, e o que estava com ele se faz na página. */
  readonly aoQuebrar: () => void
}

let worker: Worker | null = null
let semWorker = typeof Worker === 'undefined'
const ouvintes: OuvinteDoFio[] = []

export const ouvirOFio = (ouvinte: OuvinteDoFio): void => {
  ouvintes.push(ouvinte)
}

function abrir(): Worker | null {
  if (semWorker) return null
  if (worker !== null) return worker
  try {
    worker = new Worker(new URL('../../regras/cidade/conta.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    semWorker = true
    return null
  }
  worker.onmessage = (evento: MessageEvent<VoltaDaConta>) => {
    for (const { aoVoltar } of ouvintes) aoVoltar(evento.data)
  }
  worker.onerror = (evento) => {
    // O worker que não carrega não cala a ferramenta: a mesma conta corre aqui (segura a tela, mas sai).
    evento.preventDefault()
    worker?.terminate()
    worker = null
    semWorker = true
    for (const { aoQuebrar } of ouvintes) aoQuebrar()
  }
  return worker
}

/** Manda ao worker; `false` = não há worker, e quem pediu faz a conta aqui. */
export function mandarAoFio(pedido: PedidoDaCidade | PedidoDaObra | PedidoDoConstrutor): boolean {
  const fio = abrir()
  fio?.postMessage(pedido)
  return fio !== null
}

export const outraSemente = (): number => crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000
