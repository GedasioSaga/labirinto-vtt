/**
 * BANHEIRO QUÍMICO visto de cima (lote M10 da Cidade viva, 28/12/2026): a cabine de plástico verde-azulado de teto claro abaulado, com
 * o respiro no canto e a porta de molduras na frente. Como lê de longe: um quadrado de cor com a tampa clara no meio.
 *
 * Material: nenhum. O aberto, a fileira de três e o tombado moram em `versoes/banheiroQuimicoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { BRANCO_GELO, entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { GRAFITE } from './apoioDaDelegacia'
import { porSinalNaFrente } from './apoioDoLaboratorioEDaObra'
import { caixa, elipse } from './formas'
import { ruido } from './motor'

export const PLASTICO: Rgb = [0x66, 0x9c, 0x9c]
export const ALTO_DO_BANHEIRO = 88
const TETO: Rgb = [0xd2, 0xd8, 0xd2]
export const MEIA_CABINE = 33
const DEGRAUS_DO_TETO = 14

/** A figura de quem usa, com o meio na cintura: a cabeça, os ombros, o tronco e as duas pernas. */
export function naFigura(x: number, z: number): boolean {
  const lado = Math.abs(x)
  return Math.hypot(x, z - 6.4) < 2 || (lado < 3.4 && entre(z, -0.4, 3.6)) || (entre(lado, 0.4, 1.9) && entre(z, -8, 0))
}

/** O que se vê com a porta aberta, em `x` e `z`: o chão de grade, o banco cinza com a tampa redonda, o papel e a parede. */
function porDentro(x: number, z: number): Rgb {
  if (Math.hypot(x - 14, z - 47) < 3.6) return Math.hypot(x - 14, z - 47) < 1.2 ? [0x8c, 0x7c, 0x68] : [0xe4, 0xe0, 0xd4]
  const naTampa = Math.hypot(x * 0.4, z - 31)
  if (naTampa < 4.6) return naTampa < 3.4 ? [0x5c, 0x60, 0x62] : [0x74, 0x78, 0x7a]
  if (z < 11) return naRepeticao(x, 3.4) < 1 || naRepeticao(z, 3) < 0.9 ? [0x5c, 0x62, 0x64] : [0x74, 0x7a, 0x7c]
  if (z < 36) return z > 27 ? [0xb4, 0xb8, 0xb6] : [0x98, 0x9e, 0x9e]
  return Math.abs(x) > 19 || z > 70 ? [0x66, 0x7e, 0x7e] : [0x84, 0x9c, 0x9a]
}

/** A cabine com o meio em `o`; `aberta` = o vão sem a porta. */
export function porCabine(o: Obra, cor: Rgb = PLASTICO, aberta = false): void {
  const m = MEIA_CABINE
  const corpo = caixa(-m + 1, -m + 1, m - 1, m - 1.6, 3)
  o.sombra(corpo, ALTO_DO_BANHEIRO * 0.72)
  o.bloco(caixa(-m, -m, m, m - 0.4, 2), 0, 5, GRAFITE, 1, { contorno: 0.42 })
  o.bloco(corpo, 5, ALTO_DO_BANHEIRO - 8, cor, 3, {
    bisel: 1.4, contorno: 0.42,
    pincel: (x, _y, s, z, topo) => {
      if (topo) return
      const [px, naPorta] = [Math.abs(x), Math.abs(x) < 22 && z < 74]
      if (px > 25) { s[3] += naRepeticao(px, 3) < 1.2 ? -0.1 : 0.03; return }
      if (Math.abs(px - 22.6) < 0.8 || (Math.abs(z - 74.6) < 0.8 && px < 23)) { s[3] -= 0.34; return }
      if (!naPorta) return
      if (aberta) return
      // As molduras da porta, o respiro e a trava.
      const noQuadro = Math.max(px - 16.4, Math.abs(z - 24) - 13)
      if (Math.abs(noQuadro) < 1) s[3] -= 0.18
      else if (noQuadro < 0) s[3] += 0.07
      if (px < 12 && entre(z, 64, 71) && naRepeticao(z, 2.4) < 1.1) s[3] -= 0.3
      if (entre(x, 13, 18.4) && entre(z, 45, 49)) tinta(s, [0xe2, 0xde, 0xd2])
      if (entre(x, 14, 17.4) && entre(z, 46, 48)) tinta(s, [0x74, 0xa8, 0x7e])
    },
  })
  if (aberta) porSinalNaFrente(o, 0, m - 1.6, 22, [5, 74], porDentro, 8)
  else porSinalNaFrente(o, 0, m - 1.6, 6, [45, 63], (dx, z) => (naFigura(dx, z - 54) ? [0xe6, 0xe4, 0xda] : null), 8)
  // O teto claro abaulado, com a beira de cor e o respiro.
  o.bloco(caixa(-m, -m, m, m - 0.4, 3.4), ALTO_DO_BANHEIRO - 8, ALTO_DO_BANHEIRO - 4, cor, 10, { camada: 2, bisel: 1.6, contorno: 0.44 })
  for (let i = 0; i < DEGRAUS_DO_TETO; i += 1) {
    const recuo = 3.4 + (i / DEGRAUS_DO_TETO) ** 1.8 * 24
    o.chapa(caixa(-m + recuo, -m + recuo, m - recuo, m - 0.4 - recuo, 8), ALTO_DO_BANHEIRO - 4 + i * 0.5, TETO, 12, {
      camada: 3, bisel: 0, contorno: i === 0 ? 0.36 : 0,
      pincel: (x, y, s) => { s[3] -= ((x + y) / m) * 0.09; if (i < DEGRAUS_DO_TETO - 2 && Math.abs(naRepeticao(x + 6, 12) - 6) > 5.2) s[3] -= 0.1; s[3] += ruido(x * 0.1, y * 0.1) * 0.05 },
    })
  }
  o.bloco(elipse(m - 9, -m + 9, 3.6, 3.6), ALTO_DO_BANHEIRO - 2, ALTO_DO_BANHEIRO + 7, BRANCO_GELO, 20, { camada: 4, contorno: 0.44 })
  o.chapa(elipse(m - 9, -m + 9, 2.1, 2.1), ALTO_DO_BANHEIRO + 7.4, [0x5e, 0x64, 0x66], 21, { camada: 4 })
}

export const montarBanheiroQuimico = naPegada(1.2, 1.2, (o) => porCabine(o))
