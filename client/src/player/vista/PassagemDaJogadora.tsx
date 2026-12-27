import { useMemo } from 'react'
import { distanciaAoObjeto } from '../../lib/itemNoMapa'
import { passagemFechada } from '../../regras/abreEFecha/estado'
import { textoDaRecusaNaPassagem, verboDaPassagem } from '../../regras/abreEFecha/textos'
import { alcancaAColheita } from '../../regras/colheita/alcance'
import type { MapData, Prop } from '../../types/map'
import type { AvisoDaPassagem } from '../conexao/passagemNaConexao'
import type { PlayerConnection } from '../playerConnection'
import { useRecado } from './useRecado'
import './colheitaDaJogadora.css'
import './passagemDaJogadora.css'

/**
 * A GRADE E A JAULA NA TELA DA JOGADORA (ideia 8 do dono, 26/12/2026): encostada na peça que o mestre deixou mover, o "Abrir a grade";
 * o toque nela no mapa faz o mesmo. Trancada, ela só descobre tentando, como na porta.
 */
interface Props {
  /** O mapa do recorte dela; `null` = ela olha outro andar. */
  readonly map: MapData | null
  readonly minhasFichas: readonly string[]
  readonly aviso: AvisoDaPassagem | undefined
  readonly connection: Pick<PlayerConnection, 'moverPassagem'>
}

/** A peça que se move com a mão, encostada numa ficha dela; com duas, a mais perto. */
function pecaEncostada(map: MapData, minhas: readonly string[]): Prop | null {
  const fichas = map.tokens.filter((t) => minhas.includes(t.id))
  const perto = map.props.flatMap((p) => {
    if (p.passagemNaTela?.toca !== true) return []
    const longe = Math.min(...fichas.filter((t) => alcancaAColheita(p, t, map)).map((t) => distanciaAoObjeto(p, t)))
    return Number.isFinite(longe) ? [{ p, longe }] : []
  })
  return perto.sort((a, b) => a.longe - b.longe)[0]?.p ?? null
}

export function PassagemDaJogadora({ map, minhasFichas, aviso, connection }: Props) {
  const recado = useRecado(aviso)
  const peca = useMemo(() => (map === null ? null : pecaEncostada(map, minhasFichas)), [map, minhasFichas])
  const fechada = peca !== null && passagemFechada(peca)
  // A alavanca abriu logo depois do "não": o "Está trancado" não fica embaixo do "Fechar a grade".
  const mostra = recado !== null && !(recado.motivo === 'trancado' && peca !== null && !fechada)
  return (
    <div className="lb-colheita-dela lb-passagem-dela">
      {peca !== null && (
        <button type="button" className="lb-colheita-dela__bt lb-colheita-dela__bt--latao" onClick={() => void connection.moverPassagem(peca.id, fechada)}>
          {verboDaPassagem(peca, fechada)}
        </button>
      )}
      <div role="status" className="lb-colheita-dela__recados">{mostra && <p key={recado.n}>{textoDaRecusaNaPassagem(recado.motivo)}</p>}</div>
    </div>
  )
}
