import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { ScenePerson, SceneRoom } from '../../lib/party'

/** Sem ninguém para marcar (lista estável: o estado inicial do formulário lê dela). */
export const NO_PEOPLE: readonly ScenePerson[] = []

export interface NoteFormProps {
  /** O rótulo do campo: diz para quem vai o recado. */
  label: string
  /**
   * Quem está na cena agora. Vazio ou ausente = ninguém para escolher: vai para
   * a cena inteira (no Grupo, para o jogador da linha).
   */
  people?: readonly ScenePerson[]
  /** `playerIds` só quando o mestre escolheu entre os presentes. */
  onSend(text: string, playerIds?: string[]): void
  onCancel(): void
}

/** Os atalhos "Quem está em: <sala>": cada Sala onde há alguém, sem repetir, na ordem das bolinhas. */
export function roomShortcuts(people: readonly ScenePerson[]): SceneRoom[] {
  const seen = new Map<string, SceneRoom>()
  for (const person of people) {
    for (const room of person.rooms ?? []) if (!seen.has(room.id)) seen.set(room.id, room)
  }
  return [...seen.values()]
}

/**
 * "Quem recebe": uma marca por jogador presente (a bolinha na cor da ficha e o
 * nome), "Todos" com estado misto e os atalhos por sala. Caixa de marcar
 * nativa: clique no nome, no quadrado e Espaço alternam igual.
 */
function RecipientPicker({ people, chosen, onChange }: { people: readonly ScenePerson[]; chosen: ReadonlySet<string>; onChange(next: Set<string>): void }) {
  const allRef = useRef<HTMLInputElement | null>(null)
  const count = people.filter((p) => chosen.has(p.playerId)).length
  const all = count === people.length
  const some = count > 0 && !all

  useEffect(() => {
    if (allRef.current !== null) allRef.current.indeterminate = some
  }, [some])

  return (
    <fieldset className="lb-cenas__quem">
      <legend className="lb-label">Quem recebe</legend>
      <label className="lb-cenas__escolha">
        <input ref={allRef} type="checkbox" checked={all} onChange={() => onChange(all ? new Set() : new Set(people.map((p) => p.playerId)))} />
        Todos
      </label>
      {people.map((person) => (
        <label key={person.playerId} className="lb-cenas__escolha">
          <input
            type="checkbox"
            checked={chosen.has(person.playerId)}
            onChange={() => {
              const next = new Set(chosen)
              if (!next.delete(person.playerId)) next.add(person.playerId)
              onChange(next)
            }}
          />
          <span className="lb-cenas__pessoa" aria-hidden="true" style={{ background: person.color }} />
          {person.name}
        </label>
      ))}
      {roomShortcuts(people).map((room) => (
        <button
          key={room.id}
          type="button"
          className="lb-cenas__atalho"
          onClick={() => onChange(new Set(people.filter((p) => p.rooms?.some((r) => r.id === room.id) === true).map((p) => p.playerId)))}
        >
          Quem está em: {room.name}
        </button>
      ))}
    </fieldset>
  )
}

/**
 * O recado de uma cena (ou de um jogador, no Grupo), dentro da linha dela: um campo de texto curto e
 * "Enviar"/"Cancelar", no molde do "Mandar para…" do Grupo. Enter comum quebra
 * linha (é um recado, pode ter duas frases); Ctrl+Enter envia; Esc cancela.
 * Com gente na cena, o mestre escolhe quem recebe e o botão diz quantos.
 */
export function FormularioDoRecado({ label, people = NO_PEOPLE, onSend, onCancel, max }: NoteFormProps & { max: number }) {
  const fieldId = useId()
  const emptyHintId = useId()
  const [text, setText] = useState('')
  // Abre com todos marcados: o recado da cena inteira continua a um Enviar de distância.
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(people.map((p) => p.playerId)))
  const fieldRef = useRef<HTMLTextAreaElement | null>(null)
  const empty = text.trim().length === 0
  const choosing = people.length > 0
  // Filtra pelos presentes de AGORA: quem saiu da cena com o campo aberto não conta.
  const recipients = people.filter((p) => chosen.has(p.playerId)).map((p) => p.playerId)
  const noOneChosen = choosing && recipients.length === 0
  // Todos os presentes marcados = o recado da cena inteira (botão "Enviar", sem lista):
  // vira o recado da cena e chega também a quem entrar depois, como antes da escolha existir.
  const wholeScene = !choosing || recipients.length === people.length
  const canSend = !empty && !noOneChosen

  useEffect(() => {
    fieldRef.current?.focus()
  }, [])

  const send = () => {
    if (!canSend) return
    if (wholeScene) onSend(text)
    else onSend(text, recipients)
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    send()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      // Esc fecha sem enviar; não pode chegar ao canvas (Esc lá troca a ferramenta).
      event.preventDefault()
      event.stopPropagation()
      onCancel()
      return
    }
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      send()
    }
  }

  return (
    <form className="lb-cenas__recado" onSubmit={submit}>
      <label className="lb-label" htmlFor={fieldId}>
        {label}
      </label>
      <textarea
        id={fieldId}
        ref={fieldRef}
        className="lb-input lb-cenas__recado-campo"
        rows={3}
        value={text}
        maxLength={max}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
      />
      {choosing && <RecipientPicker people={people} chosen={chosen} onChange={setChosen} />}
      {noOneChosen && (
        <p id={emptyHintId} className="lb-cenas__recado-vazio">
          Marque quem recebe o recado
        </p>
      )}
      <div className="lb-cenas__acoes">
        <span className="lb-cenas__recado-conta" aria-hidden="true">
          {text.length}/{max}
        </span>
        <button type="button" className="lb-btn lb-btn--ghost" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="lb-btn lb-btn--primary" disabled={!canSend} aria-describedby={noOneChosen ? emptyHintId : undefined}>
          {wholeScene ? 'Enviar' : `Enviar para ${recipients.length}`}
        </button>
      </div>
    </form>
  )
}
