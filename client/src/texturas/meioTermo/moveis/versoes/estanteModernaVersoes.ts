/** As versões da ESTANTE MODERNA (28/12/2026): a 1ª, com livros, é o desenho de `../estanteModerna.ts`. */
import type { Rgb } from '../../../ruido'
import { naPegada } from '../apoioDaCasaEDoHospital'
import { embalagem, entre, naRepeticao, sorteado, tinta, type Obra } from '../apoioDaLoja'
import { ALTO_DA_ESTANTE, deLivros, NICHO, porEstante, RECUO, type Guardado } from '../estanteModerna'
import { caixa, elipse, elipseGirada } from '../formas'
import type { VersoesDesenhadas } from '.'

const FOLHAS: readonly Rgb[] = [[0x6e, 0x92, 0x60], [0x82, 0xa4, 0x6c], [0x5c, 0x82, 0x5e]]
const VASOS: readonly Rgb[] = [[0xd6, 0xd0, 0xc2], [0xb4, 0x7c, 0x5e], [0x8c, 0x98, 0x96]]

/** Uma moita vista de cima: folhas em roda, umas por cima das outras, no vaso. */
function porMoita(o: Obra, x: number, y: number, z: number, r: number, n: number): void {
  o.bloco(elipse(x, y, r * 0.62, r * 0.62), z, z + 6, VASOS[n % 3] ?? [0xb4, 0x7c, 0x5e], n, { camada: 4 })
  for (let i = 0; i < 9; i += 1) {
    const ang = i * 2.4 + n
    const d = r * (i < 6 ? 0.62 : 0.24)
    o.chapa(elipseGirada(x + Math.cos(ang) * d, y + Math.sin(ang) * d, r * 0.5, r * 0.26, ang), z + 7 + i * 0.7, FOLHAS[i % 3] ?? [0x6e, 0x92, 0x60], n + 1 + i, { camada: 5, bisel: 1, contorno: 0.34 })
  }
}

/** Samambaia que cai do nicho, vasinho ou poucos livros. */
const dePlantas: Guardado = (coluna, linha, x, z) => {
  const qual = (coluna * 2 + linha) % 4
  if (qual === 3) return deLivros(0, 2, x, z)
  const vaso = Math.abs(x) < 4.6 - (4 - Math.min(4, z)) * 0.3 && z < 6
  if (vaso) return VASOS[(coluna + linha) % 3] ?? null
  const copa = Math.hypot(x * (qual === 0 ? 0.62 : 0.9), (z - 9) * 1.25) < 6.4 + 1.8 * Math.sin(x * 1.6 + z * 1.1)
  return copa && z > 4 ? (FOLHAS[Math.abs(Math.floor(x * 0.7 + z * 0.9)) % 3] ?? null) : null
}

/** Quase tudo no chão: sobram uns livros tombados. */
const doQueSobrou: Guardado = (coluna, linha, x, z) => {
  if (sorteado(coluna * 3 + linha * 7) < 0.6) return null
  return z < 3.2 && entre(x, -12, 4) ? embalagem(coluna + linha * 3) : null
}

/** Um livro no chão, fechado ou aberto de barriga para baixo. */
function porLivro(o: Obra, x: number, y: number, ang: number, n: number, aberto: boolean): void {
  const l = o.em(x, y, ang)
  if (!aberto) l.bloco(caixa(-5, -3.6, 5, 3.6, 0.5), 0, 2.4, embalagem(n), n, { camada: 2, pincel: (px, _py, s, _z, topo) => { if (topo && entre(px, -4.2, -3.4)) s[3] -= 0.2 } })
  else l.bloco(caixa(-6.6, -4.2, 6.6, 4.2, 0.5), 0, 1.8, [0xe2, 0xdc, 0xc8], n, { camada: 2, pincel: (px, py, s, _z, topo) => { if (!topo) return; if (Math.abs(px) < 0.6) s[3] -= 0.26; else if (naRepeticao(py, 1.8) < 0.6 && Math.abs(py) < 3.2 && Math.abs(px) < 5.6) tinta(s, [0xa4, 0xa2, 0x9a]) } })
}

export const versoesDaEstanteModerna = {
  comPlantas: naPegada(2, 0.4, (o, a, b, c) => {
    porEstante(o, a, b, c.m.madeira, dePlantas, 7)
    for (const [i, [x, r]] of ([[-43, 7], [-8, 5.6], [38, 7.4]] as const).entries()) porMoita(o, x, -2.6, ALTO_DA_ESTANTE, r, 40 + i * 20)
    porMoita(o, 14, b - RECUO + 1.4, ALTO_DA_ESTANTE - NICHO + 2, 5, 100)
  }),
  vazia: naPegada(2, 0.4, (o, a, b, c) => {
    porEstante(o, a, b, c.m.madeira, () => null, 0.4)
    // A marca mais clara de onde ficaram as coisas.
    for (const [x, m] of [[-30, 9], [20, 6]] as const) o.chapa(caixa(x - m, -6.6, x + m, 0, 0.6), ALTO_DA_ESTANTE + 0.2, c.m.madeira, 40, { camada: 4, contorno: 0.06, bisel: 0, pincel: (_x, _y, s) => { s[3] += 0.09 } })
  }),
  // Alguém procurou alguma coisa: a estante quase vazia e o que caiu dela na frente.
  revirada: naPegada(2, 0.9, (o, a, b, c) => {
    porEstante(o.em(0, -b + 11.2), a, 11.2, c.m.madeira, doQueSobrou, 2.4)
    const doChao = [[-46, 4, 0.4], [-34, 12, -0.7], [-37, 1.6, 1.4], [-20, 7, 0.1], [-9, 16, 2.2], [2, 3.4, -0.4], [15, 11, 0.8], [27, 5, 1.8], [38, 14, -0.2], [47, 5.4, 0.9], [24, 18, -1.1]] as const
    for (const [i, [x, y, ang]] of doChao.entries()) porLivro(o, x, y, ang, 60 + i, i % 3 === 1)
    // O vaso que quebrou, com a terra.
    o.chapa(elipse(-1, 13, 7, 4.4), 0.4, [0x74, 0x5e, 0x4a], 90, { camada: 1, contorno: 0.2, suave: 1 })
    for (const [i, [x, y, ang]] of ([[-5, 10, 0.4], [3, 12.6, 1.3], [-1, 17, 2.4]] as const).entries()) o.em(x, y, ang).bloco(caixa(-2.4, -1.4, 2.4, 1.4, 0.8), 0, 2, [0xb4, 0x7c, 0x5e], 92 + i, { camada: 2 })
  }),
} as const satisfies VersoesDesenhadas
