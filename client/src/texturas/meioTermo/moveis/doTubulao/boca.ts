/**
 * A BOCA DO TUBULÃO (14/12/2026): a ponta aberta, cortada de viés. O corte reto, visto de cima, seria uma linha: é o viés
 * que deixa a alma negra à mostra nas duas vistas. O colar grosso da beira está sujo da borra roxa que ainda sai por ali:
 * ela passa por cima do lábio e abre em poça no chão, uma massa só.
 *
 * NA 3/4, com o cano deitado na tela, o chão aparece bem abaixo do lábio: a borra cai dele em dois fios, e a poça fica
 * onde a sombra do cano diz que o chão está.
 */
import { menos, type Caixa, type Forma, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import { contornoDaCorrente, noTrecho, secaoNaTela, type Olhar, type PecaNaVista, type Trecho } from '../tubosEmDuasVistas'
import { distanciaDosFios, pintarBorra, pintarCrosta, pocaDeBorra, porcaoDeBorra, type DesenhoDaPoca, type FioDeBorra } from './borra'
import type { Acrescimo, CanoPronto } from './cano'
import { assentar, clarear, degrau, enferrujar, pintarTom } from './chapa'
import { almaDoCano, texturaDaVolta, type Medidas } from './flange'

/**
 * Quantos px a boca recua a cada px de altura. De cima, a elipse dela tem quase metade da grossura do cano. Na 3/4 ela
 * recua o mesmo tanto a cada px para a frente (`Trecho.tortoAte`), e a elipse sai em pé, da mesma largura que tem de
 * cima: virada só para o céu, apareceria tombada.
 */
export const VIES_DA_BOCA = { deCima: 0.46, naFrente: 0.29 } as const
/** O colar da beira: a largura, quanto ele passa do cano e quanto da boca é parede (px do protótipo). */
const LARGURA_DO_COLAR = 11
const SOBRA_DO_COLAR = 3.6
const RAIO_DE_DENTRO = 55.5
/** O chão que sobra adiante da boca, para a poça. */
const CHAO_DA_BOCA = 37
/** Meia largura do rastro de borra, e a partir de que fundura ele começa a serpentear: no lábio ele é inteiro. */
const MEIO_RASTRO = 11.5
const RASTRO_FIRME = [10, 36] as const
/** A claridade que entra pela boca: pouca, o corte está de costas para a luz. */
const CLARIDADE_DA_BOCA = 9

/** Onde o eixo do cano acaba para a ponta de baixo da boca parar antes da borda da pegada. */
export function fimDoCanoDaBoca(comprimento: number, m: Medidas): number {
  return comprimento - CHAO_DA_BOCA * m.k - VIES_DA_BOCA.deCima * (m.raio + SOBRA_DO_COLAR * m.k)
}

/** O colar da beira, com os dois lados cortados como a ponta do cano. */
function colarDaBoca(t: Trecho, m: Medidas): Trecho {
  const l = LARGURA_DO_COLAR * m.k
  const de = t.comprimento - l
  return { ...t, ax: t.ax + t.ux * de, ay: t.ay + t.uy * de, comprimento: l, raio: m.raio + SOBRA_DO_COLAR * m.k, viesDe: t.viesAte, tortoDe: t.tortoAte, desde: 0 }
}

/** Quanto o corte está virado para quem olha: de zero para baixo, está de costas. */
function quantoDeFrente(t: Trecho, olhar: Olhar): number {
  return (t.viesAte ?? 0) + olhar * (t.uy + (t.tortoAte ?? 0) * t.ux)
}

/** Quantos px para dentro do rastro de borra está o ponto a `volta` px da barriga: ele serpenteia e afina para o fundo. */
function dentroDoRastro(volta: number, fundura: number, k: number): number {
  const f = fundura / k
  const v = volta / k
  const solto = degrau(RASTRO_FIRME[0], RASTRO_FIRME[1], f)
  const meio = ruido(f * 0.03 + 3, 5.5) * 20 * solto
  const meia = (MEIO_RASTRO + ruido(f * 0.06 + 9, v > meio ? 1.2 : 6.4) * 17 * solto) * (1 - 0.45 * degrau(0, 70, f))
  return (meia - Math.abs(v - meio)) * k
}

/** O ponto do plano da boca que aparece em (X, Y): de través e acima do eixo. */
function noPlanoDaBoca(colar: Trecho, olhar: Olhar, X: number, Y: number): readonly [number, number] {
  const [p, q] = [X - colar.ax, Y + olhar * colar.altura - colar.ay]
  const deTraves = q * colar.ux - p * colar.uy
  const w = (colar.comprimento - p * colar.ux - q * colar.uy - (colar.tortoAte ?? 0) * deTraves) / quantoDeFrente(colar, olhar)
  return [deTraves + olhar * w * colar.ux, w]
}

/** A espessura da chapa na boca: o anel entre o colar e a alma, com a crosta da borra nos dois lados de onde ela passa. */
function beiraDaBoca(colar: Trecho, m: Medidas, olhar: Olhar, cano: CanoPronto, mat: MaterialDaPeca): PecaNaVista[] {
  const forma = quantoDeFrente(colar, olhar) > 0 ? secaoNaTela(colar, true, colar.raio, olhar) : null
  if (forma === null) return []
  const [vies, torto] = [colar.viesAte ?? 0, colar.tortoAte ?? 0]
  const daLuz = (-0.62 * (colar.ux - torto * colar.uy) - 0.48 * (colar.uy + torto * colar.ux) + 0.62 * vies) / Math.sqrt(1 + vies * vies + torto * torto)
  const cores = cano.cores.flange
  return [
    {
      forma,
      mat,
      o: {
        bisel: 1.8 * m.k,
        contorno: 0.3,
        metal: 0,
        semente: 61520,
        textura: (_u, _v, X, Y, peca, s) => {
          const mancha = ruido(X * 0.06 + peca.su, Y * 0.06)
          pintarTom(cores, Math.max(0.2, daLuz) + mancha * 0.25, s)
          enferrujar(s, degrau(0, 0.4, ruido(X * 0.11 + 4, Y * 0.11 + peca.sv)) * 0.55, 0.5 + mancha, 0.3)
          clarear(s, 1 + mancha * 0.16)
          assentar(s)
          const [a, w] = noPlanoDaBoca(colar, olhar, X, Y)
          if (w < 0) pintarCrosta(s, -dentroDoRastro(Math.atan2(a, -w) * RAIO_DE_DENTRO * m.k, 0, m.k), m.k, 0.2 + mancha)
        },
      },
    },
  ]
}

/** A sombra que o cano faz na poça que está rente a ele, de 0 a 1. */
export function sombraDoCanoNaPoca(cano: CanoPronto): (x: number, y: number) => number {
  const { k } = cano.m
  const doCano = contornoDaCorrente(cano.trechos, 0)
  return (x, y) => degrau(7 * k, -5 * k, doCano.d(x - 9 * k, y - 7 * k))
}

// ---------- a borra que sai ----------

/** A poça que abre logo depois do lábio: o x dela vai para fora do cano, a partir do lábio (px do protótipo). */
const POCA_ADIANTE: DesenhoDaPoca = {
  barrigas: [
    { de: [0, 0], ate: [13, 0.5], r0: 11, r1: 11.5 },
    { de: [19, -8], ate: [19, 11], r0: 9, r1: 11 },
    { de: [19, -12], ate: [24, -27], r0: 8, r1: 4.5 },
    { de: [19, 13], ate: [14, 30], r0: 9, r1: 5.5 },
    { de: [20, 2], ate: [30, -3], r0: 9, r1: 6 },
  ],
  gotas: [
    { x: 34, y: -19, r: 2.6 },
    { x: 35, y: 21, r: 1.8 },
    { x: 22, y: -40, r: 2 },
  ],
}
/** A poça debaixo do lábio, com o cano deitado na 3/4: larga e baixa. O y dela desce na tela. */
const POCA_DEBAIXO: DesenhoDaPoca = {
  barrigas: [
    { de: [-13, 2], ate: [12, 1], r0: 9, r1: 12 },
    { de: [-12, 4], ate: [-28, 9], r0: 8, r1: 5 },
    { de: [14, 2], ate: [28, 7], r0: 9, r1: 5.5 },
    { de: [1, 6], ate: [-4, 17], r0: 9, r1: 7 },
    { de: [8, -3], ate: [14, -11], r0: 8, r1: 4.5 },
  ],
  gotas: [
    { x: 38, y: 3, r: 2.4 },
    { x: 20, y: 19, r: 1.8 },
    { x: -38, y: 14, r: 2 },
  ],
}
/** O meio da poça de baixo, a partir do lábio. */
const MEIO_DA_POCA: Ponto = [5, 54]
/** Os dois fios que caem do lábio até ela: o grosso, da bossa que se junta na beira, e o fino, da ponta de cima da borra. */
const FIOS_DO_LABIO: readonly FioDeBorra[] = [
  { de: [-2, 0], ate: [-0.4, 13], r0: 7.6, r1: 4.4 },
  { de: [-0.4, 13], ate: [-0.8, 33], r0: 4.4, r1: 3 },
  { de: [-0.8, 33], ate: [0, 50], r0: 3, r1: 4.6 },
  { de: [1.5, -7], ate: [4.8, 6], r0: 5, r1: 2.9 },
  { de: [4.8, 6], ate: [7, 15], r0: 2.9, r1: 1.8 },
  { de: [7, 15], ate: [7.6, 30], r0: 1.8, r1: 1.4 },
  { de: [7.6, 30], ate: [7.2, 48], r0: 1.4, r1: 2.4 },
]
/** Quanto dois fios vizinhos se fundem, e quanto eles se fundem na poça (px do protótipo). */
const LIGA_DOS_FIOS = 3
const LIGA_DA_POCA = 11
/** De que fundura a língua vem, e entre que funduras ela aparece por cima do rastro: a emenda dos dois não se vê. */
const COMECO_DA_LINGUA = 34
const LINGUA_APARECE = [19, 5] as const
/** Abaixo do lábio (px na tela) já não é a língua, é o que caiu dela: aí nada se apaga. */
const JA_CAIU = [5, 11] as const

/** Um ponto da barriga do cano na tela, `fundura` px para dentro do corte, na parede de raio `raio`. */
function naBarriga(t: Trecho, raio: number, fundura: number, olhar: Olhar): Ponto {
  return noTrecho(t, t.comprimento + (t.viesAte ?? 0) * raio - fundura, 0, -raio, olhar)
}

/** A caixa de um punhado de fios, com a folga das fusões. */
function caixaDosFios(fios: readonly FioDeBorra[], folga: number): Caixa {
  const pontas = fios.flatMap((f) => [f.de, f.ate])
  return [Math.min(...pontas.map((p) => p[0])) - folga, Math.min(...pontas.map((p) => p[1])) - folga, Math.max(...pontas.map((p) => p[0])) + folga, Math.max(...pontas.map((p) => p[1])) + folga]
}

/** A borra que sai da boca: a língua por cima do lábio, os fios que caem dele e a poça, uma forma só, mais os pingos soltos. */
function borraQueSai(cano: CanoPronto, colar: Trecho, olhar: Olhar): PecaNaVista[] {
  const { k } = cano.m
  const t = cano.trechos[0]
  const cai = olhar === 1 && t.uy === 0
  const desenho = cai ? POCA_DEBAIXO : POCA_ADIANTE
  const fundo = naBarriga(t, RAIO_DE_DENTRO * k, COMECO_DA_LINGUA * k, olhar)
  const porDentro = naBarriga(t, RAIO_DE_DENTRO * k, 0, olhar)
  const labio = naBarriga(t, colar.raio, 0, olhar)
  /** Do desenho para a tela, a partir do lábio: caindo, o y desce; no chão, o x segue o cano. */
  const rumo = (x: number, y: number): Ponto => (cai ? [t.ux * x, y] : [t.ux * x - t.uy * y, t.uy * x + t.ux * y])
  const naTela = (p: Ponto): Ponto => {
    const [x, y] = rumo(p[0] * k, p[1] * k)
    return [labio[0] + x, labio[1] + y]
  }
  const fio = (f: FioDeBorra, dx = 0, dy = 0): FioDeBorra => ({ de: naTela([f.de[0] + dx, f.de[1] + dy]), ate: naTela([f.ate[0] + dx, f.ate[1] + dy]), r0: f.r0 * k, r1: f.r1 * k })
  const r = MEIO_RASTRO * k
  const doLabio: FioDeBorra[] = [
    { de: fundo, ate: porDentro, r0: r, r1: r },
    { de: porDentro, ate: cai ? naTela([-3, -1]) : labio, r0: r, r1: cai ? 8 * k : r },
    ...(cai ? FIOS_DO_LABIO.map((f) => fio(f)) : []),
  ]
  const [px, py] = cai ? MEIO_DA_POCA : [0, 0]
  const daPoca = desenho.barrigas.map((f) => fio(f, px, py))
  const liga = LIGA_DA_POCA * k
  const forma: Forma = {
    b: caixaDosFios([...doLabio, ...daPoca], 18 * k),
    d(x, y) {
      const a = distanciaDosFios(doLabio, LIGA_DOS_FIOS * k, x, y)
      const b = distanciaDosFios(daPoca, liga, x, y)
      const h = Math.max(0, liga - Math.abs(a - b)) / liga
      return Math.min(a, b) - h * h * liga * 0.25
    },
  }
  const sombra = sombraDoCanoNaPoca(cano)
  const escurece = (x: number, y: number): number => {
    const [dx, dy] = [x - labio[0], y - labio[1]]
    if (cai) return 0.12 + 0.5 * degrau(22 * k, 44 * k, dy) * sombra(x, y)
    // Na dobra por cima do lábio a borra pega luz; logo depois dela está o chão, na sombra do cano.
    const adiante = dx * t.ux + dy * t.uy
    const naDobra = (adiante + 1.6 * k) / (2.8 * k)
    return 0.6 * degrau(-k, 8 * k, adiante) * sombra(x, y) - 0.34 * Math.exp(-naDobra * naDobra)
  }
  const lingua = porcaoDeBorra(forma, k, cano.corpo, escurece, 61500, 1)
  const pele = lingua.o.textura
  const adentro = Math.hypot(porDentro[0] - fundo[0], porDentro[1] - fundo[1])
  const [ex, ey] = [(fundo[0] - porDentro[0]) / adentro, (fundo[1] - porDentro[1]) / adentro]
  const gotas = pocaDeBorra({ barrigas: desenho.barrigas, gotas: desenho.gotas }, ...naTela([px, py]), rumo, k, cano.corpo, escurece).slice(1)
  return [
    {
      ...lingua,
      o: {
        ...lingua.o,
        textura: (u, v, X, Y, peca, s, escala) => {
          pele?.(u, v, X, Y, peca, s, escala)
          const aparece = degrau(LINGUA_APARECE[0] * k, LINGUA_APARECE[1] * k, (X - porDentro[0]) * ex + (Y - porDentro[1]) * ey)
          s[5] *= cai ? Math.max(aparece, degrau(JA_CAIU[0] * k, JA_CAIU[1] * k, Y - labio[1])) : aparece
        },
      },
    },
    ...gotas,
  ]
}

/** A boca aberta na ponta do cano, com a borra. */
export const bocaAberta: Acrescimo = {
  pecas(cano, olhar) {
    const { m, cores } = cano
    const t = cano.trechos[0]
    const colar = colarDaBoca(t, m)
    // De costas (a boca virada para longe, na 3/4) só a tira do colar aparece: o cano está na frente do resto.
    const deCostas = quantoDeFrente(t, olhar) <= 0
    const inteiro = contornoDaCorrente([colar], olhar)
    const volta: PecaNaVista = {
      forma: deCostas ? menos(inteiro, contornoDaCorrente([{ ...t, comprimento: t.comprimento - colar.comprimento }], olhar)) : inteiro,
      mat: cano.flanges,
      o: {
        bisel: 1.5 * m.k,
        contorno: 0.3,
        metal: 0,
        semente: 61510,
        // O colar só tem em que fazer sombra quando o cano está do lado de lá da luz.
        projeta: t.ux * 0.79 + t.uy * 0.61 < 0 ? { dist: 4 * m.k, forca: 0.34, suave: 1.6 * m.k } : undefined,
        textura: texturaDaVolta(colar, olhar, cores.flange, m.k),
      },
    }
    if (deCostas) return { emCima: [volta] }
    const alma = almaDoCano(t, m, olhar, cores, cano.corpo, {
      raio: RAIO_DE_DENTRO * m.k,
      claridade: CLARIDADE_DA_BOCA,
      sujeira(fundura, emVolta, s) {
        const dentro = dentroDoRastro(emVolta, fundura, m.k)
        const claro = Math.exp(-fundura / (26 * m.k))
        if (dentro > 0) {
          const onda = ruido((emVolta * 0.08) / m.k, (fundura * 0.03) / m.k) * 1.6
          pintarBorra(s, { dentro, encosta: emVolta < 0 ? 0.5 : -0.5, base: 0.7 * claro - 0.3, onda: onda * claro }, m.k, degrau(0.1, 0.55, claro))
        }
        else pintarCrosta(s, -dentro, m.k, 0.3 * claro)
      },
    })
    return { emCima: [volta, ...beiraDaBoca(colar, m, olhar, cano, cano.flanges), ...alma, ...borraQueSai(cano, colar, olhar)] }
  },
}
