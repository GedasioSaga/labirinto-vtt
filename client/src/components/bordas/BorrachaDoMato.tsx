import { useId } from 'react'
import type { PasseDoMato } from '../../regras/bordas/semMato'
import { useBorrachaDoMato, type TamanhoDaBorracha } from '../../stores/borrachaDoMato'
import './borrachaDoMato.css'

const PASSES: readonly { readonly passe: PasseDoMato; readonly rotulo: string }[] = [
  { passe: 'tirar', rotulo: 'Tirar o mato' },
  { passe: 'devolver', rotulo: 'Devolver o mato' },
]
const TAMANHOS: readonly { readonly tamanho: TamanhoDaBorracha; readonly rotulo: string }[] = [
  { tamanho: 'fina', rotulo: 'Fina' },
  { tamanho: 'media', rotulo: 'Média' },
  { tamanho: 'larga', rotulo: 'Larga' },
]
const DICA: Readonly<Record<PasseDoMato | 'guardada', string>> = {
  guardada: 'Para limpar só um trecho da beira, ou para o mato voltar ali.',
  tirar: 'Passe no mapa, em cima do mato que você não quer. O resto da beira fica. Esc guarda a borracha.',
  devolver: 'Passe no mapa onde o mato foi tirado. Ele volta igual ao que era. Esc guarda a borracha.',
}

/** A BORRACHA DO MATO (01/01/2027): tira o mato da beira só onde ela passa, e outro passe devolve. Mora junto de toda chave do mato. */
export function BorrachaDoMato() {
  const passe = useBorrachaDoMato((s) => s.passe)
  const tamanho = useBorrachaDoMato((s) => s.tamanho)
  const dicaId = useId()
  return (
    <div className="bv-borracha" data-borracha-do-mato="">
      <span className="lb-eyebrow">Num trecho só</span>
      <div className="bv-borracha__passes">
        {PASSES.map((o) => (
          <button key={o.passe} type="button" className="lb-btn" aria-pressed={passe === o.passe} aria-describedby={dicaId} onClick={() => useBorrachaDoMato.setState({ passe: passe === o.passe ? null : o.passe })}>
            {o.rotulo}
          </button>
        ))}
      </div>
      {passe !== null && (
        <div className="lb-seg" role="radiogroup" aria-label="Tamanho da borracha do mato">
          {TAMANHOS.map((o) => (
            <button key={o.tamanho} type="button" role="radio" aria-checked={tamanho === o.tamanho} className="lb-seg__option" onClick={() => useBorrachaDoMato.setState({ tamanho: o.tamanho })}>
              {o.rotulo}
            </button>
          ))}
        </div>
      )}
      <p id={dicaId} className="lb-field__hint">
        {DICA[passe ?? 'guardada']}
      </p>
    </div>
  )
}
