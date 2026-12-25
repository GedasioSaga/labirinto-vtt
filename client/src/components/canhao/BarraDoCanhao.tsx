import { useEffect, useRef } from 'react'
import type { FormaDoTiro } from '../../regras/canhao'
import type { MunicaoNaMao } from '../../tipos/rede'
import * as R from './rotulosDoCanhao'
import './canhao.css'

/**
 * A BARRA DO CANHÃO PEGO, igual para o mestre e a jogadora: o nome, a guia, Atirar (o toque e o leitor de tela) e Largar.
 * Com a recarga ligada, os segundos que faltam; com a munição, quantas ela tem. Recebe o foco ao pegar, senão o teclado
 * ficaria no botão que sumiu.
 */
export interface BarraDoCanhaoProps {
  readonly nome: string
  readonly forma: FormaDoTiro
  readonly leitura: string
  /** Os segundos até o canhão atirar de novo (0 = pronto). */
  readonly falta: number
  /** Só na jogadora, com a munição ligada. */
  readonly municao?: MunicaoNaMao
  readonly onAtirar: () => void
  readonly onLargar: () => void
}

export function BarraDoCanhao({ nome, forma, leitura, falta, municao, onAtirar, onLargar }: BarraDoCanhaoProps) {
  const barra = useRef<HTMLDivElement | null>(null)
  useEffect(() => barra.current?.focus({ preventScroll: true }), [])
  return (
    <div ref={barra} className="lb-canhao-barra" role="group" aria-label={nome} tabIndex={-1}>
      <div className="lb-canhao-barra__texto" role="status">
        <strong className="lb-canhao-barra__nome">{nome}</strong>
        <span className="lb-canhao-barra__guia">{forma === 'jato' ? R.GUIA_DO_JATO : R.GUIA_DA_MIRA}</span>
        <span className="lb-canhao-so-leitor">{R.GUIA_DO_TECLADO}</span>
      </div>
      {municao !== undefined && (
        <span className="lb-canhao-barra__municao" data-acabou={municao.tem === 0 || undefined} role="status">
          {R.municaoNaBarra(municao.nome, municao.tem)}
        </span>
      )}
      {falta > 0 && (
        <span className="lb-canhao-barra__recarga" role="timer">
          {R.recarregando(falta)}
        </span>
      )}
      <span className="lb-canhao-so-leitor" aria-live="polite">
        {leitura}
      </span>
      <button type="button" className="lb-btn lb-btn--primary lb-btn--compact" onClick={onAtirar}>
        {R.ATIRAR}
      </button>
      <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={onLargar}>
        {R.LARGAR} <kbd className="lb-canhao-ficha__tecla">{R.TECLA_LARGAR}</kbd>
      </button>
    </div>
  )
}
