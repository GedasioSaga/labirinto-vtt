import { useMemo, useState } from 'react'
import { ETIQUETA_MAX, ETIQUETAS_MAX, etiquetaLida, etiquetasUsadas, temEtiqueta } from '../lib/batalha/etiquetas'
import { useAcervoDaFichaStore } from '../stores/acervoDaFichaStore'

/**
 * AS ETIQUETAS (kit magnético, docs/design/kit-magnetico/PLANO.md D5) num lugar só para todo campo de etiqueta: o
 * item do Acervo, a ficha e o alvo da técnica. As sugestões vêm dos itens do Acervo de agora (a mesma lista que a
 * ficha consulta, vazia no site do Lobby) e das etiquetas a mais que o campo passar.
 */

const NENHUMA: readonly string[] = []

export function useEtiquetasSugeridas(outras: readonly string[] = NENHUMA): readonly string[] {
  const itens = useAcervoDaFichaStore((estado) => estado.itens)
  return useMemo(() => etiquetasUsadas(itens, [{ etiquetas: outras }]), [itens, outras])
}

/** A lista do `list` de um campo de etiqueta; sem nenhuma etiqueta usada, nada. */
export function ListaDeEtiquetas({ id, etiquetas }: { id: string; etiquetas: readonly string[] }) {
  if (etiquetas.length === 0) return null
  return (
    <datalist id={id}>
      {etiquetas.map((etiqueta) => (
        <option key={etiqueta} value={etiqueta} />
      ))}
    </datalist>
  )
}

/**
 * O campo das etiquetas (do item ou da ficha): cada etiqueta numa ficha com ×, e o texto com as sugestões do Acervo
 * para pôr mais uma (Enter ou "Pôr"). Até `ETIQUETAS_MAX`, cada uma até `ETIQUETA_MAX` letras; a repetida (sem
 * acento nem caixa) não entra duas vezes.
 */
export function CampoDeEtiquetas({ idBase, etiquetas, dica, onMudar }: { idBase: string; etiquetas: readonly string[]; dica: string; onMudar: (etiquetas: string[]) => void }) {
  const sugeridas = useEtiquetasSugeridas(etiquetas)
  const [texto, setTexto] = useState('')
  const campoId = `${idBase}-etiqueta-nova`
  const listaId = `${idBase}-etiquetas-sugeridas`
  const cheio = etiquetas.length >= ETIQUETAS_MAX
  const nova = etiquetaLida(texto)
  // A que já está (sem acento nem caixa, como a regra lê): o aviso mostra o nome dela, não o que foi digitado.
  const jaTem = nova === null ? undefined : etiquetas.find((existente) => temEtiqueta([existente], nova))
  const repetida = jaTem !== undefined
  const por = () => {
    if (nova === null || repetida || cheio) return
    onMudar([...etiquetas, nova])
    setTexto('')
  }
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={campoId}>
        Etiquetas
      </label>
      {etiquetas.length > 0 && (
        <ul className="lb-etq__lista" aria-label="Etiquetas postas">
          {etiquetas.map((etiqueta) => (
            <li key={etiqueta} className="lb-chip">
              <span className="lb-chip__label">{etiqueta}</span>
              <button type="button" className="lb-chip__remove" aria-label={`Tirar a etiqueta ${etiqueta}`} title={`Tirar a etiqueta ${etiqueta}`} onClick={() => onMudar(etiquetas.filter((outra) => outra !== etiqueta))}>
                <svg aria-hidden="true" focusable="false" viewBox="0 0 12 12">
                  <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
      <span className="lb-etq__nova">
        <input
          id={campoId}
          className="lb-input"
          value={texto}
          maxLength={ETIQUETA_MAX}
          placeholder="Ex.: Metálico"
          list={sugeridas.length === 0 ? undefined : listaId}
          disabled={cheio}
          spellCheck={false}
          onChange={(evento) => setTexto(evento.target.value)}
          onKeyDown={(evento) => {
            if (evento.key !== 'Enter') return
            evento.preventDefault()
            por()
          }}
        />
        <button type="button" className="lb-btn lb-btn--compact" disabled={nova === null || repetida || cheio} onClick={por}>
          Pôr
        </button>
      </span>
      <ListaDeEtiquetas id={listaId} etiquetas={sugeridas.filter((sugerida) => !temEtiqueta(etiquetas, sugerida))} />
      <span className="lb-field__hint">{cheio ? `No máximo ${ETIQUETAS_MAX} etiquetas.` : jaTem !== undefined ? `Já tem ${jaTem}.` : dica}</span>
    </div>
  )
}
