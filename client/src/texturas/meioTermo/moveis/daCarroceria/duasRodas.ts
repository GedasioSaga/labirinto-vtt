/**
 * AS PARTES DA MOTO E DA BICICLETA (28/12/2026): o aro em pé, que deixa ver através dele na 3/4, e o aro deitado de quem
 * tombou. As medidas são em px já na escala.
 */
import { lisa } from '../apoioDasReferencias'
import { anel, caixa, capsula, elipse } from '../formas'
import { alturas, type Fatiador } from '../pilhaDeFatias'
import { BORRACHA, LIGA } from './carroceria'

/** O aro em pé no meio de `xw`: o pneu de grossura `pneu` e largura `larg`, vazado, com o cubo e o raio de metal. */
export function aroEmPe(f: Fatiador, xw: number, r: number, pneu: number, larg: number, k: number, semente: number): void {
  for (const z of alturas(0.3 * k, 2 * r, 0.9 * k)) {
    const fora = Math.sqrt(Math.max(0, r * r - (z - r) * (z - r)))
    const dentro = Math.sqrt(Math.max(0, (r - pneu) * (r - pneu) - (z - r) * (z - r)))
    if (fora < 0.6 * k) continue
    const partes = dentro > 0.6 * k ? [caixa(xw - fora, -larg / 2, xw - dentro, larg / 2, 0.6 * k), caixa(xw + dentro, -larg / 2, xw + fora, larg / 2, 0.6 * k)] : [caixa(xw - fora, -larg / 2, xw + fora, larg / 2, 0.6 * k)]
    for (const parte of partes) f.fatia(1, z, parte, BORRACHA, z > 1.9 * r ? { tabua: 0, bisel: 0.7 * k, contorno: 0.3, semente } : lisa(1, undefined, semente + 1))
    // Os raios: uma vareta em pé e o cubo.
    if (dentro > 0) f.fatia(1, z, elipse(xw, 0, Math.abs(z - r) < 0.2 * r ? 2 * k : 0.55 * k, 0.8 * k), { classe: 'liso', rgb: LIGA }, lisa(0.95, undefined, semente + 2))
  }
}

/** O aro deitado, visto de frente: o pneu, a roda de metal, os raios e o cubo. */
export function aroDeitado(f: Fatiador, x: number, y: number, r: number, pneu: number, z: number, raios: number, k: number, semente: number): void {
  for (const h of alturas(z, z + 2.6 * k, 1.3 * k)) f.fatia(1, h, anel(x, y, r, r, r - pneu, r - pneu), BORRACHA, h > z + 2.5 * k ? { tabua: 0, bisel: 0.9 * k, contorno: 0.3, semente } : lisa(0.95, undefined, semente + 1))
  f.fatia(1, z + 1.8 * k, anel(x, y, r - pneu, r - pneu, r - pneu - 1 * k, r - pneu - 1 * k), { classe: 'liso', rgb: LIGA }, { tabua: 0, bisel: 0.3 * k, contorno: 0.2, semente: semente + 2 })
  for (let i = 0; i < raios; i += 1) {
    const a = (i / raios) * Math.PI + 0.2
    const [dx, dy] = [Math.cos(a) * (r - pneu), Math.sin(a) * (r - pneu)]
    f.fatia(1, z + 1.4 * k, capsula(x - dx, y - dy, x + dx, y + dy, 0.42 * k), { classe: 'liso', rgb: LIGA }, { tabua: 0, bisel: 0, contorno: 0, semente: semente + 3 })
  }
  f.fatia(1, z + 3 * k, elipse(x, y, 2.4 * k, 2.4 * k), { classe: 'liso', rgb: LIGA }, { tabua: 0, bisel: 0.8 * k, contorno: 0.34, semente: semente + 4 })
}
