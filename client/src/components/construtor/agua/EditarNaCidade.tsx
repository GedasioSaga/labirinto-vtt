import { abrirNoConstrutor } from '../../../stores/construtor/abrirNoConstrutor'
import type { PecaDaSeta } from '../../../stores/construtor/maoDoConstrutor'
import { useMapStore } from '../../../stores/mapStore'

/** O botão que leva da ficha da Seta para o Construtor, já com esta peça escolhida. Fora de uma cidade ele não aparece. */
export function EditarNaCidade({ peca }: { readonly peca: PecaDaSeta }) {
  const naCidade = useMapStore((s) => s.map.cidade !== undefined && s.pisoAtivo === 0)
  if (!naCidade) return null
  return (
    <div className="lb-field">
      <button type="button" className="lb-btn lb-btn--primary lb-btn--block" onClick={() => abrirNoConstrutor(peca)}>Editar na Cidade</button>
      <p className="lb-field__hint">Abre a Cidade com isto escolhido: puxar os pontos, alargar, girar, copiar e trancar.</p>
    </div>
  )
}
