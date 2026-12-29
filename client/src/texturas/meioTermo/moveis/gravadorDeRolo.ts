/**
 * GRAVADOR DE ROLO visto de cima (29/12/2026): a caixa baixa com os dois rolos lado a lado, a fita que passa pela cabeça no meio, os dois
 * mostradores e a fileira de teclas na beira da frente. Como lê de longe: dois círculos claros numa caixa escura.
 *
 * AS TRÊS JANELAS DE CADA ROLO NÃO ESTÃO AQUI na versão gravando: elas giram, e quem as desenha é `pixi/luzesQueAndam.ts`
 * (`lib/mobilia/luzesDosModernos.ts`, `gravadorDeRolo`), nos meios `ROLOS` e na altura `Z_DOS_ROLOS`. Mudou um, mude o outro.
 *
 * Mora em cima da mesa. Material: nenhum. O parado e o de madeira moram em `versoes/gravadorDeRoloVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { GRAFITE } from './apoioDaDelegacia'
import { naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { CHAPA, CHAPA_CLARA, dentro, LATAO, DO_PONTEIRO, porCantoneiras, porMostrador, puxar } from './apoioDaTransmissao'
import { cadeia, caixa, elipse } from './formas'
import type { MaterialDaPeca } from './motor'

/** O meio de cada rolo, o raio e a altura. */
export const ROLOS = [{ x: -10.8, y: -6.6 }, { x: 10.8, y: -6.6 }] as const
export const RAIO_DO_ROLO = 9.6
export const Z_DOS_ROLOS = 14
const ALTO = 11
const FITA: Rgb = [0x7c, 0x5c, 0x4a]
export const JANELA_DO_ROLO: Rgb = [0x5a, 0x54, 0x4e]

/** O rolo: a fita enrolada por baixo, o prato claro e o miolo. Parado, com as três janelas; girando, elas vêm da luz. */
function porRolo(o: Obra, x: number, y: number, n: number, parado: boolean, metal: Rgb): void {
  const q = o.em(x, y)
  q.bloco(elipse(0, 0, RAIO_DO_ROLO, RAIO_DO_ROLO), ALTO + 0.6, Z_DOS_ROLOS, CHAPA_CLARA, n, {
    camada: 3, contorno: 0.4,
    pincel: (px, py, s, _z, topo) => {
      if (!topo) return
      const d = Math.hypot(px, py)
      if (d > RAIO_DO_ROLO - 1.6) s[3] -= 0.08
      if (!parado) return
      const ang = naRepeticao(Math.atan2(py, px) + n * 0.4, (Math.PI * 2) / 3) - Math.PI / 3
      puxar(s, JANELA_DO_ROLO, dentro(Math.abs(d - RAIO_DO_ROLO * 0.56) - RAIO_DO_ROLO * 0.24) * dentro((Math.abs(ang) - 0.62) * d))
    },
  })
  q.bloco(elipse(0, 0, 2.6, 2.6), Z_DOS_ROLOS, Z_DOS_ROLOS + 1.4, metal, n + 1, { camada: 4, contorno: 0.42, pincel: (px, py, s) => { if (Math.hypot(px, py) < 0.9) tinta(s, GRAFITE) } })
}

interface DoGravador {
  readonly corpo: Rgb | MaterialDaPeca
  readonly tampo: Rgb
  readonly gravando: boolean
}

export function porGravador(o: Obra, { corpo, tampo, gravando }: DoGravador): void {
  const forma = caixa(-21.6, -18.8, 21.6, 18.6, 2.4)
  o.sombra(forma, ALTO)
  o.bloco(forma, 0, ALTO, corpo, 1, { bisel: 1.6, contorno: 0.42 })
  o.chapa(caixa(-19.8, -17, 19.8, 16.8, 1.4), ALTO + 0.2, tampo, 2, { camada: 2, contorno: 0.28 })
  porCantoneiras(o, 21.2, 18.4, ALTO + 0.4, 3, 5, LATAO, 2)
  // A fita: sai de um rolo, passa pela cabeça e entra no outro.
  o.chapa(cadeia([[-19, -2.6], [-14, 4.4], [-5, 6], [5, 6], [14, 4.4], [19, -2.6]], 0.7), ALTO + 0.8, FITA, 8, { camada: 2, contorno: 0.24 })
  o.bloco(caixa(-5.6, 3.4, 5.6, 8.2, 1), ALTO, ALTO + 3, LATAO, 9, { camada: 3, contorno: 0.42, pincel: (x, _y, s, _z, topo) => { if (topo && naRepeticao(x + 0.8, 3.6) < 1.6) s[3] -= 0.2 } })
  for (const [i, { x, y }] of ROLOS.entries()) porRolo(o, x, y, 12 + i * 4, !gravando, LATAO)
  for (const [i, x] of [-15.2, 15.2].entries()) porMostrador(o, x, 10.6, 3.6, ALTO, 22 + i * 3, { rumo: gravando ? -1.2 - i * 0.5 : -2.6 })
  o.chapa(caixa(-10.4, 10.8, 10.4, 15.6, 0.8), ALTO + 0.6, GRAFITE, 30, {
    camada: 3, contorno: 0.32,
    pincel: (x, y, s) => {
      const i = Math.floor((x + 10.4) / 4.16)
      if (naRepeticao(x + 10.4, 4.16) < 3.4 && y < 15) tinta(s, i === 0 ? DO_PONTEIRO : [0xc8, 0xc4, 0xb6])
      if (gravando && i === 1) s[3] -= 0.16
    },
  })
}

export const montarGravadorDeRolo = naPegada(0.8, 0.7, (o) => porGravador(o, { corpo: CHAPA, tampo: [0x76, 0x82, 0x8a], gravando: true }))
