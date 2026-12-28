/**
 * BANCA DE JORNAL vista de cima (lote M3 da Cidade viva, 28/12/2026): a caixa de metal da calçada, com o telhado de chapa atrás, as
 * duas portas abertas dos lados, cheias de revista, e o balcão dos jornais na frente (ao sul). As capas são blocos de cor e riscos.
 *
 * Como lê de longe: um telhado de cor com uma moldura de quadradinhos coloridos em volta. Barra a passagem de fábrica. Material:
 * `pintura`. A fechada mora em `versoes/bancaDeJornalVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { GRAFITE, PAPEL_BRANCO } from './apoioDaDelegacia'
import { ACO, comObra, embalagem, entre, naRepeticao, sorteado, tinta, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { caixa, elipse, type Ponto } from './formas'
import type { MaterialDaPeca } from './motor'

export const PEGADA_DA_BANCA: Ponto = [1.5 * G, G]
export const ALTO_DA_BANCA = 70
const JORNAL: Rgb = [0xde, 0xda, 0xce]

/** O telhado de chapa ondulada, com o exaustor e a caixa do ar. */
export function porTelhado(o: Obra, pintura: MaterialDaPeca, [x0, y0, x1, y1]: readonly [number, number, number, number]): void {
  o.sombra(caixa(x0 + 2, y0 + 2, x1 - 2, y1 - 2, 2), ALTO_DA_BANCA)
  o.bloco(caixa(x0, y0, x1, y1, 2.4), ALTO_DA_BANCA - 5, ALTO_DA_BANCA, pintura, 1, { camada: 3, bisel: 1.6, contorno: 0.36 })
  o.chapa(caixa(x0 + 3, y0 + 3, x1 - 3, y1 - 3, 1.4), ALTO_DA_BANCA + 0.4, pintura, 2, { camada: 4, contorno: 0.16, pincel: (x, _y, s) => { const v = naRepeticao(x, 8); s[3] += v < 1.4 ? -0.15 : v < 3 ? 0.1 : 0 } })
  const [cx, cy] = [x0 + 24, (y0 + y1) / 2 - 2]
  o.bloco(elipse(cx, cy, 7, 7), ALTO_DA_BANCA, ALTO_DA_BANCA + 5, ACO, 3, { camada: 5, bisel: 1.4, pincel: (x, y, s, _z, topo) => { if (topo && Math.hypot(x - cx, y - cy) < 5 && naRepeticao(Math.atan2(y - cy, x - cx), 0.785) < 0.36) s[3] -= 0.2 } })
  o.bloco(caixa(x1 - 38, y0 + 9, x1 - 14, y0 + 24, 1.4), ALTO_DA_BANCA, ALTO_DA_BANCA + 7, [0xc4, 0xc6, 0xc0], 4, { camada: 5, pincel: (x, y, s, _z, topo) => { if (topo && x < x1 - 20 && naRepeticao(y, 2.4) < 1) s[3] -= 0.16 } })
}

/** Uma fileira de capas de `x0` a `x1`, deitadas para o freguês. */
function porCapas(o: Obra, x0: number, x1: number, y: number, z: number, semente: number, meia: Ponto = [4.6, 5.6]): void {
  const quantas = Math.max(1, Math.floor((x1 - x0) / (meia[0] * 2 + 1)))
  const passo = (x1 - x0) / quantas
  for (let i = 0; i < quantas; i += 1) {
    const x = x0 + (i + 0.5) * passo
    const n = semente * 11 + i
    const foto = embalagem(n + 4)
    o.bloco(caixa(x - meia[0], y - meia[1], x + meia[0], y + meia[1], 0.3), z, z + 1.6, embalagem(n), 20 + i, {
      camada: 2,
      bisel: 0.4,
      contorno: 0.28,
      pincel: (px, py, s, _z, topo) => {
        if (!topo) return
        if (entre(py, y - meia[1] + 1, y - meia[1] + 2.6) && Math.abs(px - x) < meia[0] - 1) tinta(s, PAPEL_BRANCO)
        else if (py > y - 1 && Math.abs(px - x) < meia[0] * (0.4 + sorteado(n) * 0.3)) tinta(s, foto)
      },
    })
  }
}

export const montarBancaDeJornal: MontarMovel = (c, cena) => comObra(c, cena, PEGADA_DA_BANCA, (o, a, b) => {
  const { pintura } = c.m
  const [cx, fundo] = [a - 20, 14]
  // O corpo: o vão de venda escuro na frente, com o balcão.
  o.bloco(caixa(-cx, -b + 3, cx, fundo, 1.6), 0, ALTO_DA_BANCA - 5, pintura, 5, { pincel: (x, _y, s, z, topo) => { if (!topo && entre(z, 30, 60) && Math.abs(x) < cx - 7) tinta(s, [0x54, 0x4e, 0x4a]); else if (!topo && z < 4) tinta(s, GRAFITE) } })
  // As portas abertas dos lados, com as revistas em degraus.
  for (const lado of [-1, 1]) {
    const porta = o.em(lado * (a - 10), -6, lado * -0.12)
    porta.sombra(caixa(-9.4, -34, 9.4, 36, 1), 40)
    porta.bloco(caixa(-9.6, -36, 9.6, 37, 1.2), 0, 34, pintura, 6, { bisel: 1.2 })
    for (let j = 0; j < 6; j += 1) porCapas(porta, -8.8, 8.8, -29.4 + j * 11.8, 34.6 + (5 - j) * 1.2, 3 + j * 2 + lado, [3.9, 5.2])
  }
  // O balcão da frente: uma fileira de revista e os jornais em pilha.
  o.sombra(caixa(-cx + 2, fundo, cx - 2, b - 1, 1), 28)
  o.bloco(caixa(-cx + 2, fundo - 1, cx - 2, b - 1, 1.4), 0, 28, pintura, 7, { bisel: 1.2, pincel: (x, _y, s, z, topo) => { if (!topo && (entre(z, 6, 22) && naRepeticao(x + 60, 24) > 2)) s[3] -= 0.12 } })
  o.chapa(caixa(-cx + 4, fundo + 1, cx - 4, b - 2.6, 0.8), 28.4, [0xc2, 0xb8, 0xa4], 8, { camada: 1 })
  porCapas(o, -cx + 5, cx - 5, fundo + 9.4, 29, 4, [4.8, 6])
  for (let i = 0; i < 6; i += 1) {
    const x = -cx + 17 + i * ((2 * cx - 34) / 5)
    o.bloco(caixa(x - 8, fundo + 18.6, x + 8, b - 3.4, 0.6), 28.6, 32 + (i % 3) * 1.6, JORNAL, 40 + i, {
      camada: 2,
      pincel: (px, py, s, z, topo) => {
        if (!topo) { if (naRepeticao(z, 1.4) < 0.5) s[3] -= 0.14; return }
        const [u, v] = [px - x + 8, py - fundo - 18.6]
        if (entre(v, 1.6, 3.8) && entre(u, 1.6, 14)) tinta(s, [0x66, 0x64, 0x62])
        else if (entre(u, 1.6, 7) && v > 5.4 && v < 14) tinta(s, [0x9a, 0x9c, 0x9a])
        else if (u > 8.4 && u < 14.4 && v > 5 && naRepeticao(v, 2) < 0.8) tinta(s, [0xa4, 0xa2, 0x9a])
      },
    })
  }
  porTelhado(o, pintura, [-cx - 2, -b, cx + 2, fundo + 1])
})
