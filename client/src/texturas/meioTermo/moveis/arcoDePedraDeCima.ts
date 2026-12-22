/**
 * ARCO DE PEDRA VISTO DE CIMA (22/12/2026, item 16 do goal, família "Arcos e bocas de pedra"): o arco por cima de um
 * caminho. De cima ele é uma viga maciça de blocos em cunha, clara no alto, com a face escura do lado de baixo da tela, e
 * dois pés quadrados que aparecem em volta das pontas. O chão escurece embaixo dele: é por ali que se passa.
 *
 * Como lê a 25% de zoom: uma barra clara entre dois quadrados, com a sombra dela solta no chão, longe do pé.
 *
 * O que diz "arco", e não "muro": as pedras são largas no meio e finas nas pontas (a curva vista de cima as encurta), a
 * chave sai dos dois lados, a metade virada para a luz é mais clara que a outra, a beira de baixo da face é curva, e entre os
 * pés se vê o chão. E o que diz "alto" é a sombra comprida, que não encosta na viga.
 *
 * Tudo é montado NA TELA e devolvido ao objeto (`desgirarCena`), como o muro quebrado: girado um quarto de volta, o arco
 * corre de pé, só o pé de baixo mostra a face e o escuro do chão fica dos dois lados. Material: `pedra`. As outras versões
 * estão em `versoes/arcoDePedraDeCimaVersoes.ts`.
 */
import { hash, type Rgb } from '../../ruido'
import { caixa, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import { liso, luzNaCoisa, type Risco } from './apoioDosLivrosEPapeis'
import type { TonsDaPedra } from './pedraPartida'
import { naTela } from './pilhaDeFatias'
import { desgirarCena, quartosDoGiro } from './pipaDeitada'
import { bloco, porPedraCaida, porPedraTalhada, tonsDaRuina } from './apoioDaRuinaDePedra'
import { gastoDaPedra, limitar, musgo, sombraComprida, sulco, vezes } from './apoioDosArcosDePedra'

/** A altura do arco, em casas: é dela que sai a sombra comprida. */
export const ALTURA_DO_ARCO_DE_PEDRA = 2
/** A pegada para a qual os lugares foram escritos, em px: 3,5 x 1 casa. */
const LARGA = 196
const FUNDA = 56

// ---------- as medidas ----------

export interface Medidas {
  /** Quanto o comprido e o través esticam na pegada que veio, e a menor das duas. */
  readonly ex: number
  readonly k: number
  /** A meia largura do alto da viga e onde ele fica na tela (px, para baixo do meio), com o arco deitado. */
  readonly b: number
  readonly meio: number
  /** Quanto da face aparece na chave e no pé: a diferença é a curva de baixo do arco. */
  readonly naChave: number
  readonly noPe: number
  /** O meio lado do pé de través, e a face dele. */
  readonly pe: number
  readonly faceDoPe: number
}

/** Meio comprimento da viga, onde o vão começa e o meio do pé, ao longo do arco (px da pegada escrita). */
export const MEIA_VIGA = 82
const VAO = 52
const MEIO_DO_PE = 73.6
const MEIO_LADO_DO_PE = 23

function medidas(c: ContextoDoMovel): Medidas {
  const [ex, ey] = [c.w / LARGA, c.h / FUNDA]
  const k = Math.min(1.25, ey)
  // De través a viga não engrossa sem fim: na pegada funda ela fica no meio, e o pé cresce até 1,25 vez.
  return { ex, k, b: 15.6 * k, meio: -9.2 * k, naChave: 7 * k, noPe: 13.6 * k, pe: 24.7 * k, faceDoPe: 3.9 * k }
}

/** O arco já na tela: deitado (corre em x) ou de pé (corre em y). */
export interface ArcoNaTela {
  readonly c: ContextoDoMovel
  readonly deitado: boolean
  /** Para que lado da tela vai o +x do objeto, ao longo do arco: 1 ou -1. */
  readonly sentido: number
  readonly tons: TonsDaPedra
  readonly m: Medidas
}

/** De pé, a viga encurta para a face do pé de baixo caber na pegada. */
const encurta = (deitado: boolean, m: Medidas): number => (deitado ? 1 : 1 - m.noPe / 2 / (MEIA_VIGA * m.ex))

/** Quanto a viga arqueia para cima no meio (px): o alto do arco está mais perto de quem olha. */
const BOJO = 1.8

/** Um ponto do alto da viga na tela: `ao` longo do arco (px da pegada escrita, no objeto) e `detraves` (px, na tela). */
export function noAlto({ deitado, sentido, m }: ArcoNaTela, ao: number, detraves: number): Ponto {
  const t = ao * sentido * m.ex
  if (deitado) return [t, m.meio + detraves + BOJO * m.k * (0.5 - Math.cos((Math.PI * ao) / 2 / MEIA_VIGA))]
  return [detraves, t * encurta(deitado, m) - m.noPe / 2 + 1]
}

/** Um desvio de través do objeto, na tela. */
const deTraves = ({ deitado, sentido }: ArcoNaTela, v: number): number => (deitado ? sentido * v : -sentido * v)

// ---------- as pedras da viga ----------

/** Uma pedra da viga: de onde a onde vai ao longo do arco, e quanto saiu do lugar (px e rad, no objeto). */
export interface PedraDaViga {
  readonly de: number
  readonly ate: number
  readonly sai?: number
  readonly gira?: number
}

/**
 * Sete pedras, largas no meio e mais finas nas pontas: é a curva do arco, vista de cima. Com nove, finas, elas liam como
 * tábuas numa prateleira. Duas já saíram do lugar.
 */
export const CUNHAS: readonly PedraDaViga[] = [
  { de: -82, ate: -62 },
  { de: -62, ate: -38.4, sai: -2.4, gira: -0.04 },
  { de: -38.4, ate: -14.2 },
  { de: -14.2, ate: 14.4 },
  { de: 14.4, ate: 38.6 },
  { de: 38.6, ate: 61.6, sai: 2, gira: 0.045 },
  { de: 61.6, ate: 82 },
]
const CHAVE = 3

/** Quanto a junta pende por px de través, por px que ela está longe do meio: as cunhas apontam para o meio do vão. */
const PENDE = 1 / 560
/** A face que olha para a luz (a metade de cima e da esquerda) clareia, a outra escurece. */
const VIRADA = 0.42
/** Quanto a pedra quebrada recua (fração do dente), da beira de cima à de baixo: uma mordida, e não um serrote. */
const DENTES: readonly number[] = [0.1, 0.5, 0.36, 0.86, 1, 0.62, 0.7, 0.15]

export interface JeitoDaViga {
  readonly pedras: readonly PedraDaViga[]
  readonly sem: number
  /** Os pedaços de pé, do número de uma pedra ao de outra (sem contar a última). Sem isto, a viga é uma só. */
  readonly tramos?: readonly (readonly [number, number])[]
  readonly riscos?: (i: number, b: number) => readonly Risco[]
}

function porPedraDaViga(arco: ArcoNaTela, cena: Cena, { pedras, sem, riscos: aMais }: JeitoDaViga, i: number, quebra: readonly [boolean, boolean]): void {
  const { c, deitado, sentido, tons, m } = arco
  const p = pedras[i]
  const chave = i === CHAVE && pedras.length === CUNHAS.length
  const b = m.b * (chave ? 1.12 : 1 + 0.03 * (hash(i, sem, 4761) - 0.5))
  const ao = (p.de + p.ate) / 2
  const [x, y] = noAlto(arco, ao, deTraves(arco, (p.sai ?? 0) * m.k) + (hash(i, sem, 4762) - 0.5) * 1.2)
  const a = ((p.ate - p.de) / 2) * m.ex * encurta(deitado, m) - 0.8
  const numero = sem + i * 7
  const ang = (deitado ? 0 : Math.PI / 2) + (p.gira ?? 0)
  const meio = ao * sentido * m.ex
  const pende = (t: number, v: number): Ponto => [t - (deitado ? (meio + t) * v * PENDE : 0) + (hash(Math.round(t + v * 3), numero, 4763) - 0.5) * 0.8, v]
  // Os lados na ordem: cima, a ponta de lá, baixo, a ponta de cá.
  const [naCa, naLa] = sentido > 0 ? quebra : [quebra[1], quebra[0]]
  const dente = Math.min(7 * m.k, a * 0.5)
  const ponta = (lado: 1 | -1, rota: boolean): Ponto[] => (rota ? DENTES.map((d, j) => pende(lado * (a - d * dente), lado * (-b + (2 * b * j) / (DENTES.length - 1)))) : [pende(lado * a, -lado * b), pende(lado * a, lado * b)])
  const [la, ca] = [ponta(1, naLa), ponta(-1, naCa)]
  const pontos = [...la, ...ca]
  const partidos = [...(naLa ? la.slice(1).map((_, j) => j) : []), ...(naCa ? ca.slice(1).map((_, j) => la.length + j) : [])]
  const { lascas, riscos } = gastoDaPedra(a, b, numero, luzNaCoisa(0, ang), tons, 1.2)
  porPedraTalhada(c, cena, {
    x,
    y,
    ang,
    pontos,
    tons,
    mat: c.m.pedra,
    sem: numero,
    tom: (0.97 + 0.08 * hash(i, sem, 4764)) * (chave ? 1.03 : 1),
    luz: 0.16 - (VIRADA * meio) / (MEIA_VIGA * m.ex) + (chave ? 0.08 : 0),
    chanfro: (chave ? 3 : 2.4) * m.k,
    canto: partidos.length > 0 ? 0.6 : 1.2,
    roida: 0.6,
    partidos: partidos.length > 0 ? partidos : undefined,
    larguraDaQuebra: 3.6,
    lascas,
    riscos: [...riscos, ...(aMais?.(i, b) ?? [])],
    projeta: { dist: (chave ? 3 : 1.7) * m.k, forca: 0.42, suave: 1.1 },
  })
}

// ---------- a face ----------

/** O tom da face, do alto ao pé, vezes a sombra da pedra: ela olha contra a luz. */
const TOM_DA_FACE = { alto: 1.12, pe: 0.84 } as const
/** Até onde (px do meio) a face é do arco; dali para fora ela é do pé, assentada em fiadas. */
const NASCE_O_ARCO = VAO + 5

/** Até onde a face desce em `x` (px da tela, com o arco deitado): reta no pé, curva por baixo do vão. */
function beiraDeBaixo({ m }: ArcoNaTela, x: number): number {
  const alto = m.meio + m.b
  const q = x / (VAO * m.ex)
  return alto + (Math.abs(q) >= 1 ? m.noPe : m.noPe - (m.noPe - m.naChave) * Math.sqrt(1 - q * q))
}

/** A face da viga de `x0` a `x1`: as cunhas em leque por cima do vão, as fiadas nos pés, e a beira de baixo é a curva do arco. */
function porFaceDoArco(arco: ArcoNaTela, cena: Cena, x0: number, x1: number, juntas: readonly number[], sem: number): void {
  const { c, tons, m } = arco
  const alto = m.meio + m.b - 3 * m.k
  const n = Math.max(4, Math.round((x1 - x0) / 7))
  const deBaixo = Array.from({ length: n + 1 }, (_, i): Ponto => { const x = x0 + ((x1 - x0) * i) / n; return [x, beiraDeBaixo(arco, x)] })
  const [foco, nasce, fiada] = [70 * m.k, NASCE_O_ARCO * m.ex, 7.2 * m.k]
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const desce = y - alto
    const deLado = Math.abs(x)
    let pedra: number
    let junta: number
    if (deLado < nasce) {
      // A cunha desta altura para baixo aponta para o meio do vão.
      const u = x / (1 - desce / foco)
      let i = 0
      while (i < juntas.length - 2 && juntas[i + 1] <= u) i += 1
      pedra = i
      junta = Math.min(Math.abs(u - juntas[i]), Math.abs(juntas[i + 1] - u), nasce - deLado)
    } else {
      const f = Math.floor((desce - 3 * m.k) / fiada)
      const meia = f % 2 === 0 ? 14 * m.ex : 21 * m.ex
      pedra = 20 + f * 2 + (deLado - nasce < meia ? 0 : 1) + (x < 0 ? 8 : 0)
      const naFiada = desce - 3 * m.k - f * fiada
      junta = Math.min(naFiada, fiada - naFiada, Math.abs(deLado - nasce - meia), deLado - nasce)
    }
    let k = (TOM_DA_FACE.alto + (TOM_DA_FACE.pe - TOM_DA_FACE.alto) * limitar(desce / (m.noPe + 3 * m.k), 0, 1)) * (0.88 + 0.24 * hash(pedra, sem, 4765)) + 0.16 * ruido(x * 0.33, y * 0.33 + sem)
    k += (0.56 - k) * 0.85 * limitar(1.2 - junta, 0, 1)
    for (let q = 0; q < 3; q += 1) s[q] = tons[0][q] * k
  }
  cena.partes.push(c.peca(poligono([[x0, alto], [x1, alto], ...deBaixo.reverse()]), liso(tons[0]), { bisel: 0, contorno: 0.2, semente: 1 + (sem % 997), textura, projeta: { dist: 3 * m.k, forca: 0.3, suave: 1.6 } }))
}

/** A face do pé de baixo, com o arco de pé: duas fiadas da largura da viga. */
function porFaceDoPe({ c, tons, m }: ArcoNaTela, cena: Cena, y0: number, sem: number): void {
  const [b, alto] = [m.b - 0.6, m.noPe]
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const f = limitar(((y - y0) / alto) * 2, 0, 1.999)
    const j = Math.floor(f)
    const daFiada = Math.min(f - j, 1 - (f - j)) * (alto / 2)
    const doMeio = Math.abs(x - (j === 0 ? -0.2 : 0.35) * b)
    let k = TOM_DA_FACE.alto + (TOM_DA_FACE.pe - TOM_DA_FACE.alto) * ((y - y0) / alto) + 0.16 * ruido(x * 0.33 + sem, y * 0.33) + 0.12 * (hash(j * 2 + (x > (j === 0 ? -0.2 : 0.35) * b ? 1 : 0), sem, 4766) - 0.5)
    k += (0.5 - k) * 0.85 * limitar(1.3 - Math.min(daFiada, doMeio), 0, 1)
    for (let q = 0; q < 3; q += 1) s[q] = tons[0][q] * k
  }
  cena.partes.push(c.peca(caixa(-b, y0 - 3, b, y0 + alto), liso(tons[0]), { bisel: 0, contorno: 0.2, semente: 1 + (sem % 997), textura }))
}

// ---------- os pés e o chão ----------

/** Um ponto do chão do objeto na tela, e o giro que leva uma coisa do objeto para ela. */
export const noChao = ({ deitado, sentido }: ArcoNaTela, x: number, y: number): Ponto => (deitado ? [sentido * x, sentido * y] : [-sentido * y, sentido * x])
export const giroNaTela = ({ deitado, sentido }: ArcoNaTela): number => (deitado ? (sentido > 0 ? 0 : Math.PI) : (sentido * Math.PI) / 2)

/** O meio de um pé na tela: `lado` -1 ou 1, no objeto. */
export function meioDoPe({ deitado, sentido, m }: ArcoNaTela, lado: number): Ponto {
  const t = lado * sentido * MEIO_DO_PE * m.ex
  return deitado ? [t, -m.faceDoPe / 2] : [0, t - m.faceDoPe / 2]
}

/** Os meios lados de um pé na tela. */
export function ladosDoPe({ deitado, m }: ArcoNaTela): Ponto {
  const ao = MEIO_LADO_DO_PE * m.ex
  return deitado ? [ao, m.pe] : [m.pe, ao - m.faceDoPe / 2]
}

/** O pé quadrado, maior que a viga dos quatro lados. */
export function porPe(arco: ArcoNaTela, cena: Cena, lado: number, sem: number, riscos: readonly Risco[] = []): void {
  const { c, tons, m } = arco
  const [x, y] = meioDoPe(arco, lado)
  const [a, b] = ladosDoPe(arco)
  const luz = luzNaCoisa(0, 0)
  const gasto = gastoDaPedra(a, b, sem, luz, tons, 2)
  // A junta fica no quarto de fora do pé: no meio, a viga a esconde.
  const junta = arco.deitado ? sulco((px, py) => Math.abs(py - b * 0.62) + 0.4 * ruido(px * 0.2, 5), luz, tons, 0.45) : sulco((px, py) => Math.abs(px - b * 0.1) + 0.4 * ruido(5, py * 0.2), luz, tons, 0.45)
  porPedraCaida(c, cena, { x, y, ang: 0, pontos: bloco(a, b, sem, 0.9), tons, mat: c.m.pedra, sem, alto: m.faceDoPe / 0.42, tom: 0.93, chanfro: 2.8 * m.k, canto: 1.5, roida: 0.7, lascas: gasto.lascas, riscos: [junta, ...gasto.riscos, ...riscos] })
}

/** As sombras de um pedaço de viga, de `de` a `ate` ao longo do arco: a do alto, solta e longe, e o escuro embaixo dele. */
export function porSombraDaViga({ c, deitado, sentido, m }: ArcoNaTela, cena: Cena, de: number, ate: number, escuro: number): void {
  const alto = ALTURA_DO_ARCO_DE_PEDRA * c.g * m.k
  const [t0, t1] = [de, ate].map((v) => v * sentido * m.ex).sort((p, q) => p - q)
  const largo = m.b * 0.96
  const meio = m.meio + m.noPe
  cena.sombras.push({ forma: deitado ? caixa(t0, meio - largo, t1, meio + largo, 2) : caixa(-largo, t0, largo, t1, 2), z: alto, solta: true, forca: 0.3, suave: 4.4 * m.k })
  // O escuro da passagem sai dos dois lados da viga: só do lado do pé da tela, o arco lia como um banco de pedra.
  const [v0, v1] = [Math.max(t0, -VAO * m.ex), Math.min(t1, VAO * m.ex)]
  if (escuro > 0 && v1 > v0) cena.sombras.push({ forma: deitado ? caixa(v0, -27 * m.k, v1, 17 * m.k, 4) : caixa(-24 * m.k, v0, 24 * m.k, v1, 4), z: 0, solta: true, forca: escuro, suave: 7 * m.k })
}

/** A sombra de um pé: a coluna inteira, do chão ao alto. */
export function porSombraDoPe(arco: ArcoNaTela, cena: Cena, lado: number, alturaEmCasas = ALTURA_DO_ARCO_DE_PEDRA): void {
  const { c, deitado, m } = arco
  const [x, y] = meioDoPe(arco, lado)
  const ao = 20 * m.ex
  const largo = m.b * 0.96
  const [a, b, fora] = deitado ? [ao, largo, m.meio + m.noPe] : [largo, ao, y]
  cena.sombras.push(sombraComprida(c, [[x - a, fora - b], [x + a, fora - b], [x + a, fora + b], [x - a, fora + b]], alturaEmCasas * c.g * m.k, 0.3, 3 * m.k))
}

// ---------- o arco inteiro ----------

/** Monta na tela e devolve ao objeto, no quarto de volta em que ele está. */
export function naTelaDoArco(objeto: ContextoDoMovel, cena: Cena, montar: (arco: ArcoNaTela, tela: Cena) => void): void {
  const q = quartosDoGiro(objeto.giro)
  const deitado = q % 2 === 0
  const tela: Cena = { partes: [], sombras: [], corDoPiso: ESCURO_DA_PEDRA }
  const c: ContextoDoMovel = deitado ? { ...objeto, giro: 0 } : { ...objeto, giro: 0, w: objeto.h, h: objeto.w, hw: objeto.hh, hh: objeto.hw }
  const [sx, sy] = naTela(1, 0, q)
  montar({ c, deitado, sentido: sx + sy, tons: tonsDaRuina(c.m.pedra), m: medidas(objeto) }, tela)
  if (q === 0) {
    cena.partes.push(...tela.partes)
    cena.sombras.push(...tela.sombras)
    cena.corDoPiso = tela.corDoPiso
  } else desgirarCena(tela, q, cena)
}

/** O fundo escuro das juntas da viga. */
const fundoDaJunta = (tons: TonsDaPedra): Rgb => vezes(tons[0], 0.62)

/** A viga de pedras em cunha: por pedaço que ficou de pé, a face, o fundo das juntas e as pedras, das pontas para a chave. */
export function porViga(arco: ArcoNaTela, cena: Cena, jeito: JeitoDaViga): void {
  const { c, deitado, sentido, tons, m } = arco
  const { pedras, sem } = jeito
  const tramos = jeito.tramos ?? [[0, pedras.length] as const]
  const juntas = [pedras[0].de, ...pedras.map((p) => p.ate)].map((v) => v * sentido * m.ex * (deitado ? 1 - m.b * PENDE : 1)).sort((a, b) => a - b)
  for (const [i0, i1] of tramos) {
    const [de, ate] = [pedras[i0].de, pedras[i1 - 1].ate]
    const quebra: readonly [boolean, boolean] = [i0 > 0, i1 < pedras.length]
    const [p, q] = [noAlto(arco, de, 0), noAlto(arco, ate, 0)]
    const recua = (rota: boolean): number => (rota ? 8 * m.k : 0.8)
    const [r0, r1] = sentido > 0 ? [recua(quebra[0]), recua(quebra[1])] : [recua(quebra[1]), recua(quebra[0])]
    const b = m.b - 0.9
    if (deitado) porFaceDoArco(arco, cena, Math.min(p[0], q[0]) + r0 * 0.6, Math.max(p[0], q[0]) - r1 * 0.6, juntas, sem)
    else if (Math.max(p[1], q[1]) > 0 && (sentido > 0 ? !quebra[1] : !quebra[0])) porFaceDoPe(arco, cena, Math.max(p[1], q[1]), sem)
    const fundo: Forma = deitado ? caixa(Math.min(p[0], q[0]) + r0, m.meio - b, Math.max(p[0], q[0]) - r1, m.meio + b) : caixa(-b, Math.min(p[1], q[1]) + r0, b, Math.max(p[1], q[1]) - r1)
    cena.partes.push(c.peca(fundo, liso(fundoDaJunta(tons)), { bisel: 0, contorno: 0, semente: 3, projeta: { dist: 5 * m.k, forca: 0.36, suave: 2 } }))
    const ordem = Array.from({ length: i1 - i0 }, (_, i) => i0 + i).sort((a, z) => Math.abs(z - CHAVE) - Math.abs(a - CHAVE))
    for (const i of ordem) porPedraDaViga(arco, cena, jeito, i, [quebra[0] && i === i0, quebra[1] && i === i1 - 1])
  }
}

/** O musgo do arco: na beira de cima de duas pedras e na junta de uma terceira. */
export const MUSGO_DO_ARCO = (i: number, b: number): readonly Risco[] => (i === 0 ? [musgo(4, -b * 0.8, 9, 3)] : i === 4 ? [musgo(11, b * 0.7, 9, 7)] : i === 6 ? [musgo(-5, -b * 0.7, 8, 11)] : [])

/** O arco inteiro, com as versões por cima dele. */
export function porArcoInteiro(arco: ArcoNaTela, cena: Cena, jeito: JeitoDaViga): void {
  for (const lado of [-1, 1]) porSombraDoPe(arco, cena, lado)
  porSombraDaViga(arco, cena, -MEIA_VIGA, MEIA_VIGA, 0.5)
  for (const lado of [-1, 1]) {
    porPe(arco, cena, lado, jeito.sem + 80 + lado)
    cena.sombras.push(contato(caixaDoPe(arco, lado), 0.34))
  }
  porViga(arco, cena, jeito)
}

function caixaDoPe(arco: ArcoNaTela, lado: number): Forma {
  const [x, y] = meioDoPe(arco, lado)
  const [a, b] = ladosDoPe(arco)
  return caixa(x - a, y - b, x + a, y + b + arco.m.faceDoPe, 2)
}

export const montarArcoDePedraDeCima: MontarMovel = (c, cena) => naTelaDoArco(c, cena, (arco, tela) => porArcoInteiro(arco, tela, { pedras: CUNHAS, sem: 3300, riscos: MUSGO_DO_ARCO }))
