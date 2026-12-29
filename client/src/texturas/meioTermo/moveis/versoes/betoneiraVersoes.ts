/** As versões da BETONEIRA (28/12/2026): a 1ª, girando, é o desenho de `../betoneira.ts`. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { entre, naRepeticao, tinta, type Obra } from '../apoioDaLoja'
import { GRAFITE } from '../apoioDaDelegacia'
import { mancha } from '../apoioDosCaixotes'
import { CIMENTO, LARANJA_DE_OBRA, porMacio } from '../apoioDoLaboratorioEDaObra'
import { BOCA_DO_TAMBOR, porBetoneira, porChassi, X_DO_TAMBOR } from '../betoneira'
import { capsula, elipse, type Forma, type Ponto } from '../formas'
import { ruido } from '../motor'
import { alturas } from '../pilhaDeFatias'
import type { VersoesDesenhadas } from '.'

/** O tambor deitado: o eixo na altura `EIXO`, o fundo em `FUNDO` e a boca em `BOCA`, virada para a frente. */
const EIXO = 38
const [FUNDO, BOCA] = [-25, 21]
const raioDeitado = (t: number): number => (t < 0.5 ? 13 + 9.6 * Math.sin(t * Math.PI) : 22.6 - 8.4 * ((t - 0.5) / 0.5) ** 1.5)

function porTamborDeitado(o: Obra): void {
  o.sombra(capsula(0, FUNDO + 14, 0, BOCA - 10, 18), EIXO, 0.24, true)
  for (const z of alturas(EIXO - 22.6, EIXO + 22.6, 1.2)) {
    const alto = z - EIXO
    const corda: Forma = {
      b: [-24, FUNDO, 24, BOCA],
      d: (x, y) => {
        const t = Math.max(0, Math.min(1, (y - FUNDO) / (BOCA - FUNDO)))
        return Math.max(Math.abs(x) - Math.sqrt(Math.max(0, raioDeitado(t) ** 2 - alto * alto)), FUNDO - y, y - BOCA)
      },
    }
    o.chapa(corda, z, LARANJA_DE_OBRA, 20, {
      camada: 2, bisel: 0, contorno: 0.04,
      pincel: (x, y, s) => {
        const t = (y - FUNDO) / (BOCA - FUNDO)
        s[3] += alto * 0.007 - x * 0.006
        if (entre(t, 0.44, 0.56)) { tinta(s, GRAFITE); if (naRepeticao(Math.asin(Math.max(-1, Math.min(1, x / raioDeitado(t)))) * 22, 3) < 1.2) s[3] -= 0.14 }
        else if (t > 0.66 && ruido(x * 0.2, y * 0.3 + z * 0.1) > 0.34) tinta(s, CIMENTO)
        if (y > BOCA - 2.4 && Math.hypot(x, alto) < 12) tinta(s, alto < -3 ? CIMENTO : [0x5e, 0x5a, 0x56])
      },
    })
  }
}

export const versoesDaBetoneira = {
  // As três pás paradas dentro da boca, sem ninguém trabalhando.
  parada: naPegada(1.5, 1.1, (o, a, b) => {
    porBetoneira(o, a, b)
    for (let i = 0; i < 3; i += 1) o.em(X_DO_TAMBOR, 0, (i * 2 * Math.PI) / 3 + 0.5).bloco(capsula(3, 0, 10.4, 0, 1.7), BOCA_DO_TAMBOR - 0.8, BOCA_DO_TAMBOR + 0.4, [0x8a, 0x86, 0x80], 50 + i, { camada: 3, contorno: 0.42 })
  }),
  // O tambor virado para a frente e a massa caindo no chão.
  despejando: naPegada(1.8, 1.1, (o, a, b) => {
    porChassi(o.em(a - 42, 0), 42, b)
    const monte = mancha([[-26, 12], [-14, 5], [2, 4], [16, 8], [25, 16], [22, 26], [4, 30], [-14, 29], [-27, 23]] as readonly Ponto[])
    const m = o.em(a - 42 + X_DO_TAMBOR, 0)
    porMacio(m, monte, [0, 9], CIMENTO, 60, { encolhe: 14, curva: 1.1, camada: 3, pincel: (x, y, s) => { s[3] += ruido(x * 0.22, y * 0.3) * 0.16 } })
    porTamborDeitado(m)
    for (const z of alturas(5, EIXO - 6, 1.4)) m.chapa(elipse(0, BOCA - 0.4 + (EIXO - 6 - z) * 0.06, 8 - (z - 5) * 0.06, 2.6), z, CIMENTO, 70, { camada: 4, bisel: 0, contorno: 0.05, pincel: (x, _y, s) => { s[3] += Math.sin(x * 1.3 + z * 0.1) * 0.1 } })
  }),
} as const satisfies VersoesDesenhadas
