/**
 * PRATELEIRA DE LOJA vista de cima (lote M2 da Cidade viva, 28/12/2026): a de encostar na parede, em três degraus que descem para
 * o freguês (ao sul), com a mercadoria agrupada e a tarja de preço na beira. Como lê de longe: três fileiras miúdas de cor.
 *
 * Estica no comprimento: entram mais grupos. Rótulo é bloco e risco, nunca letra. Material: nenhum. Revistas, vazia e revirada
 * moram em `versoes/prateleiraDeLojaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { GRAFITE } from './apoioDaDelegacia'
import { BRANCO_GELO, comObra, embalagem, entre, naRepeticao, sorteado, tinta, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { caixa, elipse, type Ponto } from './formas'

export const PEGADA_DA_PRATELEIRA: Ponto = [G, 0.225 * G]
const METAL: Rgb = [0xc6, 0xc6, 0xbe]
/** Cada degrau: do fundo (a parede) para a frente, com a altura dele. */
export const DEGRAUS = [{ y: -8.4, z: 52 }, { y: 0, z: 34 }, { y: 8.2, z: 14 }] as const

export interface Degrau {
  readonly y: number
  readonly z: number
}

/** O armário de lata: as laterais, o fundo e as três tábuas com a tarja de preço na beira. */
export function porEstante(o: Obra, a: number, b: number): void {
  o.sombra(caixa(-a, -b, a, -b + 8, 0.8), DEGRAUS[0].z + 6)
  o.sombra(caixa(-a, -b, a, b, 0.8), DEGRAUS[2].z)
  for (const [i, { y, z }] of DEGRAUS.entries()) {
    const frente = y + 4.2
    o.bloco(caixa(-a + 0.4, -b + 0.4, a - 0.4, frente, 0.8), i === 2 ? 0 : z - 16, z, METAL, 1 + i, {
      pincel: (x, _y, s, alto, topo) => {
        if (topo) return
        if (alto > z - 3) tinta(s, naRepeticao(x, 11) < 6 ? BRANCO_GELO : [0xb2, 0x72, 0x64])
        else if (alto < 3) tinta(s, GRAFITE)
        else s[3] -= 0.16
      },
    })
  }
  for (const x of [-a + 1, a - 1]) o.bloco(caixa(x - 1, -b + 0.4, x + 1, b - 5, 0.4), 14, DEGRAUS[0].z + 4, METAL, 6)
}

/** Uma fileira de mercadoria no degrau: grupos de 3 a 5 iguais, de caixa, lata ou pote. `sobra` = quanto do degrau está cheio. */
export function porMercadoria(o: Obra, a: number, { y, z }: Degrau, semente: number, sobra = 1): void {
  let x = -a + 4
  for (let g = 0; x < a - 6; g += 1) {
    const n = semente * 17 + g
    const [redondo, largo] = [sorteado(n) > 0.52, 4.6 + sorteado(n + 90) * 2.2]
    const alto = 7 + sorteado(n + 40) * 7
    const quantos = 3 + Math.floor(sorteado(n + 60) * 3)
    for (let i = 0; i < quantos && x + largo < a - 2.4; i += 1, x += largo + 0.5) {
      if (sorteado(n * 9 + i) > sobra) continue
      const meio = x + largo / 2
      const forma = redondo ? elipse(meio, y + 0.4, largo / 2, largo / 2) : caixa(x, y - 3.2, x + largo, y + 3.4, 0.7)
      o.bloco(forma, z, z + alto, embalagem(n + 7), 10 + g, {
        camada: 2,
        bisel: 0.7,
        pincel: (px, py, s, pz, topo) => {
          if (topo ? (redondo ? Math.hypot(px - meio, py - y - 0.4) < largo * 0.24 : entre(py, y - 0.8, y + 1)) : entre(pz, z + alto * 0.3, z + alto * 0.62)) tinta(s, BRANCO_GELO)
        },
      })
    }
    x += 1.6
  }
}

export const montarPrateleiraDeLoja: MontarMovel = (c, cena) => comObra(c, cena, PEGADA_DA_PRATELEIRA, (o, a, b) => {
  porEstante(o, a, b)
  for (const [i, degrau] of DEGRAUS.entries()) porMercadoria(o, a, degrau, 3 + i)
})
