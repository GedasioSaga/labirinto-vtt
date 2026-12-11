import { useState } from 'react'
import { ITEM_NAME_MAX_LENGTH } from '../../lib/items'
import type { PassTokenOption } from '../../lib/pinPass'
import { PASSE_FICHAS_ID, PASSE_ITEM_ID } from './ids'

interface PasseDoPinoProps {
  item: string
  onItemChange: (item: string) => void
  fichas: readonly PassTokenOption[]
  onToggle: (tokenId: string, on: boolean) => void
}

/**
 * O que abre a catraca: o ITEM na mochila ("Crachá") e/ou a MARCA do mestre
 * em cada ficha. O campo grava ao sair (Tab, clique fora, Enter), como o
 * "Nome da saída": gravar a cada tecla empilharia uma entrada de desfazer por
 * letra; Esc devolve o gravado sem deixar o Esc chegar ao mapa. Cada ficha é
 * um botão liga/desliga (`aria-pressed`), como "Mão única".
 */
export function PasseDoPino({ item, onItemChange, fichas, onToggle }: PasseDoPinoProps) {
  // A `key` inclui o item gravado: o desfazer que troca o item troca o campo junto.
  return (
    <div className="lb-travel__pass">
      <CampoDoItemDoPasse key={item} item={item} onCommit={onItemChange} />
      <span className="lb-label" id={PASSE_FICHAS_ID}>
        Fichas com passe
      </span>
      {fichas.length === 0 ? (
        <p className="lb-travel__hint">Nenhuma ficha de jogador nesta cena para marcar.</p>
      ) : (
        <div className="lb-travel__row lb-travel__row--wrap" role="group" aria-labelledby={PASSE_FICHAS_ID}>
          {fichas.map((ficha) => (
            <button
              key={ficha.id}
              type="button"
              className="lb-btn lb-btn--ghost"
              aria-pressed={ficha.marcada}
              onClick={() => onToggle(ficha.id, !ficha.marcada)}
            >
              {ficha.nome}
            </button>
          ))}
        </div>
      )}
      <p className="lb-travel__hint">O jogador não vê o item nem quem tem passe: ele só tenta passar.</p>
    </div>
  )
}

function CampoDoItemDoPasse({ item, onCommit }: { item: string; onCommit: (item: string) => void }) {
  const [rascunho, setRascunho] = useState(item)
  const gravar = () => {
    if (rascunho.trim() !== item) onCommit(rascunho)
  }
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={PASSE_ITEM_ID}>
        Item do passe
      </label>
      <input
        id={PASSE_ITEM_ID}
        type="text"
        className="lb-input"
        value={rascunho}
        placeholder="Crachá"
        maxLength={ITEM_NAME_MAX_LENGTH}
        onChange={(event) => setRascunho(event.target.value)}
        onBlur={gravar}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            event.currentTarget.blur()
          } else if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            setRascunho(item)
          }
        }}
      />
    </div>
  )
}
