/**
 * AS FORMAS DE LAJE: o terraço e o teto-jardim. Uma mureta em volta da sala, o piso por dentro, e a sombra da mureta nele.
 * Aqui não há água para descer: quem dá a forma é a mureta e a sombra dela. Puro.
 */
import { amostrarAgua, dentroDoPoligono, novaAmostraDaAgua, type AmostraDaAgua, type GeometriaDasAguas } from '../../../lib/telhado/aguas'
import { LUZ_X, LUZ_Y, type MotorDaForma } from '../amostra'
import type { PlantaDoTelhado } from '../planta'

/** Quanto a mureta entra na sala, a partir da linha da parede (px do mapa). Para fora ela vai até o beiral. */
export const MURETA_PARA_DENTRO_PX = 4
/** Para fora, a mureta nunca passa disto: beiral grande é aba de telhado, e a laje não tem aba. */
export const MURETA_PARA_FORA_PX = 8
const SOMBRA_DA_MURETA_PX = 8
const PASSEIO_DO_JARDIM_PX = 13
const ALTURA_DA_MURETA_PX = 16
const ALTURA_DO_PISO_PX = 5

export function laje(geo: GeometriaDasAguas, planta: PlantaDoTelhado, agua: AmostraDaAgua, raio: number, jardim: boolean, alcance: number): MotorDaForma {
  const { cos, sen, caixa } = planta
  const passeio = raio > PASSEIO_DO_JARDIM_PX * 2.4 ? PASSEIO_DO_JARDIM_PX : 0
  const naLuz = novaAmostraDaAgua()
  return (x, y, dist, saida) => {
    saida.dx = -geo.nx[agua.agua]
    saida.dy = -geo.ny[agua.agua]
    saida.tan = 0
    if (dist < MURETA_PARA_DENTRO_PX) {
      saida.tipo = 'parapeito'
      saida.face = 1
      saida.z = ALTURA_DA_MURETA_PX
      saida.v = dist + alcance
      saida.u = agua.aoLongo + geo.regua[agua.agua]
      return true
    }
    saida.tipo = jardim && dist >= MURETA_PARA_DENTRO_PX + passeio ? 'verde' : 'laje'
    saida.face = 0
    saida.z = ALTURA_DO_PISO_PX
    saida.u = x * cos + y * sen - caixa.x0
    saida.v = y * cos - x * sen - caixa.y0
    // A mureta do lado da luz faz sombra no piso: de onde a luz vem, andando a altura dela, há mureta?
    if (dist < MURETA_PARA_DENTRO_PX + SOMBRA_DA_MURETA_PX) {
      const qx = x + LUZ_X * SOMBRA_DA_MURETA_PX
      const qy = y + LUZ_Y * SOMBRA_DA_MURETA_PX
      const dentro = dentroDoPoligono(geo, qx, qy)
      const tem = amostrarAgua(geo, qx, qy, dentro, SOMBRA_DA_MURETA_PX * 2, naLuz)
      const fundo = tem ? naLuz.dist : -SOMBRA_DA_MURETA_PX
      saida.luzExtra = -0.3 * Math.min(1, Math.max(0, (MURETA_PARA_DENTRO_PX - fundo) / 3))
    }
    saida.emenda = 'degrau'
    saida.ate = dist - MURETA_PARA_DENTRO_PX
    saida.acima = false
    saida.forca = 0
    return true
  }
}
