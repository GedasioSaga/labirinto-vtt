import { percursoDoTrem } from '../../regras/ferrovia/percurso'
import { useMapStore } from '../../stores/mapStore'
import { useTrensStore } from '../../stores/trensStore'
import type { Trilho } from '../../types/map'
import { armarNovoTrem } from './porTrem'
import { nomeDoTrem } from './nomes'
import './trem.css'

/** OS TRENS DESTA LINHA, na ficha dela: pôr um, e abrir o console dos que já andam nela. */
export function TremDaLinha({ trilho }: { trilho: Trilho }) {
  const map = useMapStore((s) => s.map)
  const abrir = useTrensStore((s) => s.abrir)
  const aberto = useTrensStore((s) => s.aberto)
  if (trilho.tipo !== 'carga') return <p className="lb-field__hint">O trem de carga anda numa linha do tipo Trem de carga.</p>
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
