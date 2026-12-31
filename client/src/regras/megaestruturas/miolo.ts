/**
 * O MIOLO DE UM COLOSSO: a caixa do elevador e das escadas, no mesmo canto em todos os andares. A escada de um andar para o outro muda de pista, para
 * a que sobe e a que desce nunca nascerem no mesmo ponto. Puro.
 */
import type { MaterialDaMega } from '../../types/mapa/megaestruturas'
import type { Ponto } from '../cidade/contas'
import { comodo } from '../dieselpunk/obra'
import type { ElevadorDaPlanta, EscadaDaPlanta } from '../lugares/planta'
import { daMateria, LAJE_LISA, paredeDeDentro, type Cara } from './cara'
import type { ObraDaMega } from './obra'

/** O fundo dele e o menor meio lado, em casas: menor que isto, o elevador e as duas pistas da escada não cabem. */
export const [FUNDO_DO_MIOLO, MEIO_MIOLO] = [6.2, 3.4]
const LANCE = 2.8
const LADO_DO_ELEVADOR = 2

/** O miolo de paredes a `meia` do eixo `cx`, com a parede do norte em `y`. */
export function mioloDaMega({ cx, y, meia = MEIO_MIOLO, material, quebrada }: { readonly cx: number; readonly y: number; readonly meia?: number; readonly material: MaterialDaMega; readonly quebrada: boolean }) {
  const caixa = comodo(cx - meia, y, cx + meia, y + FUNDO_DO_MIOLO)
  const elevador: Ponto = [cx - 2.15, y + 1.6]
  const pista = (andar: number): number => 1.66 + (((andar % 2) + 2) % 2) * 1.08
  /** A escada do andar `de` ao de cima. */
  const escada = (de: number): EscadaDaPlanta => ({ de: [cx + pista(de), y + 1.15 + LANCE], ate: [cx + pista(de), y + 1.15], largura: 1, noAndar: de, leva: de + 1 })
  const erguer = (o: ObraDaMega, { telhado, semParede }: { readonly telhado?: Cara['vestir']; readonly semParede?: readonly number[] } = {}): void => {
    const pontos: readonly Ponto[] = [[caixa.x0, caixa.y0], [caixa.x1, caixa.y0], [caixa.x1, caixa.y1], [caixa.x0, caixa.y1]]
    o.salao({ ...paredeDeDentro(material, LAJE_LISA), ...(telhado === undefined ? {} : { vestir: telhado }), pontos, redonda: false, teto: 'telhas', chao: daMateria(material).chao, ...(semParede === undefined ? {} : { semParede }) })
    o.reservarCaixa(elevador, LADO_DO_ELEVADOR + 0.2, LADO_DO_ELEVADOR + 0.2)
    o.reservarCaixa([cx + 2.2, y + 1.15 + LANCE / 2], 2.2, LANCE)
    o.porta([cx, caixa.y1], 2, 'double', 'deitada')
    o.passagem(0.6, [[cx - 2.2, caixa.y1 - 1], [cx + 2.2, caixa.y1 - 1]])
    o.passagem(0.7, [[cx, caixa.y1 - 1], [cx, caixa.y1 + 1.25]])
    if (quebrada) o.peca('vigaCaida', elevador, { giro: o.entre(0, 180), folga: 0 })
  }
  return {
    caixa, erguer,
    /** Onde se chega em cada andar: a boca da escada e a do elevador. */
    visitas: [[cx + 1.4, caixa.y1 - 1], [cx - 1.6, caixa.y1 - 1]] satisfies readonly Ponto[],
    /** As escadas e o elevador dos `quantos` andares, a partir do `primeiro`. */
    ligar: (primeiro: number, quantos: number): { readonly escadas: readonly EscadaDaPlanta[]; readonly elevadores: readonly ElevadorDaPlanta[] } => ({
      escadas: Array.from({ length: quantos - 1 }, (_, i) => escada(primeiro + i)),
      elevadores: [{ em: elevador, largura: LADO_DO_ELEVADOR, altura: LADO_DO_ELEVADOR, paradas: Array.from({ length: quantos }, (_, i) => primeiro + i) }],
    }),
  }
}
