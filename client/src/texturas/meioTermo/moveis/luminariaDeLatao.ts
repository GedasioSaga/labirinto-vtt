/**
 * LUMINÁRIA DE LATÃO vista de cima (29/12/2026): a cúpula redonda de latão polido na ponta de uma haste curta, com o botão no alto e o pé que
 * sai por baixo.
 *
 * Mora em cima da mesa. Acende pela luz do objeto (`lib/mobilia/luzesDosModernos.ts`), no meio da cúpula (`CUPULA`, `CUPULA_DO_BRACO`), e
 * clareia o mapa em volta. Material: nenhum. A de braço e a tombada moram em `versoes/luminariaDeLataoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada, porTorneado } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { LATAO, LATAO_FUNDO } from './apoioDaTransmissao'
import { elipse } from './formas'

export const CUPULA = { x: 0, y: -1.6, raio: 10.4, z: 24 } as const
export const CUPULA_DO_BRACO = { x: 4.6, y: -5, raio: 7.6, z: 28 } as const

/** A cúpula: larga embaixo, fecha para o alto, com a boca clara na beira. */
export function porCupula(o: Obra, { x, y, raio, z }: { readonly x: number; readonly y: number; readonly raio: number; readonly z: number }, n: number, cor: Rgb = LATAO): void {
  o.chapa(elipse(x, y, raio + 0.8, raio + 0.8), z - 8, [0xec, 0xd8, 0xa8], n, { camada: 4, contorno: 0.4, pincel: (_x, _y, s) => { s[4] = 0.3 } })
  porTorneado(o, x, y, [z - 7, z], (t) => raio * (1 - 0.62 * t * t), cor, n + 1, { camada: 5 })
  o.bloco(elipse(x, y, 2, 2), z, z + 2, LATAO_FUNDO, n + 2, { camada: 6, bisel: 1, contorno: 0.42 })
}

/** O pé redondo com o botão de acender. */
export function porPeDaLuminaria(o: Obra, x: number, y: number, n: number, cor: Rgb = LATAO): void {
  o.sombra(elipse(x, y, 7, 7), 6)
  o.bloco(elipse(x, y, 7, 7), 0, 2.6, cor, n, { bisel: 1.8, contorno: 0.44 })
  o.bloco(elipse(x, y + 4.4, 1.3, 1.3), 2.6, 3.8, LATAO_FUNDO, n + 1, { camada: 2, contorno: 0.4 })
}

export const montarLuminariaDeLatao = naPegada(0.5, 0.5, (o) => {
  porPeDaLuminaria(o, 0, 5.6, 1)
  o.sombra(elipse(0, 0, 9, 9), 16, 0.2, true)
  o.bloco(elipse(0, 3, 1.7, 1.7), 2.6, 17, LATAO_FUNDO, 4, { camada: 3, contorno: 0.42 })
  porCupula(o, CUPULA, 10)
})
