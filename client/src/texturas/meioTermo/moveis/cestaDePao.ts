/**
 * CESTA DE PÃO vista de cima (22/12/2026, item 16 do goal, família "Comes, bebes e frascos"): a cesta rasa de vime da
 * mesa da taverna, da cozinha e da banca. OVAL, com a beira de TRANÇA miúda, duas alcinhas nas pontas, um PANO claro por
 * dentro (duas pontas caem por cima da beira) e três pães dourados com os dois cortes em cima.
 *
 * Quem lê é a cor em três anéis: vime escuro, pano claro, pão dourado. O pano é o que separa o pão do vime (os dois são
 * da mesma família de marrom), e os dois cortes claros é que dizem "pão" e não "pedra" nem "batata".
 *
 * A 25% de zoom (uns 7 px) sobra o oval marrom com o miolo claro e a mancha dourada; os cortes, a trança e a listra do
 * pano somem.
 *
 * Material: `pano`. O vime e a comida são de cor fixa. Medidas na pegada de partida (0,45 x 0,4 casa); maior ou menor, a
 * cesta cresce por igual. O giro só serve para o reflexo da fruta. As outras versões estão em
 * `versoes/cestaDePaoVersoes.ts`.
 */
import { passoSuave, type Rgb } from '../../ruido'
import { anel, cadeia, elipse, type Ponto } from './formas'
import { contato, ruido, type Cena, type Projecao, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { levada, mancha, type Lugar } from './apoioDosCaixotes'
import { liso, noLugar, noTamanho, tingir, traco } from './apoioDosLivrosEPapeis'
import { texDaTranca, VIME, VIME_FUNDO } from './apoioDosComesEBebes'

/** A pegada de partida (px do protótipo): 0,45 x 0,4 casa. */
export const PEGADA_DA_CESTA: Ponto = [25.2, 22.4]

/** O escuro levantado da cesta: marrom de vime, e não o cinza-esverdeado dos vidros. */
const ESCURO_DA_CESTA: Rgb = [0x4e, 0x3c, 0x2e]

/** Os meios lados da cesta por fora da trança, a largura da trança e a altura dela (px). */
const CESTA = { rx: 11.3, ry: 10.2, beira: 2.9, z: 5.6 } as const
const GOMOS_DA_TRANCA = 26

// ---------- o vime ----------

/** A alcinha de uma ponta: um arco de vime torcido que nasce na trança. */
function alca(c: ContextoDoMovel, cena: Cena, lado: -1 | 1): void {
  const x = lado * (CESTA.rx - 0.9)
  const arco = cadeia([[x, -3.1], [x + lado * 1.25, -2.3], [x + lado * 1.45, 0], [x + lado * 1.25, 2.3], [x, 3.1]], 0.74)
  cena.sombras.push({ forma: arco, z: CESTA.z, forca: 0.24 })
  cena.partes.push(c.peca(arco, liso(VIME), {
    tabua: 0,
    bisel: 0.7,
    contorno: 0.2,
    semente: 9810,
    projeta: { dist: 0.8, forca: 0.3, suave: 0.5 },
    textura: (_u, _v, px, py, _p, s) => tingir(s, VIME_FUNDO, 0.6 * passoSuave(0.2, 0.9, Math.sin((py + px * 0.6) * 2.6))),
  }))
}

// ---------- o pano ----------

const LISTRA: Rgb = [0xa8, 0x62, 0x54]
/** O pano claro não passa disto de luz: mais que isto a dobra estoura em branco. */
const LUZ_DO_PANO = 0.03

/** As dobras do pano: ondas que nascem na beira e morrem no meio. */
const texDoPano: Textura = (_u, _v, x, y, _p, s) => {
  const longe = Math.hypot(x / CESTA.rx, y / CESTA.ry)
  const ang = Math.atan2(y, x)
  s[3] += Math.min(LUZ_DO_PANO, 0.17 * passoSuave(0.25, 0.75, longe) * Math.sin(ang * 11 + 1.7 * Math.sin(ang * 2 + 0.6)) + ruido(x * 0.25, y * 0.25) * 0.1)
}

/** Uma ponta do pano caída por cima da beira: o bico, com a listra da barra. */
function pontaDoPano(c: ContextoDoMovel, cena: Cena, lugar: Lugar, sem: number): void {
  const solta = mancha([[-5.4, -3.9], [0, -5], [5.2, -4.3], [4.5, -2.6], [3.1, -1.3], [2.5, 0.5], [1.4, 1.6], [0.3, 2.9], [-1, 2.1], [-2.2, 1.2], [-2.9, -0.7], [-4.6, -1.8]])
  const forma = levada(solta, lugar)
  cena.partes.push(c.peca(forma, c.m.pano, {
    tabua: 0,
    bisel: 0.4,
    contorno: 0.14,
    tom: 0.92,
    semente: sem,
    projeta: { dist: 1, forca: 0.34, suave: 0.7 },
    textura: noLugar(lugar, (px, py, s, escala) => {
      // As dobras nascem no bico e se abrem para dentro da cesta: uma quina clara e o vinco escuro ao lado.
      const dobra = (px / (4.4 - py)) * 1.5 + 0.12
      const naDobra = dobra - Math.floor(dobra + 0.5)
      s[3] += Math.min(LUZ_DO_PANO, 0.16 * Math.cos(naDobra * 6.28) - 0.05) - 0.2 * passoSuave(0.16, 0, Math.abs(naDobra - 0.3)) + ruido(px * 0.4 + sem, py * 0.4) * 0.05
      s[4] = 0.35
      const ateABeira = -solta.d(px, py)
      if (py > -3.2) tingir(s, LISTRA, 0.78 * traco(ateABeira - 0.95, 0.28, escala))
    }),
  }))
}

// ---------- a cesta vazia ----------

/** A cesta com o pano, pronta para receber a comida. */
export function cesta(c: ContextoDoMovel, cena: Cena): void {
  const P = c.peca
  const { rx, ry, beira, z } = CESTA
  const fora = elipse(0, 0, rx, ry)
  cena.corDoPiso = ESCURO_DA_CESTA
  cena.sombras.push(contato(elipse(0, 0, rx * 0.95, ry * 0.95), 0.36), { forma: fora, z })
  alca(c, cena, -1)
  alca(c, cena, 1)
  cena.partes.push(
    P(elipse(0, 0, rx - 0.7, ry - 0.7), liso(VIME_FUNDO), { tabua: 0, bisel: 0, contorno: 0, semente: 9800 }),
    P(anel(0, 0, rx, ry, rx - beira, ry - beira), liso(VIME), { tabua: 0, bisel: 1.3, contorno: 0.2, semente: 9801, textura: texDaTranca({ x: 0, y: 0, rx, ry, faixa: beira, gomos: GOMOS_DA_TRANCA }) }),
    P(elipse(0, 0, rx - beira + 0.3, ry - beira + 0.3), c.m.pano, { tabua: 0, bisel: 0, contorno: 0.16, tom: 1.04, recesso: { k: 1.4, forca: 0.24 }, semente: 9802, textura: texDoPano }),
  )
  pontaDoPano(c, cena, { x: -6.1, y: 6.7, ang: 0.72 }, 9803)
  pontaDoPano(c, cena, { x: 6.6, y: -6.2, ang: Math.PI + 0.8 }, 9804)
}

// ---------- o pão ----------

const CROSTA: Rgb = [0xba, 0x86, 0x48]
const CROSTA_FUNDA: Rgb = [0x96, 0x60, 0x30]
const CORTE: Rgb = [0xe8, 0xce, 0x9a]

export interface Pao extends Lugar {
  /** Os meios lados (px): comprido e largo. */
  readonly a: number
  readonly b: number
  readonly tom?: number
  /** Onde ficam os cortes, em fração do meio comprimento. */
  readonly cortes?: readonly number[]
  readonly sem: number
}

const SOMBRA_DA_COMIDA: Projecao = { dist: 1.5, forca: 0.44, suave: 0.9 }
/** O corte sai atravessado em relação ao comprido do pão (rad). */
const GIRO_DO_CORTE = 1.05

/** Um pão: a crosta que escurece para a beira, a farinha em cima e os cortes abertos, claros, com a aba queimada. */
export function pao(c: ContextoDoMovel, cena: Cena, q: Pao): void {
  const { a, b, sem } = q
  const forma = levada(elipse(0, 0, a, b), q)
  const [co, si] = [Math.cos(GIRO_DO_CORTE), Math.sin(GIRO_DO_CORTE)]
  cena.partes.push(c.peca(forma, liso(CROSTA), {
    tabua: 0,
    bisel: b * 0.62,
    contorno: 0.14,
    tom: q.tom ?? 1,
    semente: sem,
    projeta: SOMBRA_DA_COMIDA,
    textura: noLugar(q, (px, py, s, escala) => {
      const longe = Math.hypot(px / a, py / b)
      // O alto do pão é o mais claro; a beira que olha para a luz já ganha a dela do chanfro.
      s[3] += 0.17 * passoSuave(0.7, 0.1, longe) + ruido(px * 0.6 + sem, py * 0.6) * 0.1
      s[4] = 0.34
      tingir(s, CROSTA_FUNDA, 0.75 * passoSuave(0.55, 1, longe + ruido(px * 0.4 + sem, py * 0.4) * 0.35))
      for (const corte of q.cortes ?? [-0.32, 0.32]) {
        const dx = px - corte * a
        const ao = dx * co + py * si
        const de = -dx * si + py * co
        const meio = b * 0.72
        const abre = 1 - (ao / meio) ** 2
        if (abre <= 0) continue
        tingir(s, CROSTA_FUNDA, 0.7 * traco(de + 0.35, 0.95 * abre, escala))
        const aberto = 0.95 * traco(de - 0.12, 0.62 * abre, escala)
        tingir(s, CORTE, aberto)
        if (aberto > s[4]) s[4] = aberto * 0.8
      }
    }),
  }))
}

const OS_PAES: readonly Pao[] = [
  { x: -0.7, y: 4, ang: 0.12, a: 4.5, b: 2.7, tom: 0.97, sem: 9821 },
  { x: 4.2, y: -0.7, ang: -0.95, a: 4.7, b: 2.8, tom: 1, sem: 9822 },
  { x: -2.8, y: -2.5, ang: -0.62, a: 5.1, b: 3.1, tom: 1.04, sem: 9823 },
]

export const montarCestaDePao: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DA_CESTA, (cena) => {
    cesta(c, cena)
    for (const p of OS_PAES) pao(c, cena, p)
  })
}
