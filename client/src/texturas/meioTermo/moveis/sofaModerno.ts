/**
 * SOFÁ MODERNO visto de cima (lote M4 da Cidade viva, 28/12/2026): o sofá reto de hoje, com os braços em caixa, o encosto de
 * almofadas soltas e três lugares. O `sofa` é o antigo, de madeira à vista, e o `sofaDeCouro` o do escritório.
 *
 * Como lê de longe: um U de pano com as três almofadas quadradas dentro. Cada lugar é um quadrado do assento, e é nele que a gente
 * da casa senta (`lib/mobilia/usoDoObjeto.ts`). Material: `estofado`. As outras moram em `versoes/sofaModernoVersoes.ts`.
 */
import { misturar, type Rgb } from '../../ruido'
import { amassado, naPegada, porAlmofada } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { caixa } from './formas'
import type { MaterialDaPeca } from './motor'

export const ASSENTO_DO_SOFA = 25
const BRACO = 10
const ALTO_DO_BRACO = 33
const ALTO_DO_ENCOSTO = 40

export interface LugarDoSofa {
  readonly x: number
  readonly meia: number
}

/** O sofá inteiro; devolve o meio de cada lugar. `pula` = o lugar que está sem a almofada do assento. */
export function porSofaModerno(o: Obra, a: number, b: number, pano: MaterialDaPeca, lugares: number, pula = -1): readonly LugarDoSofa[] {
  const trama = amassado(0.045)
  const larg = (2 * a - 2 * BRACO - 2) / lugares
  o.sombra(caixa(-a + 1, -b + 1, a - 1, b - 1.4, 5), ALTO_DO_BRACO)
  o.sombra(caixa(-a + 1, -b + 1, a - 1, -b + 12, 4), ALTO_DO_ENCOSTO + 3)
  for (const x of [-a + 5, a - 5]) for (const y of [-b + 5, b - 5]) o.bloco(caixa(x - 1.6, y - 1.6, x + 1.6, y + 1.6, 0.6), 0, 4, [0x6a, 0x54, 0x42], 1)
  o.bloco(caixa(-a + 2, -b + 2, a - 2, b - 2.6, 3), 4, 13, pano, 2, { pincel: (_x, _y, s) => { s[3] -= 0.12 } })
  o.bloco(caixa(-a + 0.8, -b + 0.8, a - 0.8, -b + 10, 4), 6, ALTO_DO_ENCOSTO, pano, 4, { bisel: 2.6, contorno: 0.36, pincel: trama })
  const postos = Array.from({ length: lugares }, (_, i): LugarDoSofa => ({ x: -a + BRACO + 1 + larg * (i + 0.5), meia: larg / 2 - 0.4 }))
  for (const [i, { x, meia }] of postos.entries()) {
    if (i !== pula) porAlmofada(o, caixa(x - meia, -b + 14, x + meia, b - 1.4, 4.4), 13, ASSENTO_DO_SOFA, pano, 10 + i, { camada: 2, pincel: trama })
    porAlmofada(o, caixa(x - meia + 0.6, -b + 7, x + meia - 0.6, -b + 17.6, 4.8), ASSENTO_DO_SOFA - 2, ALTO_DO_ENCOSTO + 3, pano, 20 + i, { camada: 3, pincel: (px, py, s, z, topo) => { trama(px, py, s, z, topo); s[3] += topo ? 0.05 : 0 } })
  }
  for (const lado of [-1, 1]) o.bloco(caixa(Math.min(lado * (a - 0.8), lado * (a - BRACO)), -b + 1.6, Math.max(lado * (a - 0.8), lado * (a - BRACO)), b - 1, 4), 4, ALTO_DO_BRACO, pano, 30 + lado, { camada: 4, bisel: 2.6, contorno: 0.36, pincel: trama })
  return postos
}

/** A almofada solta, de outra cor, encostada de viés. */
export function porAlmofadinha(o: Obra, x: number, y: number, ang: number, cor: Rgb, n: number): void {
  porAlmofada(o.em(x, y, ang), caixa(-6.6, -6.6, 6.6, 6.6, 3), ASSENTO_DO_SOFA + 3, ASSENTO_DO_SOFA + 11, cor, n, { camada: 5, pincel: (px, py, s, _z, topo) => { if (topo && (Math.abs(px) < 0.6 || Math.abs(py) < 0.6)) s[3] -= 0.1 } })
}

/** O tom claro da mesma cor, das almofadas soltas. */
export const clarinho = (pano: MaterialDaPeca): Rgb => misturar(pano.rgb, [0xe4, 0xda, 0xc4], 0.55)

export const montarSofaModerno = naPegada(2, 0.9, (o, a, b, c) => {
  porSofaModerno(o, a, b, c.m.estofado, 3)
  porAlmofadinha(o, -a + 17, -b + 21, 0.4, [0xc6, 0x96, 0x5e], 50)
  porAlmofadinha(o, a - 17, -b + 21, -0.34, clarinho(c.m.estofado), 52)
})
