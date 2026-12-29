/** As versões da PILHA DE TIJOLOS (28/12/2026): a 1ª, arrumada, é o desenho de `../pilhaDeTijolos.ts`. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { naRepeticao, type Obra } from '../apoioDaLoja'
import { mancha } from '../apoioDosCaixotes'
import { acaso, ALTO_DO_TIJOLO, CIMENTO, corDoTijolo, porPalete, porTijolo } from '../apoioDoLaboratorioEDaObra'
import { caixa, menos, uniao, type Ponto } from '../formas'
import { ruido } from '../motor'
import type { VersoesDesenhadas } from '.'

const ALTO_DO_BLOCO = 10.6
const [MEIO_COMPRIDO, MEIO_LARGO] = [11.4, 4.8]

/** Um bloco de cimento com os dois furos quadrados. */
function porBloco(o: Obra, z: number, n: number): void {
  const fora = caixa(-MEIO_COMPRIDO, -MEIO_LARGO, MEIO_COMPRIDO, MEIO_LARGO, 0.6)
  const furos = uniao(caixa(-MEIO_COMPRIDO + 2, -2.9, -1, 2.9, 0.8), caixa(1, -2.9, MEIO_COMPRIDO - 2, 2.9, 0.8))
  const tom = corDoTijolo(n * 3, CIMENTO)
  o.chapa(fora, z + ALTO_DO_BLOCO - 3, [0x62, 0x5e, 0x5a], n, { camada: 3, contorno: 0 })
  o.bloco(menos(fora, furos), z, z + ALTO_DO_BLOCO, tom, n + 1, { camada: 3, bisel: 0.7, contorno: 0.4, pincel: (x, y, s) => { s[3] += ruido(x * 0.9 + n, y * 0.9) * 0.12 } })
}

/** Os soltos, de baixo para cima: cada camada do monte tem menos tijolos e fica mais no meio. */
const CAMADAS = [{ quantos: 26, raio: 1, z: 0 }, { quantos: 15, raio: 0.64, z: 1 }, { quantos: 7, raio: 0.34, z: 2 }] as const

export const versoesDaPilhaDeTijolos = {
  // Despejados do carrinho, com o pó de barro em volta.
  soltos: naPegada(1.4, 1.2, (o, a, b) => {
    const po = mancha(Array.from({ length: 11 }, (_, i): Ponto => [Math.cos(i * 0.571) * (a - 3) * (0.84 + acaso(i * 3) * 0.16), Math.sin(i * 0.571) * (b - 3) * (0.82 + acaso(i * 5) * 0.18)]))
    o.chapa(po, 0.3, [0xa8, 0x80, 0x6a], 1, { camada: 0, alfa: 0.4, bisel: 0, contorno: 0, suave: 3 })
    for (const { quantos, raio, z } of CAMADAS) {
      for (let i = 0; i < quantos; i += 1) {
        const [ang, r] = [i * 2.4 + z, Math.sqrt((i + 0.5) / quantos) * raio]
        const p = o.em(Math.cos(ang) * r * (a - 8), Math.sin(ang) * r * (b - 8), acaso(i * 3 + z * 7) * 3.1)
        if (z === 0) p.sombra(caixa(-5.4, -2.6, 5.4, 2.6, 0.5), 6, 0.16)
        porTijolo(p, z * ALTO_DO_TIJOLO * 1.15, z * 100 + i * 3, 2 + z)
      }
    }
  }),
  blocos: naPegada(1, 1, (o, a, b) => {
    porPalete(o, a - 1.4, b - 1.4, 1)
    const [mx, my] = [MEIO_COMPRIDO * 2 + 0.3, MEIO_LARGO * 5 + 0.6]
    const baixo = caixa(-mx, -my, mx, my, 0.6)
    o.sombra(baixo, 38)
    o.bloco(baixo, 7, 7 + 2 * ALTO_DO_BLOCO, CIMENTO, 10, { camada: 2, contorno: 0.36, pincel: (x, _y, s, z, topo) => { const fiada = Math.floor((z - 7) / ALTO_DO_BLOCO); if (!topo && (naRepeticao(z - 7, ALTO_DO_BLOCO) < 0.8 || naRepeticao(x + (fiada % 2) * MEIO_COMPRIDO, 2 * MEIO_COMPRIDO) < 0.8)) s[3] -= 0.36; s[3] += ruido(x * 0.5, z * 0.5) * 0.08 - (topo ? 0.16 : 0) } })
    for (let i = 0; i < 9; i += 1) porBloco(o.em((i % 2 === 0 ? -1 : 1) * (MEIO_COMPRIDO + 0.1), -my + (Math.floor(i / 2) + 0.5) * (2 * MEIO_LARGO + 0.2), (acaso(i * 3) - 0.5) * 0.04), 7 + 2 * ALTO_DO_BLOCO, 20 + i * 3)
  }),
} as const satisfies VersoesDesenhadas
