import { useEffect, useRef, useState, type FormEvent } from 'react'
import { LOAN_TASK_MAX_LENGTH } from '../../lib/tokenLoan'
import { assignOptionLabel, lendableTokens, LOAN_DURATIONS, LOAN_DURATION_DEFAULT } from './fichas'
import type { HelperLoanControlsProps, HandOverControlsProps } from '../RoomPanel'

/**
 * AJUDANTE CONTRATADO: emprestar uma ficha livre ao jogador com tarefa, prazo
 * e "vê com os olhos dele" (desligado: o ajudante anda, mas não é olho do
 * jogador). O formulário abre no próprio card e fecha ao emprestar, no
 * Cancelar e no Esc, devolvendo o foco ao botão que o abriu.
 *
 * Distinto do `LoanControls` (empréstimo da ficha de quem SAIU da mesa): aqui
 * é o mestre contratando um NPC/ficha livre como ajudante de um jogador ATIVO.
 */
export function HelperLoanControls({ player, tokens, owners, onLend, quiet = false }: HelperLoanControlsProps) {
  const [open, setOpen] = useState(false)
  const [tokenId, setTokenId] = useState('')
  const [tarefa, setTarefa] = useState('')
  const [prazo, setPrazo] = useState(LOAN_DURATION_DEFAULT)
  const [visao, setVisao] = useState(false)
  const openerRef = useRef<HTMLButtonElement>(null)
  const candidates = lendableTokens(tokens, owners)
  // A escolhida pode ter ganhado dono enquanto o mestre digitava: cai na primeira livre.
  const chosen = candidates.find((token) => token.id === tokenId) ?? candidates[0]
  const idBase = `lb-room-loan-${player.playerId}`

  // O botão que abriu só volta à árvore no render seguinte: o foco vai para ele depois.
  const restoreFocus = useRef(false)
  useEffect(() => {
    if (open || !restoreFocus.current) return
    restoreFocus.current = false
    openerRef.current?.focus()
  }, [open])

  const close = () => {
    restoreFocus.current = true
    setOpen(false)
  }
  const reset = () => {
    setTokenId('')
    setTarefa('')
    setPrazo(LOAN_DURATION_DEFAULT)
    setVisao(false)
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (chosen === undefined) return
    const minutos = LOAN_DURATIONS.find((d) => d.value === prazo)?.minutos ?? null
    onLend(player.playerId, chosen.id, { tarefa: tarefa.trim(), minutos, visao })
    reset()
    close()
  }

  if (!open) {
    return (
      <button
        ref={openerRef}
        type="button"
        className={quiet ? 'lb-btn lb-btn--ghost lb-btn--compact' : 'lb-btn lb-btn--compact'}
        aria-expanded={false}
        onClick={() => setOpen(true)}
      >
        Emprestar como ajudante…
      </button>
    )
  }
  return (
    <form
      className="lb-room__confirm"
      aria-label={`Emprestar ajudante a ${player.name}`}
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        // Esc é deste formulário: não chega aos atalhos do editor.
        event.stopPropagation()
        close()
      }}
    >
      {candidates.length === 0 ? (
        <p className="lb-label">Nenhuma ficha livre para emprestar.</p>
      ) : (
        <>
          <label className="lb-label" htmlFor={`${idBase}-token`}>
            Ficha do ajudante
          </label>
          <select id={`${idBase}-token`} className="lb-input" autoFocus value={chosen?.id ?? ''} onChange={(event) => setTokenId(event.target.value)}>
            {candidates.map((token) => (
              <option key={token.id} value={token.id}>
                {assignOptionLabel(token)}
              </option>
            ))}
          </select>
          <label className="lb-label" htmlFor={`${idBase}-task`}>
            Tarefa
          </label>
          <input
            id={`${idBase}-task`}
            className="lb-input"
            type="text"
            maxLength={LOAN_TASK_MAX_LENGTH}
            placeholder="vigiar a porta, levar o recado…"
            value={tarefa}
            onChange={(event) => setTarefa(event.target.value)}
          />
          <label className="lb-label" htmlFor={`${idBase}-term`}>
            Prazo
          </label>
          <select id={`${idBase}-term`} className="lb-input" value={prazo} onChange={(event) => setPrazo(event.target.value)}>
            {LOAN_DURATIONS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
          <div className="lb-section__row">
            <input id={`${idBase}-eyes`} type="checkbox" checked={visao} onChange={(event) => setVisao(event.target.checked)} />
            <label className="lb-label" htmlFor={`${idBase}-eyes`}>
              Vê com os olhos dele
            </label>
          </div>
          <button type="submit" className="lb-btn lb-btn--primary">
            Emprestar
          </button>
        </>
      )}
      <button type="button" className="lb-btn lb-btn--ghost" onClick={close}>
        Cancelar
      </button>
    </form>
  )
}

/**
 * REMOVER QUEM SAIU: "Passar fichas e mapa a" escolhe outro jogador (na mesa
 * ou fora, que recebe quando voltar) para ficar com as fichas e o explorado de
 * quem foi embora, e tira o card. Tirar alguém da mesa não se desfaz: a
 * escolha abre a confirmação no próprio card, com o foco em Cancelar, como no
 * "Dar a" de ficha alheia.
 */
export function HandOverControls({ player, players, onHandOver }: HandOverControlsProps) {
  const [heirId, setHeirId] = useState<string | null>(null)
  const selectRef = useRef<HTMLSelectElement>(null)
  const heirs = players.filter((other) => other.playerId !== player.playerId)
  // Quem recebia pode ter saído enquanto o mestre lia: sem ele, não há o que confirmar.
  const heir = heirId === null ? undefined : heirs.find((other) => other.playerId === heirId)
  if (heirs.length === 0) return null
  const selectId = `lb-room-handover-${player.playerId}`
  const confirmTextId = `lb-room-handover-confirm-${player.playerId}`
  const closeConfirm = () => {
    setHeirId(null)
    selectRef.current?.focus()
  }
  return (
    <>
      <label className="lb-label" htmlFor={selectId}>
        Passar fichas e mapa a
      </label>
      <select
        ref={selectRef}
        id={selectId}
        className="lb-input"
        value=""
        onChange={(event) => {
          if (event.target.value !== '') setHeirId(event.target.value)
        }}
      >
        <option value="">Escolher…</option>
        {heirs.map((other) => (
          <option key={other.playerId} value={other.playerId}>
            {other.name}
          </option>
        ))}
      </select>
      {heir !== undefined && (
        <div
          role="alertdialog"
          aria-modal="false"
          aria-labelledby={confirmTextId}
          className="lb-room__confirm"
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            // Esc é desta confirmação: não chega aos atalhos do editor.
            event.stopPropagation()
            closeConfirm()
          }}
        >
          <p id={confirmTextId}>
            Tirar {player.name} da mesa e passar as fichas e o mapa dele a {heir.name}?
          </p>
          <button
            type="button"
            className="lb-btn lb-btn--danger"
            onClick={() => {
              setHeirId(null)
              onHandOver(player.playerId, heir.playerId)
            }}
          >
            Passar e remover
          </button>
          {/* Foco começa no botão seguro (convenção de confirmação destrutiva). */}
          <button type="button" className="lb-btn lb-btn--ghost" autoFocus onClick={closeConfirm}>
            Cancelar
          </button>
        </div>
      )}
    </>
  )
}
