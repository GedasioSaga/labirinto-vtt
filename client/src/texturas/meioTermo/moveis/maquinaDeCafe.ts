/**
 * MÁQUINA DE CAFÉ vista de cima (lote M2 da Cidade viva, 28/12/2026): a de duas bocas do balcão, com as xícaras em cima, os dois
 * porta-filtros de cabo preto saindo para a frente (ao sul) e a bandeja de pingar com as xícaras cheias. Fica em cima de balcão e
 * mesa. Como lê de longe: a caixa de aço com as bolinhas das xícaras e os dois cabos pretos.
 *
 * Material: nenhum. A de filtro e a automática moram em `versoes/maquinaDeCafeVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { GRAFITE } from './apoioDaDelegacia'
import { VERMELHO_LED } from './apoioDosAparelhos'
import { ACO, ARAME, BRANCO_GELO, comObra, entre, naRepeticao, PRETO_DE_PLASTICO, tinta, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { caixa, capsula, elipse, type Ponto } from './formas'

const PEGADA: Ponto = [0.35 * G, 0.275 * G]
export const CAFE: Rgb = [0x74, 0x50, 0x3c]
const ALTO = 24

/** Uma xícara em pé, vazia ou com café. */
export function porXicara(o: Obra, x: number, y: number, z: number, n: number, dentro: Rgb = [0xb8, 0xb6, 0xb0], r = 2.6): void {
  o.bloco(elipse(x, y, r, r), z, z + 3.4, BRANCO_GELO, n, { camada: 3, bisel: 0.7 })
  o.chapa(elipse(x, y, r - 0.9, r - 0.9), z + 3.6, dentro, n + 1, { camada: 4, contorno: 0.2 })
}

export const comAparelho = (desenhar: (o: Obra, a: number, b: number) => void): MontarMovel => (c, cena) => comObra(c, cena, PEGADA, desenhar)

export const montarMaquinaDeCafe = comAparelho((o, a, b) => {
  const corpo = caixa(-a + 1, -b + 1, a - 1, 4, 2.4)
  o.sombra(corpo, ALTO, 0.2)
  // A bandeja de pingar, com a grelha.
  o.bloco(caixa(-a + 1.6, 2, a - 1.6, b - 1, 1.4), 0, 4, GRAFITE, 1, { pincel: (x, _y, s, _z, topo) => { if (topo && naRepeticao(x, 2.6) < 1.3) tinta(s, ACO) } })
  o.bloco(corpo, 0, ALTO, ACO, 2, {
    bisel: 1.6,
    pincel: (x, _y, s, z, topo) => {
      if (topo) return
      if (z < ALTO * 0.55) s[3] -= 0.22
      else if (Math.abs(x) < 1.6 && entre(z, 17, 20)) { tinta(s, VERMELHO_LED); s[4] = 0.5 }
    },
  })
  // O corrimão das xícaras e as duas fileiras delas, de boca para cima.
  o.chapa(caixa(-a + 3, -b + 3, a - 3, 2, 1.4), ALTO + 0.3, [0x8c, 0x92, 0x94], 3, { contorno: 0.18 })
  for (let i = 0; i < 10; i += 1) porXicara(o, -12.8 + (i % 5) * 6.4, i < 5 ? -8.6 : -2, ALTO + 0.4, 4 + i * 2)
  // Os porta-filtros de cabo preto e as xícaras debaixo das bocas.
  for (const [i, x] of [-9, 9].entries()) {
    o.bloco(elipse(x, 6.4, 3.4, 3.4), 11, 15, ARAME, 30 + i, { camada: 3 })
    o.bloco(capsula(x, 8.6, x, 13.2, 1.5), 12, 15, PRETO_DE_PLASTICO, 32 + i, { camada: 3, bisel: 1 })
    porXicara(o, x + 5.6, 8.4, 4, 34 + i * 2, CAFE, 2.9)
  }
  for (const x of [-1.6, 1.6]) o.bloco(elipse(x, 5, 1.1, 1.1), 14, 17, PRETO_DE_PLASTICO, 40, { camada: 3 })
})
