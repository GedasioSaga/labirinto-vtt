import type { KeyboardEvent, RefObject } from 'react'
import { CloseIcon, SearchIcon } from '../icons'

interface TopoDaListaProps {
  /** Com mapa e mais de uma cena: o interruptor das miniaturas aparece. */
  canOverview: boolean
  miniaturasLigadas: boolean
  setMiniaturasLigadas(ligadas: boolean): void
  /** Lista longa: o campo "Filtrar cenas" aparece. */
  showFilter: boolean
  filterId: string
  filterRef: RefObject<HTMLInputElement | null>
  query: string
  setQuery(query: string): void
  listId: string
  onFilterKeyDown(event: KeyboardEvent<HTMLInputElement>): void
  filterSummary: string
}

/** O topo da lista de cenas: o interruptor das miniaturas e, com muitas cenas, o "Filtrar cenas". */
export function TopoDaLista({
  canOverview,
  miniaturasLigadas,
  setMiniaturasLigadas,
  showFilter,
  filterId,
  filterRef,
  query,
  setQuery,
  listId,
  onFilterKeyDown,
  filterSummary,
}: TopoDaListaProps) {
  // Interruptor (role switch), não botão: no topo da lista, ele não passa à
  // frente das cenas para quem procura o primeiro botão da seção.
  const thumbsSwitch = canOverview ? (
    <label className="lb-switch lb-cenas__miniaturas" title="O desenho do mapa ao lado do nome de cada cena">
      <span>Miniaturas</span>
      <span className="lb-switch__track">
        <input
          className="lb-switch__input"
          type="checkbox"
          role="switch"
          checked={miniaturasLigadas}
          onChange={(event) => setMiniaturasLigadas(event.target.checked)}
        />
      </span>
    </label>
  ) : null

  return (
    <>
      {!showFilter && thumbsSwitch !== null && <div className="lb-cenas__topo lb-cenas__topo--so">{thumbsSwitch}</div>}
      {showFilter && (
        <div className="lb-cenas__filtro">
          {/* O interruptor das miniaturas mora na linha do rótulo: não custa altura. */}
          <div className="lb-cenas__topo">
            <label className="lb-label" htmlFor={filterId}>
              Filtrar cenas
            </label>
            {thumbsSwitch}
          </div>
          <div className="lb-objetos__campo">
            <span className="lb-objetos__lupa" aria-hidden="true">
              <SearchIcon size={16} />
            </span>
            <input
              id={filterId}
              ref={filterRef}
              type="search"
              className="lb-input lb-objetos__busca"
              placeholder="Parte do nome, como “tav”"
              value={query}
              autoComplete="off"
              spellCheck={false}
              aria-controls={listId}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onFilterKeyDown}
            />
            {query !== '' && (
              <button
                type="button"
                className="lb-iconbtn lb-iconbtn--sm lb-objetos__limpar"
                aria-label="Limpar filtro"
                title="Limpar filtro"
                onClick={() => {
                  setQuery('')
                  filterRef.current?.focus()
                }}
              >
                <CloseIcon size={14} />
              </button>
            )}
          </div>
          <p className="lb-cenas__resumo" role="status">
            {filterSummary}
          </p>
        </div>
      )}
    </>
  )
}
