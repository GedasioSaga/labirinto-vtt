/**
 * AS PORTAS DE TRÁS ABERTAS da ambulância e do furgão (28/12/2026): as duas folhas nas quinas, o piso do baú que desponta entre
 * elas e o que sai por ali (a maca, as caixas). Tudo em fatias, na mesma pilha do veículo.
 */
import type { Rgb } from '../../../ruido'
import { lisa } from '../apoioDasReferencias'
import { levada } from '../apoioDosCaixotes'
import { caixa, capsula, elipse, uniao, type Forma } from '../formas'
import type { MaterialDaPeca, Textura } from '../motor'
import { alturas } from '../pilhaDeFatias'
import { LANTERNA, PLASTICO, pintar, VIDRO, type NoVeiculo } from './carroceria'

const liso = (rgb: Rgb): MaterialDaPeca => ({ classe: 'liso', rgb })
const ACO: Rgb = [0xa6, 0xaa, 0xac]
/** O comprimento de cada folha (px antes da escala) e quanto ela abre além do reto (rad). */
const FOLHA = 25
const ABERTURA = 0.2

/** As duas folhas abertas, presas nas quinas de trás do veículo (`xTras`). */
export function portasDeTras(v: NoVeiculo, xTras: number, cor: Rgb): void {
  const { f, k, W, zBase, zTeto } = v
  for (const lado of [-1, 1]) {
    const lugar = { x: xTras + 1.5 * k, y: lado * (W - 1.8 * k), ang: -lado * ABERTURA }
    const folha = levada(caixa(-FOLHA * k, -1.5 * k, 0, 1.5 * k, 0.8 * k), lugar)
    for (const z of alturas(zBase + 2 * k, zTeto - 4 * k, 1.6 * k)) {
      const topo = z >= zTeto - 4 * k - 1e-6
      const alto = (z - zBase) / (zTeto - zBase)
      const tex: Textura = (_u, _v, x, _y, _p, s) => {
        const naFolha = (xTras - x) / (FOLHA * k)
        if (alto > 0.58 && alto < 0.86 && naFolha > 0.16 && naFolha < 0.84) pintar(s, VIDRO)
        else if (alto > 0.3 && alto < 0.46 && naFolha > 0.84) pintar(s, LANTERNA)
      }
      f.fatia(1, z, folha, liso(cor), topo ? { tabua: 0, bisel: 0.8 * k, contorno: 0.3, semente: 7990 } : lisa(0.96, tex, 7991))
    }
  }
  // O piso e o degrau, na sombra do baú.
  const piso = caixa(xTras - 5 * k, -W + 5 * k, xTras + 3 * k, W - 5 * k, 0.8 * k)
  for (const z of alturas(zBase + 4 * k, zBase + 9 * k, 1.6 * k)) f.fatia(1, z, piso, liso(PLASTICO), z > zBase + 8.9 * k ? { tabua: 0, bisel: 0.8 * k, contorno: 0.24, semente: 7993 } : lisa(0.9, undefined, 7994))
}

/** A maca de rodas saindo pelas portas, de `x0` (a ponta de fora) a `x1`: a armação, o colchão, o lençol dobrado e o travesseiro. */
export function porMaca({ f, k }: NoVeiculo, x0: number, x1: number): void {
  const alto = 30 * k
  for (const x of [x0 + 6 * k, x1 - 12 * k]) for (const lado of [-1, 1]) f.fatia(1, 1.5 * k, elipse(x, lado * 9.5 * k, 2.4 * k, 1.5 * k), liso(PLASTICO), { tabua: 0, bisel: 0.6 * k, contorno: 0.24, semente: 7995 })
  for (const z of alturas(3 * k, alto - 5 * k, 1.8 * k)) for (const x of [x0 + 6 * k, x1 - 12 * k]) for (const lado of [-1, 1]) f.fatia(1, z, elipse(x, lado * 9.5 * k, 1.1 * k, 1.1 * k), liso(ACO), lisa(0.86, undefined, 7996))
  const armacao: Forma = [capsula(x0 + 1.4 * k, -10.5 * k, x1, -10.5 * k, 1.1 * k), capsula(x0 + 1.4 * k, 10.5 * k, x1, 10.5 * k, 1.1 * k), capsula(x0 + 1.4 * k, -10.5 * k, x0 + 1.4 * k, 10.5 * k, 1.1 * k)].reduce(uniao)
  f.fatia(1, alto - 4 * k, armacao, liso(ACO), { tabua: 0, bisel: 0.9 * k, contorno: 0.32, metal: 0.4, semente: 7997 })
  const colchao: Textura = (_u, _v, x, y, _p, s) => {
    const longe = (x - x0) / k
    if (longe > 6 && longe < 17) pintar(s, [0xe6, 0xe2, 0xd6])
    else if (longe > 22) pintar(s, [0x86, 0x9c, 0xa8])
    if (Math.abs(longe - 17.6) < 0.6 || Math.abs(longe - 22) < 0.5) s[3] -= 0.12
    if (longe > 26 && longe % 14 < 3) pintar(s, [0x5e, 0x64, 0x6a])
    if (Math.abs(y) > 7.6 * k) s[3] -= 0.05
  }
  for (const z of alturas(alto - 3 * k, alto, 1.5 * k)) f.fatia(1, z, caixa(x0 + 3.4 * k, -8.8 * k, x1, 8.8 * k, 2 * k), liso([0xc8, 0xcc, 0xca]), z >= alto - 1e-6 ? { tabua: 0, bisel: 1.6 * k, contorno: 0.26, textura: colchao, semente: 7998 } : lisa(0.9, colchao, 7999))
}

/** Uma caixa de papelão no chão do baú ou na rua, com a fita no meio. */
export function porCaixaDePapelao({ f, k }: NoVeiculo, x: number, y: number, a: number, b: number, z0: number, alto: number, ang: number, semente: number): void {
  const lugar = { x, y, ang }
  const forma = levada(caixa(-a * k, -b * k, a * k, b * k, 0.6 * k), lugar)
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  for (const z of alturas(z0, z0 + alto * k, 1.6 * k)) {
    const topo = z >= z0 + alto * k - 1e-6
    const fita: Textura = (_u, _v, px, py, _p, s) => {
      if (Math.abs((py - y) * co - (px - x) * si) < 1.3 * k) pintar(s, [0xd2, 0xbc, 0x92])
    }
    f.fatia(1, z, forma, liso([0xb0, 0x8e, 0x66]), topo ? { tabua: 0, bisel: 0.9 * k, contorno: 0.3, textura: fita, semente } : lisa(0.92, undefined, semente + 1))
  }
}
