/**
 * CONSOLE DE CONTROLE visto de cima (29/12/2026): o móvel dos comandos, em três andares: atrás, a fila de mostradores; no meio, a telinha
 * âmbar entre duas mesas de chaves; na frente, a beira com os botões grandes e as alavancas, onde quem opera apoia a mão.
 *
 * A telinha acende pela luz do objeto (`lib/mobilia/luzesDosModernos.ts`), em `TELINHA_DO_CONSOLE`. Material: nenhum. O desligado e o de
 * metal moram em `versoes/consoleDeControleVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { GRAFITE } from './apoioDaDelegacia'
import { naRepeticao, type Obra } from './apoioDaLoja'
import { CHAPA, DO_PONTEIRO, LATAO, porBotao, porCantoneiras, porChaves, porHaste, porMostrador, porVisor, TELA_AMBAR } from './apoioDaTransmissao'
import { caixa } from './formas'
import type { MaterialDaPeca } from './motor'

export const TELINHA_DO_CONSOLE = { x: 0, y: -4.4, z: 40 } as const
const [ALTO_DA_BEIRA, ALTO_DO_MEIO, ALTO_DE_TRAS] = [30, 38, 48]

export interface DoConsole {
  readonly corpo: Rgb | MaterialDaPeca
  readonly painel: Rgb
  readonly metal: Rgb
  readonly ligado: boolean
}

export function porConsole(o: Obra, { corpo, painel, metal, ligado }: DoConsole): void {
  const base = caixa(-54.6, -23.8, 54.6, 23.6, 3)
  o.sombra(base, ALTO_DA_BEIRA)
  o.bloco(base, 0, ALTO_DA_BEIRA, corpo, 1, {
    bisel: 1.8, contorno: 0.44, frente: 0.84,
    pincel: (x, _y, s, z, topo) => { if (!topo && (naRepeticao(x + 18.2, 36.4) < 1.2 || Math.abs(z - 5) < 0.6)) s[3] -= 0.22 },
  })
  porCantoneiras(o, 54, 23, ALTO_DA_BEIRA + 0.2, 4, 6, metal, 2)
  o.bloco(caixa(-52.6, -22.6, 52.6, 7.4, 2), ALTO_DA_BEIRA, ALTO_DO_MEIO, painel, 10, { camada: 2, bisel: 1.6, contorno: 0.42 })
  o.bloco(caixa(-52.6, -22.6, 52.6, -11.6, 2), ALTO_DO_MEIO, ALTO_DE_TRAS, corpo, 12, { camada: 3, bisel: 1.6, contorno: 0.42 })
  for (const [i, x] of [-43, -28.6, -14.2, 14.2, 28.6, 43].entries()) porMostrador(o, x, -17, 5, ALTO_DE_TRAS, 14 + i * 2, { rumo: ligado ? -0.7 - ((i * 5) % 4) * 0.5 : -2.7, aro: metal })
  porBotao(o, 0, -17, 4.2, ALTO_DE_TRAS, 28, -1.4, metal)
  const { x, y } = TELINHA_DO_CONSOLE
  porVisor(o, x, y, [11.4, 5.2], ALTO_DO_MEIO, 30, { tela: ligado ? TELA_AMBAR : [0x5a, 0x56, 0x50], aro: metal, onda: ligado ? 0.85 : 0 })
  for (const lado of [-1, 1]) {
    porChaves(o, [lado * 34 - 15, lado * 34 + 15], -7.4, ALTO_DO_MEIO + 0.2, lado * 7 + 40)
    porChaves(o, [lado * 34 - 15, lado * 34 + 15], 0.8, ALTO_DO_MEIO + 0.2, lado * 11 + 60)
  }
  for (const [i, bx] of [-45, -33.4, 33.4, 45].entries()) porBotao(o, bx, 15.2, 4.2, ALTO_DA_BEIRA, 80 + i, -2 + i * 0.6, i % 3 === 0 ? metal : GRAFITE, 3)
  // As três alavancas, no meio da beira.
  for (const [i, ax] of [-13, 0, 13].entries()) {
    o.chapa(caixa(ax - 1.8, 10, ax + 1.8, 20.6, 1.6), ALTO_DA_BEIRA + 0.3, GRAFITE, 90 + i, { camada: 3, contorno: 0.3 })
    const y1 = ligado ? 12.4 + ((i * 2) % 3) * 2.6 : 18
    porHaste(o, [ax, y1], [ax, y1 + 0.6], 1.9, ALTO_DA_BEIRA + 1, 94 + i, i === 1 ? DO_PONTEIRO : metal, 4)
  }
}

const DE_MADEIRA: MaterialDaPeca = { classe: 'madeira', rgb: [0x8e, 0x64, 0x46] }

export const montarConsoleDeControle = naPegada(2, 0.9, (o) => porConsole(o, { corpo: DE_MADEIRA, painel: CHAPA, metal: LATAO, ligado: true }))
export const montarConsoleDesligado = naPegada(2, 0.9, (o) => porConsole(o, { corpo: DE_MADEIRA, painel: CHAPA, metal: LATAO, ligado: false }))
