import { percursoDoTrem } from '../../regras/ferrovia/percurso'
import { useMapStore } from '../../stores/mapStore'
import { useTrensStore } from '../../stores/trensStore'
import type { Trilho } from '../../types/map'
import { armarNovoTrem } from './porTrem'
import { nomeDoTrem } from './nomes'
import './trem.css'

/** A linha que virou metrô ou mina com um trem de carga em cima: ele some do mapa, mas segue no arquivo e na conta dos que cabem na cena. */
function TrensGuardados({ trilho }: { trilho: Trilho }) {
  const trens = useMapStore((s) => s.map.trens)
  const apagarTrem = useMapStore((s) => s.apagarTrem)
  const daqui = (trens ?? []).flatMap((trem, i) => (trem.trilho === trilho.id ? [{ trem, i }] : []))
  if (daqui.length === 0) return <p className="lb-field__hint">O trem de carga anda numa linha do tipo Trem de carga.</p>
  return (
    <div className="lb-field">
      <span className="lb-label">Trens guardados nesta linha</span>
      {daqui.map(({ trem, i }) => (
        <div key={trem.id} className="lb-section__row">
          <span>{nomeDoTrem(trem, i)}</span>
          <button type="button" className="lb-btn lb-btn--compact" aria-label={`Apagar ${nomeDoTrem(trem, i)}`} onClick={() => apagarTrem(trem.id)}>
            Apagar
          </button>
        </div>
      ))}
      <p className="lb-field__hint">Eles não aparecem no mapa. Volte o tipo para Trem de carga e eles voltam.</p>
    </div>
  )
}

/** OS TRENS DESTA LINHA, na ficha dela: pôr um, e abrir o console dos que já andam nela. */
export function TremDaLinha({ trilho }: { trilho: Trilho }) {
  const map = useMapStore((s) => s.map)
  const abrir = useTrensStore((s) => s.abrir)
  const aberto = useTrensStore((s) => s.aberto)
  if (trilho.tipo !== 'carga') return <TrensGuardados trilho={trilho} />
  const percurso = percursoDoTrem(map.trilhos, trilho.id, map.grid)
  const daqui = (map.trens ?? []).flatMap((trem, i) => (percursoDoTrem(map.trilhos, trem.trilho, map.grid) === percurso ? [{ trem, i }] : []))
  return (
    <div className="lb-field">
      <span className="lb-label">Trens nesta linha</span>
      {daqui.map(({ trem, i }) => (
        <button key={trem.id} type="button" className="lb-btn" aria-pressed={aberto === trem.id} onClick={() => abrir(aberto === trem.id ? null : trem.id)}>
          {nomeDoTrem(trem, i)}
        </button>
      ))}
      <button type="button" className="lb-btn" onClick={armarNovoTrem}>
        Pôr um trem de carga
      </button>
    </div>
  )
}
