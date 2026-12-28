/**
 * HÁ TREM EM CIMA DESTE TRECHO? (28/12/2026) Tirado o trilho debaixo dele, o trem iria para onde sobrou linha, longe de quem viaja nele. Pura.
 */
import type { MapData } from '../../types/map'
import type { Trilho } from '../../types/mapa/ferrovia'
import { linhaDoTrilho, lugarNaLinha, sDaPos } from './linha'
import { lugarDoTremNoMapa, tremDoMapa } from './naCena'

/** De quanto em quanto se olha o trecho, em casas. */
const PASSO = 0.25
/** O engate entre dois carros também é trem: a folga em cada ponta do carro, em casas. */
const FOLGA_DO_ENGATE = 0.6

/** `posA` e `posB` como em `cortarTrecho`: na volta fechada a faixa que passa pelo começo termina uma volta depois. */
export function temTremNoTrecho(map: MapData, trilho: Trilho, posA: number, posB: number): boolean {
  const linha = linhaDoTrilho(trilho, map.grid)
  const [a, b] = posA <= posB ? [posA, posB] : [posB, posA]
  const s = (pos: number): number => (linha.fechada && pos > linha.fim ? linha.total + sDaPos(linha, pos - linha.fim) : sDaPos(linha, pos))
  const [de, ate] = [s(a), s(b)]
  const vaos = Math.max(1, Math.ceil((ate - de) / (PASSO * map.grid)))
  const pontos = Array.from({ length: vaos + 1 }, (_, k) => lugarNaLinha(linha, de + ((ate - de) * k) / vaos))
  return (map.trens ?? []).some((trem) => {
    // A linha que só cruza a dele passa por baixo do trem, e não é o caminho dele.
    if (lugarDoTremNoMapa(map, trem)?.percurso.pedacos.some((p) => p.id === trilho.id) !== true) return false
    return tremDoMapa(map, trem)?.carros.some(({ x, y, ang, comprimento, largura }) => {
      const [c, n] = [Math.cos(ang), Math.sin(ang)]
      return pontos.some((p) => Math.abs((p.x - x) * c + (p.y - y) * n) <= comprimento / 2 + FOLGA_DO_ENGATE * map.grid && Math.abs((p.y - y) * c - (p.x - x) * n) <= largura / 2)
    })
  })
}
