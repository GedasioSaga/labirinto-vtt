import { useMemo } from 'react'
import { acontecidosDoFluxo, fluxoDaSessao } from '../../lib/preparo/fluxo'
import type { Verbete } from '../../lib/preparo/tipos'
import { levarAoTempo, tirarDoTempo } from '../estado/acontecidosDoFluxo'
import { usePreludio } from '../estado/preludio'
import { verNaLinha } from '../tempo/irNaLinha'
import type { NomesDasCaixas } from './nomesDasCaixas'

/**
 * O QUE FOI JOGADO, NA LINHA DO TEMPO: um clique leva o caminho do grupo (ou só
 * a caixa aberta). Cada caixa vira um evento, com quem estava nela; levar de
 * novo leva só o que falta.
 */

interface NoTempoProps {
  sessao: Verbete
  nomes: NomesDasCaixas
  /** Só esta caixa; ausente = o caminho todo. */
  soDaCaixa?: string
}

export function NoTempo({ sessao, nomes, soDaCaixa }: NoTempoProps) {
  const eventos = usePreludio((estado) => estado.tempo.tempo?.eventos)
  const tempoFechado = usePreludio((estado) => estado.tempo.tempo === null || estado.tempo.soLeitura !== null)
  const parado = usePreludio((estado) => estado.travado || estado.soLeitura.has(sessao.id)) || tempoFechado
  const { faltam, levados } = useMemo(() => {
    const noTempo = new Set((eventos ?? []).map((evento) => evento.id))
    const todos = acontecidosDoFluxo(fluxoDaSessao(sessao), (caixa) => nomes.get(caixa.id)?.nome ?? '').filter(({ caixa }) => soDaCaixa === undefined || caixa.id === soDaCaixa)
    return { faltam: todos.filter(({ linha }) => !noTempo.has(linha.id)), levados: todos.filter(({ linha }) => noTempo.has(linha.id)) }
  }, [eventos, sessao, nomes, soDaCaixa])
  if (faltam.length + levados.length === 0) return soDaCaixa === undefined ? null : <p className="pr-quieto">Com um nome, esta caixa vai à linha do tempo.</p>
  const quantas = faltam.length === 1 ? '1 caixa jogada' : `${faltam.length} caixas jogadas`
  return (
    <div className="fx-no-tempo">
      {faltam.length > 0 && (
        <button type="button" className="gr-bt gr-bt--p gr-bt--latao" disabled={parado} title={tempoFechado ? 'A linha do tempo não pode mudar agora.' : 'Cada caixa por onde o grupo passou vira um evento'} onClick={() => void levarAoTempo(sessao, faltam)}>
          {soDaCaixa === undefined ? `Levar ${quantas} à linha do tempo` : 'Levar à linha do tempo'}
        </button>
      )}
      {levados.length > 0 && (
        <p className="fx-no-tempo__ja" role="status">
          {soDaCaixa === undefined ? (levados.length === 1 ? '1 evento na linha do tempo' : `${levados.length} eventos na linha do tempo`) : 'Na linha do tempo'}
          <button type="button" className="fx-link" disabled={parado} onClick={() => void tirarDoTempo(sessao.id, levados.map(({ linha }) => linha.id))}>
            Tirar
          </button>
          <button type="button" className="fx-link" onClick={() => levados[0] !== undefined && verNaLinha(levados[0].linha.id)}>
            Ver
          </button>
        </p>
      )}
    </div>
  )
}
