import { degrausDaMontanha } from '../../regras/relevo/montanha'
import { alturasDoAndar } from '../../regras/relevo/noMapa'
import { partesNoAndar } from '../../regras/relevo/partesDoVulcao'
import { rioDeLavaAMais } from '../../regras/relevo/vulcao'
import { useFerramentaDoRelevo } from '../../stores/ferramentaDoRelevo'
import { useMapStore } from '../../stores/mapStore'
import type { MontanhaDoRelevo } from '../../types/mapa/relevo'

/** O QUE O VULCÃO TEM, peça por peça: cada botão põe na mão a cratera, um rio de lava ou a cinza, e aí os pontos no mapa são dela. */
export function PartesDoVulcao({ forma }: { readonly forma: MontanhaDoRelevo }) {
  const andar = useMapStore((s) => alturasDoAndar(s.map, s.pisoAtivo))
  const parte = useFerramentaDoRelevo((s) => s.parte)
  const { escolher, setParte, dizer } = useFerramentaDoRelevo.getState()
  if (andar === undefined) return null
  const partes = partesNoAndar(andar, forma)
  const rios = partes.filter((f) => f.tipo === 'rio')
  const cinza = partes.find((f) => f.tipo === 'tinta')
  function maisUm(): void {
    const r = useMapStore.getState().noRelevo((map, piso) => rioDeLavaAMais(map, piso, forma.id))
    if (r !== null) dizer(r.avisos.join(' '))
  }
  return (
    <div className="lb-field">
      <p className="lb-label">Partes do vulcão</p>
      <div className="lb-relevo-partes" role="group" aria-label="Partes do vulcão">
        {degrausDaMontanha(forma).boca !== undefined && <button type="button" className="lb-btn" aria-pressed={parte === 'cratera'} onClick={() => setParte('cratera')}>Cratera</button>}
        {rios.map((rio, k) => <button key={rio.id} type="button" className="lb-btn" onClick={() => escolher(rio.id)}>{`Rio ${k + 1}${rio.trancada === true ? ' (trancado)' : ''}`}</button>)}
        {cinza !== undefined && <button type="button" className="lb-btn" onClick={() => escolher(cinza.id)}>{cinza.trancada === true ? 'Cinza (trancada)' : 'Cinza'}</button>}
        <button type="button" className="lb-btn" onClick={maisUm}>+ Rio de lava</button>
      </div>
      <p className="lb-field__hint">No mapa também: clique de novo num rio, na cinza ou na cratera para mexer só nele.</p>
    </div>
  )
}
