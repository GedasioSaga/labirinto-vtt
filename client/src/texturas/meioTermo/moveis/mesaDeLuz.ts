/**
 * MESA DE LUZ vista de cima (lote M6 da Cidade viva, 28/12/2026): a mesa de moldura escura com o tampo leitoso, onde se examinam os
 * negativos. Em cima ficam as tiras de filme, os cromos de moldura e a lupa. Como lê de longe: um retângulo claro com fotos escuras.
 *
 * O TAMPO AQUI ESTÁ APAGADO: quem o acende é a luz do objeto (`lib/mobilia/luzesDosModernos.ts`, `mesaDeLuz`), na altura
 * `ALTO_DA_MESA_DE_LUZ`. Mudou um, mude o outro. Material: nenhum. As outras moram em `versoes/mesaDeLuzVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { acaso } from './apoioDoLaboratorioEDaObra'
import { ACO, entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { GRAFITE } from './apoioDaDelegacia'
import { anel, caixa, capsula, elipse } from './formas'

export const ALTO_DA_MESA_DE_LUZ = 36
const LEITOSO: Rgb = [0xd2, 0xd4, 0xc8]
const FILME: Rgb = [0x5c, 0x52, 0x4c]
const QUADROS: readonly Rgb[] = [[0xb0, 0x88, 0x5e], [0x9a, 0x76, 0x58], [0xc0, 0xa0, 0x74], [0x84, 0x6c, 0x5a]]

/** As pernas, a moldura e o tampo leitoso; `cor` = o tampo da lâmpada queimada é mais cinza. */
export function porMesaDeLuz(o: Obra, a: number, b: number, cor: Rgb = LEITOSO): void {
  o.sombra(caixa(-a + 1, -b + 1, a - 1, b - 1, 2), ALTO_DA_MESA_DE_LUZ, 0.22, true)
  for (const x of [-a + 4.4, a - 4.4]) for (const y of [-b + 4.4, b - 4.4]) o.bloco(caixa(x - 2, y - 2, x + 2, y + 2, 0.6), 0, ALTO_DA_MESA_DE_LUZ - 9, GRAFITE, 1)
  o.bloco(caixa(-a + 0.8, -b + 0.8, a - 0.8, b - 0.8, 2.6), ALTO_DA_MESA_DE_LUZ - 9, ALTO_DA_MESA_DE_LUZ, GRAFITE, 3, { bisel: 1.8, contorno: 0.42, pincel: (x, _y, s, z, topo) => { if (!topo && entre(x, 14, 24) && entre(z, 28.6, 33)) tinta(s, ACO) } })
  o.chapa(caixa(-a + 4.6, -b + 4.2, a - 4.6, b - 4.2, 1), ALTO_DA_MESA_DE_LUZ + 0.3, cor, 5, { contorno: 0.36, pincel: (x, y, s) => { s[3] -= 0.07 * Math.max(0, Math.max(Math.abs(x) - a + 11, Math.abs(y) - b + 10) / 6) } })
  o.bloco(elipse(a - 7, b - 2.5, 1.2, 1.2), ALTO_DA_MESA_DE_LUZ, ALTO_DA_MESA_DE_LUZ + 1, ACO, 6, { camada: 2 })
}

/** Uma tira de filme, com os furos das beiras e os quadros. */
export function porFilme(o: Obra, meia: number, n: number, z = ALTO_DA_MESA_DE_LUZ + 0.7): void {
  o.chapa(caixa(-meia, -3.4, meia, 3.4, 0.3), z, FILME, n, {
    camada: 3, contorno: 0.36,
    pincel: (x, y, s) => {
      const noQuadro = naRepeticao(x + meia, 7.2)
      if (Math.abs(y) > 2.3) { if (naRepeticao(x, 1.8) < 0.8) tinta(s, [0xc8, 0xc6, 0xb8]) } else if (entre(noQuadro, 0.7, 6.5)) {
        const q = Math.floor((x + meia) / 7.2) + n
        tinta(s, QUADROS[Math.floor(acaso(q) * QUADROS.length)] ?? FILME)
        if (y > 0.4 + Math.sin(x * 1.1 + q) * 0.9) s[3] -= 0.26
      }
    },
  })
}

/** Um cromo na moldura preta. */
export function porCromo(o: Obra, n: number, z = ALTO_DA_MESA_DE_LUZ + 0.7): void {
  o.bloco(caixa(-4.2, -4.2, 4.2, 4.2, 0.8), z, z + 0.9, [0x66, 0x66, 0x66], n, { camada: 3, contorno: 0.36 })
  o.chapa(caixa(-2.8, -2.1, 2.8, 2.1, 0.2), z + 1, [0x8c, 0xa8, 0xb4], n + 1, { camada: 3, contorno: 0.14, pincel: (x, y, s) => { if (y > 0.2 + Math.sin(x * 1.2 + n) * 0.8) tinta(s, [0x6e, 0x86, 0x64]) } })
}

/** A lupa de cabo, com o vidro que clareia o que está embaixo. */
export function porLupa(o: Obra, n: number, z = ALTO_DA_MESA_DE_LUZ + 2): void {
  o.bloco(capsula(5.4, 0, 14, 0, 1.5), z - 0.6, z + 1.6, [0x86, 0x62, 0x4c], n, { camada: 4, contorno: 0.42 })
  o.chapa(elipse(0, 0, 4.6, 4.6), z, [0xe6, 0xf0, 0xee], n + 1, { camada: 4, alfa: 0.4, contorno: 0, pincel: (x, y, s) => { if (Math.hypot(x + 1.7, y + 1.7) < 1) s[3] += 0.4 } })
  o.bloco(anel(0, 0, 5.6, 5.6, 4.4, 4.4), z - 0.6, z + 1.4, ACO, n + 2, { camada: 4, contorno: 0.44 })
}

export const montarMesaDeLuz = naPegada(1.2, 0.8, (o, a, b) => {
  porMesaDeLuz(o, a, b)
  porFilme(o.em(-7, -10.6, -0.03), 18, 20)
  porFilme(o.em(-9.4, -1.6, 0.05), 14.4, 30)
  for (const [i, x] of [-21, -10.6, -0.4].entries()) porCromo(o.em(x, 10, (i - 1) * 0.06), 40 + i * 2)
  porLupa(o.em(14, 5.4, -0.7), 50)
})
