/**
 * BANDEIRA COMPRIDA (29/12/2026): a de parede, vista de frente: a vara de latão no alto, o pano que cai reto com a barra dourada, a ponta em
 * rabo de andorinha e o emblema da casa no terço de cima (`noEmblema`). No pano claro o emblema sai escuro.
 *
 * ESTICA pelo comprimento: o pano cai mais, e o emblema continua no alto, do mesmo tamanho. A versão "Imagem sua" é o pano liso, e a imagem do
 * mestre vai por cima, dentro da barra (`lib/mobilia/pintura.ts`). Material: `tecido`. As outras moram em
 * `versoes/bandeiraCompridaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { dentro, LATAO, LATAO_FUNDO, noEmblema, porHaste, puxar, tomDoEmblema } from './apoioDaTransmissao'
import { luzDoPano, tonsDoPano } from './apoioDosTapetes'
import { elipse, poligono, type Forma } from './formas'
import { ruido } from './motor'

const OURO: Rgb = [0xce, 0xae, 0x6c]
/** A vara, a folga dos lados e o quanto a ponta sobe no meio, em px. */
const [VARA, FOLGA, RABO] = [5, 3, 11]

interface DaBandeira {
  readonly pano: Rgb
  readonly emblema: boolean
  readonly gasta?: boolean
}

export function porBandeira(o: Obra, a: number, b: number, { pano, emblema, gasta = false }: DaBandeira): void {
  const tons = tonsDoPano(pano)
  const ouro = tomDoEmblema(pano)
  const m = a - FOLGA
  const inteira = poligono([[-m, -b + VARA], [m, -b + VARA], [m, b - 2], [0, b - 2 - RABO], [-m, b - 2]])
  const forma: Forma = gasta ? { b: inteira.b, d: (x, y) => inteira.d(x, y) + Math.max(0, ruido(x * 0.2, y * 0.13) + 0.12) * (y > b * 0.4 ? 11 : 2) } : inteira
  o.sombra(forma, 3)
  o.chapa(forma, 1, tons.campo, 1, {
    camada: 2, contorno: 0.44, bisel: 0.8,
    pincel: (x, y, s) => {
      // As pregas do pano que pende: largas no alto, mais fundas embaixo.
      const queda = (y + b) / (2 * b)
      s[3] += Math.sin(x * 0.46 + Math.sin(y * 0.05) * 0.7) * (0.04 + queda * 0.06) + luzDoPano(x, y, 3, 3) * 0.6
      const beira = -inteira.d(x, y)
      puxar(s, OURO, dentro(Math.abs(beira - 4) - 1.3) * 0.94)
      if (beira < 1.1) s[3] -= 0.08
      if (y < -b + VARA + 4) s[3] -= 0.14
      if (emblema) puxar(s, ouro, noEmblema(x, y + b - VARA - 29, m * 0.66) * (gasta ? 0.72 : 0.94))
      if (gasta) puxar(s, tons.avesso, Math.max(0, ruido(x * 0.09 + 4, y * 0.07)) * 0.9)
    },
  })
  porHaste(o, [-a + 2.4, -b + VARA - 0.6], [a - 2.4, -b + VARA - 0.6], 1.9, 2, 4, LATAO, 4)
  for (const [i, x] of [-a + 2.8, a - 2.8].entries()) o.bloco(elipse(x, -b + VARA - 0.6, 2.8, 2.8), 2, 6, LATAO_FUNDO, 6 + i, { camada: 5, bisel: 1.4, contorno: 0.46 })
}

export const montarBandeiraComprida = naPegada(0.8, 2, (o, a, b, c) => porBandeira(o, a, b, { pano: c.m.tecido.rgb, emblema: true }))
export const montarBandeiraLisa = naPegada(0.8, 2, (o, a, b, c) => porBandeira(o, a, b, { pano: c.m.tecido.rgb, emblema: false }))
