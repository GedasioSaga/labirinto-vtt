/**
 * "ESTA CASA DORME 5" no cartão da sala (26/12/2026): a sala com cama diz quantos dormem e quantos moram, com o clique que
 * põe os moradores e o caminho para a aba População, onde tudo se ajusta. Sala sem cama não mostra nada.
 */
import { moradiaDaCena } from '../../regras/moradia/quemMoraOnde'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import * as M from '../populacao/rotulosDaMoradia'
import './gente.css'

export function MoradiaDaSala({ salaId }: { salaId: string }) {
  const map = useMapStore((s) => s.map)
  const { casas, lugares } = moradiaDaCena(map)
  const lugar = lugares.find((l) => l.partes.some((p) => p.tipo === 'sala' && p.salas.some((s) => s.id === salaId)))
  const casa = casas.find((c) => c.lugar !== null && c.lugar.id === lugar?.id) ?? null
  if (lugar === undefined || (lugar.leitos.length === 0 && casa === null)) return null
  const linha = M.linhaDaSala(lugar.leitos.length, casa)
  return (
    <div className="lb-gente lb-gente--sala" role="group" aria-label={linha}>
      <span className="lb-label">{linha}</span>
      {casa !== null && casa.semCama > 0 && <p className="lb-gente__resumo">{M.semCama(casa.semCama)}</p>}
      {casa !== null && <p className="lb-field__hint">{M.NO_LUGAR_DA_GENTE}</p>}
      {casa === null && (
        <button type="button" className="lb-btn lb-btn--block" onClick={() => useMapStore.getState().porMoradores([{ lugar: lugar.ref, moradores: lugar.leitos.length }])}>
          {M.porMoradores(lugar.leitos.length)}
        </button>
      )}
      <button type="button" className="lb-btn lb-btn--block" onClick={() => useLivroDoMestreStore.getState().abrirCasaNaPopulacao(salaId)}>
        {M.ABRIR_NA_POPULACAO}
      </button>
    </div>
  )
}
