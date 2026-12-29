import { useId } from 'react'
import { comGuardaItens, mobiliaDoConteudo } from '../../../lib/conteudoDoObjeto'
import { useMapStore } from '../../../stores/mapStore'
import type { Prop } from '../../../types/map'
import { Toggle } from '../../Toggle'

/** "GUARDA ITENS" na ficha do gaveteiro, do armário e da mesa de escritório (29/12/2026). Desligado de fábrica; desligar não perde a lista. */
export function GuardaItens({ prop }: { prop: Prop }) {
  const updateProp = useMapStore((state) => state.updateProp)
  const dica = useId()
  const guarda = mobiliaDoConteudo(prop) !== null
  return (
    <div className="lb-field">
      <Toggle label="Guarda itens" checked={guarda} describedBy={dica} onChange={(liga) => updateProp(prop.id, { conteudo: comGuardaItens(prop.conteudo, liga) })} />
      <p id={dica} className="lb-field__hint">
        {guarda ? 'O jogador encostado abre e leva o que tem dentro.' : prop.conteudo === undefined ? 'Desligado, é só um móvel.' : 'Desligado, é só um móvel. O que você pôs dentro continua guardado.'}
      </p>
    </div>
  )
}
