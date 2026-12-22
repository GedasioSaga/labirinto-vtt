/**
 * APOIO DA FEIRA E CARGA DA VILA (22/12/2026, item 16 do goal): o que o carrinho de duas rodas e o poste de placas dividem
 * e o catálogo ainda não tinha solto: a roda vista do alto e a roda de cara, a carga da feira (tomate, repolho, cenoura), o
 * feno, o rolo de corda e o tufo de capim.
 *
 * A RODA DO ALTO é o que mais engana: uma tira escura ao lado da caçamba lê como tora. Por isso ela abre para fora, como a
 * de carroça de verdade: a metade de cima do aro passa por fora do cubo e a de baixo por dentro, e entre as duas aparecem os
 * raios. Sobra uma lente fina com o cubo no meio, e lente com raio dentro é roda.
 *
 * A carga é feita de coisas inteiras, cada uma com a luz e a sombra dela, das do fundo para as de cima, que são as mais
 * claras. Nada tem contorno: o que separa um tomate do outro é a sombra que ele faz.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import type { ContextoDoMovel } from './contexto'
import { anel, barra, cadeia, caixa, capsula, elipse, elipseGirada, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, texturaDaClasse, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Projecao, type Textura } from './motor'
import { porNoLugar, type Lugar, type Por } from './apoioDosCaixotes'
import { claridade, liso, luzNaCoisa, noLugar, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { corda } from './apoioDosFardosSacosEVasos'
import { preso } from './apoioDaPolvoraCaixaEMochila'

const VOLTA = Math.PI * 2
export const NO_MEIO: Lugar = { x: 0, y: 0, ang: 0 }
/** O escuro levantado da família: o pardo do vão entre as tábuas, e não o avermelhado da nogueira. */
export const ESCURO_DA_CARGA: Rgb = [0x4b, 0x3f, 0x36]

// ---------- a madeira ----------

const VEIO = texturaDaClasse('madeira')

/** O veio da madeira com um risco a mais por cima, no referencial do lugar. */
export function comVeio(lugar: Lugar, risco: Risco): Textura {
  const porCima = noLugar(lugar, risco)
  return (u, v, x, y, p, s, escala) => {
    VEIO?.(u, v, x, y, p, s, escala)
    porCima(u, v, x, y, p, s, escala)
  }
}

// ---------- a roda vista do alto ----------

/** O quanto o alto da roda sai para fora do cubo e o pé dela entra (px), e a meia largura do aro. */
const ABRE_NO_ALTO = 2.9
const ENTRA_NO_PE = 1.9
const MEIO_ARO = 1.45

export interface RodaDoAlto {
  /** O cubo. */
  readonly x: number
  readonly y: number
  /** Para que lado é fora: -1 = para cima, 1 = para baixo. */
  readonly lado: -1 | 1
  readonly r: number
  readonly mad: MaterialDaPeca
  readonly ferro: MaterialDaPeca
  readonly sem: number
}

/** A roda em pé, vista do alto: o pé do aro na sombra, os raios, o cubo com a cinta e, por cima de tudo, o alto do aro. */
export function rodaDoAlto(c: ContextoDoMovel, cena: Cena, { x, y, lado, r, mad, ferro, sem }: RodaDoAlto): void {
  const por = porNoLugar(c, cena, NO_MEIO)
  const [lx] = luzNaCoisa(c.giro, 0)
  // A sombra de um disco em pé é uma lente deitada, com o meio a um raio de altura.
  cena.sombras.push(
    { forma: elipseGirada(x + SOMBRA_X * r, y + SOMBRA_Y * r, r * 1.04, r * 0.2 + 1.8, 0.055), z: 0, suave: 1.4, forca: 0.32 },
    contato(caixa(x - r * 0.4, y - 2, x + r * 0.4, y + 2, 2), 0.3),
  )
  const arco = (abre: number, raio: number): Ponto[] =>
    Array.from({ length: 19 }, (_, i) => {
      const a = (i / 18) * Math.PI
      return [x + Math.cos(a) * raio, y + lado * abre * Math.sin(a)]
    })
  /** O aro desce para os dois lados: claro no lombo, escuro onde ele vira para o chão. */
  const redondo = (forca: number, sorte: number): Textura => (_u, _v, px, py, _p, s) => {
    const q = preso((px - x) / r, -1, 1)
    s[3] += forca * (lx * q + 0.62 * (Math.sqrt(1 - q * q) - 1)) + ruido(px * 0.5 + sorte, py * 0.9) * 0.1
  }
  por(cadeia(arco(-ENTRA_NO_PE, r * 0.97), MEIO_ARO), mad, { tabua: 0, bisel: 0.7, contorno: 0.2, tom: 0.56, semente: sem, textura: redondo(0.5, 3) })
  for (const [i, graus] of [20, 48, 74, 106, 132, 160].entries()) {
    const a = (graus * Math.PI) / 180
    por(barra(x + Math.cos(a) * 1.6, y, x + Math.cos(a) * r * 0.95, y + lado * (ABRE_NO_ALTO - 0.8) * Math.sin(a), 1.3), mad, { tabua: 0, bisel: 0.5, contorno: 0.16, tom: 0.86 + 0.1 * (i % 2), semente: sem + 1 + i })
  }
  por(caixa(x - 2.6, y - 3.5, x + 2.6, y + 3.5, 1), mad, { tabua: 0, bisel: 1.6, contorno: 0.24, tom: 0.92, semente: sem + 8, projeta: { dist: 1.2, forca: 0.34, suave: 0.6 } })
  const naPonta = y + lado * 4.3
  por(caixa(x - 2.2, Math.min(naPonta, naPonta - lado * 1.8), x + 2.2, Math.max(naPonta, naPonta - lado * 1.8), 0.6), ferro, { tabua: 0, bisel: 0.6, contorno: 0.22, metal: 0.14, tom: 1.05, semente: sem + 9 })
  por(cadeia(arco(ABRE_NO_ALTO - 0.9, r * 0.95), 1.6), mad, { tabua: 0, bisel: 0.9, contorno: 0.2, tom: 1.12, semente: sem + 10, projeta: { dist: 1.3, forca: 0.36, suave: 0.7 }, textura: redondo(0.55, 7) })
  por(cadeia(arco(ABRE_NO_ALTO + 0.4, r * 1.01), 0.75), ferro, { tabua: 0, bisel: 0.5, contorno: 0.16, metal: 0.1, tom: 0.98, semente: sem + 11, textura: redondo(0.6, 11) })
}

// ---------- a roda de cara ----------

export interface RodaDeCara extends Lugar {
  readonly r: number
  readonly raios: number
  /** Px dela até o que está embaixo: é o passo da sombra dos raios. */
  readonly degrau: number
  readonly mad: MaterialDaPeca
  readonly ferro: MaterialDaPeca
  readonly sem: number
}

/** A roda deitada, de cara para quem olha: os raios que afinam, as cambotas emendadas, o aro de ferro e o cubo com o furo. */
export function rodaDeCara(c: ContextoDoMovel, cena: Cena, q: RodaDeCara): void {
  const { r, raios, mad, ferro, sem } = q
  const por = porNoLugar(c, cena, q)
  const luz = luzNaCoisa(c.giro, q.ang)
  const sombra: Projecao = { dist: q.degrau * 0.42, forca: 0.42, suave: 1.1 }
  const cambotas = 6
  for (let i = 0; i < raios; i += 1) {
    const a = ((i + 0.5) / raios) * VOLTA
    const [co, si] = [Math.cos(a), Math.sin(a)]
    const em = (ao: number, de: number): Ponto => [co * ao - si * de, si * ao + co * de]
    const [ca, la] = [r * 0.16, r * 0.8]
    por(poligono([em(ca, -1.25), em(la * 0.62, -0.85), em(la, -1.15), em(la, 1.15), em(la * 0.62, 0.85), em(ca, 1.25)]), mad, { eixo: a, tabua: 0, bisel: 0.7, contorno: 0.2, tom: 0.94 + 0.1 * hash(i, sem, 1071), semente: sem + i, projeta: sombra })
  }
  // As cambotas são roliças: o lado de fora de cada volta pega a luz do lado dela.
  const [fora, dentro] = [r - 1.3, r - 4.4]
  por(anel(0, 0, fora, fora, dentro, dentro), mad, {
    tabua: 0,
    bisel: 0,
    contorno: 0.16,
    tom: 1,
    semente: sem + 30,
    projeta: sombra,
    textura: noLugar(q, (px, py, s, escala) => {
      const longe = Math.hypot(px, py) || 1e-6
      const deTraves = preso((longe - (fora + dentro) / 2) / ((fora - dentro) / 2), -0.95, 0.95)
      s[3] += claridade(luz, (-px / longe) * deTraves * 0.5, (-py / longe) * deTraves * 0.5) + ruido(px * 0.4 + sem, py * 0.4) * 0.12
      const volta = (Math.atan2(py, px) / VOLTA) * cambotas + 0.2
      s[3] -= 0.36 * traco(Math.abs(volta - Math.round(volta)) * (VOLTA / cambotas) * longe, 0.42, escala)
    }),
  })
  por(anel(0, 0, r, r, r - 1.5, r - 1.5), ferro, { tabua: 0, bisel: 0.7, contorno: 0.2, metal: 0.14, tom: 1.06, semente: sem + 31, projeta: { dist: 0.6, forca: 0.24, suave: 0.4 } })
  const cubo = r * 0.25
  por(elipse(0, 0, cubo, cubo), mad, { tabua: 0, bisel: cubo * 0.5, contorno: 0.24, tom: 0.98, semente: sem + 32, projeta: { dist: 2.2, forca: 0.4, suave: 0.8 } })
  por(anel(0, 0, cubo * 0.82, cubo * 0.82, cubo * 0.52, cubo * 0.52), ferro, { tabua: 0, bisel: 0.5, contorno: 0.18, metal: 0.16, tom: 1.1, semente: sem + 33 })
  por(elipse(0, 0, cubo * 0.36, cubo * 0.36), liso(ESCURO_DA_CARGA), { bisel: 0, contorno: 0 })
}

// ---------- o que se vende na feira ----------

const TOMATE: Rgb = [0xac, 0x48, 0x3e]
const TOMATE_CLARO: Rgb = [0xbe, 0x5c, 0x46]
const CALICE: Rgb = [0x5f, 0x7a, 0x42]
const LUSTRO: Rgb = [0xe2, 0xb8, 0xa2]
const FOLHA_DE_FORA: Rgb = [0x69, 0x89, 0x58]
const FOLHA_DE_DENTRO: Rgb = [0x90, 0xaa, 0x70]
const NERVURA: Rgb = [0xbc, 0xc8, 0x94]
const CENOURA: Rgb = [0xc4, 0x82, 0x54]
const RAMA: Rgb = [0x5e, 0x84, 0x46]
/** A sombra que uma fruta faz na de baixo. */
const NA_DE_BAIXO: Projecao = { dist: 1.3, forca: 0.38, suave: 0.8 }

/** A sombra de uma coisa pequena caída no chão. */
export function caidaNoChao(cena: Cena, forma: Forma, alto: number): void {
  cena.sombras.push(contato(forma, 0.3), { forma, z: alto, forca: 0.3, suave: 1 })
}

/** Um tomate: a bola, o lustro do lado da luz e o cálice de cinco pontas. */
export function tomate(c: ContextoDoMovel, por: Por, x: number, y: number, r: number, sem: number, tom = 1): Forma {
  const bola = elipse(x, y, r, r * (0.92 + 0.08 * hash(sem, 1, 1072)))
  por(bola, liso(misturar(TOMATE, TOMATE_CLARO, hash(sem, 2, 1072))), { bisel: r * 0.8, contorno: 0.24, tom: tom * (0.9 + 0.12 * hash(sem, 3, 1072)), semente: sem, projeta: NA_DE_BAIXO })
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  por(elipse(x + lx * r * 0.62, y + ly * r * 0.62, r * 0.27, r * 0.2), liso(LUSTRO), { bisel: 0, contorno: 0, alfa: 0.24, suave: 0.5 })
  const [cx, cy, a0] = [x + (hash(sem, 4, 1072) - 0.5) * r * 0.5, y + (hash(sem, 5, 1072) - 0.5) * r * 0.5, hash(sem, 6, 1072) * VOLTA]
  const estrela = Array.from({ length: 10 }, (_, i): Ponto => {
    const [a, raio] = [a0 + (i / 10) * VOLTA, i % 2 === 0 ? r * 0.46 : r * 0.15]
    return [cx + Math.cos(a) * raio, cy + Math.sin(a) * raio]
  })
  por(poligono(estrela), liso(CALICE), { bisel: 0.3, contorno: 0.1, semente: sem + 1 })
  return bola
}

/** Uma folha de verdura que sai do meio para o rumo `a`: a beira ondulada, o talo claro e as nervuras. */
function folhaDeVerdura(c: ContextoDoMovel, por: Por, [x, y]: Ponto, a: number, longe: number, larga: number, cor: Rgb, tom: number, sem: number): Forma {
  const [mx, my] = [x + Math.cos(a) * longe * 0.52, y + Math.sin(a) * longe * 0.52]
  const lisa = elipseGirada(mx, my, longe * 0.52, larga, a)
  const forma: Forma = { b: [lisa.b[0] - 0.8, lisa.b[1] - 0.8, lisa.b[2] + 0.8, lisa.b[3] + 0.8], d: (px, py) => lisa.d(px, py) + ruido(px * 0.62 + sem, py * 0.62) * 1.5 }
  const luz = luzNaCoisa(c.giro, a)
  por(forma, liso(cor), {
    tabua: 0,
    bisel: 0.7,
    contorno: 0.18,
    tom,
    semente: sem,
    projeta: { dist: 1.1, forca: 0.34, suave: 0.7 },
    textura: noLugar({ x: mx, y: my, ang: a }, (px, py, s, escala) => {
      // A folha é uma calha: cada metade pega a luz de um jeito.
      const lado = py < 0 ? -1 : 1
      s[3] += claridade(luz, -0.16 * (px / longe), lado * 0.24) + ruido(px * 0.5 + sem, py * 0.5) * 0.14
      const nasce = preso(1 - (px / longe + 0.5) * 0.85, 0, 1) * preso(-lisa.d(px * Math.cos(a) - py * Math.sin(a) + mx, px * Math.sin(a) + py * Math.cos(a) + my) / 1.6, 0, 1)
      tingir(s, NERVURA, 0.75 * nasce * traco(py, 0.55 * nasce + 0.12, escala))
      if (escala < 1.5) return
      const deLado = (px - Math.abs(py) * 0.8) / 2.3
      tingir(s, NERVURA, 0.34 * traco(Math.abs(deLado - Math.round(deLado)) * 2.3, 0.22, escala))
    }),
  })
  return forma
}

/** Um repolho: a saia de folhas abertas e a cabeça fechada, com as folhas que se abraçam. */
export function repolho(c: ContextoDoMovel, por: Por, x: number, y: number, r: number, sem: number, tom = 1): void {
  const giro = hash(sem, 1, 1073) * VOLTA
  for (let i = 0; i < 6; i += 1) {
    const a = giro + (i * 2.4) % VOLTA
    folhaDeVerdura(c, por, [x, y], a, r * (1.02 + 0.12 * hash(sem, i + 2, 1073)), r * 0.46, FOLHA_DE_FORA, tom * (0.8 + 0.1 * hash(sem, i + 9, 1073) + 0.03 * i), sem + i)
  }
  const cabeca = r * 0.62
  const luz = luzNaCoisa(c.giro, 0)
  por(elipse(x, y, cabeca, cabeca * 0.95), liso(FOLHA_DE_DENTRO), {
    tabua: 0,
    bisel: cabeca * 0.45,
    contorno: 0.2,
    tom,
    semente: sem + 20,
    projeta: { dist: 1.6, forca: 0.4, suave: 0.9 },
    textura: (_u, _v, px, py, _p, s, escala) => {
      const [dx, dy] = [(px - x) / cabeca, (py - y) / cabeca]
      s[3] += ruido(px * 0.4 + sem, py * 0.4) * 0.1
      // Três folhas que se abraçam: a beira de cada uma é um arco que faz sombra na de baixo.
      for (let i = 0; i < 3; i += 1) {
        const a = giro + i * 2.1
        const longe = Math.hypot(dx - Math.cos(a) * 0.75, dy - Math.sin(a) * 0.75) - 0.98
        s[3] -= 0.2 * traco(longe * cabeca - 0.3, 0.45, escala)
        s[3] += 0.1 * traco(longe * cabeca + 0.6, 0.5, escala)
      }
      const daNervura = (dx * Math.cos(giro) + dy * Math.sin(giro) + 0.3) * 1.1
      const deTraves = -dx * Math.sin(giro) + dy * Math.cos(giro)
      tingir(s, NERVURA, 0.55 * preso(1 - daNervura * 0.55, 0, 1) * preso((0.62 - Math.hypot(dx, dy)) * 5, 0, 1) * traco(deTraves * cabeca, 0.42, escala))
      s[3] += 0.06 * (dx * luz[0] + dy * luz[1]) - 0.05
    },
  })
}

/** Uma cenoura, da cabeça para a ponta no rumo `a`, com a rama do outro lado. */
export function cenoura(por: Por, x: number, y: number, l: number, a: number, sem: number, tom = 1): Forma {
  const [co, si] = [Math.cos(a), Math.sin(a)]
  const em = (ao: number, de: number): Ponto => [x + co * ao - si * de, y + si * ao + co * de]
  for (let i = 0; i < 5; i += 1) {
    const abre = (i - 2) * 0.24 + (hash(sem, i, 1074) - 0.5) * 0.2
    const longe = l * (0.42 + 0.2 * hash(sem, i + 8, 1074))
    const [px, py] = em(-Math.cos(abre) * longe, Math.sin(abre) * longe)
    por(capsula(...em(0.4, 0), px, py, 0.62), liso(RAMA), { bisel: 0.5, contorno: 0.16, tom: 0.84 + 0.28 * hash(sem, i + 16, 1074), semente: sem + i, projeta: { dist: 0.6, forca: 0.26, suave: 0.5 } })
    por(elipseGirada(px, py, 1.7, 0.95, a + abre), liso(RAMA), { bisel: 0.5, contorno: 0.12, tom: 0.96 + 0.2 * hash(sem, i + 24, 1074), semente: sem + i + 6 })
  }
  const g = 1.75
  const corpo = poligono([em(0, -g * 0.62), em(l * 0.08, -g), em(l * 0.36, -g * 0.84), em(l * 0.74, -g * 0.42), em(l, 0), em(l * 0.74, g * 0.42), em(l * 0.36, g * 0.84), em(l * 0.08, g), em(0, g * 0.62)])
  por(corpo, liso(CENOURA), {
    tabua: 0,
    bisel: g * 0.7,
    contorno: 0.2,
    tom: tom * (0.86 + 0.1 * hash(sem, 40, 1074)),
    semente: sem + 14,
    projeta: NA_DE_BAIXO,
    textura: noLugar({ x, y, ang: a }, (px, py, s, escala) => {
      const volta = px / 2.6 + hash(sem, 41, 1074)
      if (hash(Math.floor(volta), sem, 1075) < 0.7) s[3] -= 0.16 * traco((volta - Math.floor(volta) - 0.5) * 2.6, 0.26, escala) * (py > 0 ? 1 : 0.4)
    }),
  })
  return corpo
}

// ---------- o feno ----------

/** Do vão entre os fios ao fio que pega sol; e o fio que secou verde. */
const FENO_FUNDO: Rgb = [0x84, 0x6c, 0x3e]
const TONS_DO_FENO: readonly Rgb[] = [[0x9c, 0x80, 0x48], [0xb8, 0x99, 0x58], [0xcf, 0xb1, 0x6a], [0xe0, 0xca, 0x8c]]
const FENO_VERDE: Rgb = [0xa4, 0x9a, 0x5c]
/** Um fio à vista a cada tantos px quadrados do monte: mais ralo que isto lia como batata palha. */
const PX_POR_FIO = 3.6

export interface Feno {
  readonly forma: Forma
  /** O alto do monte e os meios lados dele (px). */
  readonly x: number
  readonly y: number
  readonly rx: number
  readonly ry: number
  readonly sem: number
}

/** Um monte de feno: a massa em montinhos, com a luz de um lado, e os fios penteados que escorrem do alto para a beira. */
export function porFeno(c: ContextoDoMovel, por: Por, { forma, x, y, rx, ry, sem }: Feno, o: OpcoesDaPeca = {}): void {
  const luz = luzNaCoisa(c.giro, 0)
  const altura = (px: number, py: number): number => {
    const q = Math.min(1, ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2)
    return 10 * (1 - q * q) + ruido(px * 0.1 + sem, py * 0.1) * 8 + ruido(px * 0.23 + sem, py * 0.23) * 2.4
  }
  const clara = (px: number, py: number): number => {
    const h = altura(px, py)
    return claridade(luz, (altura(px + 0.6, py) - h) / 0.6, (altura(px, py + 0.6) - h) / 0.6)
  }
  por(forma, liso(FENO_FUNDO), {
    tabua: 0,
    bisel: 1.2,
    contorno: 0.14,
    semente: sem,
    ...o,
    textura: (_u, _v, px, py, _p, s) => {
      s[3] += clara(px, py) * 0.6 + ruido(px * 0.9 + sem, py * 0.34) * 0.24
    },
  })
  const [x0, y0, x1, y1] = forma.b
  const quantos = Math.round(((x1 - x0) * (y1 - y0)) / PX_POR_FIO)
  for (let i = 0; i < quantos; i += 1) {
    const [px, py] = [x0 + (x1 - x0) * hash(i, sem, 1076), y0 + (y1 - y0) * hash(i, sem, 1077)]
    if (forma.d(px, py) > -0.8) continue
    // De baixo para cima: os primeiros são os do fundo, escuros e grossos; os últimos, os claros e finos.
    const camada = i / quantos
    // O fio escorre para a beira, e o vizinho vai quase com ele: penteado por montinhos, e não cada um para um lado.
    const paraFora = Math.atan2((py - y) / ry, (px - x) / rx)
    const rumo = paraFora + ruido(px * 0.08 + sem, py * 0.08) * 4 + (hash(i, sem, 1078) - 0.5) * 0.9
    const l = 3.4 + 8 * hash(i, sem, 1079) ** 1.6
    const [co, si] = [Math.cos(rumo) * l * 0.5, Math.sin(rumo) * l * 0.5]
    // Do lado de trás a caçamba encosta no fim da pegada: lá nenhum fio passa da borda.
    if (px + Math.abs(co) > x + rx + 0.4) continue
    const arco = (hash(i, sem, 1080) - 0.5) * 0.42
    const sol = preso(0.1 + 0.5 * camada + 1.5 * clara(px, py) + 0.4 * (hash(i, sem, 1081) - 0.5), 0, 0.999) * (TONS_DO_FENO.length - 1)
    const cor = misturar(TONS_DO_FENO[Math.floor(sol)], TONS_DO_FENO[Math.floor(sol) + 1], sol % 1)
    por(cadeia([[px - co, py - si], [px - si * arco, py + co * arco], [px + co, py + si]], 0.52 - 0.2 * camada), liso(hash(i, sem, 1090) < 0.1 ? misturar(cor, FENO_VERDE, 0.6) : cor), { bisel: 0, contorno: 0.08, semente: sem + (i % 7), projeta: { dist: 0.6, forca: 0.3, suave: 0.4 } })
  }
}

// ---------- a corda e o capim ----------

/** O rolo de corda deitado: três voltas uma dentro da outra e a ponta que sobra. */
export function roloDeCorda(c: ContextoDoMovel, por: Por, x: number, y: number, r: number, sem: number, sobra?: readonly Ponto[]): void {
  const CANHAMO: Rgb = [0xb4, 0x9c, 0x6d]
  if (sobra !== undefined) corda(c, por, NO_MEIO, sobra, 1.15, { cor: CANHAMO, semente: sem + 9 })
  for (const [i, k] of [1, 0.66, 0.34].entries()) {
    const fora = (hash(i, sem, 1082) - 0.5) * 1.1
    const volta = Array.from({ length: 19 }, (_, j): Ponto => {
      const a = (j / 18) * VOLTA + i * 1.3
      return [x + fora + Math.cos(a) * r * k, y - fora + Math.sin(a) * r * k * 0.96]
    })
    corda(c, por, NO_MEIO, volta, 1.35, { cor: CANHAMO, semente: sem + i, tom: 0.92 + 0.05 * i })
  }
}

const CAPIM: readonly Rgb[] = [[0x5c, 0x6c, 0x3e], [0x72, 0x84, 0x4c], [0x8c, 0x9a, 0x5c]]

/** Um tufo de capim: lâminas curvas que saem do mesmo pé, as claras por cima. */
export function tufoDeCapim(por: Por, x: number, y: number, laminas: number, alto: number, sem: number, rumo = -Math.PI / 2, abre = 2.4): void {
  for (let i = 0; i < laminas; i += 1) {
    const a = rumo + ((i + 0.5) / laminas - 0.5) * abre + (hash(i, sem, 1083) - 0.5) * 0.3
    const l = alto * (0.6 + 0.5 * hash(i, sem, 1084))
    const tomba = (hash(i, sem, 1085) - 0.5) * 0.9
    const [bx, by] = [x + (hash(i, sem, 1086) - 0.5) * 2.4, y + (hash(i, sem, 1087) - 0.5) * 1.2]
    const [px, py] = [bx + Math.cos(a) * l * 0.55, by + Math.sin(a) * l * 0.55]
    const [fx, fy] = [bx + Math.cos(a + tomba) * l, by + Math.sin(a + tomba) * l]
    const [nx, ny] = [-Math.sin(a) * 0.72, Math.cos(a) * 0.72]
    por(poligono([[bx - nx, by - ny], [px - nx * 0.8, py - ny * 0.8], [fx, fy], [px + nx * 0.8, py + ny * 0.8], [bx + nx, by + ny]]), liso(CAPIM[Math.floor(hash(i, sem, 1088) * 2.99)]), { bisel: 0.3, contorno: 0.1, semente: sem + i, projeta: { dist: 0.8, forca: 0.28, suave: 0.5 } })
  }
}

const TERRA: Rgb = [0x6e, 0x58, 0x43]
const TERRA_SECA: Rgb = [0x90, 0x78, 0x5c]

/** Terra solta: o monte escuro, com a luz de um lado, e os torrões que rolaram dele. */
export function porTerra(c: ContextoDoMovel, por: Por, forma: Forma, alto: number, sem: number, o: OpcoesDaPeca = {}): void {
  const luz = luzNaCoisa(c.giro, 0)
  const altura = (x: number, y: number): number => {
    const t = preso(-forma.d(x, y) / 8, 0, 1)
    return alto * t * (2 - t) + ruido(x * 0.17 + sem, y * 0.17) * 1.7 + ruido(x * 0.7, y * 0.7 + sem) * 0.7
  }
  por(forma, liso(TERRA), {
    tabua: 0,
    bisel: 0,
    contorno: 0.1,
    semente: sem,
    ...o,
    textura: (_u, _v, x, y, _p, s) => {
      const h = altura(x, y)
      s[3] += claridade(luz, (altura(x + 0.4, y) - h) / 0.4, (altura(x, y + 0.4) - h) / 0.4) * 0.8 + ruido(x * 1.5 + sem, y * 1.5) * 0.16
      tingir(s, TERRA_SECA, 0.5 * preso(ruido(x * 0.4 + sem, y * 0.4 + 5) * 3, 0, 1))
    },
  })
  const [x0, y0, x1, y1] = forma.b
  const torroes = Math.round(((x1 - x0) * (y1 - y0)) / 26)
  for (let i = 0; i < torroes; i += 1) {
    const [x, y, r] = [x0 + (x1 - x0) * hash(i, sem, 1093), y0 + (y1 - y0) * hash(i, sem, 1094), 0.7 + 1.3 * hash(i, sem, 1095) ** 2]
    if (forma.d(x, y) > 0.6) continue
    const volta = Array.from({ length: 6 }, (_, j): Ponto => {
      const [a, raio] = [(j / 6) * VOLTA + i, r * (0.75 + 0.4 * hash(i * 6 + j, sem, 1096))]
      return [x + Math.cos(a) * raio, y + Math.sin(a) * raio]
    })
    por(poligono(volta), liso(misturar(TERRA, TERRA_SECA, 0.2 + 0.7 * hash(i, sem, 1097))), { bisel: r * 0.6, contorno: 0.14, semente: sem + i, projeta: { dist: 0.7, forca: 0.34, suave: 0.4 } })
  }
}

/** Uma pedrinha do chão: três planos de tom, sem contorno. */
export function pedrinha(cena: Cena, por: Por, x: number, y: number, r: number, sem: number): void {
  const pontos = Array.from({ length: 7 }, (_, i): Ponto => {
    const [a, raio] = [(i / 7) * VOLTA, r * (0.8 + 0.34 * hash(i, sem, 1089))]
    return [x + Math.cos(a) * raio, y + Math.sin(a) * raio * 0.8]
  })
  const forma = poligono(pontos)
  cena.sombras.push(contato(forma, 0.26), { forma, z: r * 0.9, forca: 0.28, suave: 0.8 })
  por(forma, liso([0x9a, 0x94, 0x88]), { bisel: r * 0.6, contorno: 0.18, tom: 0.88 + 0.2 * hash(9, sem, 1089), semente: sem })
}
