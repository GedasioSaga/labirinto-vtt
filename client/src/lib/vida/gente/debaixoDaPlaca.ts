/**
 * A GENTE DEBAIXO DA PLACA (31/12/2026): o visitante que passa pelo portal do passeio passa POR BAIXO da tábua do nome. Ele era desenhado por
 * cima e tapava as letras. A mesma conta no desenho do mestre e no recorte da jogadora.
 */
import type { MapData, Prop, RegionPoint } from '../../../types/map'
import { pisoDe } from '../../pisos'

/** A tábua, em fração do objeto: a meia largura e a meia altura. As torres ficam de fora. */
const MEIA_TABUA = { largura: 0.36, altura: 0.5 }
/** O corpo de quem passa encosta na tábua antes do meio dele, em quadrados. */
const CORPO = 0.15

/** Quem está debaixo de uma placa agora. `null` = andar sem portal. `conta` deixa de fora o portal que quem olha não vê. */
export function debaixoDaPlaca(map: Pick<MapData, 'props' | 'grid'>, piso: number, conta: (portal: Prop) => boolean = () => true): ((quem: RegionPoint) => boolean) | null {
  const portais = map.props.filter((p) => p.mobilia === 'portalDoPasseio' && pisoDe(p) === piso && conta(p))
  if (portais.length === 0) return null
  const tabuas = portais.map((p) => {
    const giro = -((p.rotation ?? 0) * Math.PI) / 180
    const folga = CORPO * map.grid
    return { x: p.x, y: p.y, c: Math.cos(giro), s: Math.sin(giro), a: p.width * MEIA_TABUA.largura + folga, b: p.height * MEIA_TABUA.altura + folga }
  })
  return (quem) =>
    tabuas.some(({ x, y, c, s, a, b }) => {
      const [dx, dy] = [quem.x - x, quem.y - y]
      return Math.abs(dx * c - dy * s) <= a && Math.abs(dx * s + dy * c) <= b
    })
}
