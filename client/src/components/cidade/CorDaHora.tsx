import { mudarCorDaHora } from '../../stores/cidade/aparencia'
import { useObraDaCidade } from '../../stores/cidade/obra'
import { useMapStore } from '../../stores/mapStore'
import { Regua } from './Regua'

/** Quanto a tarde e a noite pintam a cena desta cidade, com a sombra comprida da tarde e as luzes da capital junto. Em qualquer tipo de cidade. */
export function CorDaHora() {
  const cor = useObraDaCidade((s) => s.escolhas.corDaHora) ?? 0
  const comCorPropria = useMapStore((s) => s.map.ambientePorPeriodo?.tarde?.cor !== undefined || s.map.ambientePorPeriodo?.noite?.cor !== undefined)
  return (
    <>
      <Regua id="lb-cidade-cor-da-hora" rotulo="Cor da hora" comTitulo menos="Suave" mais="Forte" valor={cor} aoMudar={mudarCorDaHora} />
      <p className="lb-field__hint">{comCorPropria ? 'Esta cena já tem uma cor escolhida em Luz da cena. No período que tem cor própria, é ela que vale.' : 'Forte: tarde dourada com sombra comprida, noite azul funda. Pinta a cena inteira.'}</p>
    </>
  )
}
