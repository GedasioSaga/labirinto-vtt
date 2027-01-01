/** A ficha da poça, da plataforma e da gente da rua escolhidas com a seta: os mesmos controles que cada uma já tem na ferramenta, na Sala e na População. */
import { ehGenteDoBairro } from '../../regras/populacao/rua/doBairro'
import { useMapStore } from '../../stores/mapStore'
import { GenteDaSala } from '../gente/GenteDaSala'
import { CorpoDaPlataforma } from '../PlataformaDaSalaControls'
import { PocaControls } from '../PocaControls'

function DaPoca({ id }: { id: string }) {
  const poca = useMapStore((s) => s.map.pocas?.find((p) => p.id === id))
  return poca === undefined ? null : <PocaControls pelaSeta={poca} />
}

function DaPlataforma({ id }: { id: string }) {
  const plataforma = useMapStore((s) => s.map.plataformas?.find((p) => p.id === id))
  const grid = useMapStore((s) => s.map.grid)
  const { mudarPlataforma, acionarPlataforma, tirarPlataforma } = useMapStore.getState()
  return plataforma === undefined ? null : <CorpoDaPlataforma plataforma={plataforma} grid={grid} onMudar={mudarPlataforma} onAcionar={acionarPlataforma} onTirar={tirarPlataforma} />
}

function DaGente({ id }: { id: string }) {
  const area = useMapStore((s) => s.map.gente?.find((a) => a.id === id))
  if (area === undefined) return null
  const doBairro = ehGenteDoBairro(area)
  return (
    <section className="lb-section" aria-label="Gente da rua">
      <h2 className="lb-eyebrow">{doBairro ? 'Gente do bairro' : 'Gente da rua'}</h2>
      {doBairro ? <p className="lb-field__hint">Esta gente anda nas ruas de um bairro do Construtor. Quem diz quantas pessoas há é a ficha do bairro: daqui ela não anda, não se copia e não se apaga.</p> : <GenteDaSala salaId={area.sala} />}
    </section>
  )
}

export function FichaDoQueEstaNoChao() {
  const unica = useMapStore((s) => (s.selection.length === 1 ? s.selection[0] : undefined))
  if (unica?.kind === 'poca') return <DaPoca key={unica.id} id={unica.id} />
  if (unica?.kind === 'plataforma') return <DaPlataforma key={unica.id} id={unica.id} />
  return unica?.kind === 'gente' ? <DaGente key={unica.id} id={unica.id} /> : null
}
