import { alturasDoAndar } from '../../regras/relevo/noMapa'
import type { PlantaDoRelevo, PlantasDoRelevo } from '../../regras/relevo/plantas'
import type { ModoDoRelevo } from '../../stores/ferramentaDoRelevo'
import { useMapStore } from '../../stores/mapStore'
import { plantasEmVigor, usePlantasDoRelevo } from '../../stores/plantasDoRelevo'
import { Regua } from '../cidade/Regua'
import { Chave } from './EscolhasDoRelevo'

/** AS ÁRVORES, O MATO E AS PEDRAS do relevo deste piso: uma régua para cada, e a chave das árvores à vista nos modos que erguem o chão. */

const REGUAS: readonly { readonly planta: PlantaDoRelevo; readonly rotulo: string }[] = [
  { planta: 'arvores', rotulo: 'Árvores' },
  { planta: 'mato', rotulo: 'Mato' },
  { planta: 'pedras', rotulo: 'Pedras' },
]
const COM_CHAVE: readonly ModoDoRelevo[] = ['montanha', 'altura', 'penhasco', 'vulcao']
const NENHUMA = 'Nenhuma'
const quanto = (v: number): string => (v === 0 ? NENHUMA : `${Math.round(v * 100)}%`)

/** O que vale neste piso, e a mudança: entra no relevo dele, se já há um, e fica guardada para o próximo que nascer. */
export function usePlantasDoPiso(): { readonly tem: PlantasDoRelevo; readonly mudar: (planta: PlantaDoRelevo, valor: number, juntar?: string) => void } {
  const cara = useMapStore((s) => alturasDoAndar(s.map, s.pisoAtivo)?.cara)
  const mudarACara = useMapStore((s) => s.mudarACaraDoRelevo)
  const { escolhidas, escolher } = usePlantasDoRelevo()
  return {
    tem: plantasEmVigor(cara, escolhidas),
    mudar: (planta, valor, juntar) => {
      escolher(planta, valor)
      mudarACara({ [planta]: valor }, juntar)
    },
  }
}

/** As três réguas, as do piso ou as de uma forma. */
export function ReguasDePlantas({ id, tem, mudar }: { readonly id: string; readonly tem: PlantasDoRelevo; readonly mudar: (planta: PlantaDoRelevo, valor: number, juntar?: string) => void }) {
  return (
    <>
      {REGUAS.map(({ planta, rotulo }) => (
        <Regua key={planta} id={`${id}-${planta}`} rotulo={rotulo} limites={[0, 1]} passo={0.05} dizer={quanto} valor={tem[planta]} aoMudar={(v, juntar) => mudar(planta, v, juntar)} />
      ))}
    </>
  )
}

export function ReguasDasPlantas() {
  const { tem, mudar } = usePlantasDoPiso()
  return <ReguasDePlantas id="lb-relevo" tem={tem} mudar={mudar} />
}

export function ChaveDasArvores({ modo }: { readonly modo: ModoDoRelevo }) {
  const { tem, mudar } = usePlantasDoPiso()
  const { arvoresDeAntes, guardarAsArvores } = usePlantasDoRelevo()
  if (!COM_CHAVE.includes(modo)) return null
  function trocar(ligada: boolean): void {
    if (!ligada) guardarAsArvores(tem.arvores)
    mudar('arvores', ligada ? arvoresDeAntes : 0)
  }
  return (
    <Chave ligada={tem.arvores > 0} aoMudar={trocar} dica={`Vale para o piso inteiro${modo === 'vulcao' ? ', e também para as queimadas do próximo vulcão' : ''}. Quantas árvores, o mato e as pedras: embaixo, em "O relevo deste piso".`}>
      Árvores
    </Chave>
  )
}
