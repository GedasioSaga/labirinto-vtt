import { useEffect, useId, useRef } from 'react'
import type { FormaDoTiro } from '../../regras/canhao'
import type { MunicaoNaMao } from '../../tipos/rede'
import * as R from './rotulosDoCanhao'
import './canhao.css'

/**
 * A BARRA DO CANHÃO PEGO, igual para o mestre e a jogadora: o nome, a guia, Atirar (o toque e o leitor de tela) e Largar.
 * Com a munição ligada, quantas ela tem. Enquanto o canhão não atira (recarregando ou sem munição), o motivo toma o lugar
 * da guia e o Atirar apaga: a barra não muda de altura. Recebe o foco ao pegar, senão o teclado ficaria no botão que sumiu.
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
  const idDaGuia = useId()
  const semMunicao = municao?.tem === 0
  useEffect(() => barra.current?.focus({ preventScroll: true }), [])
  return (
    <div ref={barra} className="lb-canhao-barra" role="group" aria-label={nome} tabIndex={-1}>
      <div className="lb-canhao-barra__texto">
        <strong className="lb-canhao-barra__nome">{nome}</strong>
        {falta > 0 ? (
          <span id={idDaGuia} className="lb-canhao-barra__recarga" role="timer">
            {R.recarregando(falta)}
          </span>
        ) : (
          <span id={idDaGuia} className="lb-canhao-barra__guia" role="status">
            {semMunicao ? R.PECA_MAIS_MUNICAO : forma === 'jato' ? R.GUIA_DO_JATO : R.GUIA_DA_MIRA}
          </span>
        )}
        <span className="lb-canhao-so-leitor">{R.GUIA_DO_TECLADO}</span>
      </div>
      {municao !== undefined && (
        <span className="lb-canhao-barra__municao" data-acabou={semMunicao || undefined} role="status">
          {R.municaoNaBarra(municao.nome, municao.tem)}
        </span>
      )}
      <span className="lb-canhao-so-leitor" aria-live="polite">
        {leitura}
      </span>
      <button type="button" className="lb-btn lb-btn--primary lb-btn--compact" aria-disabled={falta > 0 || semMunicao} aria-describedby={idDaGuia} onClick={onAtirar}>
        {R.ATIRAR}
      </button>
      <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={onLargar}>
        {R.LARGAR} <kbd className="lb-canhao-ficha__tecla">{R.TECLA_LARGAR}</kbd>
      </button>
    </div>
  )
}
