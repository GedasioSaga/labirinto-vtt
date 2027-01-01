import { PINCEL_DA_CAVERNA } from '../../regras/caverna/gestos'
import { useFerramentaDaCaverna, type FazComForma } from '../../stores/ferramentaDaCaverna'
import { EscolhaDaForma } from '../formaDoTraco/EscolhaDaForma'
import { ReguaDeMedida } from './ReguaDeMedida'

/** Com que forma este modo traça, e o tamanho do pincel quando é ele. Cada modo lembra a sua. */
export function FormaDoModo({ faz, id = 'lb-caverna-pincel' }: { readonly faz: FazComForma; readonly id?: string }) {
  const forma = useFerramentaDaCaverna((s) => s.formas[faz])
  const setForma = useFerramentaDaCaverna((s) => s.setForma)
  const pincel = useFerramentaDaCaverna((s) => s.pincel)
  const setPincel = useFerramentaDaCaverna((s) => s.setPincel)
  return (
    <EscolhaDaForma valor={forma} aoEscolher={(nova) => setForma(faz, nova)}>
      {forma === 'pincel' && <ReguaDeMedida id={id} rotulo="Tamanho do pincel" faixa={PINCEL_DA_CAVERNA} valor={pincel} aoMudar={setPincel} />}
    </EscolhaDaForma>
  )
}
