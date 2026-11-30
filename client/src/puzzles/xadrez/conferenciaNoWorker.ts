import type { SeloDoXadrez, XadrezDoPuzzle } from '../tipos'
import type { Conferencia } from './xadrez'

/**
 * O LADO DA PÁGINA DA CONFERÊNCIA LONGA (30/11, 2ª leva): abre o worker,
 * manda o tabuleiro e entrega a resposta. Como `balanceadorNoWorker.ts`: um
 * worker por pedido, a promessa nunca rejeita, e o Cancelar fecha o worker (a
 * busca é uma conta só, sem pausa: fechar é o único jeito de parar).
 */

export interface CanalDaConferencia {
  postMessage(pedido: { xadrez: XadrezDoPuzzle }): void
  terminate(): void
  onmessage: ((evento: MessageEvent) => void) | null
  onerror: ((evento: ErrorEvent) => void) | null
}

export type SaidaDaConferencia =
  | { ok: true; conferencia: Conferencia; selo: SeloDoXadrez | null; trabalho: number; ms: number }
  | { ok: false; motivo: 'cancelado' | 'falhou'; detalhe: string }

export interface ConferenciaNoWorker {
  saida: Promise<SaidaDaConferencia>
  cancelar(): void
}

export function abrirWorkerDaConferencia(): CanalDaConferencia {
  // O `new URL(..., import.meta.url)` é o que o Vite reconhece para empacotar o worker à parte (o molde de `balanceadorNoWorker.ts`).
  return new Worker(new URL('./conferencia.worker.ts', import.meta.url), { type: 'module' })
}

function ehConferencia(valor: unknown): valor is Conferencia {
  if (typeof valor !== 'object' || valor === null) return false
  const valida = Reflect.get(valor, 'valida')
  return valida === true ? typeof Reflect.get(valor, 'minimo') === 'number' : valida === false && typeof Reflect.get(valor, 'motivo') === 'string'
}

/** A resposta do worker, conferida campo a campo; `null` = forma inválida. O selo é relido pelo `lerXadrez` de quem o grava. */
function lerResposta(dado: unknown): SaidaDaConferencia | null {
  if (typeof dado !== 'object' || dado === null) return null
  if (Reflect.get(dado, 'tipo') === 'erro') return { ok: false, motivo: 'falhou', detalhe: String(Reflect.get(dado, 'motivo')) }
  const conferencia: unknown = Reflect.get(dado, 'conferencia')
  const selo: unknown = Reflect.get(dado, 'selo')
  if (Reflect.get(dado, 'tipo') !== 'conferida' || !ehConferencia(conferencia)) return null
  const numero = (chave: string) => {
    const valor: unknown = Reflect.get(dado, chave)
    return typeof valor === 'number' && Number.isFinite(valor) ? valor : 0
  }
  return { ok: true, conferencia, selo: typeof selo === 'object' && selo !== null ? (selo as SeloDoXadrez) : null, trabalho: numero('trabalho'), ms: numero('ms') }
}

export function conferirNoWorker(xadrez: XadrezDoPuzzle, abrir: () => CanalDaConferencia = abrirWorkerDaConferencia): ConferenciaNoWorker {
  let encerrar: (fim: SaidaDaConferencia) => void = () => undefined
  const saida = new Promise<SaidaDaConferencia>((resolver) => {
    let canal: CanalDaConferencia
    try {
      canal = abrir()
    } catch (erro) {
      resolver({ ok: false, motivo: 'falhou', detalhe: erro instanceof Error ? erro.message : String(erro) })
      return
    }
    let aberto = true
    encerrar = (fim) => {
      if (!aberto) return
      aberto = false
      canal.onmessage = null
      canal.onerror = null
      canal.terminate()
      resolver(fim)
    }
    canal.onmessage = (evento) => encerrar(lerResposta(evento.data) ?? { ok: false, motivo: 'falhou', detalhe: 'resposta da conferência com forma inválida' })
    canal.onerror = (evento) => {
      evento.preventDefault()
      encerrar({ ok: false, motivo: 'falhou', detalhe: evento.message || 'o worker da conferência parou com erro' })
    }
    canal.postMessage({ xadrez })
  })
  return { saida, cancelar: () => encerrar({ ok: false, motivo: 'cancelado', detalhe: 'cancelado' }) }
}
