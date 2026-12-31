/**
 * O SORTEIO DO CÉU: de três inteiros, um número de 0 a 1, o mesmo em qualquer máquina. Mora sozinho porque a luta de teste também sorteia com ele, e
 * ela roda no servidor do site: importar `chuvaDeFogo.ts` de lá levaria o mapa inteiro junto. Puro, sem import nenhum.
 */
export function sorteioDoFogo(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x5bd1e995, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(c + 0x27d4eb2f, 0x165667b1)
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d)
  h ^= h >>> 12
  h = Math.imul(h, 0x297a2d39)
  h ^= h >>> 15
  return (h >>> 0) / 4294967296
}
