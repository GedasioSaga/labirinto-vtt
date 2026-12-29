/** As outras BANDEIRAS COMPRIDAS: a lisa, a gasta, de ponta esfiapada, e a da imagem do mestre, que é a lisa por baixo dela. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { montarBandeiraLisa, porBandeira } from '../bandeiraComprida'
import type { VersoesDesenhadas } from '.'

export const versoesDaBandeiraComprida = {
  lisa: montarBandeiraLisa,
  gasta: naPegada(0.8, 2, (o, a, b, c) => porBandeira(o, a, b, { pano: c.m.tecido.rgb, emblema: true, gasta: true })),
  imagemSua: montarBandeiraLisa,
} as const satisfies VersoesDesenhadas
