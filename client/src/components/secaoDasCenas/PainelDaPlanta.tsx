import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { SceneListItem } from '../../stores/adventureStore'

/** Um jogador na lista do "Revelar planta para…". */
export interface PlanPlayer {
  playerId: string
  name: string
}

/** O aviso depois de "Revelar": para quantos, ou por que não deu. */
export function planRevealFeedbackText(granted: number | null): string {
  if (granted === null) return 'Não deu para revelar: a mesa online não está aberta.'
  if (granted === 0) return 'Nenhum jogador recebeu: a cena ou os jogadores não estão mais na mesa online.'
  return granted === 1 ? 'Planta revelada para 1 jogador' : `Planta revelada para ${granted} jogadores`
}

export const PLAN_KNOWN_HINT = 'Quem chegar vê paredes, salas e portas. Teto fechado e zona oculta continuam escondidos. Desligar não apaga o que já foi mostrado.'

interface PlanPanelProps {
  scene: SceneListItem
  onTogglePlanKnown(known: boolean): void
  players?: readonly PlanPlayer[]
  onReveal?: (playerIds: string[]) => void
  onClose(): void
}

/**
 * A planta de uma cena, dentro da linha dela: "Planta conhecida por todos" e,
 * com a sala aberta, "Revelar planta para…" com uma caixa por jogador. Vale
 * mesmo em cena vazia: quem ganhou vê a planta quando chegar. Esc fecha.
 */
export function PlanPanel({ scene, onTogglePlanKnown, players, onReveal, onClose }: PlanPanelProps) {
  const knownId = useId()
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set())
  const knownRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    knownRef.current?.focus()
  }, [])

  const toggle = (playerId: string) => {
    setChosen((previous) => {
      const next = new Set(previous)
      if (next.has(playerId)) next.delete(playerId)
      else next.add(playerId)
      return next
    })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape') return
    // Esc fecha; não pode chegar ao canvas (Esc lá troca a ferramenta).
    event.preventDefault()
    event.stopPropagation()
    onClose()
  }

  const reveal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (onReveal === undefined || chosen.size === 0) return
    // Na ordem da sala, não na ordem em que o mestre marcou.
    onReveal((players ?? []).filter((p) => chosen.has(p.playerId)).map((p) => p.playerId))
  }

  return (
    <div className="lb-cenas__planta" onKeyDown={onKeyDown}>
      <label className="lb-gather__item" htmlFor={knownId}>
        <input
          id={knownId}
          ref={knownRef}
          type="checkbox"
          className="lb-gather__check"
          checked={scene.planKnownByAll === true}
          onChange={(event) => onTogglePlanKnown(event.target.checked)}
        />
        Planta conhecida por todos
      </label>
      <p className="lb-label">{PLAN_KNOWN_HINT}</p>
      {onReveal !== undefined && (
        <form onSubmit={reveal}>
          <fieldset className="lb-cenas__planta-quem">
            <legend className="lb-label">Revelar planta para…</legend>
            {players === undefined || players.length === 0 ? (
              <p className="lb-label">Nenhum jogador na mesa online.</p>
            ) : (
              <>
                {players.map((player) => (
                  <label key={player.playerId} className="lb-gather__item">
                    <input type="checkbox" className="lb-gather__check" checked={chosen.has(player.playerId)} onChange={() => toggle(player.playerId)} />
                    {player.name}
                  </label>
                ))}
                {chosen.size === 0 && <p className="lb-label">Marque ao menos um jogador.</p>}
              </>
            )}
          </fieldset>
          <div className="lb-cenas__acoes">
            <button type="button" className="lb-btn lb-btn--ghost" onClick={onClose}>
              Fechar
            </button>
            {players !== undefined && players.length > 0 && (
              <button type="submit" className="lb-btn lb-btn--primary" disabled={chosen.size === 0}>
                Revelar
              </button>
            )}
          </div>
        </form>
      )}
      {onReveal === undefined && (
        <div className="lb-cenas__acoes">
          <button type="button" className="lb-btn lb-btn--ghost" onClick={onClose}>
            Fechar
          </button>
        </div>
      )}
    </div>
  )
}
