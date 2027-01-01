import { liquidoDa, nomeDaAgua } from '../../lib/agua/dados'
import { useFerramentaDaAgua } from '../../stores/ferramentaDaAgua'
import { useMapStore } from '../../stores/mapStore'
import type { Agua } from '../../types/map'
import { EditarNaCidade } from '../construtor/agua/EditarNaCidade'
import { ApagarNoFim, Cabeca } from './Cabeca'

/** O rio ou o lago da cidade que a Selecionar pegou. A forma é do Construtor; a cor, as ondas e a passagem são da ferramenta Água. */
export function CartaoDaAguaNaSeta({ agua }: { readonly agua: Agua }) {
  const todas = useMapStore((s) => s.map.aguas ?? [agua])
  const abrirAAgua = (): void => {
    useMapStore.getState().setActiveTool('agua')
    useFerramentaDaAgua.getState().escolher(agua.id)
  }
  return (
    <>
      <Cabeca titulo={nomeDaAgua(agua, todas)}>{liquidoDa(agua) === 'lava' ? 'Lava desta cidade' : 'Água desta cidade'}</Cabeca>
      <EditarNaCidade peca={{ peca: agua.id }} />
      <div className="lb-field">
        <button type="button" className="lb-btn lb-btn--block" onClick={abrirAAgua}>Cor, ondas e passagem</button>
      </div>
      <ApagarNoFim onClick={() => useMapStore.getState().apagarAgua(agua.id)}>{liquidoDa(agua) === 'lava' ? 'Apagar esta lava' : 'Apagar esta água'}</ApagarNoFim>
    </>
  )
}
