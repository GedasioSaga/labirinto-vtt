/**
 * VENTILADOR DE PÉ visto de cima (lote M4 da Cidade viva, 28/12/2026): a grade redonda de arame virada para cima, com o miolo do
 * motor no meio, e o pé redondo aparecendo embaixo dela. Como a tela da televisão, a grade deita para se ver de cima.
 *
 * AS PÁS NÃO ESTÃO AQUI: elas giram, e quem as desenha é `pixi/luzesQueAndam.ts` (`lib/mobilia/luzesDosModernos.ts`,
 * `ventiladorDePe`), no meio (`Y_DA_GRADE`) e na altura (`Z_DA_GRADE`) daqui. Mudou um, mude o outro.
 *
 * Material: nenhum. O tombado, de pás paradas, mora em `versoes/ventiladorDePeVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { ACO, ARAME, BRANCO_GELO, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { anel, elipse } from './formas'

export const Y_DA_GRADE = -2
export const Z_DA_GRADE = 54
export const RAIO_DA_GRADE = 14.4
export const FUNDO_DA_GRADE: Rgb = [0x5a, 0x66, 0x70]

/** Os arames: os raios um pouco torcidos e as três voltas. */
export function arames(x: number, y: number, s: Float32Array): void {
  const r = Math.hypot(x, y)
  const passo = (2 * Math.PI) / 18
  const doRaio = naRepeticao(Math.atan2(y, x) + r * 0.05, passo) * r
  if (r > 4 && (doRaio < 0.62 || Math.abs(r - 9.4) < 0.42)) tinta(s, [0x9a, 0xa4, 0xaa])
}

/** O prato da grade, com o fundo escuro por onde as pás passam. */
export function porGrade(o: Obra, x: number, y: number, z: number, n: number, fundo = 0.92): void {
  const g = o.em(x, y)
  g.chapa(elipse(0, 0, RAIO_DA_GRADE - 0.6, RAIO_DA_GRADE - 0.6), z, FUNDO_DA_GRADE, n, { camada: 3, alfa: fundo, contorno: 0.2, pincel: arames })
}
/** O aro e o miolo, por cima das pás paradas do tombado. */
export function porAro(o: Obra, x: number, y: number, z: number, n: number): void {
  const g = o.em(x, y)
  g.bloco(anel(0, 0, RAIO_DA_GRADE, RAIO_DA_GRADE, RAIO_DA_GRADE - 1.8, RAIO_DA_GRADE - 1.8), z - 1, z + 1, BRANCO_GELO, n, { camada: 4, contorno: 0.4 })
  g.bloco(elipse(0, 0, 3.6, 3.6), z, z + 1.6, BRANCO_GELO, n + 1, { camada: 5, bisel: 1.4 })
}

export const montarVentiladorDePe = naPegada(0.6, 0.6, (o) => {
  o.sombra(elipse(0, 6, 9.6, 9.6), 3)
  o.sombra(elipse(0, Y_DA_GRADE, RAIO_DA_GRADE, 8), Z_DA_GRADE, 0.2, true)
  o.bloco(elipse(0, 6, 9.8, 9.8), 0, 3, BRANCO_GELO, 1, { bisel: 2, contorno: 0.4 })
  o.bloco(elipse(0, 5, 1.5, 1.5), 3, Z_DA_GRADE - 6, ARAME, 2)
  o.bloco(elipse(0, 1.4, 5, 4.4), Z_DA_GRADE - 11, Z_DA_GRADE - 2, ACO, 3, { camada: 2 })
  porGrade(o, 0, Y_DA_GRADE, Z_DA_GRADE, 10)
  porAro(o, 0, Y_DA_GRADE, Z_DA_GRADE, 12)
})
