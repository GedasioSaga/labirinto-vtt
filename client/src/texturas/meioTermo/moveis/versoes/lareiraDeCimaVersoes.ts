/**
 * As VERSÕES da lareira vista de cima (22/12/2026, família "Fogo e vela" do item 16 do goal): a 1ª, a acesa, é o desenho
 * de `../lareiraDeCima.ts`. As outras: a APAGADA, de braços grossos e boca funda, com a cinza varrida para a soleira e a
 * pá do lado; a que ATRAVESSA A PAREDE, com o bloco da chaminé atrás e a boca escura dela no alto; e a EM RUÍNA, com um
 * braço caído, as pedras espalhadas, a laje rachada e o musgo nas juntas.
 */
import { hash, type Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { cadeia, caixa, elipse, poligono, uniao, type Caixa, type Ponto } from '../formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from '../motor'
import { liso, noTamanho } from '../apoioDosLivrosEPapeis'
import { bolha } from '../fossoDeArena'
import { clarao } from '../apoioDoFogoEVela'
import {
  ALTURA_DO_BLOCO,
  aticador,
  bloco,
  bocaSuja,
  BRILHO_DO_FERRO,
  caesDeFerro,
  calorNasPedras,
  chaoDaBoca,
  cinzas,
  claraoDaBoca,
  ESCURO_DA_LAREIRA,
  FERRO_DA_LAREIRA,
  fuligemNasPedras,
  labareda,
  laje,
  lenhaNoFogo,
  medidaDaLareira,
  pedraRolada,
  PEGADA_DA_LAREIRA,
  porPedra,
  soleira,
  tora,
} from '../lareiraDeCima'
import type { VersoesDesenhadas } from '.'

const CABO: MaterialDaPeca = { classe: 'madeira', rgb: [0x8c, 0x68, 0x48] }
const CARVAO: Rgb = [0x4a, 0x42, 0x3d]

/** Os carvões soltos: pedaços de quina, escuros, com a cara de cima acinzentada. */
function carvoes(c: ContextoDoMovel, cena: Cena, lugares: readonly (readonly [number, number, number])[], sem: number): void {
  lugares.forEach(([x, y, r], i) => {
    cena.partes.push(c.peca(pedraRolada(x, y, r, r * 0.8, sem + i, hash(i, 1, sem) * 3), liso(CARVAO), { tabua: 0, bisel: r * 0.4, contorno: 0.18, tom: 0.92 + 0.3 * hash(i, 2, sem), semente: sem + i, projeta: { dist: 0.8, forca: 0.34, suave: 0.7 } }))
  })
}

// ---------- apagada ----------

/** A pá de cinza: a chapa de ferro de beira virada, com um resto de cinza dentro, e o cabo de madeira. */
function pa(c: ContextoDoMovel, cena: Cena, [ax, ay]: Ponto, ang: number, sem: number): void {
  const [dx, dy] = [Math.cos(ang), Math.sin(ang)]
  const em = (ao: number, de: number): Ponto => [ax + dx * ao - dy * de, ay + dy * ao + dx * de]
  const solto = { tabua: 0, contorno: 0.2, projeta: { dist: 1.3, forca: 0.4, suave: 0.8 } } as const
  cena.partes.push(c.peca(cadeia([em(12, 0), em(28, 0)], 1.2), CABO, { ...solto, eixo: ang, bisel: 1, semente: sem }))
  cena.partes.push(c.peca(elipse(...em(28.4, 0), 1.7, 1.7), CABO, { ...solto, bisel: 1.2, tom: 1.1, semente: sem + 1 }))
  cena.partes.push(c.peca(cadeia([em(8, 0), em(13, 0)], 1.1), FERRO_DA_LAREIRA, { ...solto, bisel: 0.8, metal: BRILHO_DO_FERRO, semente: sem + 2 }))
  // A chapa, mais larga na boca; a beira virada é a parte clara em volta do fundo.
  cena.partes.push(c.peca(poligono([em(-2.4, -5.2), em(7.4, -4), em(9, -1.6), em(9, 1.6), em(7.4, 4), em(-2.4, 5.2)]), FERRO_DA_LAREIRA, { ...solto, bisel: 0.9, metal: BRILHO_DO_FERRO, tom: 1.3, semente: sem + 3 }))
  cena.partes.push(c.peca(poligono([em(-2.6, -4), em(6.4, -3), em(7.4, 0), em(6.4, 3), em(-2.6, 4)]), FERRO_DA_LAREIRA, { tabua: 0, bisel: 0, contorno: 0, metal: 0, tom: 0.86, semente: sem + 4 }))
  cinzas(c, cena, ...em(1.6, 0.2), 3.8, 2.8, sem + 5)
}

function apagada(c: ContextoDoMovel, cena: Cena): void {
  const [W, H] = medidaDaLareira(c)
  const [hw, hh] = [W / 2, H / 2]
  const boca: Caixa = [-hw + 27, -hh + 11.4, hw - 27, hh - 15]
  const [bx0, by0, bx1, by1] = boca
  const cy = (by0 + by1) / 2
  soleira(c, cena, [-hw + 9, by1 - 1, hw - 9, hh - 0.6], [0.52], 9510)
  bocaSuja(c, cena, -2, by1, bx1 * 1.05, 11, 0.5, 9520)
  chaoDaBoca(c, cena, boca, false, 9530)
  // A cinza varrida para fora, por cima da beira da boca.
  cinzas(c, cena, -7, by1 + 1.6, 15, 6.4, 9524)
  caesDeFerro(c, cena, boca, 0.52, false, 9528)
  cinzas(c, cena, -1, cy + 2, bx1 * 0.8, 11, 9532)
  tora(c, cena, [bx0 * 0.66, cy + 6.4], [bx1 * 0.2, cy - 6.4], 3.3, false, 9540)
  tora(c, cena, [bx0 * 0.12, cy + 3.4], [bx1 * 0.78, cy - 2.6], 2.9, false, 9542)
  carvoes(c, cena, [[bx0 * 0.24, cy + 9, 2.1], [bx1 * 0.34, cy + 7.4, 2.4], [bx1 * 0.56, cy + 9.8, 1.7], [-11, by1 + 3.4, 1.6], [bx0 * 0.7, cy + 11, 1.6], [-3, by1 + 1, 1.2]], 9545)
  pa(c, cena, [14.6, by1 + 7.4], 0.08, 9550)
  bloco(c, cena, [
    { caixa: [-hw, -hh, hw, by0], deitado: true, sem: 9600 },
    { caixa: [-hw, by0, bx0, by1], deitado: false, sem: 9660 },
    { caixa: [bx1, by0, hw, by1], deitado: false, sem: 9720 },
  ], ALTURA_DO_BLOCO, 9590)
  fuligemNasPedras(c, cena, boca, 9, 0.62, 9780)
}

// ---------- a que atravessa a parede ----------

/** A chaminé: a grossura da beira dela em cima, embaixo e dos lados (px). */
const BEIRA_DA_CHAMINE = [7.4, 7.6, 12] as const

function comChamine(c: ContextoDoMovel, cena: Cena, acesa: boolean): void {
  const [W, H] = medidaDaLareira(c)
  const [hw, hh] = [W / 2, H / 2]
  const boca: Caixa = [-hw + 26, -hh + 25, hw - 26, hh - 14.4]
  const [bx0, by0, bx1, by1] = boca
  const cy = (by0 + by1) / 2
  if (acesa) claraoDaBoca(c, cena, 0, by1 + 6, bx1, 9800)
  soleira(c, cena, [-hw + 12, by1 - 1, hw - 12, hh - 0.6], [0.26, 0.5, 0.76], 9810)
  bocaSuja(c, cena, 0, by1, bx1 * 0.9, 8, acesa ? 0.3 : 0.44, 9820)
  aticador(c, cena, [bx0 - 5, by1 + 9.6], [bx0 + 25, by1 + 6.4], 9830)
  if (acesa) clarao(c, cena, [0, by1 - 2], bx1 * 1.25, 18, 0.7, 9825)
  chaoDaBoca(c, cena, boca, acesa, 9840)
  if (!acesa) {
    cinzas(c, cena, 0, cy + 1, bx1 * 0.66, 7, 9845)
    tora(c, cena, [bx0 * 0.62, cy + 3.4], [bx1 * 0.66, cy + 0.8], 2.8, false, 9850)
  }
  // Os ombros, mais baixos, e por cima deles o bloco da chaminé, que passa para o outro lado da parede.
  bloco(c, cena, [
    { caixa: [-hw + 1, by0 - 11, bx0, by1], deitado: false, sem: 9900, tom: 0.94 },
    { caixa: [bx1, by0 - 11, hw - 1, by1], deitado: false, sem: 9940, tom: 0.94 },
  ], ALTURA_DO_BLOCO * 0.8, 9890)
  const meia = bx1 + 1.6
  const [emCima, embaixo, doLado] = BEIRA_DA_CHAMINE
  const fumo: Caixa = [-meia + doLado, -hh + emCima, meia - doLado, by0 - embaixo]
  chaoDaBoca(c, cena, fumo, false, 9980)
  if (acesa) clarao(c, cena, [0, (fumo[1] + fumo[3]) / 2], (fumo[2] - fumo[0]) * 0.46, 5.4, 0.7, 9982, [0xce, 0x72, 0x42])
  bloco(c, cena, [
    { caixa: [-meia, -hh, meia, fumo[1]], deitado: true, sem: 10000, tom: 1 },
    { caixa: [-meia, fumo[3], meia, by0], deitado: true, sem: 10040, tom: 1 },
    { caixa: [-meia, fumo[1], fumo[0], fumo[3]], deitado: false, sem: 10080, tom: 1 },
    { caixa: [fumo[2], fumo[1], meia, fumo[3]], deitado: false, sem: 10120, tom: 1 },
  ], ALTURA_DO_BLOCO * 1.1, 9990)
  fuligemNasPedras(c, cena, fumo, 4, 0.5, 10160)
  fuligemNasPedras(c, cena, boca, 6, 0.44, 10170)
  if (!acesa) return
  calorNasPedras(c, cena, boca, 7, 10180)
  labareda(c, cena, boca, 0.74, 10190)
  lenhaNoFogo(c, cena, boca, 1, 9850)
}

// ---------- em ruína ----------

/** O musgo que pegou nas juntas: almofadinhas redondas, umas em cima das outras, de verde apagado. */
function musgo(c: ContextoDoMovel, cena: Cena, x: number, y: number, longe: number, ang: number, sem: number): void {
  const textura: Textura = (_u, _v, px, py, _p, s) => { s[3] += ruido(px * 1.1 + sem, py * 1.1) * 0.3 }
  for (let i = 0; i < 9; i += 1) {
    const ao = (hash(i, 1, sem) - 0.5) * 2 * longe
    const de = (hash(i, 2, sem) - 0.5) * 1.9
    const r = 0.75 + 0.75 * hash(i, 3, sem)
    const forma = bolha(x + Math.cos(ang) * ao - Math.sin(ang) * de, y + Math.sin(ang) * ao + Math.cos(ang) * de, r, r * 0.9, sem + i, 0.2, 0, 12)
    cena.partes.push(c.peca(forma, liso([0x86, 0x90, 0x62]), { tabua: 0, bisel: r * 0.5, contorno: 0.08, tom: 0.84 + 0.24 * hash(i, 4, sem), textura, semente: sem + i, projeta: { dist: 0.5, forca: 0.2, suave: 0.6 } }))
  }
}

/** As pedras do braço que caiu: onde pararam, o tamanho e a volta de cada uma. */
const CAIDAS: readonly (readonly [number, number, number, number, number])[] = [
  [38.6, 0.6, 6.2, 5, 0.3],
  [49.4, -1.6, 5.4, 4.6, -0.5],
  [44.4, 9.4, 5.2, 4.2, 0.9],
  [52, 12.6, 3.6, 3.4, 0.2],
  [32.6, 15.4, 5.6, 4.4, -0.3],
  [46.4, 21.4, 4.8, 3.8, 0.5],
  [24.6, 7.4, 3.8, 3.1, 0.8],
  [37.4, 23.6, 3.2, 2.6, 0.1],
  [23.4, 22.4, 2.6, 2.2, 1.1],
  [53, 23.6, 2.4, 2, 0.4],
  [12.4, 19.4, 2.1, 1.7, 0.7],
]

function ruina(c: ContextoDoMovel, cena: Cena): void {
  const boca: Caixa = [-32, -14.6, 38, 10.5]
  const [bx0, by0, , by1] = boca
  // A soleira rachada: a laje da esquerda no lugar, a do meio partida e a da direita saída do eixo.
  const base = caixa(-48, by1 - 1, 40, 26.4, 2)
  cena.sombras.push(contato(base, 0.28), { forma: base, z: 3, forca: 0.24 })
  laje(c, cena, [[-49, by1 - 1], [-22, by1 - 1], [-22.6, 27], [-49, 27]], 10310)
  laje(c, cena, [[-21, by1 - 1], [-1.6, by1 - 1], [-6.8, 17.6], [-3.4, 26.8], [-21.4, 26.8]], 10311)
  laje(c, cena, [[0, by1 - 0.4], [14.4, by1 + 0.4], [13.4, 27.4], [-1.4, 27.8], [-5, 18]], 10312)
  laje(c, cena, [[16.4, by1 + 1.6], [39.4, by1 - 1.2], [41, 23.4], [18, 26.4]], 10313)
  chaoDaBoca(c, cena, boca, false, 10330, 26)
  bocaSuja(c, cena, -8, by1, 28, 9, 0.46, 10320)
  cinzas(c, cena, -8, 1, 19, 9, 10335)
  tora(c, cena, [-25, 3.4], [3, -4.8], 3.1, false, 10340)
  carvoes(c, cena, [[-13, 7.4, 1.9], [4, 5, 2.2], [10.4, 1, 1.6], [-20, -5, 1.5]], 10345)
  // O fundo perdeu a ponta da direita, e do braço de lá sobrou o toco.
  bloco(c, cena, [
    { caixa: [-56, -28, 21, by0], deitado: true, sem: 10400 },
    { caixa: [-56, by0, bx0, 9], deitado: false, sem: 10440 },
  ], ALTURA_DO_BLOCO * 0.8, 10390, uniao(caixa(-55, -27.4, 20, by0 + 1, 1.6), caixa(-55, by0, bx0, 8, 1.6)))
  bloco(c, cena, [{ caixa: [21, -26.6, 53, by0 - 1], deitado: true, sem: 10480, tom: 0.9 }], ALTURA_DO_BLOCO * 0.3, 10475)
  fuligemNasPedras(c, cena, [bx0, by0, 60, by1], 8, 0.54, 10520, 20)
  // O entulho miúdo do braço que caiu e, por cima, as pedras inteiras.
  for (let i = 0; i < 22; i += 1) {
    const [x, y] = [22 + 32 * hash(i, 1, 10530), -10 + 34 * hash(i, 2, 10530)]
    const r = 0.8 + 0.9 * hash(i, 3, 10530)
    porPedra(c, cena, { cx: x, cy: y, a: r + 0.6, b: r * 0.8 + 0.6 }, 10700 + i, 0.9, hash(i, 4, 10530) * 3, 0.8)
  }
  CAIDAS.forEach(([x, y, a, b, volta], i) => {
    const sem = 10540 + i
    const forma = pedraRolada(x, y, a, b, sem, volta)
    cena.sombras.push(contato(forma, 0.34), { forma, z: b * 1.6 })
    porPedra(c, cena, { cx: x, cy: y, a, b }, sem, 0.98, volta, 2)
  })
  ;([[-47, -15, 5, 0.1], [-19, -21.4, 4.4, 0.2], [6, -15.4, 4.4, 0], [-34.4, 5.6, 3.4, 1.5], [36, -20.6, 4.6, 0.1], [40.4, 5.4, 3, 0.6], [-22, 19.6, 6, 1.55], [14.8, 18, 4.6, 1.5]] as const).forEach(([x, y, longe, ang], i) => musgo(c, cena, x, y, longe, ang, 10580 + i * 9))
}

export const versoesDaLareiraDeCima: VersoesDesenhadas = {
  apagada(c, cena) {
    cena.corDoPiso = ESCURO_DA_LAREIRA
    noTamanho(c, cena, PEGADA_DA_LAREIRA, (alvo) => apagada(c, alvo))
  },
  comChamine(c, cena) {
    cena.corDoPiso = ESCURO_DA_LAREIRA
    noTamanho(c, cena, PEGADA_DA_LAREIRA, (alvo) => comChamine(c, alvo, c.variante !== 1))
  },
  ruina(c, cena) {
    cena.corDoPiso = ESCURO_DA_LAREIRA
    noTamanho(c, cena, PEGADA_DA_LAREIRA, (alvo) => ruina(c, alvo))
  },
}
