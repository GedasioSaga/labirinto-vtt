import { useMemo } from 'react'
import { distanciaAoObjeto } from '../../lib/itemNoMapa'
import { alcancaAColheita } from '../../regras/colheita/alcance'
import { NOVIDADE_NO_QUADRO, textoDaRecusaNoQuadro, textoDoExtintor } from '../../regras/quadro/textos'
import type { MapData, Prop } from '../../types/map'
import type { PecasDeUsoDaPagina, RecadoDaPeca } from '../conexao/pecasDeUsoNaConexao'
import type { PlayerConnection } from '../playerConnection'
import { useRecado } from '../vista/useRecado'
import '../vista/colheitaDaJogadora.css'
import './pecasDeUso.css'

/**
 * AS PEÇAS QUE SE USAM, NA TELA DA JOGADORA (29/12/2026): encostada, o "Olhar o quadro" e o "Usar o extintor"; o toque na peça faz o
 * mesmo. E os recados delas, com o quadro fechado.
 */
interface Props {
  /** O mapa do recorte dela; `null` = ela olha outro andar. */
  readonly map: MapData | null
  readonly minhasFichas: readonly string[]
  readonly usos: PecasDeUsoDaPagina | undefined
  readonly connection: Pick<PlayerConnection, 'olharQuadro' | 'usarExtintor'>
}

/** A peça marcada, encostada numa ficha dela; com duas, a mais perto. */
function encostada(map: MapData, minhas: readonly string[], marcada: (prop: Prop) => boolean): Prop | null {
  const marcadas = map.props.filter(marcada)
  if (marcadas.length === 0) return null
  const fichas = map.tokens.filter((t) => minhas.includes(t.id))
  const perto = marcadas.flatMap((p) => {
    const longe = Math.min(...fichas.filter((t) => alcancaAColheita(p, t, map)).map((t) => distanciaAoObjeto(p, t)))
    return Number.isFinite(longe) ? [{ p, longe }] : []
  })
  return perto.sort((a, b) => a.longe - b.longe)[0]?.p ?? null
}

/** O que dizer do recado. */
export function textoDoRecado({ recado }: RecadoDaPeca): string {
  if ('novidade' in recado) return NOVIDADE_NO_QUADRO
  return 'quadro' in recado ? textoDaRecusaNoQuadro(recado.quadro) : textoDoExtintor(recado.extintor)
}

export function PecasDeUsoDaJogadora({ map, minhasFichas, usos, connection }: Props) {
  const recado = useRecado(usos?.recado)
  const quadro = useMemo(() => (map === null ? null : encostada(map, minhasFichas, (p) => p.quadroNaTela === true)), [map, minhasFichas])
  const extintor = useMemo(() => (map === null ? null : encostada(map, minhasFichas, (p) => p.extintorNaTela === true)), [map, minhasFichas])
  // Com a cortiça na tela, o recado é dela (`QuadroDaJogadora.tsx`).
  const aberto = usos?.quadro !== undefined
  return (
    <div className="lb-colheita-dela lb-peca-dela">
      {quadro !== null && !aberto && (
        <button type="button" className="lb-colheita-dela__bt lb-colheita-dela__bt--latao" onClick={() => void connection.olharQuadro(quadro.id)}>
          Olhar o quadro
        </button>
      )}
      {extintor !== null && !aberto && (
        <button type="button" className="lb-colheita-dela__bt lb-colheita-dela__bt--latao" onClick={() => void connection.usarExtintor(extintor.id)}>
          Usar o extintor
        </button>
      )}
      <div role="status" className="lb-colheita-dela__recados">
        {recado !== null && !aberto && <p key={recado.n}>{textoDoRecado(recado)}</p>}
      </div>
    </div>
  )
}
