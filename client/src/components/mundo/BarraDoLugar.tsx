import { Botao } from '../grimorio/Botao'
import './mundo.css'

/** O alto da cena que nasceu de um mapa do mundo: a volta e, na cidade, sortear outra ou guardar esta. */
export function BarraDoLugar({ mundo, cidade, aoVoltar, aoSortear, aoGuardar, aoTrazer }: { mundo: string; cidade: { guardada: boolean; erguendo: boolean } | null; aoVoltar: () => void; aoSortear: () => void; aoGuardar: () => void; aoTrazer?: () => void }) {
  return (
    <div className="lb-panel lb-mundo-lugar" role="group" aria-label="Lugar do mundo">
      <Botao tamanho="p" title={`Voltar a ${mundo}`} onClick={aoVoltar}>Voltar ao mundo</Botao>
      {cidade && <Botao tamanho="p" disabled={cidade.erguendo} onClick={aoSortear}>Sortear outra</Botao>}
      {cidade && <Botao tamanho="p" disabled={cidade.erguendo || cidade.guardada} title="O mundo passa a usar esta cidade neste lugar" onClick={aoGuardar}>{cidade.guardada ? 'Guardada' : 'Guardar esta'}</Botao>}
      {aoTrazer && <Botao tamanho="p" onClick={aoTrazer}>Trazer o grupo para cá</Botao>}
    </div>
  )
}
