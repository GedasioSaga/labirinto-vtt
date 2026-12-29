/**
 * GUINCHO DE MINA visto de cima (29/12/2026): o tambor de eixo em pé com a corda enrolada e as quatro alavancas de empurrar, a corda que
 * sai dele, passa na roldana do cavalete e segura o balde cheio de pedra.
 *
 * O TAMBOR GIRA (`pecasQueMexem.ts`): ele e as alavancas são a peça de cima, em volta de `MEIO_DO_TAMBOR`; a corda esticada, a roldana e o
 * balde ficam na parte parada. O eixo é em pé porque de cima só assim a volta se percebe. Materiais: `madeira` e `ferragens`.
 */
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { naPegada } from './apoioDaCasaEDoHospital'
import { naRepeticao, type Obra } from './apoioDaLoja'
import { CORDA, contornoDaPedra, porCorda, porCravo, porPedra, porPoste, porViga, tonsDaPedra, veioNaRocha } from './apoioDoSubsolo'
import { G, type MateriaisDoMovel } from './contexto'
import { anel, caixa, elipse } from './formas'
import type { MaterialDaPeca } from './motor'
import { quartosDoGiro } from './pipaDeitada'

const PEDRA: MaterialDaPeca = { classe: 'pedra', rgb: [0x9a, 0x96, 0x8b] }
/** O meio do tambor, contado do meio da pegada, e os raios da corda enrolada e das alavancas. */
const MEIO_DO_TAMBOR = { x: -13, y: 0 } as const
const [RAIO_DA_CORDA, RAIO_DA_ALAVANCA] = [18, 38]
const [ALTO_DA_CORDA, ALTO_DO_TAMBOR] = [16, 25]

/** O balde visto de cima: as aduelas, os dois aros, a pedra dentro e a alça. */
export function porBalde(o: Obra, q: number, x: number, y: number, z: number, r: number, m: MateriaisDoMovel, n: number): void {
  const p = o.em(x, y)
  p.sombra(elipse(0, 0, r, r), z + r, 0.26, z > 4)
  p.bloco(elipse(0, 0, r, r), z, z + r * 1.3, m.madeira, n, { camada: 3, contorno: 0.46, bisel: 1.2, pincel: (px, py, s) => { if (naRepeticao(Math.atan2(py, px) * r, 5) < 0.8) s[3] -= 0.24 } })
  p.bloco(anel(0, 0, r + 0.8, r + 0.8, r - 1.4, r - 1.4), z + r, z + r * 1.3 + 0.6, m.ferragens, n + 1, { camada: 3, contorno: 0.42, bisel: 0.8 })
  p.chapa(elipse(0, 0, r - 2.2, r - 2.2), z + r * 1.3 + 0.8, [0x54, 0x4c, 0x46], n + 2, { camada: 4 })
  for (const [i, [px, py, pr]] of ([[-0.28, -0.24, 0.42], [0.34, -0.1, 0.38], [-0.02, 0.36, 0.44]] as const).entries()) {
    porPedra(p, q, px * r, py * r, pr * r, tonsDaPedra(PEDRA), n + 3 + i, { camada: 5, z0: z + r * 1.3, alto: pr * r * 0.7, sombra: 0, porCima: veioNaRocha([0xb0, 0x88, 0x44], [0xea, 0xcc, 0x86], n + i) })
  }
}

/** O chão do guincho: as duas travessas, a sapata do eixo, o cavalete com a roldana e o balde pendurado. */
export function porBaseDoGuincho(o: Obra, q: number, m: MateriaisDoMovel): void {
  const { x: tx } = MEIO_DO_TAMBOR
  for (const [i, y] of [-24, 24].entries()) {
    o.sombra(caixa(-50, y - 4.5, 30, y + 4.5), 6)
    porViga(o, [-50, y], [30, y], 9, [0, 7], m.madeira, 2 + i, { camada: 1 })
  }
  porViga(o, [tx, -30], [tx, 30], 13, [7, 11], m.madeira, 6, { camada: 1 })
  o.bloco(elipse(tx, 0, 10, 10), 7, 13, m.ferragens, 8, { camada: 1, bisel: 1.6, contorno: 0.44 })
  // O cavalete: dois postes e a viga em que a roldana gira.
  for (const [i, y] of [-37, 37].entries()) {
    o.sombra(elipse(32, y, 5, 5), 44, 0.22)
    porPoste(o, 32, y, 5, [0, 46], m.madeira, 10 + i)
  }
  porCorda(o, [[tx, -RAIO_DA_CORDA], [32, -2.6]], 1.6, 24, 12, 3)
  porBalde(o, q, 44, 7, 18, 10.5, m, 20)
  porCorda(o, [[34, -2], [44, 7]], 1.6, 40, 13, 6)
  porViga(o, [32, -42], [32, 42], 8, [46, 53], m.madeira, 14, { camada: 7 })
  o.bloco(caixa(25, -4.6, 39, 0.6, 1.6), 53, 57, m.ferragens, 16, { camada: 7, bisel: 1.2, contorno: 0.46, pincel: (_x, y, s) => { if (Math.abs(y + 2) < 0.9) s[3] -= 0.26 } })
  for (const y of [-34, 34]) porCravo(o, 32, y, 53, 18, 8, 1.6)
  o.sombra(elipse(tx, 0, 24, 24), ALTO_DO_TAMBOR, 0.24, true)
}

/** O tambor com a corda enrolada e as alavancas, em volta do eixo: tudo o que gira. */
export function porTambor(o: Obra, m: MateriaisDoMovel, alavancas = 4): void {
  const p = o.em(MEIO_DO_TAMBOR.x, MEIO_DO_TAMBOR.y)
  p.bloco(elipse(0, 0, 15, 15), 11, ALTO_DO_TAMBOR, m.madeira, 30, { camada: 4, contorno: 0.4 })
  p.bloco(elipse(0, 0, RAIO_DA_CORDA, RAIO_DA_CORDA), 13, ALTO_DA_CORDA + 5, CORDA, 32, {
    camada: 4, bisel: 1.6, contorno: 0.46,
    pincel: (x, y, s) => { const r = Math.hypot(x, y); if (naRepeticao(r, 3) < 0.9) s[3] -= 0.24; if (naRepeticao(Math.atan2(y, x) * 9 + r, 2.4) < 0.8) s[3] -= 0.1 },
  })
  for (let i = 0; i < alavancas; i += 1) {
    const ang = (i * Math.PI * 2) / 4 + 0.42
    const [co, si] = [Math.cos(ang), Math.sin(ang)]
    porViga(p, [co * 6, si * 6], [co * RAIO_DA_ALAVANCA, si * RAIO_DA_ALAVANCA], 5.4, [ALTO_DO_TAMBOR - 2, ALTO_DO_TAMBOR + 3], m.madeira, 34 + i, { camada: 5, tom: 0.06 })
  }
  p.bloco(elipse(0, 0, 11, 11), ALTO_DO_TAMBOR, ALTO_DO_TAMBOR + 6, m.madeira, 40, { camada: 6, bisel: 1.6, contorno: 0.46, pincel: (x, y, s) => { if (naRepeticao(Math.hypot(x, y), 3.4) < 0.8) s[3] -= 0.16 } })
  p.bloco(elipse(0, 0, 5, 5), ALTO_DO_TAMBOR + 6, ALTO_DO_TAMBOR + 9, m.ferragens, 42, { camada: 6, bisel: 1.4, contorno: 0.44 })
}

export const montarGuinchoDeMinaParado = naPegada(2, 1.6, (o, _a, _b, c) => porBaseDoGuincho(o, quartosDoGiro(c.giro), c.m))
export const montarGuinchoDeMinaQueMexe = naPegada(2, 1.6, (o, _a, _b, c) => porTambor(o, c.m))
export const montarGuinchoDeMina = naPegada(2, 1.6, (o, _a, _b, c) => { porBaseDoGuincho(o, quartosDoGiro(c.giro), c.m); porTambor(o, c.m) })

/** Uma volta em 9 segundos: dois homens empurrando devagar. O pivô conta pelo lado menor da pegada (1,6 casa). */
export const ANIMACAO_DO_GUINCHO_DE_MINA: AnimacaoDoMovel = { animador: 'girar', pivo: { x: 0.5 + MEIO_DO_TAMBOR.x / (1.6 * G), y: 0.5 }, periodoMs: 9000 }

/** Só a roldana, 1,4 x 1: o cavalete baixo, a roda no meio e a corda que cai em rolo no chão. */
export const montarSoARoldana = naPegada(1.4, 1, (o, _a, _b, c) => {
  const { m } = c
  for (const [i, y] of [-22, 22].entries()) {
    o.sombra(elipse(-6, y, 4.6, 4.6), 34, 0.22)
    porPoste(o, -6, y, 4.6, [0, 32], m.madeira, 2 + i)
  }
  for (const [i, r] of [13, 9.4, 5.8].entries()) o.bloco(anel(22, 7, r, r * 0.92, r - 3, r * 0.92 - 3), i * 1.6, 3 + i * 1.6, CORDA, 6 + i, { camada: 1, bisel: 1.2, contorno: 0.44, pincel: (x, y, s) => { if (naRepeticao(Math.atan2(y - 7, x - 22) * r + x * 0.3, 3.4) < 1) s[3] -= 0.18 } })
  o.sombra(contornoDaPedra(22, 7, 13, 12, 2), 4)
  o.bloco(elipse(-6, 0, 11, 11), 26, 31, m.ferragens, 10, { camada: 3, bisel: 1.6, contorno: 0.46, pincel: (x, y, s) => { const r = Math.hypot(x + 6, y); if (Math.abs(r - 7.6) < 1.2) s[3] -= 0.2; if (r < 6 && naRepeticao(Math.atan2(y, x + 6), Math.PI / 2.5) * r < 1.6) s[3] -= 0.24 } })
  porCorda(o, [[4, 2], [14, 4], [22, 1]], 1.6, 22, 12, 4)
  porCorda(o, [[-16, -2], [-26, -8], [-30, -16]], 1.6, 14, 13, 4)
  porViga(o, [-6, -27], [-6, 27], 7, [34, 40], m.madeira, 14, { camada: 5 })
  porCravo(o, -6, 0, 40, 16, 6, 2.2)
})
