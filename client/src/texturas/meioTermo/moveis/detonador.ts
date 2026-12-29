/**
 * DETONADOR visto de cima (29/12/2026): a caixa de madeira com cantoneiras de latão, a alavanca em T na haste e os dois fios que saem
 * enrolados. Armado, o T está no alto; apertado, encostado na tampa. Os outros moram em `versoes/detonadorVersoes.ts`.
 *
 * Ele se aciona como a alavanca (`OBJETOS_QUE_MUDAM_O_MUNDO`). Material: `madeira`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { DE_LATAO, LATAO, LATAO_FUNDO, porCantoneiras } from './apoioDaTransmissao'
import { curvaDe, FERRO_ESCURO, porCorda, porCravo } from './apoioDoSubsolo'
import type { ContextoDoMovel } from './contexto'
import { caixa, capsula, elipse } from './formas'

const FIOS: readonly Rgb[] = [[0xa8, 0x5c, 0x4e], [0x5e, 0x6c, 0x7c]]

/** A caixa e os fios; `alto` é quanto a haste do T sobe da tampa. */
export function porDetonador(o: Obra, { m }: ContextoDoMovel, alto: number, fios = true): void {
  o.sombra(caixa(-14, -12, 14, 14, 1.5), 16)
  o.sombra(capsula(-15, -1, 15, -1, 3), 18 + alto, 0.18, true)
  if (fios) {
    for (const [i, cor] of FIOS.entries()) porCorda(o, curvaDe([[4 + i * 4, 12], [2 + i * 5, 24], [22, 24 - i * 4], [20 - i * 2, 14]], 12), 1, 0.4, 30 + i, 1, cor)
  }
  o.bloco(caixa(-14, -12, 14, 14, 1.5), 0, 15, m.madeira, 2, { camada: 2, bisel: 1.6, contorno: 0.48 })
  porCantoneiras(o.em(0, 1), 14, 13, 15.2, 6, 6)
  o.chapa(caixa(-8, 5, 8, 11, 1), 15.6, LATAO_FUNDO, 12, { camada: 3, contorno: 0.36 })
  for (const x of [-4.6, 4.6]) o.bloco(elipse(x, 8, 2, 2), 15.6, 19, LATAO, 14, { camada: 4, bisel: 1, contorno: 0.44 })
  o.bloco(elipse(0, -1, 4.6, 4.6), 15, 18, LATAO, 16, { camada: 4, bisel: 1.2, contorno: 0.44 })
  o.bloco(elipse(0, -1, 1.8, 1.8), 18, 18 + alto, FERRO_ESCURO, 18, { camada: 5, contorno: 0.36 })
  o.bloco(capsula(-15, -1, 15, -1, 3), 18 + alto, 22 + alto, m.madeira, 20, { camada: 6, bisel: 1.8, contorno: 0.48 })
  o.bloco(capsula(-3, -1, 3, -1, 3.3), 21 + alto, 23 + alto, DE_LATAO, 22, { camada: 6, bisel: 1, contorno: 0.44 })
  porCravo(o, 0, -1, 23 + alto, 24, 7, 1)
}

const [ARMADO, APERTADO] = [16, 1]
export const montarDetonador = naPegada(0.8, 0.8, (o, _a, _b, c) => porDetonador(o, c, ARMADO))
export const montarDetonadorApertado = naPegada(0.8, 0.8, (o, _a, _b, c) => porDetonador(o, c, APERTADO))
export const montarDetonadorSemFio = naPegada(0.8, 0.8, (o, _a, _b, c) => porDetonador(o, c, ARMADO, false))
