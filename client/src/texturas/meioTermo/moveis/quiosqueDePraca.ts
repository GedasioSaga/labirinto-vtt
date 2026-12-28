/**
 * QUIOSQUE DE PRAÇA visto de cima (lote M3 da Cidade viva, 28/12/2026): o balcão quadrado de quatro lados debaixo do toldo listrado
 * de quatro águas, com a saia recortada na beira. No alto, um cachorro-quente gigante diz o que ele vende. O balcão aparece na
 * frente (ao sul), com os molhos e os guardanapos.
 *
 * Como lê de longe: um guarda-sol quadrado de listras com um lanche em cima. Barra a passagem de fábrica. Material: `pintura`, as
 * listras. O de flores e o fechado moram em `versoes/quiosqueDePracaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ACO, BRANCO_GELO, comObra, entre, naRepeticao, tinta, type Obra, type Pincel } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { cadeia, caixa, capsula, elipse, menos, type Ponto } from './formas'
import type { MaterialDaPeca } from './motor'

export const PEGADA_DO_QUIOSQUE: Ponto = [1.2 * G, 1.2 * G]
const CREME: Rgb = [0xe4, 0xda, 0xc4]
/** A beira do toldo e o bico dele. */
const BEIRA = 62
export const BICO = 82

/** O balcão de quatro lados, com a prateleira que passa do toldo na frente. */
export function porBalcaoDeQuatroLados(o: Obra, pintura: MaterialDaPeca, meia: number, b: number): void {
  o.sombra(caixa(-meia, -meia, meia, meia, 3), 34)
  o.bloco(caixa(-meia, -meia, meia, meia, 3), 0, 34, pintura, 1, { pincel: (x, _y, s, z, topo) => { if (!topo && z < 4) s[3] -= 0.24; else if (!topo && naRepeticao(x, 11) < 1) s[3] -= 0.14 } })
  o.bloco(caixa(-meia - 3, meia - 3, meia + 3, b - 1, 1.6), 31, 34, BRANCO_GELO, 2, { camada: 1, bisel: 1 })
  for (const x of [-meia + 2, meia - 2]) o.bloco(elipse(x, meia - 6, 1.6, 1.6), 34, BEIRA, ACO, 3)
}

/** As quatro águas de um telhado: molduras finas que sobem apertando, para a 3/4 não mostrar degrau. Só a do alto é cheia. */
export function porAguas(o: Obra, cor: Rgb | MaterialDaPeca, meia: number, cy: number, z0: number, z1: number, pincel: Pincel): void {
  const degraus = Math.round(meia / 1.3)
  for (let i = 0; i <= degraus; i += 1) {
    const r = meia - ((meia - 5) * i) / degraus
    const cheia = caixa(-r, cy - r, r, cy + r, i === 0 ? 2 : 0.6)
    o.chapa(i === degraus ? cheia : menos(cheia, caixa(-r + 4, cy - r + 4, r - 4, cy + r - 4)), z0 + ((z1 - z0) * i) / degraus, cor, 5, { camada: 4, contorno: i === 0 ? 0.34 : 0, bisel: i === 0 ? 1 : 0, pincel })
  }
}

/** O toldo de quatro águas, de meia largura `meia` e meio em (0, `cy`); `lista` = a cor das listras claras. */
export function porToldo(o: Obra, pintura: MaterialDaPeca, meia: number, cy: number, claro: Rgb | null): void {
  o.sombra(caixa(-meia, cy - meia, meia, cy + meia, 2), BEIRA, 0.24, true)
  const passo = meia / 4.5
  const listra = (x: number, y: number, s: Float32Array): void => {
    const [dx, dy] = [Math.abs(x), Math.abs(y - cy)]
    const v = dy > dx ? x : y - cy
    if (claro !== null && naRepeticao(v + passo / 2, passo * 2) > passo) tinta(s, claro)
    else if (claro === null && naRepeticao(v + passo / 2, passo) < 1.2) s[3] -= 0.14
    // Cada água pega a luz do seu jeito, e a quina entre duas é um vinco.
    s[3] += dy > dx ? (y < cy ? 0.09 : -0.08) : x < 0 ? 0.04 : -0.13
    if (Math.abs(dx - dy) < 0.8) s[3] -= 0.12
  }
  // A saia recortada da beira, em bicos redondos.
  for (let z = BEIRA - 8; z < BEIRA; z += 1.4) {
    const cheia = caixa(-meia, cy - meia, meia, cy + meia, 2)
    o.chapa({ b: cheia.b, d: (x, y) => { const beira = cheia.d(x, y); const v = Math.abs(y - cy) > Math.abs(x) ? x : y - cy; const falta = z - (BEIRA - 8) < 4 ? 4 - (z - BEIRA + 8) : 0; return Math.max(beira, (Math.abs(naRepeticao(v + passo / 2, passo) - passo / 2) - passo / 2 + falta * 0.5), -(beira + 3)) } }, z, pintura, 4, { camada: 3, contorno: 0.04, bisel: 0, pincel: listra })
  }
  porAguas(o, pintura, meia, cy, BEIRA, BICO, listra)
}

/** O cachorro-quente do alto: o pão aberto, a salsicha e a mostarda em zigue-zague. */
function porCachorroQuente(o: Obra, z: number): void {
  o.sombra(capsula(-17, 0, 17, 0, 9), 8, 0.2, true)
  for (const y of [-5, 5]) o.bloco(capsula(-15, y, 15, y, 5.6), z, z + 10, [0xcc, 0x9e, 0x62], 20, { camada: 5, bisel: 4, pincel: (x, py, s, _z, topo) => { if (topo && Math.abs(py) > 6 && Math.abs(x) < 14) s[3] += 0.08 } })
  o.bloco(capsula(-20, 0, 20, 0, 4.2), z + 5, z + 13, [0xac, 0x5e, 0x4a], 21, { camada: 6, bisel: 3 })
  o.chapa(cadeia(Array.from({ length: 13 }, (_, i): Ponto => [-17 + i * 2.85, i % 2 === 0 ? -2.2 : 2.2]), 1), z + 13.4, [0xdc, 0xb8, 0x60], 22, { camada: 7 })
}

export const montarQuiosqueDePraca: MontarMovel = (c, cena) => comObra(c, cena, PEGADA_DO_QUIOSQUE, (o, a, b) => {
  porBalcaoDeQuatroLados(o, c.m.pintura, 44, b)
  // Os molhos, os guardanapos e o copo de canudos na prateleira da frente.
  for (const [i, [x, cor]] of ([[-30, [0xb4, 0x58, 0x4a]], [-23, [0xd2, 0xae, 0x5a]]] as const).entries()) o.bloco(elipse(x, b - 5.4, 2.9, 2.9), 34, 44, cor, 10 + i, { camada: 2 })
  o.bloco(caixa(18, b - 9, 30, b - 2.4, 1), 34, 41, ACO, 12, { camada: 2, pincel: (x, y, s, _z, topo) => { if (topo && entre(x, 19.6, 28.4) && entre(y, b - 7.6, b - 3.8)) tinta(s, BRANCO_GELO) } })
  porToldo(o, c.m.pintura, a - 3, -4.4, CREME)
  porCachorroQuente(o.em(0, -4.4, -0.32), BICO - 6)
})
