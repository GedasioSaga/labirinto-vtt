/**
 * RÁDIO DE MESA visto de cima (29/12/2026): a caixa de metal com a alça de latão, a frente virada para quem senta, com o alto-falante de um
 * lado, o mostrador comprido da estação do outro, os botões na beira e a antena de varinha deitada para trás.
 *
 * Mora em cima da mesa. O mostrador acende pela luz do objeto (`lib/mobilia/luzesDosModernos.ts`), em `MOSTRADOR_DO_RADIO`. Material:
 * nenhum. O desligado e o de madeira moram em `versoes/radioDeMesaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { GRAFITE } from './apoioDaDelegacia'
import { naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { CHAPA, dentro, FUNDO_DO_MOSTRADOR, furinhos, LATAO, DO_PONTEIRO, porBotao, porHaste, puxar, TELA_AMBAR } from './apoioDaTransmissao'
import { caixa } from './formas'

export const MOSTRADOR_DO_RADIO = { x: 9, y: 0.4, z: 16 } as const
const ALTO = 15

interface DoRadio {
  readonly corpo: Rgb
  readonly metal: Rgb
  readonly ligado: boolean
  /** Na caixa de madeira o alto-falante é de pano, com as ripas na frente. */
  readonly deMadeira?: boolean
}

export function porRadio(o: Obra, { corpo, metal, ligado, deMadeira = false }: DoRadio): void {
  const forma = caixa(-21, -12.6, 21, 12.8, deMadeira ? 5 : 2.6)
  o.sombra(forma, ALTO)
  porHaste(o, [17.4, -9.6], [-12, -14.2], 0.8, ALTO + 1, 40, metal, 2)
  o.bloco(forma, 0, ALTO, corpo, 1, { bisel: 1.8, contorno: 0.42, pincel: (x, y, s, _z, topo) => { if (topo && deMadeira) s[3] += Math.sin(y * 1.7 + Math.sin(x * 0.12) * 2) * 0.03 } })
  // A alça, atrás.
  o.bloco(caixa(-9, -9.4, 9, -6.8, 1.2), ALTO, ALTO + 2.4, metal, 4, { camada: 2, contorno: 0.4 })
  o.chapa(caixa(-18.6, -4.8, -1.6, 6, 1.4), ALTO + 0.2, deMadeira ? [0xb8, 0x9a, 0x72] : GRAFITE, 6, {
    camada: 2, contorno: 0.32,
    pincel: deMadeira ? (x, _y, s) => { if (naRepeticao(x, 4.2) < 1.4) { tinta(s, corpo); s[3] += 0.06 } } : furinhos(2.8, 0.75),
  })
  const { x, y } = MOSTRADOR_DO_RADIO
  o.chapa(caixa(x - 9, y - 5.4, x + 9, y + 5.4, 1.4), ALTO + 0.2, metal, 8, { camada: 2, contorno: 0.36 })
  o.chapa(caixa(x - 7.8, y - 4.2, x + 7.8, y + 4.2, 0.8), ALTO + 0.5, ligado ? FUNDO_DO_MOSTRADOR : TELA_AMBAR, 9, {
    camada: 2, contorno: 0.24,
    pincel: (px, py, s) => {
      puxar(s, GRAFITE, dentro(Math.abs(naRepeticao(px - x + 0.9, 1.8) - 0.9) - 0.3) * dentro(Math.abs(py - y + 1.2) - 1.3) * 0.8)
      puxar(s, DO_PONTEIRO, dentro(Math.abs(px - x - (ligado ? 2.6 : -6)) - 0.45))
    },
  })
  for (const [i, bx] of [-16.6, -9.6, 3, 9, 15].entries()) porBotao(o, bx, 9.4, i === 3 ? 2.8 : 2.1, ALTO, 12 + i, -2 + i * 0.7, i === 3 ? metal : GRAFITE, 2)
}

export const montarRadioDeMesa = naPegada(0.8, 0.55, (o) => porRadio(o, { corpo: CHAPA, metal: LATAO, ligado: true }))
