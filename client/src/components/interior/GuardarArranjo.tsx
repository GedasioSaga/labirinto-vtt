import { useId, useState } from 'react'
import { arranjoDaReceita, nomeLivre, NOME_MAXIMO_DO_ARRANJO, type ReceitaDoArranjo } from '../../regras/interior/meusArranjos'
import { useAdventureStore } from '../../stores/adventureStore'
import { Estrela } from './iconesDosArranjos'
import * as R from './rotulosDoInterior'

interface Props {
  /** A receita do que está posto agora (o modelo, a versão, a vez, a época, a riqueza e os ajustes do último clique). */
  receita: ReceitaDoArranjo
  /** "Quarto · Casal com lareira": a sugestão do nome, que o mestre troca ("Taverna do Jorge"). */
  sugestao: string
}

/**
 * A ESTRELA "Guardar este arranjo" (18/12/2026): guarda a RECEITA do que está posto na sala em "Meus arranjos", com um
 * nome. O nome nasce sugerido; Enter guarda, Esc desiste. Uma estrela só por receita igual: com a receita já guardada,
 * a estrela fica cheia e diz o nome. Grava na aventura (`guardarMeuArranjo`), fora do Ctrl+Z do mapa.
 */
export function GuardarArranjo({ receita, sugestao }: Props) {
  const campoId = useId()
  const dicaId = useId()
  const meus = useAdventureStore((s) => s.adventure?.arranjos)
  const [nome, setNome] = useState<string | null>(null)
  const [cheio, setCheio] = useState(false)
  const guardado = arranjoDaReceita(meus ?? [], receita)

  if (guardado !== undefined) {
    return (
      <p className="lb-interior__guardado">
        <Estrela cheia />
        {R.guardadoComo(guardado.nome)}
      </p>
    )
  }

  const guardar = () => {
    if (nome === null || nome.trim() === '') return
    const id = `arranjo_${crypto.randomUUID()}`
    const ok = useAdventureStore.getState().guardarMeuArranjo({ ...receita, id, nome })
    setCheio(!ok)
    if (ok) setNome(null)
  }

  if (nome === null) {
    return (
      <button type="button" className="lb-btn lb-btn--ghost lb-interior__estrela" onClick={() => setNome(nomeLivre(meus ?? [], sugestao))}>
        <Estrela />
        {R.GUARDAR_ARRANJO}
      </button>
    )
  }

  return (
    <form
      className="lb-interior__guardar"
      onSubmit={(e) => {
        e.preventDefault()
        guardar()
      }}
    >
      <label className="lb-label" htmlFor={campoId}>
        {R.ROTULO_DO_NOME_DO_ARRANJO}
      </label>
      <input
        id={campoId}
        className="lb-input"
        value={nome}
        maxLength={NOME_MAXIMO_DO_ARRANJO}
        aria-describedby={dicaId}
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setNome(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            setNome(null)
          }
        }}
      />
      <p id={dicaId} className="lb-field__hint">
        {cheio ? R.ARRANJOS_NO_LIMITE : R.DICA_DO_NOME_DO_ARRANJO}
      </p>
      <div className="lb-interior__botoes">
        <button type="submit" className="lb-btn lb-btn--primary" disabled={nome.trim() === ''}>
          {R.GUARDAR}
        </button>
        <button type="button" className="lb-btn lb-btn--ghost" onClick={() => setNome(null)}>
          {R.CANCELAR}
        </button>
      </div>
    </form>
  )
}
