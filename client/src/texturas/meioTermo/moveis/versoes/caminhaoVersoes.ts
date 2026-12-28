/** As versões do CAMINHÃO (28/12/2026): a 1ª, o baú, é o desenho de `../caminhao.ts`. */
import type { Rgb } from '../../../ruido'
import { lisa } from '../apoioDasReferencias'
import { levada } from '../apoioDosCaixotes'
import { caminhao, CARGA } from '../caminhao'
import { pintar, porCaixaAlta } from '../daCarroceria/carroceria'
import { caixa } from '../formas'
import type { MaterialDaPeca, Textura } from '../motor'
import { alturas, type Fatiador } from '../pilhaDeFatias'
import type { VersoesDesenhadas } from '.'

const TABUA: MaterialDaPeca = { classe: 'madeira', rgb: [0xa8, 0x82, 0x5a] }
const GUARDA: MaterialDaPeca = { classe: 'madeira', rgb: [0x92, 0x6c, 0x48] }
const LONA: Rgb = [0x72, 0x80, 0x70]
const { x0, x1, w, piso } = CARGA
/** O alto da guarda de madeira (px antes da escala). */
const GUARDA_ALTA = piso + 17

/** O piso de tábuas ao comprido e as guardas em volta, com os montantes. */
function carroceria(f: Fatiador, k: number): void {
  const chao = caixa(x0 * k, -w * k, x1 * k, w * k, 1 * k)
  for (const z of alturas((piso - 5) * k, piso * k, 2 * k)) f.fatia(1, z, chao, TABUA, z >= piso * k - 1e-6 ? { tabua: 9 * k, bisel: 1 * k, contorno: 0.26, semente: 8070 } : lisa(0.86, undefined, 8071))
  const lados = [caixa(x0 * k, -w * k, x1 * k, (-w + 3) * k, 0.6 * k), caixa(x0 * k, (w - 3) * k, x1 * k, w * k, 0.6 * k), caixa(x0 * k, -w * k, (x0 + 3) * k, w * k, 0.6 * k), caixa((x1 - 3) * k, -w * k, x1 * k, w * k, 0.6 * k)]
  const vaoDaGuarda: Textura = (_u, _v, x, y, _p, s) => {
    const passo = (((x / k - x0) / 31.2) % 1 + 1) % 1
    if (Math.abs(y) > (w - 4) * k && (passo < 0.06 || passo > 0.94)) pintar(s, [0x6e, 0x54, 0x3c])
  }
  for (const z of alturas((piso + 1.5) * k, GUARDA_ALTA * k, 1.6 * k)) {
    const [altura, topo] = [z / k - piso, z >= GUARDA_ALTA * k - 1e-6]
    // As duas frestas entre as tábuas da guarda.
    const fresta = Math.abs(altura - 6) < 0.8 || Math.abs(altura - 11.6) < 0.8
    for (const lado of lados) f.fatia(1, z, lado, GUARDA, topo ? { tabua: 0, bisel: 0.9 * k, contorno: 0.3, textura: vaoDaGuarda, semente: 8073 } : lisa(fresta ? 0.6 : 0.94, vaoDaGuarda, 8074))
  }
}

/** Um caixote de tábuas na carga. */
function caixote(f: Fatiador, k: number, x: number, y: number, a: number, b: number, alto: number, ang: number, semente: number): void {
  const forma = levada(caixa(-a * k, -b * k, a * k, b * k, 0.8 * k), { x: x * k, y: y * k, ang })
  const dentro = levada(caixa((-a + 2.6) * k, (-b + 2.6) * k, (a - 2.6) * k, (b - 2.6) * k, 0.4 * k), { x: x * k, y: y * k, ang })
  const z1 = (piso + alto) * k
  for (const z of alturas((piso + 1) * k, z1, 1.8 * k)) f.fatia(1, z, forma, TABUA, z >= z1 - 1e-6 ? { tabua: 0, bisel: 1 * k, contorno: 0.32, tom: 1.08, semente } : lisa(0.86, undefined, semente + 1))
  f.fatia(1, z1 + 0.3 * k, dentro, TABUA, { tabua: 5 * k, bisel: 0.3 * k, contorno: 0.24, tom: 0.9, eixo: ang, semente: semente + 2 })
}

export const versoesDoCaminhao = {
  carroceriaAberta: (c, cena) => caminhao(c, cena, 50, carroceria),
  comCarga: (c, cena) =>
    caminhao(c, cena, 72, (f, k) => {
      carroceria(f, k)
      caixote(f, k, -108, -20, 14, 15, 24, 0.04, 8080)
      caixote(f, k, -106, 18, 15, 16, 30, -0.05, 8084)
      // A carga maior, coberta de lona e amarrada com três cordas.
      porCaixaAlta(f, {
        x0: -86 * k, x1: 46 * k, w: 36 * k, z0: (piso + 1) * k, z1: (piso + 42) * k, k, mat: { classe: 'liso', rgb: LONA }, canto: 7, semente: 8088,
        pintar: (face, x, y, z, s) => {
          const px = x / k
          const corda = [-62, -20, 22].some((onde) => Math.abs(px - onde - Math.sin(y / k / 9) * 1.4) < 1.1)
          if (corda && face !== 'frente' && face !== 'tras') pintar(s, [0xc4, 0xb4, 0x92])
          // A lona cede entre os volumes: a dobra de través e a barriga entre as cordas.
          else s[3] += 0.09 * Math.sin(px / 6.7 + Math.sin(y / k / 11) * 1.6) * (face === 'alto' ? 1 : 0.7) - (z < (piso + 5) * k ? 0.12 : 0)
        },
      })
    }),
} as const satisfies VersoesDesenhadas
