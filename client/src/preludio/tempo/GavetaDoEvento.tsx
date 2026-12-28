import type { ReactNode, Ref } from 'react'
import { dataPorExtenso } from '../../lib/preparo/faixaDoTempo'
import type { Evento, Verbete } from '../../lib/preparo/tipos'
import type { MesDoCalendario } from '../../regras/calendario/tipos'
import { Chips } from './CartaoDoEvento'

/**
 * A GAVETA DA FAIXA DO TEMPO: o evento aberto por cima da faixa, que não muda de
 * tamanho. À direita quando há largura; embaixo no painel estreito (`faixa.css`).
 * Dentro dela cabem o evento, a lista de um "+N" e o formulário de sempre.
 */

const ICONE_DE_FECHAR = (
  <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <path d="M5.5 5.5l9 9M14.5 5.5l-9 9" />
  </svg>
)

interface GavetaProps {
  nome: string
  /** O formulário tem o próprio Cancelar: sem o ✕, ninguém fecha um evento por salvar sem querer. */
  aoFechar: (() => void) | null
  caixa: Ref<HTMLElement>
  children: ReactNode
}

export function Gaveta({ nome, aoFechar, caixa, children }: GavetaProps) {
  return (
    <aside ref={caixa} className="fd-gaveta" aria-label={nome}>
      {aoFechar !== null && (
        <button type="button" className="gr-bt gr-bt--p gr-bt--ic fd-gaveta__fechar" aria-label="Fechar" title="Fechar (Esc)" onClick={aoFechar}>
          {ICONE_DE_FECHAR}
        </button>
      )}
      {children}
    </aside>
  )
}

interface EventoNaGavetaProps {
  evento: Evento
  /** `null` = o evento ainda não tem data nesta linha. */
  era: string | null
  meses: readonly MesDoCalendario[]
  verbetes: ReadonlyMap<string, Verbete>
  editavel: boolean
  aoEditar: () => void
  aoIr: (verbete: Verbete) => void
}

export function EventoNaGaveta({ evento, era, meses, verbetes, editavel, aoEditar, aoIr }: EventoNaGavetaProps) {
  return (
    <div className="fd-ev">
      <p className="fd-ev__quando">{era === null ? 'Sem data' : `${dataPorExtenso(evento.quando, meses)}, ${era}`}</p>
      <h3 className="fd-ev__tit">{evento.titulo || 'Evento sem título'}</h3>
      {evento.resumo !== '' && <p className="fd-ev__resumo">{evento.resumo}</p>}
      <Chips evento={evento} verbetes={verbetes} aoIr={aoIr} />
      {editavel && (
        <button type="button" className="gr-bt gr-bt--p gr-bt--latao fd-ev__editar" data-abrir={evento.id} onClick={aoEditar}>
          Editar
        </button>
      )}
    </div>
  )
}

interface PilhaNaGavetaProps {
  eventos: readonly Evento[]
  meses: readonly MesDoCalendario[]
  aoEscolher: (eventoId: string) => void
  /** `null` = estão todos na mesma data: chegar perto não os separa. */
  aoChegarPerto: (() => void) | null
}

export function PilhaNaGaveta({ eventos, meses, aoEscolher, aoChegarPerto }: PilhaNaGavetaProps) {
  return (
    <div className="fd-ev">
      <h3 className="fd-ev__tit">{eventos.length} eventos juntos aqui</h3>
      <ul className="fd-pilha">
        {eventos.map((evento) => (
          <li key={evento.id}>
            <button type="button" className={`fd-pilha__um${evento.segredo ? ' fd-pilha__um--segredo' : ''}`} onClick={() => aoEscolher(evento.id)}>
              <span className="fd-pilha__tit">{evento.titulo || 'Evento sem título'}</span>
              <span className="fd-pilha__quando">{dataPorExtenso(evento.quando, meses)}</span>
            </button>
          </li>
        ))}
      </ul>
      {aoChegarPerto !== null && (
        <button type="button" className="gr-bt gr-bt--p gr-bt--latao fd-ev__editar" onClick={aoChegarPerto}>
          Chegar perto para separar
        </button>
      )}
    </div>
  )
}
