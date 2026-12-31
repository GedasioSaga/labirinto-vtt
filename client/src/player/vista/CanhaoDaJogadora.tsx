import { useEffect, useMemo, useState } from 'react'
import { BarraDoCanhao } from '../../components/canhao/BarraDoCanhao'
import { PalcoDoCanhao } from '../../components/canhao/PalcoDoCanhao'
import * as R from '../../components/canhao/rotulosDoCanhao'
import { useMiraDoCanhao, type PecaNaMao, type TiroPedido } from '../../components/canhao/useMiraDoCanhao'
import { caixaDaFicha, caixaDaPeca } from '../../lib/canhao/caixaDoAlcance'
import { distanciaAoObjeto } from '../../lib/itemNoMapa'
import { tresQuartosAtivo } from '../../lib/mobilia/vistaTresQuartos'
import { bocaDoCanhao, bocaNoDesenho, frenteDaPeca, resolverCanhao, type CanhaoResolvido } from '../../regras/canhao'
import { origemDoTiro, paredesDoTiro } from '../../regras/paradaDoTiro'
import { encostadaNoCanhao } from '../../regras/pegaDoCanhao'
import { acharCanhao, naveDoCanhao } from '../../regras/veiculo/canhoesDeBordo'
import type { Bounds } from '../../pixi/world'
import type { MapData, Prop } from '../../types/map'
import type { CanhaoDaPagina, RecadoDoCanhao } from '../conexao/canhaoNaConexao'
import type { EspelhoDaCamera } from '../espelhoDaCamera'
import type { FocarNoPonto } from '../pagina/usarMenusNotasECaminho'
import type { PlayerConnection } from '../playerConnection'
import { MAPA_DA_JOGADORA } from './seletorDoMapa'
import { useFichasAtingidas } from './useFichasAtingidas'
import { useVistaDoCanhao } from './useVistaDoCanhao'
import { RECADO_NA_TELA_MS, useRecado } from './useRecado'

/**
 * O CANHÃO NA MÃO DA JOGADORA (25/12/2026): encostada no canhão do grupo, o "Pegar o canhão"; com ele na mão, a MESMA mira
 * do mestre (`useMiraDoCanhao`), a barra e o tiro. Aqui ninguém decide: o pedido vai ao mestre, e a recusa diz por quê.
 * A mira é só o desenho do alcance do canhão, por cima do mapa que ela já tem: para na parede e na porta desse mapa, e passa
 * reto onde há uma que ela não conhece.
 */
const SEM_PECAS: readonly Prop[] = []
const SEM_TIROS: CanhaoDaPagina['tiros'] = []

interface Props {
  /** O mapa do recorte dela; `null` = ela olha outro andar. */
  readonly map: MapData | null
  readonly grid: number
  readonly minhasFichas: readonly string[]
  readonly canhao: CanhaoDaPagina | undefined
  readonly connection: Pick<PlayerConnection, 'pegarCanhao' | 'atirarDoCanhao' | 'largarCanhao'>
  /** A câmera dela, o que o painel tapa e quem a leva: a vista abre ao pegar e volta ao largar. */
  readonly espelho: EspelhoDaCamera
  readonly obstaculos: () => readonly Bounds[]
  readonly onIr: FocarNoPonto
}

/** O canhão do grupo encostado numa ficha dela; com dois, o mais perto. */
function canhaoEncostado(map: MapData, minhas: readonly string[]): Prop | null {
  const fichas = map.tokens.filter((t) => minhas.includes(t.id))
  const perto = map.props.flatMap((p) => {
    if (p.canhaoNaTela !== 'todos') return []
    const longe = Math.min(...fichas.filter((t) => encostadaNoCanhao(p, t, map)).map((t) => distanciaAoObjeto(p, t)))
    return Number.isFinite(longe) ? [{ p, longe }] : []
  })
  return perto.sort((a, b) => a.longe - b.longe)[0]?.p ?? null
}

const textoDoRecado = (recado: RecadoDoCanhao): string => ('resultado' in recado ? R.recadoDoResultado(recado.resultado) : R.recadoDoCanhao(recado.porque, recado.faltaS))

/** O tiro dela que caiu todo fora da vista: diz na hora da queda e some sozinho. `null` = nada a dizer. */
function useCaiuFora(tiros: CanhaoDaPagina['tiros']): string | null {
  const [dito, setDito] = useState<string | null>(null)
  const ultimo = tiros.filter((t) => t.foraDaVista === true).at(-1)
  useEffect(() => {
    if (ultimo === undefined) return undefined
    const falta = ultimo.recebidoEm + ultimo.voo * 1000 - performance.now()
    if (falta + RECADO_NA_TELA_MS <= 0) return undefined
    const diz = window.setTimeout(() => setDito(ultimo.id), Math.max(falta, 0))
    const cala = window.setTimeout(() => setDito(null), falta + RECADO_NA_TELA_MS)
    return () => {
      window.clearTimeout(diz)
      window.clearTimeout(cala)
    }
  }, [ultimo])
  return dito
}

export function CanhaoDaJogadora({ map, grid, minhasFichas, canhao, connection, espelho, obstaculos, onIr }: Props) {
  const naMao = map === null ? undefined : canhao?.naMao
  const modelo = naMao?.modelo
  const alcance = naMao?.alcance
  const som = naMao?.som
  const coice = naMao?.coice
  const abre = naMao?.vista
  const atravessa = naMao?.atravessa
  const altura = naMao?.altura ?? 0
  // O alcance já chega com a altura somada.
  const resolvido = useMemo<CanhaoResolvido | null>(
    () => (modelo === undefined ? null : { ...resolverCanhao({ modelo, lado: 'grupo', quem: 'todos', alcance, efeitos: { som, coice, vista: abre }, paraNaParede: atravessa === true ? false : undefined }), altura }),
    [modelo, alcance, som, coice, abre, atravessa, altura],
  )
  const recado = useRecado(canhao?.aviso)
  const encostado = useMemo(() => (map === null ? null : canhaoEncostado(map, minhasFichas)), [map, minhasFichas])

  const lerPeca = (id: string): PecaNaMao | null => {
    const p = map === null ? undefined : acharCanhao(map, id)
    if (map === null || p === undefined || resolvido === null) return null
    return { canhao: resolvido, origem: origemDoTiro(map, p), boca: bocaNoDesenho(p, tresQuartosAtivo(p, map.vistaDosMoveis)), frente: frenteDaPeca(p), paredes: paredesDoTiro(map, p) }
  }
  const pega = naMao === undefined || map === null ? undefined : acharCanhao(map, naMao.peca)
  const aBordo = map !== null && naMao !== undefined && naveDoCanhao(map, naMao.peca) !== null
  useFichasAtingidas(canhao?.aviso, map, grid, pega === undefined ? null : bocaDoCanhao(pega))
  /** O que tem de aparecer inteiro com o alcance: a peça e a ficha dela que está nela. */
  const junto = map === null || pega === undefined ? [] : [
    caixaDaPeca(pega, bocaNoDesenho(pega, tresQuartosAtivo(pega, map.vistaDosMoveis))),
    ...map.tokens.filter((t) => minhasFichas.includes(t.id) && (aBordo || encostadaNoCanhao(pega, t, map))).map((t) => caixaDaFicha(t, grid)),
  ]
  useVistaDoCanhao({
    peca: pega?.id ?? null, mapId: map?.id ?? null, canhao: resolvido, origem: pega === undefined ? null : bocaDoCanhao(pega),
    frente: pega === undefined ? 0 : frenteDaPeca(pega), grid, espelho, junto, obstaculos, onIr,
  })
  const aoAtirar = ({ ponto, firmeza }: TiroPedido) => {
    connection.atirarDoCanhao(ponto.x, ponto.y, firmeza)
    return null
  }
  const largar = () => connection.largarCanhao()
  const { miraRef, atirar, leitura, falta } = useMiraDoCanhao({
    peca: naMao?.peca ?? null, seletorDoMapa: MAPA_DA_JOGADORA, grid, pegadoEm: naMao?.desde ?? 0, lerPeca, aoAtirar, aoLargar: largar,
    prontoEm: naMao?.proximo ?? 0, quedaEm: naMao?.quedaEm ?? 0,
  })
  const tiros = canhao?.tiros ?? SEM_TIROS
  const caiuFora = useCaiuFora(tiros)
  /** Quem ela viu ser pego já diz onde a bala caiu: "caiu fora da sua vista" ao lado se contradiz. */
  const leuOResultado = recado !== null && 'resultado' in recado.recado
  const ouvidos = useMemo(() => map?.tokens.filter((t) => minhasFichas.includes(t.id)) ?? [], [map, minhasFichas])
  const noPalco = useMemo(() => tiros.map((t) => ({ ...t, inicio: t.recebidoEm })), [tiros])

  return (
    <>
      <PalcoDoCanhao seletorDoMapa={MAPA_DA_JOGADORA} tiros={noPalco} grid={grid} miraRef={miraRef} ouvidos={ouvidos} fichas={map?.tokens} pecas={map?.props ?? SEM_PECAS} />
      <div className="lb-canhao-dela">
        {naMao !== undefined && resolvido !== null && <BarraDoCanhao key={naMao.peca} nome={resolvido.nome} forma={resolvido.forma} leitura={leitura} falta={falta} municao={naMao.municao} onAtirar={atirar} onLargar={largar} />}
        {naMao === undefined && encostado !== null && (
          <button type="button" className="lb-btn lb-btn--primary lb-canhao-dela__pegar" onClick={() => connection.pegarCanhao(encostado.id)}>
            {R.PEGAR}
          </button>
        )}
        <div role="status" className="lb-canhao-dela__recados">
          {recado !== null && <p key={recado.n} className="lb-canhao-dela__recado">{textoDoRecado(recado.recado)}</p>}
          {caiuFora !== null && !leuOResultado && <p key={caiuFora} className="lb-canhao-dela__recado">{R.CAIU_FORA_DA_VISTA}</p>}
        </div>
      </div>
    </>
  )
}
