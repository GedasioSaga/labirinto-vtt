import { useEffect, useRef } from 'react'
import type { FormaDoTiro } from '../../regras/canhao'
import * as R from './rotulosDoCanhao'
import './canhao.css'

/**
 * A BARRA DO CANHÃO PEGO, igual para o mestre e a jogadora: o nome, a guia, Atirar (o toque e o leitor de tela) e Largar.
 * Ela recebe o foco ao pegar, senão o teclado ficaria no botão que sumiu.
 */
export function BarraDoCanhao({ nome, forma, leitura, onAtirar, onLargar }: { nome: string; forma: FormaDoTiro; leitura: string; onAtirar: () => void; onLargar: () => void }) {
  const barra = useRef<HTMLDivElement | null>(null)
  useEffect(() => barra.current?.focus({ preventScroll: true }), [])
  return (
    <div ref={barra} className="lb-canhao-barra" role="group" aria-label={nome} tabIndex={-1}>
      <div className="lb-canhao-barra__texto" role="status">
        <strong className="lb-canhao-barra__nome">{nome}</strong>
        <span className="lb-canhao-barra__guia">{forma === 'jato' ? R.GUIA_DO_JATO : R.GUIA_DA_MIRA}</span>
        <span className="lb-canhao-so-leitor">{R.GUIA_DO_TECLADO}</span>
      </div>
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
