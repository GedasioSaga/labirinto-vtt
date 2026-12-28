import { useId, useRef, useState } from 'react'
import { travelClock, travelLine, undoableTravelIds, type TravelLogEntry } from '../lib/travelLog'
import { irParaAMesa } from './livro/irPara'
import { LinkDoLivro } from './livro/LinkDoLivro'

export interface TravelLogSectionProps {
  /** A mais nova em cima (como a ponte entrega). */
  entries: TravelLogEntry[]
  /** "Desfazer" da última viagem de um jogador. `false` = não deu, e a linha mostra o aviso. */
  onUndo(entryId: string): boolean
  /** Dentro da ficha "Diário de viagens" (página Mesa): o título é o da ficha. */
  semTitulo?: boolean
}

export const TRAVEL_LOG_TITLE = 'Diário de viagens'
export const TRAVEL_LOG_EMPTY = 'Nenhuma viagem ainda.'
export const TRAVEL_UNDO_FAILED = 'Não deu para desfazer: a ficha ou a cena mudou desde a viagem. Use "Enviar para cena" no Grupo.'

/**
 * DIÁRIO DE VIAGENS (G15), na aba Jogo, logo abaixo do Grupo: quem foi para
 * onde e quando, uma linha por viagem, a mais nova em cima. "Desfazer" só na
 * última viagem de cada jogador — desfazer uma do meio deixaria a ficha numa
 * cena de onde ela já saiu. Só o mestre vê: nada disto vai ao jogador.
 */
export function TravelLogSection({ entries, onUndo, semTitulo = false }: TravelLogSectionProps) {
  const headingId = useId()
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const sectionRef = useRef<HTMLElement | null>(null)
  const [failedId, setFailedId] = useState<string | null>(null)
  const undoable = undoableTravelIds(entries)

  const undo = (entryId: string) => {
    if (!onUndo(entryId)) {
      setFailedId(entryId)
      return
    }
    setFailedId(null)
    // A linha desfeita sai com o botão que tinha o foco: o teclado volta ao título do diário (na ficha, ao diário), não ao topo da página.
    requestAnimationFrame(() => (semTitulo ? sectionRef.current : headingRef.current)?.focus())
  }

  return (
    <section
      ref={sectionRef}
      className="lb-party lb-travel-log"
      aria-labelledby={semTitulo ? undefined : headingId}
      aria-label={semTitulo ? TRAVEL_LOG_TITLE : undefined}
      tabIndex={semTitulo ? -1 : undefined}
    >
      {!semTitulo && (
        <h3 id={headingId} ref={headingRef} className="lb-eyebrow" tabIndex={-1}>
          {TRAVEL_LOG_TITLE}
        </h3>
      )}
      {entries.length === 0 ? (
        <p className="lb-label">{TRAVEL_LOG_EMPTY}</p>
      ) : (
        <ul className="lb-party__list">
          {entries.map((entry) => (
            <li key={entry.id} className="lb-travel-log__item">
              <div className="lb-travel-log__row">
                {/* O espaço é do texto: sem ele o leitor de tela e a cópia leem "22:10Ana". */}
                <span className="lb-travel-log__line">
                  <time className="lb-travel-log__time" dateTime={new Date(entry.at).toISOString()}>
                    {travelClock(entry.at)}
                  </time>{' '}
                  {travelLine(entry)}
                </span>
                {undoable.has(entry.id) && (
                  <button
                    type="button"
                    className="lb-btn lb-btn--ghost"
                    aria-label={`Desfazer a viagem de ${entry.tokenName}: ${entry.fromSceneName} → ${entry.toSceneName}`}
                    onClick={() => undo(entry.id)}
                  >
                    Desfazer
                  </button>
                )}
              </div>
              {failedId === entry.id && (
                <>
                  <p className="lb-room__error" role="alert">
                    {TRAVEL_UNDO_FAILED}
                  </p>
                  <LinkDoLivro rotulo="Ir para Grupo" aoClicar={irParaAMesa('grupo')} />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
