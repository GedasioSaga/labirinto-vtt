import { useMemo } from 'react'
import { limparEmVolta, temOQueTirar, type FormaComPlantas } from '../../regras/relevo/aMao/plantasNoMapa'
import { mudarForma } from '../../regras/relevo/gestos'
import type { PlantaDoRelevo } from '../../regras/relevo/plantas'
import { useFerramentaDoRelevo } from '../../stores/ferramentaDoRelevo'
import { mudarEscolhida } from '../../stores/formaEscolhida'
import { useMapStore } from '../../stores/mapStore'
import type { PlantasDaForma as Plantas } from '../../types/mapa/relevo'
import { Chave } from './EscolhasDoRelevo'
import { ReguasDePlantas, usePlantasDoPiso } from './PlantasDoRelevo'

/** AS ÁRVORES, O MATO E AS PEDRAS DE UMA FORMA e do chão em volta dela: seguem as réguas do piso, ou têm as delas. */

export function PlantasDaForma({ forma }: { readonly forma: FormaComPlantas }) {
  const { tem } = usePlantasDoPiso()
  const noRelevo = useMapStore((s) => s.noRelevo)
  const { plantas } = forma
  const valem = { ...tem, ...plantas }
  const mudar = (novas: Plantas | undefined, juntar?: string): void => {
    mudarEscolhida((cena) => mudarForma(cena, forma.id, { plantas: novas }), juntar)
  }
  function limpar(): void {
    const r = noRelevo((map, piso) => limparEmVolta(map, piso, forma.id))
    if (r !== null) useFerramentaDoRelevo.getState().dizer(r.avisos.join(' '))
  }
  // Com as réguas no zero ainda pode haver planta do pincel ou árvore queimada do vulcão: o botão fica enquanto houver o que tirar.
  const [alturas, carimbos, piso] = [useMapStore((s) => s.map.alturas), useMapStore((s) => s.map.carimbos), useMapStore((s) => s.pisoAtivo)]
  const haOQueTirar = useMemo(() => temOQueTirar(useMapStore.getState().map, piso, forma.id), [alturas, carimbos, piso, forma.id])
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">Plantas e pedras em volta</p>
      <Chave ligada={plantas === undefined} aoMudar={(segue) => mudar(segue ? undefined : { ...tem })} dica="Desligada, esta forma e o chão em volta dela têm as próprias réguas.">Seguir as réguas do piso</Chave>
      {plantas !== undefined && <ReguasDePlantas id="lb-relevo-da-forma" tem={valem} mudar={(planta: PlantaDoRelevo, v: number, juntar?: string) => mudar({ ...valem, [planta]: v }, juntar)} />}
      {haOQueTirar && <button type="button" className="lb-btn lb-btn--block" onClick={limpar}>Tirar tudo em volta</button>}
    </div>
  )
}
