/**
 * CONE DE TRÂNSITO (lote L11 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema Cidade
 * moderna): a sinalização de obra e de bloqueio, sem marca. O laranja é contido (o da tinta de rua gasta, não o do
 * plástico novo de vitrine) e o branco refletivo fica abaixo de 245. As versões:
 *
 * - CONE (a 1ª, `montarConeDeTransito`): o cone de 75 cm na base quadrada de borracha preta, com as duas faixas
 *   refletivas e a boca aberta no alto. De cima: o quadrado preto, o disco laranja com os dois anéis brancos (o cone
 *   afina para cima, então cada faixa aparece como anel) e o furo escuro no meio: o desenho de sempre do cone no mapa;
 * - CAVALETE (`montarConeDeTransitoCavalete`): o cavalete de bloqueio, os dois "A" de aço pintado de branco com os
 *   pés de borracha e a trava, e as duas tábuas listradas de laranja e branco, em diagonal, presas nas pernas da frente;
 * - BARRIL (`montarConeDeTransitoBarril`): o tambor de canalização, o barril laranja de duas faixas brancas e três
 *   frisos, na saia de borracha preta, com a alça na tampa.
 *
 * As três saem da PILHA DE FATIAS (`pilhaDeFatias.ts`): na 3/4 o cone, o barril e o cavalete sobem de verdade (as
 * faixas, os frisos, as listras). Pegada de partida: 1 x 0,5 casa (a do cavalete; o cone e o barril ficam no meio
 * dela, no tamanho deles); o desenho escala por inteiro com o menor dos dois lados. Perfil da 3/4:
 * `{ modo: 'derivado', espessura: 0 }`. Sem material: as cores são as da sinalização, fixas.
 */
import type { Rgb } from '../../ruido'
import { caixa, elipse, type Forma } from './formas'
import { contato, ruido, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { alturas, naTela, novoFatiador, sombraDoCilindro, sombraNoAr, type Fatiador } from './pilhaDeFatias'
import { disco, lisa, luzDaNormal } from './apoioDasReferencias'

/** O laranja da sinalização, o branco refletivo, a borracha preta, o aço pintado do cavalete e o escuro da boca. */
const LARANJA: MaterialDaPeca = { classe: 'liso', rgb: [0xb8, 0x76, 0x52] }
const REFLETIVO: Rgb = [0xd2, 0xce, 0xc2]
const BORRACHA: MaterialDaPeca = { classe: 'liso', rgb: [0x46, 0x44, 0x42] }
const ACO_PINTADO: MaterialDaPeca = { classe: 'metal', rgb: [0xbc, 0xb8, 0xae] }
const FURO: Rgb = [0x2e, 0x2c, 0x2b]

/** A meia pegada de partida (px do protótipo): 1 x 0,5 casa. */
const MEIA_LARGURA = 28
const MEIA_FUNDURA = 14

/** O CONE (px antes da escala; a altura em casas): a base, o corpo que afina, as duas faixas e a boca. */
const CONE = { meiaBase: 9.5, alturaDaBase: 2.2, raioDeBaixo: 7.4, raioDeCima: 1.5, altura: 0.5, boca: 0.85 } as const
const FAIXAS_DO_CONE: readonly (readonly [number, number])[] = [[0.3, 0.41], [0.55, 0.71]]
/** O CAVALETE: onde ficam os dois "A", a altura (casas), a abertura das pernas no chão e as duas tábuas. */
const CAVALETE = { xDoA: 22, altura: 0.62, abertura: 8.2, topo: 1.4, meiaTabua: 26, listra: 5.2 } as const
const TABUAS: readonly (readonly [number, number])[] = [[9, 1.6], [20, 12.6]]
/** O BARRIL: o raio, a saia, a altura (casas), os frisos e as faixas (em fração do corpo). */
const BARRIL = { raio: 10, saia: 12.6, alturaDaSaia: 2.4, altura: 0.64, afina: 0.8 } as const
const FRISOS = [0.16, 0.5, 0.84] as const
const FAIXAS_DO_BARRIL: readonly (readonly [number, number])[] = [[0.26, 0.4], [0.6, 0.74]]

function escala(c: ContextoDoMovel): number {
  return Math.min(c.hw / MEIA_LARGURA, c.hh / MEIA_FUNDURA)
}

function pintar(s: Float32Array, rgb: Rgb): void {
  s[0] = rgb[0]
  s[1] = rgb[1]
  s[2] = rgb[2]
}

const naFaixa = (t: number, faixas: readonly (readonly [number, number])[]): boolean => faixas.some(([a, b]) => t >= a && t < b)

/** A luz de um corpo redondo de pé em (x, y): a normal de lado (com `nz` do quanto ele afina) e o brilho do plástico. */
function luzDoRedondo(x: number, y: number, nz: number, q: number): number {
  const d = Math.hypot(x, y) || 1
  const xt = naTela(x / d, y / d, q)[0]
  return luzDaNormal((x / d) * (1 - nz), (y / d) * (1 - nz), nz, q) * 1.35 + 0.09 * Math.exp(-(((xt + 0.42) / 0.2) ** 2))
}

/** A BASE quadrada de borracha (cone) ou a saia redonda (barril): três fatias, o alto com o bisel. */
function pe(f: Fatiador, forma: Forma, z1: number, k: number, semente: number): void {
  for (const z of alturas(z1 / 3, z1, z1 / 3)) {
    const topo = z >= z1 - 1e-6
    f.fatia(1, z, forma, BORRACHA, topo ? { tabua: 0, bisel: 0.9 * k, contorno: 0.26, tom: 1.04, semente } : lisa(0.85, undefined, semente + 1))
  }
}

/** CONE (a 1ª): a base preta, o corpo laranja que afina com as duas faixas e a boca aberta. */
export const montarConeDeTransito: MontarMovel = (c, cena) => {
  const k = escala(c)
  const f = novoFatiador(c.peca, cena, c.giro)
  const q = f.q
  const H = CONE.altura * c.g * k
  const zb = CONE.alturaDaBase * k
  const [r0, r1] = [CONE.raioDeBaixo * k, CONE.raioDeCima * k]
  const mb = CONE.meiaBase * k
  pe(f, caixa(-mb, -mb, mb, mb, 2.4 * k), zb, k, 7801)
  const inclinacao = (r0 - r1) / (H - zb)
  const nz = Math.min(0.5, inclinacao)
  for (const z of alturas(zb + 0.6 * k, H, 0.6 * k)) {
    const t = (z - zb) / (H - zb)
    const r = r0 - (z - zb) * inclinacao
    const branca = naFaixa(t, FAIXAS_DO_CONE)
    const topo = z >= H - 1e-6
    const corpo: Textura = (_u, _v, x, y, _p, s) => {
      if (branca) pintar(s, REFLETIVO)
      s[3] += luzDoRedondo(x, y, nz, q) + (branca ? -0.03 : 0) + ruido(x * 0.8, z * 0.3) * 0.025
      if (topo && Math.hypot(x, y) < CONE.boca * k) {
        pintar(s, FURO)
        s[3] -= 0.05
      }
    }
    f.fatia(1, z, disco(0, 0, r), LARANJA, topo ? { tabua: 0, bisel: 0.4 * k, contorno: 0.22, textura: corpo, semente: 7810 } : lisa(1, corpo, 7811))
  }
  f.fechar()
  cena.sombras.push(sombraDoCilindro(0, 0, r0 * 0.55, H, q, 0.22, 1.6), contato(caixa(-mb, -mb, mb, mb, 2.4 * k), 0.3))
}

/** CAVALETE: os dois "A" de aço branco, a trava, os pés de borracha e as duas tábuas listradas na frente. */
export const montarConeDeTransitoCavalete: MontarMovel = (c, cena) => {
  const k = escala(c)
  const f = novoFatiador(c.peca, cena, c.giro)
  const q = f.q
  const H = CAVALETE.altura * c.g * k
  const yDaPerna = (z: number): number => (CAVALETE.topo + (1 - z / H) * CAVALETE.abertura) * k
  const passo = 0.8 * k
  for (const sx of [-1, 1]) {
    const xa = sx * CAVALETE.xDoA * k
    // Os PÉS de borracha das quatro pernas.
    for (const sy of [-1, 1]) {
      const yp = sy * yDaPerna(0)
      f.fatia(1, 1 * k, caixa(xa - 1.6 * k, yp - 1.6 * k, xa + 1.6 * k, yp + 1.6 * k, 0.6 * k), BORRACHA, { tabua: 0, bisel: 0.5 * k, contorno: 0.26, semente: 7820 })
    }
    // As PERNAS: duas de cada "A", fechando no alto; a luz de cada face e o desgaste do aço pintado.
    for (const z of alturas(1 * k, H - 2 * k, passo)) {
      for (const sy of [-1, 1]) {
        const yp = sy * yDaPerna(z)
        const perna: Textura = (_u, _v, x, y, _p, s) => {
          const ny = Math.abs(y - yp) > 0.4 * k ? Math.sign(y - yp) : 0
          const nx = ny === 0 ? Math.sign(x - xa) : 0
          s[3] += luzDaNormal(nx, ny, 0.3, q) * 1.2 + ruido(x * 0.7, z * 0.5) * 0.03
        }
        f.fatia(1, z, caixa(xa - 0.8 * k, yp - 0.7 * k, xa + 0.8 * k, yp + 0.7 * k, 0.3 * k), ACO_PINTADO, lisa(1, perna, 7821))
      }
    }
    // A TRAVA de baixo, de perna a perna, e a DOBRADIÇA no alto.
    const zt = H * 0.3
    for (const z of alturas(zt - 0.6 * k, zt + 0.6 * k, 0.6 * k)) f.fatia(1, z, caixa(xa - 0.5 * k, -yDaPerna(zt), xa + 0.5 * k, yDaPerna(zt), 0.3 * k), ACO_PINTADO, z >= zt + 0.6 * k - 1e-6 ? { tabua: 0, bisel: 0.3 * k, contorno: 0.22, tom: 0.95, semente: 7822 } : lisa(0.92, undefined, 7823))
    for (const z of alturas(H - 2 * k, H, 0.7 * k)) f.fatia(1, z, caixa(xa - 1.1 * k, -2 * k, xa + 1.1 * k, 2 * k, 0.6 * k), ACO_PINTADO, z >= H - 1e-6 ? { tabua: 0, bisel: 0.6 * k, contorno: 0.26, metal: 0.3, semente: 7824 } : lisa(0.96, undefined, 7825))
  }
  // As TÁBUAS listradas, presas nas pernas da frente (inclinadas com elas): as listras em diagonal na face.
  const mt = CAVALETE.meiaTabua * k
  TABUAS.forEach(([de, ate], i) => {
    const [za, zb] = [H - de * k, H - ate * k]
    for (const z of alturas(za, zb, 0.6 * k)) {
      const y0 = yDaPerna(z) + 0.7 * k
      const y1 = y0 + 1 * k
      const topo = z >= zb - 1e-6
      const tabua: Textura = (_u, _v, x, y, _p, s) => {
        const listra = Math.floor((x + (z - za) + 40 * k) / (CAVALETE.listra * k)) % 2 === 0
        if (!listra) pintar(s, REFLETIVO)
        const ny = y > y1 - 0.35 * k ? 1 : y < y0 + 0.35 * k ? -1 : 0
        s[3] += luzDaNormal(0, ny, ny === 0 ? 1 : 0, q) * 1.2 + (listra ? 0 : -0.03) + ruido(x * 0.5, z * 0.5 + i) * 0.03
      }
      f.fatia(2, z, caixa(-mt, y0, mt, y1, 0.4 * k), LARANJA, topo ? { tabua: 0, bisel: 0.3 * k, contorno: 0.2, textura: tabua, semente: 7830 + i } : lisa(1, tabua, 7832 + i))
    }
  })
  f.fechar()
  // As sombras: as duas tábuas no ar, os dois "A" e o contato dos pés.
  for (const [de, ate] of TABUAS) {
    const zm = H - ((de + ate) / 2) * k
    const yt = yDaPerna(zm)
    cena.sombras.push(sombraNoAr(caixa(-mt, yt, mt, yt + 1.7 * k, 0.4 * k), zm, q, 0.2, 1.4))
  }
  for (const sx of [-1, 1]) {
    const xa = sx * CAVALETE.xDoA * k
    cena.sombras.push(sombraDoCilindro(xa, 0, 1.4 * k, H, q, 0.16, 1.2), contato(caixa(xa - 2 * k, -yDaPerna(0) - 1.6 * k, xa + 2 * k, yDaPerna(0) + 1.6 * k, 1 * k), 0.26))
  }
}

/** BARRIL: a saia preta, o tambor laranja com as faixas e os frisos, a tampa com o rebaixo e a alça. */
export const montarConeDeTransitoBarril: MontarMovel = (c, cena) => {
  const k = escala(c)
  const f = novoFatiador(c.peca, cena, c.giro)
  const q = f.q
  const H = BARRIL.altura * c.g * k
  const zs = BARRIL.alturaDaSaia * k
  const R = BARRIL.raio * k
  const rs = BARRIL.saia * k
  pe(f, elipse(0, 0, rs, rs), zs, k, 7840)
  for (const z of alturas(zs + 0.6 * k, H, 0.6 * k)) {
    const t = (z - zs) / (H - zs)
    const friso = FRISOS.reduce((m, fz) => Math.max(m, Math.exp(-((((t - fz) * (H - zs)) / (0.7 * k)) ** 2))), 0)
    const r = R - t * BARRIL.afina * k + friso * 0.4 * k
    const lado = FRISOS.reduce((m, fz) => (Math.abs(t - fz) < Math.abs(m) ? t - fz : m), 1)
    const branca = naFaixa(t, FAIXAS_DO_BARRIL)
    const topo = z >= H - 1e-6
    const corpo: Textura = (_u, _v, x, y, _p, s) => {
      if (branca) pintar(s, REFLETIVO)
      let luz = luzDoRedondo(x, y, 0.05, q) + (branca ? -0.03 : 0) + ruido(x * 0.6, z * 0.25) * 0.025
      // O friso: o alto dele pega a luz, o baixo fica na sombra.
      if (friso > 0.2) luz += lado > 0 ? 0.06 * friso : -0.08 * friso
      if (topo) {
        const d = Math.hypot(x, y) / R
        luz = 0.04 + (d > 0.62 && d < 0.72 ? -0.12 : 0) + ruido(x * 0.6, y * 0.6) * 0.03
      }
      s[3] += luz
    }
    f.fatia(1, z, disco(0, 0, topo ? r - 0.5 * k : r), LARANJA, topo ? { tabua: 0, bisel: 1.6 * k, contorno: 0.24, textura: corpo, semente: 7850 } : lisa(1, corpo, 7851))
  }
  // A ALÇA na tampa, com o vão para a mão.
  const alca: Textura = (_u, _v, x, y, _p, s) => {
    if (Math.abs(x) < 2 * k && Math.abs(y) < 0.35 * k) s[3] -= 0.2
  }
  for (const z of alturas(H + 0.6 * k, H + 1.8 * k, 0.6 * k)) f.fatia(2, z, caixa(-3.4 * k, -0.9 * k, 3.4 * k, 0.9 * k, 0.8 * k), LARANJA, z >= H + 1.8 * k - 1e-6 ? { tabua: 0, bisel: 0.5 * k, contorno: 0.24, tom: 1.02, textura: alca, semente: 7860 } : lisa(0.9, undefined, 7861))
  f.fechar()
  cena.sombras.push(sombraDoCilindro(0, 0, R, H, q, 0.24, 1.6), contato(elipse(0, 0, rs, rs), 0.32))
}

