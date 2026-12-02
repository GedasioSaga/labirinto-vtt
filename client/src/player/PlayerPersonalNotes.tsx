import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { PERSONAL_NOTE_MAX_LENGTH, cleanNoteText } from './personalNotes'

export interface PersonalNoteDraftProps {
  /** Texto já limpo (uma linha, até 40), nunca vazio. */
  onSave(text: string): void
  onCancel(): void
}

/**
 * O cartão que pede o texto da anotação, logo depois do toque no mapa. Abre
 * com o foco no campo (quem tocou para anotar vai digitar); Enter salva,
 * Escape e "Cancelar" desistem. Vazio não salva: o campo fica marcado e diz o
 * que falta.
 */
export function PersonalNoteDraft({ onSave, onCancel }: PersonalNoteDraftProps) {
  const [text, setText] = useState('')
  const [error, setError] = useState(false)
  const titleId = useId()
  const fieldId = useId()
  const hintId = useId()
  const errorId = useId()
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true })
  }, [])

  // Escape desiste mesmo com o foco no campo: o campo é do próprio cartão.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onCancel])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const clean = cleanNoteText(text)
    if (clean === '') {
      setError(true)
      inputRef.current?.focus({ preventScroll: true })
      return
    }
    onSave(clean)
  }

  const remaining = PERSONAL_NOTE_MAX_LENGTH - text.length

  return (
    <section className="pp-note pp-note-draft" aria-labelledby={titleId}>
      <h2 id={titleId} className="pp-note__title">
        Nova anotação
      </h2>
      <form className="pp-field" onSubmit={submit} noValidate>
        <label className="pp-label" htmlFor={fieldId}>
          O que anotar
        </label>
        <input
          ref={inputRef}
          id={fieldId}
          className="pp-input"
          type="text"
          value={text}
          maxLength={PERSONAL_NOTE_MAX_LENGTH}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${errorId} ${hintId}` : hintId}
          onChange={(event) => {
            setText(event.target.value)
            // O erro some assim que o valor fica válido.
            if (error && cleanNoteText(event.target.value) !== '') setError(false)
          }}
        />
        {error && (
          <p id={errorId} className="pp-error" role="alert">
            Escreva a anotação.
          </p>
        )}
        <p id={hintId} className="pp-note__hint">
          <span aria-live="polite">Faltam {remaining}</span> · Só você vê. Fica guardada neste aparelho.
        </p>
        <div className="pp-note-draft__actions">
          <button type="submit" className="pp-button">
            Salvar
          </button>
          <button type="button" className="pp-button" onClick={onCancel}>
            Cancelar
          </button>
        </div>
      </form>
    </section>
  )
}
