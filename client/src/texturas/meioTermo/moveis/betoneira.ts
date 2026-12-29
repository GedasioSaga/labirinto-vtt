/**
 * BETONEIRA vista de cima (lote M10 da Cidade viva, 28/12/2026): o tambor laranja de barriga, com a boca virada para cima e a massa
 * dentro, a cinta de dentes em volta, o motor de um lado, o volante do outro e o par de rodas. Como lê de longe: um tambor laranja
 * de boca escura.
 *
 * AS PÁS DE DENTRO NÃO ESTÃO AQUI: elas giram, e quem as desenha é `pixi/luzesQueAndam.ts` (`lib/mobilia/luzesDosModernos.ts`,
 * `betoneira`), no meio (`X_DO_TAMBOR`) e na altura (`BOCA_DO_TAMBOR`) daqui. Mudou um, mude o outro.
 *
 * Material: nenhum. A parada e a que despeja moram em `versoes/betoneiraVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { ACO, entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { GRAFITE } from './apoioDaDelegacia'
import { CIMENTO, LARANJA_DE_OBRA, naVolta, porCano, porRodaEmPe } from './apoioDoLaboratorioEDaObra'
import { anel, caixa, capsula, elipse } from './formas'
import { ruido } from './motor'
import { alturas } from './pilhaDeFatias'

export const X_DO_TAMBOR = -8
export const BOCA_DO_TAMBOR = 62
const BARRIGA = 23
const BOCA = 14.6
const MOTOR: Rgb = [0x74, 0x7e, 0x82]

/** O chassi: as duas longarinas, as rodas atrás, a sapata na frente, o motor e o volante. */
export function porChassi(o: Obra, a: number, b: number): void {
  for (const y of [-b + 3.4, b - 3.4]) porRodaEmPe(o, X_DO_TAMBOR - 8, y, 10, 2.6, 1)
  porCano(o, [X_DO_TAMBOR - 8, -b + 4], [X_DO_TAMBOR - 8, b - 4], 10, 4, { r: 1.6, camada: 1 })
  for (const y of [-13, 13]) porCano(o, [-a + 6, y], [a - 4, y * 0.6], 13, 5, { r: 1.8, cor: LARANJA_DE_OBRA, camada: 1 })
  o.bloco(caixa(a - 6, -11, a - 2, 11, 1), 0, 14, LARANJA_DE_OBRA, 6, { contorno: 0.4 })
  // O motor, na caixa cinza com o respiro e a partida.
  const caixaDoMotor = caixa(a - 24, -11.6, a - 3.4, 10.4, 3)
  o.sombra(caixaDoMotor, 34)
  o.bloco(caixaDoMotor, 14, 36, MOTOR, 8, {
    bisel: 1.8, contorno: 0.42,
    pincel: (x, y, s, z, topo) => { if (topo ? entre(x, a - 20, a - 9) && y < -1 && naRepeticao(y, 2.6) < 1.1 : entre(z, 20, 31) && naRepeticao(x, 3) < 1.2 && x > a - 20 && x < a - 7) s[3] -= 0.3 },
  })
  o.bloco(elipse(a - 13.6, 5, 3, 3), 36, 38.4, GRAFITE, 9, { camada: 2, contorno: 0.42 })
  o.chapa(elipse(a - 13.6, 5, 1.2, 1.2), 38.8, [0xb8, 0x66, 0x58], 10, { camada: 2 })
}

/** O volante de virar o tambor, deitado do lado de trás. */
function porVolante(o: Obra, y: number): void {
  const [x, z] = [10, 40]
  o.bloco(anel(x, y, 7.6, 7.6, 6, 6), z, z + 2, ACO, 40, { camada: 3, contorno: 0.42 })
  for (let i = 0; i < 3; i += 1) o.em(x, y, (i * Math.PI) / 3).bloco(capsula(-6.4, 0, 6.4, 0, 0.8), z, z + 1.8, ACO, 41 + i, { camada: 3, contorno: 0.36 })
  o.bloco(elipse(x, y, 1.9, 1.9), z - 12, z + 3, GRAFITE, 44, { camada: 3 })
}

/** O raio do tambor em cada altura, `t` de 0 a 1: o fundo, a barriga e o funil até a boca. */
const raioDoTambor = (t: number): number => (t < 0.46 ? 13 + (BARRIGA - 13) * Math.sin((t / 0.46) * (Math.PI / 2)) : BARRIGA - (BARRIGA - BOCA) * ((t - 0.46) / 0.54) ** 1.5)

/** O tambor de pé, com a cinta de dentes, os respingos e a massa dentro da boca. */
export function porTambor(o: Obra): void {
  const x = X_DO_TAMBOR
  const [de, ate] = [17, BOCA_DO_TAMBOR]
  o.sombra(elipse(x, 0, BARRIGA, BARRIGA), 40, 0.24, true)
  for (const z of alturas(de, ate - 2, 1)) {
    const t = (z - de) / (ate - de)
    const r = raioDoTambor(t)
    const volta = naVolta(x, 0, r)
    const naCinta = entre(t, 0.4, 0.52)
    o.chapa(elipse(x, 0, naCinta ? r + 1.4 : r, naCinta ? r + 1.4 : r), z, naCinta ? GRAFITE : LARANJA_DE_OBRA, 20, {
      camada: 2, bisel: 0, contorno: naCinta ? 0.3 : 0,
      pincel: (px, py, s, pz, topo) => {
        volta(px, py, s, pz, topo)
        const ang = Math.atan2(py, px - x)
        if (naCinta) { if (naRepeticao(ang * r, 3) < 1.2) s[3] -= 0.16; return }
        if (t > 0.6 && ruido(ang * 3.4 + 2, t * 5) > 0.4) tinta(s, CIMENTO)
      },
    })
  }
  o.bloco(anel(x, 0, BOCA + 1, BOCA + 1, BOCA - 1.6, BOCA - 1.6), ate - 2, ate + 1.4, LARANJA_DE_OBRA, 24, { camada: 4, bisel: 1, contorno: 0.44 })
  o.chapa(elipse(x, 0, BOCA - 1.4, BOCA - 1.4), ate - 1, [0x62, 0x5e, 0x5a], 25, { camada: 3, pincel: (px, py, s) => { s[3] -= 0.01 * (px - x + py) } })
  o.chapa(elipse(x + 0.6, 0.8, BOCA - 4, BOCA - 4), ate - 0.8, CIMENTO, 26, {
    camada: 3, bisel: 1.4, contorno: 0.34,
    pincel: (px, py, s) => { const [r, ang] = [Math.hypot(px - x, py), Math.atan2(py, px - x)]; s[3] += Math.sin(ang * 2 + r * 0.7) * 0.07 + ruido(px * 0.5, py * 0.5) * 0.07 },
  })
}

export function porBetoneira(o: Obra, a: number, b: number): void {
  porChassi(o, a, b)
  porVolante(o, -b + 9)
  porTambor(o)
}

export const montarBetoneira = naPegada(1.5, 1.1, porBetoneira)
