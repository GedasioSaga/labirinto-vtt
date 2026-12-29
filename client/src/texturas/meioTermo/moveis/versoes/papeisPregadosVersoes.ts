/** Os outros PAPÉIS PREGADOS: os velhos, amarelados, com a beira comida e as tachinhas foscas. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { LATAO_BACO, PAPEL_VELHO } from '../apoioDaTransmissao'
import { porPapeis } from '../papeisPregados'
import type { VersoesDesenhadas } from '.'

export const versoesDosPapeisPregados = {
  velhos: naPegada(0.9, 0.5, (o) => porPapeis(o, { folha: PAPEL_VELHO, tachinha: LATAO_BACO, roida: 3.4 })),
} as const satisfies VersoesDesenhadas
