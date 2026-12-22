/**
 * VASO DE BARRO (22/12/2026, item 16 do goal, família "Fardos, sacos e vasos"): o vaso avulso de adega, templo, feira e
 * pátio, visto de cima. As ânforas da casa vêm num conjunto fixo de quatro; este é um só, para espalhar.
 *
 * A 25% de zoom ele lê como um alvo de barro: a bola do bojo, a gola clara e o furo escuro no meio. Quem diz que é um
 * vaso, e não um botão, é a ordem das alturas: a boca faz sombra no ombro, o ombro cai para o chão e a luz entra pela
 * boca e bate na parede de dentro do lado oposto. Os gomos vão até a silhueta, que sai um pouco recortada.
 *
 * Aqui ficam o vaso EM PÉ (o desenho de partida) e as partes que as outras versões reusam; elas estão em
 * `versoes/vasosDeBarroVersoes.ts`. Material: `vaso`.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import { elipse, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { levada, porNoLugar, sombraNoChao, type Lugar, type Por } from './apoioDosCaixotes'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa, noLugar, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { semEstourar } from './apoioDosFardosSacosEVasos'

/** A altura do vaso em pé, em casas. */
export const ALTURA_DO_VASO = 0.4
/** O escuro levantado do barro: o fundo da boca é barro na sombra, e não madeira. */
export const ESCURO_DO_BARRO: Rgb = [0x56, 0x3c, 0x32]
/** O engobe: a tinta de barro claro com que se pinta a faixa. */
export const ENGOBE: Rgb = [0xd8, 0xc4, 0x9e]

/** O barro de torno: os anéis dos dedos, a mancha do forno e o grão. `(px, py)` parte do meio do vaso. */
export function barroDeTorno(sem: number): Risco {
  return (px, py, s, escala) => {
    const longe = Math.sqrt(px * px + py * py)
    s[3] += ruido(px * 0.1 + sem, py * 0.1) * 0.13 + Math.sin(longe * 2.7 + ruido(px * 0.2, py * 0.2 + sem) * 2) * 0.018 + (hash(Math.floor(px * escala + 400), Math.floor(py * escala + 400), sem) - 0.5) * 0.035
  }
}

/** O brilho do esmalte: a mancha de luz onde o bojo olha para o meio do caminho entre a luz e o olho. */
function brilhoDoEsmalte([lx, ly]: Ponto, gx: number, gy: number, forca: number, s: Float32Array): void {
  const nh = (0.9 - gx * lx * 0.555 - gy * ly * 0.555) / Math.sqrt(gx * gx + gy * gy + 1)
  if (nh > 0.9) tingir(s, [0xa4, 0xba, 0xd2], forca * ((nh - 0.9) / 0.1) ** 2)
}

/** O barro sem o grão do granito: a ficha dele é a das pedras, e o pontilhado delas virava espinha na bola do bojo. */
export const cozido = (m: MaterialDaPeca): MaterialDaPeca => liso(m.rgb)

export interface VasoEmPe extends Lugar {
  /** O raio do bojo, o da gola por fora e o da boca por dentro (px do protótipo). */
  readonly r: number
  readonly gola: number
  readonly boca: number
  readonly topo: number
  readonly mat: MaterialDaPeca
  readonly tom?: number
  readonly sem: number
  /** Quantos gomos o bojo tem; 0 = liso. */
  readonly gomos?: number
  /** O que vai pintado no bojo, no referencial do vaso. */
  readonly pintura?: Risco
  /** 0 = barro cru; 1 = esmaltado. */
  readonly esmalte?: number
  /** Onde os gomos começam, em fração do raio: dali para dentro o ombro é liso. */
  readonly ombro?: number
  /** O tom da gola (a boca gasta é mais clara que o bojo). */
  readonly tomDaGola?: number
}

/** O quanto cada gomo salta (px) e o quanto a silhueta entra entre dois deles, em fração do raio. */
const SALTO_DO_GOMO = 1.35
const RECORTE = 0.04

/** O contorno redondo com `n` gomos. */
function contornoDeGomos(r: number, n: number): Forma {
  if (n === 0) return elipse(0, 0, r, r)
  return {
    b: [-r, -r, r, r],
    d(x, y) {
      const w = (Math.atan2(y, x) / 6.2832) * n
      const f = 2 * (w - Math.round(w))
      return Math.sqrt(x * x + y * y) - r * (1 - RECORTE * f * f)
    },
  }
}

/** Um vaso em pé: a sombra, o bojo, a gola e a boca. */
export function vasoEmPe(c: ContextoDoMovel, cena: Cena, q: VasoEmPe): void {
  const { r, gola, boca, sem } = q
  const mat = cozido(q.mat)
  const n = q.gomos ?? 0
  const tom = q.tom ?? 1
  const luz = luzNaCoisa(c.giro, q.ang)
  const por = porNoLugar(c, cena, q)
  const contorno = contornoDeGomos(r, n)
  sombraNoChao(cena, levada(contorno, q), q.topo, true)
  const barro = barroDeTorno(sem)
  por(contorno, mat, { tabua: 0, bisel: 0, contorno: 0.18, tom, semente: sem, textura: noLugar(q, (px, py, s, escala) => {
    barro(px, py, s, escala)
    q.pintura?.(px, py, s, escala)
    luzDoBojo(px, py, s, { r, gola, n, ombro: q.ombro, luz, esmalte: q.esmalte ?? 0 })
  }) })
  golaEBoca(por, q, { gola, boca, mat: q.esmalte === undefined ? liso(misturar(mat.rgb, ENGOBE, 0.24)) : mat, tom: tom * (q.tomDaGola ?? 1.12), sem: sem + 1, luz, esmalte: q.esmalte ?? 0 })
}

export interface LuzDoBojo {
  readonly r: number
  readonly gola: number
  readonly n: number
  readonly ombro?: number
  readonly luz: Ponto
  readonly esmalte: number
}

/** Até onde o lado da sombra escurece: o barro aguenta mais que o esmalte, que tem de continuar azul. */
const PISO_DO_BARRO = -0.5
const PISO_DO_ESMALTE = -0.2
const TETO_DO_BOJO = 0.2

/** A luz do bojo: a bola, os gomos, o vão escuro debaixo da gola e o brilho do esmalte. */
export function luzDoBojo(px: number, py: number, s: Float32Array, { r, gola, n, ombro = 0, luz, esmalte }: LuzDoBojo): void {
  const longe = Math.sqrt(px * px + py * py) || 1e-6
  const [ux, uy] = [px / longe, py / longe]
  const desce = inclinacaoDoRolo(longe / r) * 0.78
  let [gx, gy] = [desce * ux, desce * uy]
  if (n > 0) {
    const w = (Math.atan2(py, px) / 6.2832) * n
    const f = w - Math.round(w)
    const pe = Math.max(gola * 0.8, r * ombro)
    const cheio = Math.min(1, Math.max(0, (longe - pe) / (r * 0.2)))
    const inc = (-8 * f * SALTO_DO_GOMO * cheio * n) / (6.2832 * longe)
    gx += -uy * inc
    gy += ux * inc
    s[3] -= 0.16 * cheio * Math.max(0, Math.abs(f) - 0.36) / 0.14
  }
  s[3] += Math.min(TETO_DO_BOJO, Math.max(esmalte > 0 ? PISO_DO_ESMALTE : PISO_DO_BARRO, claridade(luz, gx, gy) * 0.9))
  const vao = (longe - gola) / 2
  s[3] -= 0.2 * Math.exp(-vao * vao)
  semEstourar(s)
  if (esmalte <= 0) return
  s[3] = Math.min(0.06, Math.max(PISO_DO_ESMALTE, s[3]))
  brilhoDoEsmalte(luz, gx, gy, esmalte, s)
}

/** O fundo da boca esmaltada: escuro que ainda é azul (abaixo do piso de luz, o motor o levaria para o barro). */
const FUNDO_DO_ESMALTE: Rgb = [0x34, 0x46, 0x62]

/** A gola redonda com o lábio e a boca escura, com a luz na parede de dentro. */
function golaEBoca(por: Por, lugar: Lugar, q: { readonly gola: number; readonly boca: number; readonly mat: MaterialDaPeca; readonly tom: number; readonly sem: number; readonly luz: Ponto; readonly esmalte?: number }): void {
  const { gola, boca, mat, luz } = q
  const esmaltado = (q.esmalte ?? 0) > 0
  const [meio, m] = [(gola + boca) / 2, (gola - boca) / 2]
  por(elipse(0, 0, gola, gola), mat, { tabua: 0, bisel: 0, contorno: 0.16, tom: q.tom, semente: q.sem, projeta: { dist: 1.9, forca: esmaltado ? 0.2 : 0.42, suave: 1 }, textura: noLugar(lugar, (px, py, s) => {
    const longe = Math.sqrt(px * px + py * py) || 1e-6
    const inc = inclinacaoDoRolo((longe - meio) / m) * 0.7
    const [gx, gy] = [(inc * px) / longe, (inc * py) / longe]
    s[3] += Math.min(esmaltado ? 0.05 : 0.16, claridade(luz, gx, gy)) + ruido(px * 0.5 + q.sem, py * 0.5) * 0.08
    semEstourar(s)
    if (esmaltado) brilhoDoEsmalte(luz, gx, gy, q.esmalte ?? 0, s)
  }) })
  const k = Math.hypot(luz[0], luz[1])
  por(elipse(0, 0, boca, boca), esmaltado ? liso(FUNDO_DO_ESMALTE) : mat, { tabua: 0, bisel: 0, contorno: 0.1, tom: esmaltado ? 1 : q.tom * 0.92, semente: q.sem + 1, textura: noLugar(lugar, (px, py, s) => {
    const longe = Math.sqrt(px * px + py * py) || 1e-6
    // A luz entra por um lado e bate na parede do outro.
    const doOutroLado = -(px * luz[0] + py * luz[1]) / (longe * k)
    const parede = Math.max(0, Math.min(1, (longe / boca - 0.42) / 0.5))
    s[3] += 0.42 * parede * Math.max(0, doOutroLado) - (esmaltado ? 0 : 0.62)
  }) })
}

/** Riscos fundos do torno, em volta do vaso, nos raios `em` (px). */
function riscosDeTorno(em: readonly number[]): Risco {
  return (px, py, s, escala) => {
    const longe = Math.sqrt(px * px + py * py)
    for (const r of em) s[3] -= 0.3 * traco(longe - r, 0.42, escala) - 0.1 * traco(longe - r - 0.9, 0.4, escala)
  }
}

export const montarVasosDeBarro: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_BARRO
  const r = Math.min(c.hw, c.hh) * 0.86
  // Gomo que chega na gola faz abóbora: o ombro é liso, com dois riscos de torno, e os gomos são só do bojo.
  const ombro = 0.7
  vasoEmPe(c, cena, { x: 0, y: 0, ang: 0.12, r, gola: r * 0.46, boca: r * 0.29, topo: c.g * ALTURA_DO_VASO, mat: c.m.vaso, sem: 300, gomos: 14, ombro, pintura: riscosDeTorno([r * 0.6, r * 0.68]) })
}
