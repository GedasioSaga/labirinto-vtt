import { useMemo } from 'react'
import { campanhaDaSessaoEm, campanhaDoEvento, eventosDoVerbete, rotuloDoQuando, SEM_CAMPANHA } from '../../lib/preparo/linhaDoTempo'
import type { Evento, Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { pedirNaLinha, type PedidoNaLinha } from './pedidoNaLinha'
import './tempo.css'

/** "NA LINHA DO TEMPO" na página do verbete: os eventos em que ele está, e o caminho para pôr mais um. */
export function NaLinhaDoTempo({ verbete }: { verbete: Verbete }) {
  const { tempo, soLeitura } = usePreludio((estado) => estado.tempo)
  const verbetes = usePreludio((estado) => estado.verbetes)
  const travado = usePreludio((estado) => estado.travado)
  const campanhaId = usePreludio((estado) => estado.campanhaId)
  const escolherCampanha = usePreludio((estado) => estado.escolherCampanha)
  const ir = usePreludio((estado) => estado.ir)
  const eventos = useMemo(() => (tempo === null ? [] : eventosDoVerbete(tempo, verbete.id)), [tempo, verbete.id])
  if (tempo === null) return null

  const nomeDaEra = (evento: Evento) => tempo.eras.find((era) => era.id === evento.quando.era)?.nome
  const quando = (evento: Evento) => {
    const era = nomeDaEra(evento)
    if (era === undefined) return 'sem data'
    return [evento.quando.ano, rotuloDoQuando(evento.quando, true), era].filter((parte) => parte !== '').join(', ')
  }
  /** A linha mostra uma campanha por vez: a do filtro só troca se o pedido é de outra. */
  const abrir = (pedido: PedidoNaLinha) => {
    if (campanhaId !== null && campanhaId !== pedido.campanha) escolherCampanha(pedido.campanha === SEM_CAMPANHA ? null : pedido.campanha)
    pedirNaLinha(pedido)
    ir({ secao: 'tempo' })
  }
  const campanhaDoVerbete = campanhaId !== null && verbete.campanhas.includes(campanhaId) ? campanhaId : (verbete.campanhas[0] ?? SEM_CAMPANHA)

  return (
    <section className="pr-trilho__bloco" aria-labelledby="pr-tempo-titulo">
      <h3 id="pr-tempo-titulo" className="pr-trilho__titulo">
        Na linha do tempo
      </h3>
      {eventos.length === 0 ? (
        <p className="pr-quieto">Nenhum evento com {verbete.titulo || 'este verbete'} ainda.</p>
      ) : (
        <ul className="pr-ligacoes">
          {eventos.map((evento) => (
            <li key={evento.id}>
              <button type="button" className="pr-ligacoes__item lt-doverbete" onClick={() => abrir({ t: 'evento', eventoId: evento.id, campanha: campanhaDoEvento(evento, tempo.eras, campanhaDaSessaoEm(verbetes)) })}>
                <span className="lt-doverbete__tit">{evento.titulo || 'Evento sem título'}</span>
                <span className="lt-doverbete__quando">
                  {quando(evento)}
                  {evento.segredo && <span className="lt-chip lt-chip--segredo">Segredo</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="gr-bt gr-bt--p gr-bt--latao" disabled={travado || soLeitura !== null} title={soLeitura ?? undefined} onClick={() => abrir({ t: 'novo', verbeteId: verbete.id, campanha: campanhaDoVerbete })}>
        + Novo evento
      </button>
    </section>
  )
}
