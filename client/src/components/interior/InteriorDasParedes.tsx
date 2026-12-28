import { useId, useState } from 'react'
import { useMapStore } from '../../stores/mapStore'
import { FichaLembrada } from '../livro/FichaLembrada'
import { ComodosDaCasa } from './ComodosDaCasa'
import * as C from './rotulosDosComodos'
import { TITULO } from './rotulosDoInterior'
import { useCasaDeParedes, type CasaDeParedes, type CliqueNaCasa } from './useCasaDeParedes'
import './interior.css'
import './comodos.css'

interface Props {
  clique: CliqueNaCasa
  /** O começo da chave lembrada, o da ficha em que esta entra. */
  prefixo: string
}

/**
 * A FICHA "INTERIOR" DA CASA FEITA SÓ DE PAREDES (27/12/2026): aparece na ficha da parede, da porta e da região que não é
 * Sala, só quando ali há cômodo fechado. Recolhida: quem clica numa parede quase sempre quer a parede.
 */
export function InteriorDasParedes({ clique, prefixo }: Props) {
  const casa = useCasaDeParedes(clique)
  if (casa === null) return null
  return (
    <FichaLembrada prefixo={prefixo} id="interior" titulo={TITULO} icone="mesa" padrao={false} resumo={C.resumoDaCasa(casa.comodos)}>
      <Miolo casa={casa} />
    </FichaLembrada>
  )
}

function Miolo({ casa }: { casa: CasaDeParedes }) {
  const [aberta, setAberta] = useState(false)
  const idDoMotivo = useId()
  const epocaDaCena = useMapStore((s) => s.map.epoca)
  if (aberta) return <ComodosDaCasa key={epocaDaCena} lugar={casa.lugar} onFechar={() => setAberta(false)} />
  return (
    <div className="lb-interior">
      <p className="lb-comodos__achado">{C.casaDeParedes(casa.comodos)}</p>
      <div className="lb-interior__entrada lb-interior__entrada--dupla">
        <button type="button" className="lb-btn lb-btn--block" onClick={() => setAberta(true)}>
          {casa.comodos === 1 ? C.MOBILIAR_O_COMODO : C.MOBILIAR_OS_COMODOS}
        </button>
        <button type="button" className="lb-btn lb-btn--block" disabled aria-describedby={idDoMotivo}>
          {C.TROCAR_A_PLANTA}
        </button>
        <p id={idDoMotivo} className="lb-interior__motivo">
          {C.SO_COM_A_FERRAMENTA_SALA}
        </p>
      </div>
      <p className="lb-field__hint lb-field__hint--fixa">{C.PREDIO_SO_NA_SALA}</p>
    </div>
  )
}
