/** As versões do FURGÃO (28/12/2026): a 1ª, fechado, é o desenho de `../furgao.ts`. */
import type { Rgb } from '../../../ruido'
import { caixaNoTeto, carro, corLisa, noTeto, type NoVeiculo } from '../daCarroceria/carroceria'
import { porCaixaDePapelao, portasDeTras } from '../daCarroceria/portasAbertas'
import { capsula } from '../formas'
import { DO_FURGAO, FURGAO } from '../furgao'
import type { VersoesDesenhadas } from '.'

const ALUMINIO: Rgb = [0xc6, 0xc4, 0xba]
const FERRO: Rgb = [0x66, 0x6a, 0x6e]

/** O bagageiro de três travessas e a escada de alumínio amarrada nele, um pouco fora do meio. */
function escadaNoTeto(v: NoVeiculo): void {
  const { f, k, zTeto: zt, teto } = v
  for (const x of [-0.78, -0.34, 0.1]) caixaNoTeto(v, [x * v.L - 1.3 * k, -teto.w + 1.5 * k, x * v.L + 1.3 * k, teto.w - 1.5 * k], 3, FERRO, 8000)
  const [x0, x1, y] = [-0.9 * v.L, 0.22 * v.L, 4 * k]
  const [de, ate] = [zt + 3 * k, zt + 5.4 * k]
  for (let x = x0 + 6 * k; x < x1 - 2 * k; x += 7.6 * k) noTeto(f, capsula(x, y - 7 * k, x, y + 7 * k, 0.9 * k), de, ate - 0.8 * k, k, () => corLisa(ALUMINIO), 8004)
  for (const lado of [-1, 1]) noTeto(f, capsula(x0, y + lado * 7.6 * k, x1, y + lado * 7.6 * k, 1.35 * k), de, ate, k, () => corLisa(ALUMINIO), 8006)
}

export const versoesDoFurgao = {
  // 4,4 x 1,6 casas: a entrega (ou o roubo) no meio.
  portasAbertas: (c, cena) =>
    carro(c, cena, {
      ...FURGAO,
      ganchos: {
        ...DO_FURGAO,
        emVolta: (v) => {
          const xTras = FURGAO.traseira * v.L
          portasDeTras(v, xTras, c.m.pintura.rgb)
          porCaixaDePapelao(v, xTras - 1 * v.k, -10 * v.k, 9, 9, v.zBase + 9 * v.k, 13, 0.05, 8010)
          porCaixaDePapelao(v, xTras + 1 * v.k, 11 * v.k, 7.4, 8, v.zBase + 9 * v.k, 9, -0.12, 8012)
          porCaixaDePapelao(v, xTras - 25 * v.k, 5 * v.k, 9.4, 7.4, 0.4 * v.k, 11, 0.34, 8014)
        },
      },
    }, { pegada: [123.2, 44.8], meio: [19.6, 0] }),
  comEscada: (c, cena) => carro(c, cena, { ...FURGAO, ganchos: { ...DO_FURGAO, porCima: escadaNoTeto } }),
} as const satisfies VersoesDesenhadas
