/** As versões do CARRINHO DE COMPRAS (28/12/2026): a 1ª, vazio, é o desenho de `../carrinhoDeCompras.ts`. */
import { PRETO_FOSCO } from '../apoioDaPericia'
import { ARAME, comObra, embalagem, entre, naRepeticao, tinta, BRANCO_GELO, type Obra } from '../apoioDaLoja'
import { BEIRA_DO_CESTO, FUNDO_DO_CESTO, PEGADA_DO_CARRINHO, porCarrinho } from '../carrinhoDeCompras'
import { G } from '../contexto'
import { cadeia, caixa, capsula, elipse, elipseGirada, menos, poligono, type Forma } from '../formas'
import type { VersoesDesenhadas } from '.'

/** Uma compra: a caixa com a tarja clara, a lata com a tampa ou a fruta. */
function porCompra(o: Obra, [x, y, p, q]: readonly [number, number, number, number], z: number, alto: number, n: number, camada = 2): void {
  const lata = n % 3 === 2
  o.bloco(lata ? elipse(x, y, p, p) : caixa(x - p, y - q, x + p, y + q, 0.9), z, z + alto, embalagem(n * 3 + 1), 40 + n, {
    camada,
    pincel: (px, py, s, _z, topo) => {
      if (!topo) return
      if (lata ? entre(Math.hypot(px - x, py - y), p * 0.5, p * 0.72) : Math.abs(py - y) < q * 0.26 && Math.abs(px - x) < p * 0.7) tinta(s, BRANCO_GELO)
    },
  })
}

const COMPRAS = [[-5, -7, 6, 4.6], [-6, 4, 5, 5.4], [6, -5.4, 4.6, 4.6], [6.6, 5.4, 5.4, 4], [16, -3.4, 4, 5], [17, 6, 4, 3], [-1, -1, 3.6, 3.6]] as const

export const versoesDoCarrinhoDeCompras = {
  cheio: (c, cena) => comObra(c, cena, PEGADA_DO_CARRINHO, (o) => {
    porCarrinho(o, c.m.pintura)
    for (const [i, compra] of COMPRAS.entries()) porCompra(o, compra, FUNDO_DO_CESTO + 9, 9 + ((i * 5) % 9), i)
    o.bloco(elipseGirada(12, 1.6, 2.6, 5.4, 0.5), FUNDO_DO_CESTO + 16, FUNDO_DO_CESTO + 27, [0x92, 0xa8, 0x6c], 60, { camada: 2 })
    // Na 3/4 a grade da frente passa por cima das compras: só ela se repete, uma camada depois.
    for (let z = FUNDO_DO_CESTO + 4; z <= BEIRA_DO_CESTO; z += 4) o.chapa(capsula(-18.4, 13.4, 25, 10.6, 0.7), z, ARAME, 61, { camada: 3, contorno: 0.16 })
  }),
  // De lado no chão: a parede do cesto vira uma grade deitada, as rodinhas ficam no ar e as compras rolaram.
  tombado: (c, cena) => comObra(c, cena, [0.55 * G, 0.45 * G], (raiz) => {
    const o = raiz.em(-1, -3, -0.12)
    const lado: Forma = poligono([[-20, -15], [25, -12], [19, 7], [-14, 7]])
    const dentro: Forma = poligono([[-18.6, -13.6], [23.2, -10.8], [17.8, 5.8], [-12.8, 5.8]])
    o.sombra(menos(lado, dentro), 18, 0.16)
    for (const z of [1, 14]) {
      o.chapa(dentro, z, [0x96, 0x9a, 0x9c], 1, { camada: 1, contorno: 0.1, pincel: (x, y, s) => { if (naRepeticao(x, 4.6) > 1 && naRepeticao(y, 5) > 1) s[5] = 0 } })
      o.bloco(menos(lado, dentro), z, z + 1.8, ARAME, 2 + z, { bisel: 0.7 })
    }
    o.bloco(cadeia([[-15, 7], [-17, 13], [20, 13], [17, 7]], 1.1), 6, 8, [0x8e, 0x92, 0x94], 5)
    for (const x of [-14, 17]) for (const z of [2, 13]) o.bloco(elipse(x, 16.4 - z * 0.06, 2.8, 2.8), z, z + 2.4, PRETO_FOSCO, 6)
    o.bloco(cadeia([[-19, -14.6], [-25.4, -17], [-24, -19.6]], 1.1), 12, 14, ARAME, 7)
    o.bloco(capsula(-25.6, -20, -23, -14, 2), 2, 16, c.m.pintura, 8, { bisel: 1.2 })
    for (const [i, compra] of ([[8, 18, 4.6, 3.4], [-6, 20, 3.2, 3.2], [24, 14, 3, 3], [-21, 14, 4, 5], [0, -4, 4.4, 4]] as const).entries()) porCompra(raiz, compra, i === 4 ? 3 : 0, 5, i + 2, i === 4 ? 1 : 2)
    raiz.chapa(elipseGirada(17, 20.6, 6.6, 2.6, -0.2), 0.2, [0xd8, 0xd4, 0xc8], 20, { camada: 1, alfa: 0.8, contorno: 0.08 })
  }),
  // Encaixados um no outro, como ficam na porta do mercado: de cima, uma barra depois da outra.
  fileira: (c, cena) => comObra(c, cena, [1.1 * G, 0.3 * G], (o) => {
    for (let i = 0; i < 5; i += 1) porCarrinho(o.em(-33 + i * 17.2, 0), c.m.pintura, i < 4, 1 + i * 10)
  }),
} as const satisfies VersoesDesenhadas
