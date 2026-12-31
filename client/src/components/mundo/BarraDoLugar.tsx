import { Botao } from '../grimorio/Botao'
import './mundo.css'

export interface DaBarraDoLugar {
  mundo: string
  /** `guardada`: `null` = o mundo de onde ela veio foi trocado, e não há onde guardar. */
  cidade: { guardada: boolean | null } | null
  erguendo: boolean
  aoVoltar: () => void
  aoSortear: () => void
  aoGuardar: () => void
  /** Só onde devia haver uma cidade e ela não chegou a nascer inteira. */
  aoErguer?: () => void
  aoTrazer?: () => void
}
/** O alto da cena que nasceu de um mapa do mundo: a volta e, na cidade, sortear outra ou guardar esta. */
export function BarraDoLugar({ mundo, cidade, erguendo, aoVoltar, aoSortear, aoGuardar, aoErguer, aoTrazer }: DaBarraDoLugar) {
  return (
    <div className="lb-panel lb-mundo-lugar" role="group" aria-label="Lugar do mundo">
      <Botao tamanho="p" title={`Voltar a ${mundo}`} onClick={aoVoltar}>Voltar ao mundo</Botao>
      {aoErguer && <Botao tamanho="p" title="A cidade deste lugar nasce inteira, no lugar da que estiver aqui. Ctrl+Z traz de volta o que havia" onClick={aoErguer}>Erguer a cidade</Botao>}
      {cidade && <Botao tamanho="p" disabled={erguendo} onClick={aoSortear}>Sortear outra</Botao>}
      {cidade && cidade.guardada !== null && <Botao tamanho="p" disabled={erguendo || cidade.guardada} title="O mundo passa a usar esta cidade neste lugar" onClick={aoGuardar}>{cidade.guardada ? 'Guardada' : 'Guardar esta'}</Botao>}
      {aoTrazer && <Botao tamanho="p" onClick={aoTrazer}>Trazer o grupo para cá</Botao>}
    </div>
  )
}
