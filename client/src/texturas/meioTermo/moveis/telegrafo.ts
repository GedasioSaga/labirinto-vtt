/**
 * TELÉGRAFO visto de cima (29/12/2026): a tábua de madeira com a alavanca de latão atravessada, o botão preto de bater na ponta e as duas
 * bobinas de cobre do outro lado.
 *
 * Mora em cima da mesa. Material: nenhum. O de fita de papel e o gasto moram em `versoes/telegrafoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { PAPEL_BRANCO, GRAFITE } from './apoioDaDelegacia'
import { naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { aro, COBRE, LATAO, LATAO_FUNDO, porHaste } from './apoioDaTransmissao'
import { cadeia, caixa, elipse } from './formas'
import type { MaterialDaPeca } from './motor'

const TABUA: MaterialDaPeca = { classe: 'madeira', rgb: [0x92, 0x64, 0x46] }

interface DoTelegrafo {
  readonly latao: Rgb
  readonly tabua: MaterialDaPeca
  readonly comFita?: boolean
  readonly bobina?: Rgb
}

/** O carretel de papel em pé e a fita que corre até a frente, com os pontos e os traços. */
function porFita(o: Obra, latao: Rgb): void {
  o.bloco(elipse(-6.4, -7.4, 5.4, 5.4), 5, 8, PAPEL_BRANCO, 30, { camada: 3, contorno: 0.38, pincel: (x, y, s) => { if (naRepeticao(Math.hypot(x + 6.4, y + 7.4), 1.8) < 0.6) s[3] -= 0.12 } })
  o.bloco(elipse(-6.4, -7.4, 1.5, 1.5), 8, 9.4, latao, 31, { camada: 4 })
  o.chapa(cadeia([[-2, -10.4], [6, -9.6], [12, -5.6], [14.4, 1], [12.6, 9], [6, 12]], 1.7), 6.6, PAPEL_BRANCO, 32, {
    camada: 3, contorno: 0.3,
    pincel: (x, y, s) => { const u = x * 0.6 + y; if (naRepeticao(u, 5) < 2.4 && naRepeticao(u, 5) > 0.6 && Math.abs(naRepeticao(u * 0.37, 3) - 1.5) > 0.4) s[3] -= 0.18 },
  })
}

export function porTelegrafo(o: Obra, { latao, tabua, comFita = false, bobina = COBRE }: DoTelegrafo): void {
  const base = caixa(-15.8, -9.4, 15.8, 10.8, 1.8)
  o.sombra(base, 5)
  o.bloco(base, 0, 4, tabua, 1, { bisel: 1.4, contorno: 0.42 })
  o.chapa(caixa(-13.6, -5.4, 13.6, 7, 1.2), 4.2, latao, 2, { camada: 2, contorno: 0.36, bisel: 0.7 })
  for (const [i, y] of [-2.6, 4.2].entries()) {
    o.bloco(elipse(-8.8, y, 3.4, 3.4), 4.4, 10, bobina, 4 + i, { camada: 3, contorno: 0.42, pincel: (x, py, s, z, topo) => { if (topo ? naRepeticao(Math.hypot(x + 8.8, py - y), 1.1) < 0.4 : naRepeticao(z, 1.2) < 0.4) s[3] -= 0.14 } })
    o.bloco(elipse(-8.8, y, 1.3, 1.3), 10, 11, latao, 6 + i, { camada: 4 })
  }
  // A alavanca com o eixo no meio, e o botão de bater na ponta.
  porHaste(o, [-10.6, 0.8], [9.4, 0.8], 1.25, 10.4, 10, latao, 5)
  o.bloco(caixa(-1.8, -3.6, 1.4, 5.2, 0.8), 4.4, 11, LATAO_FUNDO, 12, { camada: 4, contorno: 0.42 })
  o.bloco(elipse(10.4, 0.8, 3.7, 3.7), 11, 14, GRAFITE, 14, { camada: 6, bisel: 1.6, contorno: 0.42 })
  o.chapa(aro(10.4, 0.8, 2.4, 0.6), 14.2, [0x86, 0x88, 0x88], 15, { camada: 6, contorno: 0 })
  for (const [i, [x, y]] of ([[-14, -7.6], [14, -7.6], [14, 9], [-14, 9]] as const).entries()) o.bloco(elipse(x, y, 1.1, 1.1), 4, 5.4, latao, 18 + i, { camada: 3 })
  if (comFita) porFita(o, latao)
}

export const montarTelegrafo = naPegada(0.6, 0.5, (o) => porTelegrafo(o, { latao: LATAO, tabua: TABUA }))
export const montarTelegrafoComFita = naPegada(0.6, 0.5, (o) => porTelegrafo(o, { latao: LATAO, tabua: TABUA, comFita: true }))

/** O risco solto do fio que a ferrugem partiu, da versão gasta. */
export function porFioPartido(o: Obra): void {
  o.chapa(cadeia([[-8.8, 7.4], [-6, 9.8], [-1, 9.2], [2.4, 11.6]], 0.6), 5, [0x8a, 0x70, 0x5a], 40, { camada: 4, contorno: 0.2, pincel: (_x, _y, s) => tinta(s, [0x8e, 0x72, 0x5a]) })
}
