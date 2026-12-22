import { DesenhoDaLua } from '../../../components/calendario/DesenhoDaLua'
import type { DataNoFio } from '../../../net/campanha/protocoloDaCampanha'
import './dataDaCampanha.css'

export interface DataDaCampanhaProps {
  data: DataNoFio
}

/** A DATA na tela da jogadora (22/12/2026, item 44): o que o mestre deixou ela ler, num selo do canto. Só informa. */
export function DataDaCampanha({ data: { texto, estacao, hora, luas } }: DataDaCampanhaProps) {
  return (
    <section className="pp-data" aria-label="Data da campanha">
      <p className="pp-data__texto">{texto}</p>
      {(estacao !== null || hora !== null || luas.length > 0) && (
        <p className="pp-data__detalhes">
          {estacao !== null && <span>{estacao}</span>}
          {hora !== null && <span>{hora}</span>}
          {luas.map(({ nome, fase, cor }, i) => (
            <span key={`${nome}-${i}`} className="pp-data__lua">
              <DesenhoDaLua className="pp-data__disco" fase={fase} cor={cor} />
              {nome} {fase.toLowerCase()}
            </span>
          ))}
        </p>
      )}
    </section>
  )
}
