import { caminhoDoTrem } from '../../regras/ferrovia/fila'
import { percursoDoTrem } from '../../regras/ferrovia/percurso'
import { useMapStore } from '../../stores/mapStore'
import { useTrensStore } from '../../stores/trensStore'
import type { Trilho } from '../../types/map'
import type { LinhaComTrem, Trem } from '../../types/mapa/trens'
import { armarNovoTrem } from './porTrem'
import { linhaDoTrem, NOME_DA_LINHA, nomeDoTrem } from './nomes'
import './trem.css'

const POR_UM: Readonly<Record<LinhaComTrem, string>> = { carga: 'Pôr um trem de carga', metro: 'Pôr um metrô' }

interface NaLista {
  trem: Trem
  /** O lugar dele na lista do mapa. */
  i: number
}

/** A linha que mudou de tipo com um trem em cima: ele some do mapa, mas segue no arquivo e na conta dos que cabem na cena. */
function TrensGuardados({ trens }: { trens: readonly NaLista[] }) {
  const apagarTrem = useMapStore((s) => s.apagarTrem)
  const tipos = [...new Set(trens.map(({ trem }) => NOME_DA_LINHA[linhaDoTrem(trem)]))]
  return (
    <div className="lb-field">
      <span className="lb-label">Trens guardados nesta linha</span>
      {trens.map(({ trem, i }) => (
        <div key={trem.id} className="lb-section__row">
          <span>{nomeDoTrem(trem, i)}</span>
          <button type="button" className="lb-btn lb-btn--compact" aria-label={`Apagar ${nomeDoTrem(trem, i)}`} onClick={() => apagarTrem(trem.id)}>
            Apagar
          </button>
        </div>
      ))}
      <p className="lb-field__hint">Eles não aparecem no mapa. Volte o tipo para {tipos.join(' ou ')} e eles voltam.</p>
    </div>
  )
}

/** OS TRENS DESTA LINHA, na ficha dela: pôr um, e abrir o console dos que já andam nela. */
export function TremDaLinha({ trilho }: { trilho: Trilho }) {
  const { trilhos, grid, trens = [] } = useMapStore((s) => s.map)
  const abrir = useTrensStore((s) => s.abrir)
  const aberto = useTrensStore((s) => s.aberto)
  const { tipo } = trilho
  const percurso = percursoDoTrem(trilhos, trilho.id, grid)
  const todos = trens.map((trem, i): NaLista => ({ trem, i }))
  const guardados = todos.filter(({ trem }) => trem.trilho === trilho.id && linhaDoTrem(trem) !== tipo)
  return (
    <>
      {guardados.length > 0 && <TrensGuardados trens={guardados} />}
      {tipo === 'mina' ? (
        guardados.length === 0 && <p className="lb-field__hint">Na linha de mina não anda trem: escolha Trem de carga ou Metrô.</p>
      ) : (
        <div className="lb-field">
          <span className="lb-label">Trens nesta linha</span>
          {todos.map(({ trem, i }) =>
            percurso === null || caminhoDoTrem(trilhos, trem, grid) !== percurso ? null : (
              <button key={trem.id} type="button" className="lb-btn" aria-pressed={aberto === trem.id} onClick={() => abrir(aberto === trem.id ? null : trem.id)}>
                {nomeDoTrem(trem, i)}
              </button>
            ),
          )}
          <button type="button" className="lb-btn" onClick={() => armarNovoTrem(tipo)}>
            {POR_UM[tipo]}
          </button>
        </div>
      )}
    </>
  )
}
