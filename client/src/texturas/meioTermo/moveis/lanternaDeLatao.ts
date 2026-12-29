/**
 * LANTERNA DE LATÃO vista de cima (29/12/2026): a de oito lados com vidro quente, no braço preso à parede.
 *
 * Acende pela luz do objeto (`lib/mobilia/luzesDosModernos.ts`), no meio de `LANTERNA_NA_PAREDE` ou de `LANTERNA_PENDURADA`, e clareia o mapa
 * em volta. Material: nenhum. A pendurada e a quebrada moram em `versoes/lanternaDeLataoVersoes.ts`.
 */
import { naPegada } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { DE_LATAO, LATAO, LATAO_FUNDO, porHaste, porLanterna } from './apoioDaTransmissao'
import { caixa, elipse } from './formas'

export const LANTERNA_NA_PAREDE = { x: 0, y: 3.6, raio: 10.6, z: 50 } as const
export const LANTERNA_PENDURADA = { x: 0, y: 0.6, raio: 12.4, z: 62 } as const

/** A chapa na parede e o braço, com a voluta. */
export function porBracoDaLanterna(o: Obra): void {
  o.bloco(caixa(-6.4, -16, 6.4, -12.6, 1.2), 44, 64, DE_LATAO, 1, { camada: 1, contorno: 0.44 })
  porHaste(o, [0, -13], [0, 2], 1.7, 60, 2, LATAO, 2)
  for (const [i, x] of [-3.4, 3.4].entries()) o.bloco(elipse(x, -9.6, 1.9, 1.9), 58, 61, LATAO_FUNDO, 4 + i, { camada: 2, contorno: 0.42 })
}

export const montarLanternaDeLatao = naPegada(0.5, 0.6, (o) => {
  const { x, y, raio, z } = LANTERNA_NA_PAREDE
  o.sombra(elipse(x, y, raio, raio), 30, 0.2, true)
  porBracoDaLanterna(o)
  porLanterna(o, x, y, raio, z, 10, { camada: 4 })
})
