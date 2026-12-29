/** As outras CADEIRAS GIRATÓRIAS (29/12/2026): a de escritório, de couro azul com latão, e a mesma gasta, com a espuma aparecendo. */
import { COURO_AZUL, DE_LATAO, LATAO_BACO } from '../apoioDaTransmissao'
import { cadeiraGiratoria } from '../cadeiraGiratoria'
import type { VersoesDesenhadas } from '.'

export const versoesDaCadeiraGiratoria = {
  deCouro: cadeiraGiratoria({ couro: { classe: 'liso', rgb: COURO_AZUL }, ferro: DE_LATAO }),
  deCouroGasta: cadeiraGiratoria({ couro: { classe: 'liso', rgb: [0x68, 0x78, 0x88] }, ferro: { classe: 'metal', rgb: LATAO_BACO }, espuma: { classe: 'liso', rgb: [0xd0, 0xb8, 0x8a] } }),
} as const satisfies VersoesDesenhadas
