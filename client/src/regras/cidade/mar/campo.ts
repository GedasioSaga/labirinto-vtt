/**
 * O CAMPO DO MAR (P46): a distância de cada ponto até a beira, positiva dentro da água, e que beira é. Casa, rua, muralha e
 * gesto leem o mesmo campo, e por isso ninguém discorda de onde o mar começa. `fazerCampo` o tira das formas que a planta
 * desenha; `campoDosAneis` (`aneisDoMar.ts`), da água que está no mapa. Medida em casas da grade da cidade. Pura.
 */
import { Blocos, caixaDosPontos, comprimento, dentroDoContorno, distanciaAoTrecho, entre, enxugar, medirLinha, pontoMaisPerto, varrerContorno, varrerLinha, type Caixa, type Malha, type Ponto } from '../contas'
import { curva, ruido } from './curvas'

export const PRAIA = 0
export const FALESIA = 1
export const CAIS = 2
/** Quanto de chão a beira come antes de uma casa caber: a areia inteira, a borda da pedra, o calçamento. */
const FOLGA_DA_BEIRA = [4.4, 1.3, 0.7] as const // as const: um valor por beira, na ordem delas
/** Mapa maior que este usa malha de 1 casa: a de meia seria de milhões de pontos a cada gesto. */
const LADO_DA_MALHA_FINA = 520
const ESCALA_DO_CAMPO = 256
export const LONGE = 120
/** Mais longe que isto da beira, o quanto exato não importa: quem manda ali é outra forma. */
const PERTO_DA_BEIRA = 4
/** Até onde, do calçamento, a beira é a do cais. */
const JUNTO_DO_CAIS = 1.6

export interface CampoDoMar {
  /** O lado de cada quadradinho da malha, em casas. */
  readonly passo: number
  readonly L: number
  readonly A: number
  /** Em 1/256 de casa. */
  readonly d: Int16Array
  readonly beira: Uint8Array
}

/** Um traço que faz água ou terra. Com `raio` é linha grossa; sem ele, contorno fechado, que `folga` alarga. A última vence. */
export interface FormaDoMar {
  readonly faz: 'agua' | 'terra'
  readonly p: readonly Ponto[]
  readonly raio?: number
  readonly folga?: number
  readonly beira: 'praia' | 'falesia'
  readonly reta?: true
  /** É a margem que já está no mapa: onde é ela que manda, nada treme, e a beira é a que está lá. */
  readonly pronta?: true
}

export interface MarDoPlano {
  readonly base: 'agua' | 'terra'
  readonly formas: readonly FormaDoMar[]
}

export interface CaisDoPlano {
  readonly p: readonly Ponto[]
  readonly largura: number
}

const alargada = (forma: FormaDoMar): number => forma.raio ?? forma.folga ?? 0

const tracos = new WeakMap<FormaDoMar, readonly Ponto[]>()
/** O traço suave de uma forma. O do cais é reto de quina a quina: amolecido, sobrava uma lasca de grama entre a pedra e a água. */
export function tracoDaForma(forma: FormaDoMar): readonly Ponto[] {
  let t = tracos.get(forma)
  if (t === undefined) {
    t = forma.reta === true ? forma.p : curva(forma.raio !== undefined ? forma.p : [...forma.p, forma.p[0]], 1)
    tracos.set(forma, t)
  }
  return t
}

const caixas = new WeakMap<FormaDoMar, Caixa>()
/** Quanto o ponto está dentro da forma (negativo fora; bem longe dela, qualquer negativo). */
function dentroDaForma(forma: FormaDoMar, x: number, y: number): number {
  const linha = tracoDaForma(forma)
  let caixa = caixas.get(forma)
  if (caixa === undefined) {
    caixa = caixaDosPontos(linha, alargada(forma))
    caixas.set(forma, caixa)
  }
  if (x < caixa[0] || y < caixa[1] || x > caixa[2] || y > caixa[3]) return -1
  const { d } = pontoMaisPerto(linha, x, y)
  if (forma.raio !== undefined) return forma.raio - d
  return (dentroDoContorno(linha, x, y) ? d : -d) + (forma.folga ?? 0)
}

/** A mesma conta para milhares de pontos junto da margem: só olha os trechos vizinhos. Longe, responde `PERTO_DA_BEIRA` com o sinal certo. */
export function medidorDaForma(forma: FormaDoMar): (x: number, y: number) => number {
  const linha = tracoDaForma(forma)
  const trechos = new Blocos<{ readonly a: Ponto; readonly b: Ponto }>(8)
  const porFaixa = new Map<number, { readonly a: Ponto; readonly b: Ponto }[]>()
  const alcance = alargada(forma) + PERTO_DA_BEIRA
  for (let i = linha.length > 1 ? 1 : 0; i < linha.length; i += 1) {
    const t = { a: linha[Math.max(0, i - 1)], b: linha[i] }
    trechos.por(caixaDosPontos([t.a, t.b], alcance), t)
    if (forma.raio !== undefined) continue
    for (let y = Math.floor(Math.min(t.a[1], t.b[1])); y <= Math.max(t.a[1], t.b[1]); y += 1) {
      const daFaixa = porFaixa.get(y)
      if (daFaixa === undefined) porFaixa.set(y, [t])
      else daFaixa.push(t)
    }
  }
  return (x, y) => {
    let d = alcance
    for (const { a, b } of trechos.perto([x, y, x, y])) d = Math.min(d, distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]))
    if (forma.raio !== undefined) return forma.raio - d
    let dentro = false
    for (const { a, b } of porFaixa.get(Math.floor(y)) ?? []) if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) dentro = !dentro
    return (dentro ? d : -d) + (forma.folga ?? 0)
  }
}

/** Há água neste ponto? Pela conta direta dos traços, sem malha. */
export function aguaNoPonto(mar: MarDoPlano, x: number, y: number): boolean {
  for (let i = mar.formas.length - 1; i >= 0; i -= 1) if (dentroDaForma(mar.formas[i], x, y) > 0) return mar.formas[i].faz === 'agua'
  return mar.base === 'agua'
}

/** De que lado da linha do cais fica a água: 1 no lado positivo do produto vetorial, -1 no outro. */
export function ladoDaAgua(ehAgua: (x: number, y: number) => boolean, linha: readonly Ponto[], largura: number): 1 | -1 {
  const medida = medirLinha(linha)
  const f = largura / 2 + 2
  let votos = 0
  for (let s = 0.5; s < medida.total; s += 2) {
    const a = medida.em(s)
    const b = medida.em(Math.min(medida.total, s + 0.5))
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
    if (ehAgua(a[0] + nx * f, a[1] + ny * f)) votos += 1
    if (ehAgua(a[0] - nx * f, a[1] - ny * f)) votos -= 1
  }
  return votos >= 0 ? 1 : -1
}

/** O cais refaz a beira: a faixa dele é terra firme e, na frente, a água encosta direto na pedra. */
function formasDoCais(mar: MarDoPlano, cais: CaisDoPlano): FormaDoMar[] {
  const lado = ladoDaAgua((x, y) => aguaNoPonto(mar, x, y), cais.p, cais.largura)
  const medida = medirLinha(cais.p)
  const frente: Ponto[] = []
  for (let s = 1.6; s <= medida.total - 1.6; s += 1) {
    const a = medida.em(s - 0.5)
    const b = medida.em(s + 0.5)
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const f = lado * (cais.largura / 2 + 1.3)
    frente.push([(a[0] + b[0]) / 2 - ((b[1] - a[1]) / l) * f, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / l) * f])
  }
  const faixa: FormaDoMar = { faz: 'terra', reta: true, p: cais.p, raio: cais.largura / 2 - 0.1, beira: 'praia' }
  return frente.length > 1 ? [{ faz: 'agua', reta: true, p: frente, raio: 1.5, beira: 'praia' }, faixa] : [faixa]
}

/** Como `fazerCampo` mede a beira junto da margem. */
export interface MedidaDaBeira {
  /** Que beira é, perto deste ponto. Ausente = a da última forma que mandou nele. */
  readonly beiraEm?: (x: number, y: number) => number
  /** A margem já está pronta: nada a treme. */
  readonly exata?: true
  /** Onde fica, no mapa, o canto do pedaço que se mede: a margem treme com o lugar dela, e não com o do pedaço. */
  readonly origem?: Ponto
}

/** A conta exata vale na margem; dali para fora a distância se espalha pela malha. */
export function fazerCampo(mar: MarDoPlano, largura: number, altura: number, cais: readonly CaisDoPlano[] = [], { beiraEm: qualBeira, exata: semTremer, origem: [ox, oy] = [0, 0] }: MedidaDaBeira = {}): CampoDoMar {
  const passo = Math.max(largura, altura) > LADO_DA_MALHA_FINA ? 1 : 0.5
  const [L, A] = [Math.ceil(largura / passo), Math.ceil(altura / passo)]
  // As contas de varrer andam em meia casa: na malha grossa, os pontos vão pela metade.
  const e = 0.5 / passo
  const M: Malha = { x0: 0, y0: 0, L, A, m: new Uint8Array(0) }
  const molhada = new Uint8Array(L * A).fill(mar.base === 'agua' ? 1 : 0)
  const formas = [...mar.formas, ...(semTremer === true ? [] : cais.flatMap((c) => formasDoCais(mar, c)))].map((f) => {
    const linha = tracoDaForma(f)
    return { faz: f.faz, raio: f.raio, larga: alargada(f), linha, medir: medidorDaForma(f), caixa: caixaDosPontos(linha, alargada(f) + 3), qual: f.beira === 'falesia' ? FALESIA : PRAIA, pronta: semTremer === true || f.pronta === true }
  })
  for (const f of formas) {
    const vale = f.faz === 'agua' ? 1 : 0
    const linha = f.linha.map(([x, y]): Ponto => [x * e, y * e])
    const molhar = (q: number): void => { molhada[q] = vale }
    if (f.raio === undefined) varrerContorno(M, linha, molhar)
    if (f.larga > 0) varrerLinha(M, enxugar(linha, 0.05), f.larga * e, molhar)
  }

  const longe = new Float32Array(L * A)
  const beira = new Uint8Array(L * A)
  const exata = new Uint8Array(L * A)
  for (let q = 0; q < longe.length; q += 1) longe[q] = molhada[q] !== 0 ? LONGE : -LONGE
  const volta = passo < 1 ? 2 : 1
  for (let j = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1) {
      const q = j * L + i
      if (!(i + 1 < L && molhada[q + 1] !== molhada[q]) && !(j + 1 < A && molhada[q + L] !== molhada[q])) continue
      for (let v = Math.max(0, j - volta + 1); v <= Math.min(A - 1, j + volta); v += 1) for (let u = Math.max(0, i - volta + 1); u <= Math.min(L - 1, i + volta); u += 1) exata[v * L + u] = 1
    }
  }

  const medirNaBeira = (q: number, x: number, y: number): void => {
    let d = mar.base === 'agua' ? LONGE : -LONGE
    let qual = PRAIA
    let pronta = semTremer === true
    for (const f of formas) {
      if (x < f.caixa[0] || y < f.caixa[1] || x > f.caixa[2] || y > f.caixa[3]) continue
      const s = f.medir(x, y)
      const novo = f.faz === 'agua' ? Math.max(d, s) : Math.min(d, -s)
      if (novo !== d) [qual, pronta] = [f.qual, f.pronta]
      d = novo
    }
    if (qualBeira !== undefined && pronta) qual = qualBeira(x, y)
    // A margem à mão nunca é régua; a do cais é.
    let doCais = Infinity
    for (const c of cais) doCais = Math.min(doCais, pontoMaisPerto(c.p, x, y).d - c.largura / 2)
    if (doCais < JUNTO_DO_CAIS) qual = CAIS
    const [u, v] = [x + ox, y + oy]
    const treme = pronta ? 0 : qual === FALESIA ? ruido(u * 0.8, v * 0.8) * 0.75 + ruido(u * 0.3, v * 0.3) * 0.25 : ruido(u * 0.28, v * 0.28) * 0.7 + ruido(u * 0.9 + 7, v * 0.9) * 0.25
    longe[q] = d + treme * entre((doCais - 1) / 3, 0, 1)
    beira[q] = qual
  }
  for (let j = 0, q = 0; j < A; j += 1) for (let i = 0; i < L; i += 1, q += 1) if (exata[q] !== 0) medirNaBeira(q, (i + 0.5) * passo, (j + 0.5) * passo)
  espalhar(longe, beira, exata, L, A, passo)
  const d = new Int16Array(L * A)
  for (let q = 0; q < d.length; q += 1) d[q] = Math.round(entre(longe[q], -LONGE, LONGE) * ESCALA_DO_CAMPO)
  return { passo, L, A, d, beira }
}

/** Os vizinhos de cada ponto que já passou; os saltos de cavalo tiram a cara de octógono. */
const VIZINHOS = [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.4142], [1, -1, 1.4142], [-2, -1, 2.2361], [2, -1, 2.2361], [-1, -2, 2.2361], [1, -2, 2.2361]] as const // as const: coluna, linha e custo de cada salto

/** Espalha a distância dos pontos exatos para o resto, em duas passadas. */
function espalhar(longe: Float32Array, beira: Uint8Array, exata: Uint8Array, L: number, A: number, passo: number): void {
  for (const s of [1, -1]) {
    const saltos = VIZINHOS.map(([x, y, c]) => ({ x: x * s, y: y * s, pula: y * s * L + x * s, custo: c * passo }))
    for (let j = s > 0 ? 0 : A - 1; j >= 0 && j < A; j += s) {
      for (let i = s > 0 ? 0 : L - 1; i >= 0 && i < L; i += s) {
        const q = j * L + i
        if (exata[q] !== 0) continue
        const lado = longe[q] >= 0 ? 1 : -1
        let menor = longe[q] * lado
        for (const { x, y, pula, custo } of saltos) {
          const u = i + x
          const v = j + y
          if (u < 0 || v < 0 || u >= L || v >= A) continue
          // Beira que ninguém mediu não é beira.
          if (longe[q + pula] === LONGE || longe[q + pula] === -LONGE) continue
          const t = longe[q + pula] * lado + custo
          if (t >= menor) continue
          menor = t
          beira[q] = beira[q + pula]
        }
        longe[q] = lado * Math.max(menor, 0.02)
      }
    }
  }
}

/** A distância até a margem neste ponto: positiva na água. */
export function aguaEm({ passo, L, A, d }: CampoDoMar, x: number, y: number): number {
  const u = entre(x / passo - 0.5, 0, L - 1.001)
  const v = entre(y / passo - 0.5, 0, A - 1.001)
  const i = Math.floor(u)
  const j = Math.floor(v)
  const q = j * L + i
  const f = u - i
  const g = v - j
  return ((d[q] * (1 - f) + d[q + 1] * f) * (1 - g) + (d[q + L] * (1 - f) + d[q + L + 1] * f) * g) / ESCALA_DO_CAMPO
}

export const beiraEm = ({ passo, L, A, beira }: CampoDoMar, x: number, y: number): number => beira[entre(Math.floor(y / passo), 0, A - 1) * L + entre(Math.floor(x / passo), 0, L - 1)]

/** Para onde a água fica mais funda. */
export function rumoDoMar(campo: CampoDoMar, x: number, y: number): Ponto | null {
  const e = 0.5
  const gx = aguaEm(campo, x + e, y) - aguaEm(campo, x - e, y)
  const gy = aguaEm(campo, x, y + e) - aguaEm(campo, x, y - e)
  const l = comprimento(gx, gy)
  return l < 0.05 ? null : [gx / l, gy / l]
}

/** O chão deste ponto está perto demais da água para uma casa? */
export const molhaACasa = (campo: CampoDoMar, x: number, y: number, perdao = 0): boolean => aguaEm(campo, x, y) > perdao - FOLGA_DA_BEIRA[beiraEm(campo, x, y)]
