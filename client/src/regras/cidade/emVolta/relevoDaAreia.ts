/**
 * O RELEVO DA AREIA: a altura das dunas em cada ponto, e o campo que diz a que distância está a cidade. Puro e com
 * semente: a duna sai do lugar dela, e onde há rua, casa, muro ou monumento a altura é zero. A conta do mestre, o pintor e
 * o teste leem a mesma função.
 *
 * A duna é um dente de serra ao longo do vento: sobe devagar pelas costas, quebra numa crista e desce de uma vez pela
 * face abrigada. Nas pontas, onde ela é baixa, a crista anda para a frente: é isso que a curva em meia-lua.
 */
import type { TerrenoVisto } from '../../../types/mapa/terrenoDaCidade'
import { entre, mistura, suave, varrerContorno, varrerLinha, type Malha, type Ponto } from '../contas'
import { ruido } from '../mar/curvas'

/** Sem duna até esta distância da cidade; dela até a segunda, a duna cresce. */
const [LIVRE_DE_DUNA, DUNA_INTEIRA] = [2, 15]
/** Mais longe que isto da cidade, o quanto exato não importa. */
const LONGE_DA_CIDADE = 40

/** O feitio de cada areia: a distância entre as dunas, quanto a face abrigada ocupa e quanto a crista serpenteia. */
const FEITIO = {
  deserto: { passo: 17, face: 0.17, torce: 1, alta: 3.1, cruza: 0.42 },
  ferro: { passo: 13, face: 0.12, torce: 0.7, alta: 2.9, cruza: 0.55 },
}

/** Uma fila de dunas: `w` ao longo do vento, `c` atravessado. */
function fila(w: number, c: number, passo: number, face: number, torce: number, k0: number): number {
  const f = (w + (ruido(c * 0.034 + k0, w * 0.011) * 15 + ruido(c * 0.1 + 31 + k0, w * 0.03) * 4.4 + ruido(c * 0.31 + 7, w * 0.09 + k0) * 0.9) * torce) / passo
  const k = Math.floor(f)
  const s = f - k
  // Cada duna tem as suas pontas: a força dela varia ao longo da crista, e não conta para a vizinha.
  const a = suave(-0.24, 0.2, ruido(c * 0.052 + k * 7.31 + k0, k * 3.71 + 0.5) + ruido(c * 0.17 + k * 3.1, k * 1.7) * 0.3)
  const crista = mistura(0.95 - face, 0.56, a)
  if (s < crista) {
    const t = s / crista
    return a * t * (0.42 + 0.58 * t)
  }
  return a * Math.max(0, 1 - (s - crista) / face)
}

export interface Dunas {
  /** Em casas, já com o sossego em volta da cidade (`longe`, a distância até ela). */
  readonly altura: (x: number, y: number, longe: number) => number
  /** A coordenada ao longo do vento: é nela que as ondas finas se desenham. */
  readonly aoVento: (x: number, y: number) => number
  readonly rumo: Ponto
  readonly maior: number
}

/** `vento`: para onde ele sopra. */
export function criarDunas(t: Pick<TerrenoVisto, 'qual' | 'dunas' | 'onde'>, vento: Ponto): Dunas {
  const F = FEITIO[t.qual]
  const volta = Math.atan2(vento[1], vento[0])
  const [co, si] = [Math.cos(volta), Math.sin(volta)]
  const [co2, si2] = [Math.cos(volta + 0.95), Math.sin(volta + 0.95)]
  const [dx, dy] = [t.onde * 37.7, t.onde * 13.3]
  const alta = F.alta * t.dunas ** 1.1
  const aoVento = (x: number, y: number): number => (x + dx) * co + (y + dy) * si
  function altura(x: number, y: number, longe: number): number {
    if (longe <= LIVRE_DE_DUNA || alta <= 0) return 0
    const [ax, ay] = [x + dx, y + dy]
    const [w, c] = [ax * co + ay * si, ay * co - ax * si]
    const [w2, c2] = [ax * co2 + ay * si2, ay * co2 - ax * si2]
    // Há campos de dunas grandes e planícies quase lisas entre eles.
    const campo = 0.4 + 0.75 * suave(-0.28, 0.16, ruido(ax * 0.017, ay * 0.017) + ruido(ax * 0.05, ay * 0.05) * 0.25)
    const grande = fila(w, c, F.passo, F.face, F.torce, 0)
    const menor = fila(w2, c2, F.passo * 0.47, F.face * 1.2, F.torce * 0.42, 90) * F.cruza
    // A menor cavalga a grande: onde uma passa por cima da outra nasce uma crista em forquilha.
    return alta * campo * Math.max(grande + menor * 0.24, menor * (0.55 + 0.6 * grande)) * suave(LIVRE_DE_DUNA, DUNA_INTEIRA, longe)
  }
  return { altura, aoVento, rumo: [co, si], maior: alta * 1.45 }
}

/** Distância em duas passadas, no lugar: `d` começa em 0 onde está o que se mede. */
function espalhar(d: Float32Array, L: number, A: number): void {
  const passa = (q: number, v: number, custo: number): void => { if (d[v] + custo < d[q]) d[q] = d[v] + custo }
  for (let j = 0; j < A; j += 1) for (let i = 0; i < L; i += 1) {
    const q = j * L + i
    if (i > 0) passa(q, q - 1, 1)
    if (j === 0) continue
    passa(q, q - L, 1)
    if (i > 0) passa(q, q - L - 1, 1.41)
    if (i < L - 1) passa(q, q - L + 1, 1.41)
  }
  for (let j = A - 1; j >= 0; j -= 1) for (let i = L - 1; i >= 0; i -= 1) {
    const q = j * L + i
    if (i < L - 1) passa(q, q + 1, 1)
    if (j === A - 1) continue
    passa(q, q + L, 1)
    if (i < L - 1) passa(q, q + L + 1, 1.41)
    if (i > 0) passa(q, q + L - 1, 1.41)
  }
}

/** Cidade a esta distância do campo aberto já conta como beira dele. */
const CAMPO_ABERTO = 7
/** O muro segura a areia: atravessá-lo vale por tantos quadrados de cidade. */
const FUNDO_DA_CIDADE = 60

/** Tudo em casas. */
export interface OQueEstaDePe {
  /** A linha e o raio em volta dela. */
  readonly linhas: readonly (readonly [linha: readonly Ponto[], raio: number])[]
  readonly contornos: readonly (readonly Ponto[])[]
  /** Verdadeiro onde há outra coisa que a duna não pode cobrir. */
  readonly mais: ((x: number, y: number) => boolean) | null
  /** O que está no campo e a duna contorna, sem ser cidade. */
  readonly soltos: readonly (readonly [linha: readonly Ponto[], raio: number])[]
}

/** Um número por casa do mapa. `longe` mede de fora até a cidade; `fundo`, de dentro dela até o campo aberto. */
export interface CampoDaAreia {
  readonly L: number
  readonly A: number
  readonly longe: Float32Array
  readonly fundo: Float32Array
}

export function criarCampoDaAreia(largura: number, altura: number, { linhas, contornos, mais, soltos }: OQueEstaDePe): CampoDaAreia {
  const [L, A] = [Math.ceil(largura) + 1, Math.ceil(altura) + 1]
  const longe = new Float32Array(L * A).fill(LONGE_DA_CIDADE)
  // A malha das contas tem dois pontos por quadrado: com tudo pela metade ela tem um.
  const M: Malha = { x0: 0, y0: 0, L, A, m: new Uint8Array(0) }
  const aqui = (q: number): void => { longe[q] = 0 }
  const meio = (p: readonly Ponto[]): Ponto[] => p.map(([x, y]) => [x / 2, y / 2])
  for (const [linha, raio] of linhas) varrerLinha(M, meio(linha), (raio + 0.4) / 2, aqui)
  for (const p of contornos) {
    varrerContorno(M, meio(p), aqui)
    varrerLinha(M, meio([...p, p[0]]), 0.35, aqui)
  }
  if (mais !== null) for (let j = 0, q = 0; j < A; j += 1) for (let i = 0; i < L; i += 1, q += 1) if (longe[q] !== 0 && mais(i + 0.5, j + 0.5)) longe[q] = 0
  espalhar(longe, L, A)
  const fundo = new Float32Array(L * A)
  for (let q = 0; q < fundo.length; q += 1) fundo[q] = longe[q] > CAMPO_ABERTO ? 0 : FUNDO_DA_CIDADE
  espalhar(fundo, L, A)
  if (soltos.length > 0) {
    for (const [linha, raio] of soltos) varrerLinha(M, meio(linha), (raio + 0.4) / 2, aqui)
    espalhar(longe, L, A)
  }
  return { L, A, longe, fundo }
}

/** Lê um dos números do campo num ponto qualquer. O número mora no meio do quadrado. Fora do mapa, a cidade só fica mais longe. */
export function lerCampoDaAreia(campo: CampoDaAreia, qual: 'longe' | 'fundo', x: number, y: number): number {
  const d = campo[qual]
  const { L, A } = campo
  const [u, v] = [entre(x - 0.5, 0, L - 1.001), entre(y - 0.5, 0, A - 1.001)]
  const [i, j] = [Math.floor(u), Math.floor(v)]
  const q = j * L + i
  const [f, g] = [u - i, v - j]
  const a = d[q] + (d[q + 1] - d[q]) * f
  const b = d[q + L] + (d[q + L + 1] - d[q + L]) * f
  const dentro = a + (b - a) * g
  return qual === 'longe' ? dentro + Math.max(0, -x, -y, x - L + 1, y - A + 1) : dentro
}

