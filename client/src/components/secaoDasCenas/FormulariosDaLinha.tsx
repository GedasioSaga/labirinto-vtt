import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { SceneDeletionInfo } from '../../stores/adventureStore'
import { orphanPinsText, goesWithSceneText, insideScenesText, deleteBlockedText } from './textos'

/** Valor do "Mover para…" que quer dizer "primeiro nível" (id de cena de aventura nunca é vazio). */
const FIRST_LEVEL = ''

interface DeleteConfirmProps {
  sceneName: string
  info: SceneDeletionInfo
  onConfirm(): void
  onCancel(): void
}

/** Uma cena para onde a do "Mover para…" pode ir, com o caminho no nome (duas "Taverna" não se confundem). */
export interface MoveOption {
  id: string
  label: string
}

interface MoveFormProps {
  sceneName: string
  options: readonly MoveOption[]
  /** Onde ela está hoje: vem escolhido, e escolher o mesmo não move nada. */
  currentParentId: string | null
  onMove(parentId: string | null): void
  onCancel(): void
}

/**
 * "Apagar cena…": confirmação na própria linha, no molde da de "Dar a…" do
 * painel Sala. Começa no botão seguro; com alguém na cena, diz quem e o
 * Apagar fica desligado — mandar o grupo para outra cena vem antes.
 */
export function DeleteConfirm({ sceneName, info, onConfirm, onCancel }: DeleteConfirmProps) {
  const titleId = useId()
  const blocked = info.blockers.length > 0
  return (
    <div
      role="alertdialog"
      aria-modal="false"
      aria-labelledby={titleId}
      className="lb-cenas__apagar"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        // Esc é desta confirmação: não chega aos atalhos do editor.
        event.preventDefault()
        event.stopPropagation()
        onCancel()
      }}
    >
      <p id={titleId} className="lb-cenas__apagar-titulo">
        Apagar {sceneName}?
      </p>
      <p>{goesWithSceneText(info.fichas ?? 0)}</p>
      <p>{orphanPinsText(info.orphanPins)}</p>
      {info.inside > 0 && <p>{insideScenesText(info.inside)}</p>}
      {blocked && <p className="lb-cenas__apagar-bloqueio">{deleteBlockedText(info.blockers)}</p>}
      <div className="lb-cenas__acoes">
        <button type="button" className="lb-btn lb-btn--danger" disabled={blocked} onClick={onConfirm}>
          Apagar
        </button>
        {/* Foco começa no botão seguro (convenção de confirmação destrutiva). */}
        <button type="button" className="lb-btn lb-btn--ghost" autoFocus onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  )
}

/**
 * "Mover para…": o caminho sem arrasto (teclado, leitor de tela, touchpad
 * difícil), dentro da linha como o recado. Lista nativa — setas, inicial e
 * leitor de tela de graça — já na pasta de hoje; Enter na lista ou "Mover"
 * move; Esc cancela. A cena e as de dentro dela não estão na lista: não dá
 * para pôr uma pasta dentro de si mesma.
 */
export function MoveForm({ sceneName, options, currentParentId, onMove, onCancel }: MoveFormProps) {
  const fieldId = useId()
  const current = currentParentId ?? FIRST_LEVEL
  const [choice, setChoice] = useState(current)
  const fieldRef = useRef<HTMLSelectElement | null>(null)
  const unchanged = choice === current

  useEffect(() => {
    fieldRef.current?.focus()
  }, [])

  const move = () => {
    if (!unchanged) onMove(choice === FIRST_LEVEL ? null : choice)
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    move()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Escape') {
      // Esc fecha sem mover; não pode chegar ao canvas (lá ele larga a seleção).
      event.preventDefault()
      event.stopPropagation()
      onCancel()
      return
    }
    // A lista nativa não envia o formulário no Enter: aqui ela envia, como um campo de texto.
    if (event.key === 'Enter' && event.target instanceof HTMLSelectElement) {
      event.preventDefault()
      move()
    }
  }

  return (
    <form className="lb-cenas__mover" aria-label={`Mover ${sceneName}`} onSubmit={submit} onKeyDown={onKeyDown}>
      <label className="lb-label" htmlFor={fieldId}>
        Mover {sceneName} para dentro de
      </label>
      <select id={fieldId} ref={fieldRef} className="lb-input" value={choice} onChange={(event) => setChoice(event.target.value)}>
        <option value={FIRST_LEVEL}>Nenhuma (primeiro nível)</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <div className="lb-cenas__acoes">
        <button type="button" className="lb-btn lb-btn--ghost" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="lb-btn lb-btn--primary" disabled={unchanged}>
          Mover
        </button>
      </div>
    </form>
  )
}
