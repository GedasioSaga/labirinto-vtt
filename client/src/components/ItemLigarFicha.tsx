import type { RefObject } from 'react'
import { personagensAtivos, useAdventureStore } from '../stores/adventureStore'
import { ligarFichaAosTokens } from '../stores/ligarFichaNoToken'
import { SubmenuLigarFicha } from './SubmenuLigarFicha'
import './MenuDaSelecao.css'

export interface ItemLigarFichaProps {
  /** Os tokens que ganham a ficha: o clicado, ou todos os selecionados. */
  tokenIds: readonly string[]
  /** Aberto; `focar` = abriu pelo teclado ou pelo clique. */
  aberto: { focar: boolean } | null
  onAbrir: (aberto: { focar: boolean } | null) => void
  itemRef: RefObject<HTMLButtonElement | null>
  /** O menu inteiro fecha (escolheu, ou Tab). */
  onClose: () => void
}

/**
 * "Ligar ficha ›" do botão direito, o mesmo no menu da seleção e no do token de jogador (24/12/2026: neste, quatro itens
 * apagados mandavam ligar uma ficha e o menu não oferecia). Sem ficha na lista, o submenu diz.
 */
export function ItemLigarFicha({ tokenIds, aberto, onAbrir, itemRef, onClose }: ItemLigarFichaProps) {
  const personagens = useAdventureStore(personagensAtivos)
  const quantos = tokenIds.length
  return (
    <>
      <button
        ref={itemRef}
        type="button"
        role="menuitem"
        tabIndex={-1}
        className="lb-portamenu__item lb-menusel__pai"
        aria-haspopup="menu"
        aria-expanded={aberto !== null}
        onPointerEnter={(event) => {
          event.currentTarget.focus()
          if (aberto === null) onAbrir({ focar: false })
        }}
        onClick={() => onAbrir({ focar: true })}
      >
        <span>{quantos > 1 ? `Ligar ficha aos ${quantos}` : 'Ligar ficha'}</span>
        <span className="lb-menusel__seta" aria-hidden="true">
          ›
        </span>
      </button>
      {aberto !== null && (
        <SubmenuLigarFicha
          personagens={personagens}
          quantos={quantos}
          ancora={itemRef.current}
          focar
          onEscolher={(personagemId) => {
            void ligarFichaAosTokens(personagemId, tokenIds)
            onClose()
          }}
          onFechar={() => {
            onAbrir(null)
            itemRef.current?.focus()
          }}
          onSair={onClose}
        />
      )}
    </>
  )
}
