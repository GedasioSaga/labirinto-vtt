import { Botao } from '../grimorio/Botao'
import './mundo.css'

export interface DaBarraDoLugar {
  /** O mundo de onde esta cena veio; `null` = ela não nasceu de um, e daqui só se olha. */
  mundo: string | null
  /** `guardada`: `null` = o mundo de onde ela veio foi trocado, e não há onde guardar. */
  cidade: { guardada: boolean | null } | null
  erguendo: boolean
  aoOlhar: () => void
  aoVoltar?: () => void
  aoSortear?: () => void
  aoGuardar?: () => void
  /** Só onde devia haver uma cidade e ela não chegou a nascer inteira. */
  aoErguer?: () => void
  aoTrazer?: () => void
}
/** O alto da cena com um mapa do mundo na campanha: olhar o mapa daqui e, na que nasceu dele, a volta e a cidade. */
export function BarraDoLugar({ mundo, cidade, erguendo, aoOlhar, aoVoltar, aoSortear, aoGuardar, aoErguer, aoTrazer }: DaBarraDoLugar) {
  return (
    <div className="lb-panel lb-mundo-lugar" role="group" aria-label="Lugar do mundo">
      {mundo !== null && <Botao tamanho="p" title={`Voltar a ${mundo}`} onClick={aoVoltar}>Voltar ao mundo</Botao>}
      <Botao tamanho="p" title="Abre o mapa por cima, sem sair desta cena" onClick={aoOlhar}>Ver o mapa do mundo</Botao>
      {aoErguer && <Botao tamanho="p" title="A cidade deste lugar nasce inteira, no lugar da que estiver aqui. Ctrl+Z traz de volta o que havia" onClick={aoErguer}>Erguer a cidade</Botao>}
      {cidade && <Botao tamanho="p" disabled={erguendo} onClick={aoSortear}>Sortear outra</Botao>}
      {cidade && cidade.guardada !== null && <Botao tamanho="p" disabled={erguendo || cidade.guardada} title="O mundo passa a usar esta cidade neste lugar" onClick={aoGuardar}>{cidade.guardada ? 'Guardada' : 'Guardar esta'}</Botao>}
      {aoTrazer && <Botao tamanho="p" onClick={aoTrazer}>Trazer o grupo para cá</Botao>}
    </div>
  )
}
