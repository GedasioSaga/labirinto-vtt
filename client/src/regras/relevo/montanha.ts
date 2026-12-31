/**
 * A MONTANHA e o PENHASCO em degraus: que altura cada um soma a cada meio quadrado. Cada andar da montanha é um contorno torto,
 * recuado o bastante para caber a face e ainda sobrar chão, e puxado para o norte. Puro.
 */
import type { MontanhaDoRelevo, PenhascoDoRelevo } from '../../types/mapa/relevo'
import type { VulcaoDaMontanha } from '../../types/mapa/vulcao'
import { caixaDosPontos, comprimento, dentroDoContorno, entre, sorte, type Ponto } from '../cidade/contas'
import { BEIRAS, larguraDaFace } from './medidas'

/** Chão que sobra em cada andar além da face do andar de cima. */
const SOBRA_DO_ANDAR = 3
const RAIO_DO_TOPO = 3
/** Menos que isto de células não é andar. */
const MENOR_ANDAR = 40

export interface MeioDoAndar {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly altura: number
  readonly baixo: number
}

/** O que a forma soma em cada célula da caixa dela (0 = fora). */
export interface DegrausDaForma {
  readonly i0: number
  readonly j0: number
  readonly L: number
  readonly A: number
  readonly degrau: Uint8Array
  /** Quantos andares couberam, e o meio de cada um: é por onde as escadas sobem. */
  readonly coube: number
  readonly meios: readonly MeioDoAndar[]
  /** 1 = a boca do vulcão: o chão dela já vem mais baixo em `degrau`. Ausente = não é vulcão, ou o topo é pequeno demais. */
  readonly boca?: Uint8Array
}

/** A altura de cada andar acima do chão da montanha, do pé ao topo. */
export function alturasDosAndares({ altura, andares }: Pick<MontanhaDoRelevo, 'altura' | 'andares'>): number[] {
  const n = entre(Math.round(andares), 1, Math.max(1, Math.round(altura)))
  return Array.from({ length: n }, (_, i) => Math.round((altura * (i + 1)) / n))
}

const RUMOS = 1024
const POR_VOLTA = RUMOS / (Math.PI * 2)

/** O raio da montanha em cada rumo: seis ondas sorteadas. Numa tabela, porque cada célula de cada andar pergunta por ele. */
function voltaDoAndar(semente: number, andar: number, irregular: number): Float32Array {
  const ondas = [2, 3, 4, 5, 6, 7].map((k) => ({
    k,
    fase: sorte(semente, k, 1) * Math.PI * 2 + (sorte(semente, k, 2, andar) - 0.5) * 0.9,
    forca: irregular * (0.3 / (k * 0.55)) * (0.5 + sorte(semente, k, 3)),
  }))
  return Float32Array.from({ length: RUMOS + 1 }, (_, n) => {
    const a = n / POR_VOLTA - Math.PI
    return ondas.reduce((r, o) => r + Math.cos(a * o.k + o.fase) * o.forca, 1)
  })
}

const noRumo = (volta: Float32Array, a: number): number => {
  const v = entre((a + Math.PI) * POR_VOLTA, 0, RUMOS - 1e-3)
  const i = Math.floor(v)
  return volta[i] + (volta[i + 1] - volta[i]) * (v - i)
}

/** Distância, em quadrados, de cada célula de dentro até a de fora mais perto; 0 fora. */
function paraDentro(dentro: Uint8Array, L: number, A: number): Float32Array {
  const d = new Float32Array(L * A)
  for (let q = 0; q < d.length; q += 1) if (dentro[q] === 1) d[q] = 1e3
  // Ida e volta. A menor das quatro à mão: num mapa grande `Math.min` com cinco valores por célula pesava na abertura.
  const passada = (q: number, de: number): void => {
    const reto = Math.min(d[q + de], d[q + de * L]) + 0.5
    const torto = Math.min(d[q + de * L + 1], d[q + de * L - 1]) + 0.707
    const menor = reto < torto ? reto : torto
    if (menor < d[q]) d[q] = menor
  }
  const ultima = (A - 1) * L - 1
  for (let q = L; q < ultima; q += 1) if (dentro[q] === 1) passada(q, -1)
  for (let q = ultima - 1; q >= L; q -= 1) if (dentro[q] === 1) passada(q, 1)
  return d
}

/** O vulcão afina menos que a montanha: o alto dele tem de caber a cratera, e ela é quase redonda. */
const APERTO_DO_VULCAO = 0.12
const TORTO_DA_BOCA = 0.45

const montanhasProntas = new WeakMap<MontanhaDoRelevo, DegrausDaForma>()

/** A forma não muda depois de feita: a conta sai uma vez só. */
export function degrausDaMontanha(m: MontanhaDoRelevo): DegrausDaForma {
  const pronta = montanhasProntas.get(m)
  if (pronta !== undefined) return pronta
  const alturas = alturasDosAndares(m)
  const alcance = m.raio * 1.9 + 2
  const i0 = Math.floor((m.x - alcance) * 2)
  const j0 = Math.floor((m.y - alcance) * 2)
  const L = Math.ceil(alcance * 4) + 2
  const degrau = new Uint8Array(L * L)
  const meios: MeioDoAndar[] = []
  let antes: Float32Array | null = null
  let cy = m.y
  let raio = m.raio
  for (let n = 0; n < alturas.length; n += 1) {
    const baixo = n === 0 ? 0 : alturas[n - 1]
    const recuo = n === 0 ? 0 : larguraDaFace(alturas[n] - baixo, BEIRAS.indexOf(m.beira)) + SOBRA_DO_ANDAR
    if (n > 0) {
      // O que sobra da largura é repartido entre os andares; o meio sobe para o norte: na frente fica o patamar largo.
      const livre = Math.max(0, m.raio - RAIO_DO_TOPO - recuo * (alturas.length - 1)) * (m.vulcao === undefined ? 0.3 : APERTO_DO_VULCAO)
      const passo = recuo + livre / Math.max(1, alturas.length - 1)
      raio -= passo
      cy -= Math.min(3.4, passo * 0.42)
      if (raio < RAIO_DO_TOPO * 0.75) break
    }
    const daBoca = m.vulcao !== undefined && n === alturas.length - 1
    const { dentro, quantas } = andarDaMontanha(daBoca ? { ...m, irregular: m.irregular * TORTO_DA_BOCA } : m, n, cy, raio, { i0, j0, L }, antes, recuo)
    if (quantas < MENOR_ANDAR) break
    for (let q = 0; q < dentro.length; q += 1) if (dentro[q] === 1) degrau[q] = alturas[n]
    antes = paraDentro(dentro, L, L)
    meios.push({ x: m.x, y: cy, raio, altura: alturas[n], baixo })
  }
  const boca = m.vulcao === undefined || antes === null ? null : abrirABoca(degrau, antes, m.vulcao)
  const feita = { i0, j0, L, A: L, degrau, coube: meios.length, meios, ...(boca === null ? {} : { boca }) }
  montanhasProntas.set(m, feita)
  return feita
}

/** Abaixa o miolo do topo. A borda sobra em volta com a mesma largura, e a pedra de dentro sai da conta das faces, como a de fora. */
function abrirABoca(degrau: Uint8Array, daBorda: Float32Array, { cratera, fundo }: VulcaoDaMontanha): Uint8Array | null {
  const borda = daBorda.reduce((a, b) => Math.max(a, b), 0) * (1 - cratera)
  const boca = new Uint8Array(degrau.length)
  let quantas = 0
  for (let q = 0; q < boca.length; q += 1) {
    if (daBorda[q] === 0 || daBorda[q] < borda) continue
    boca[q] = 1
    quantas += 1
  }
  if (quantas < MENOR_ANDAR) return null
  // 0 é "fora da montanha": a boca nunca chega ao pé dela.
  for (let q = 0; q < boca.length; q += 1) if (boca[q] === 1) degrau[q] = Math.max(1, degrau[q] - fundo)
  return boca
}

function andarDaMontanha(m: MontanhaDoRelevo, n: number, cy: number, raio: number, { i0, j0, L }: { readonly i0: number; readonly j0: number; readonly L: number }, antes: Float32Array | null, recuo: number): { readonly dentro: Uint8Array; readonly quantas: number } {
  const dentro = new Uint8Array(L * L)
  const volta = voltaDoAndar(m.semente, n, m.irregular)
  const teto = raio * Math.min(1.9, volta.reduce((a, b) => Math.max(a, b), 0))
  const chao = raio * volta.reduce((a, b) => Math.min(a, b), 9)
  let quantas = 0
  for (let j = 1; j < L - 1; j += 1) {
    const y = ((j0 + j + 0.5) / 2 - cy) * 1.12
    if (Math.abs(y) >= teto) continue
    for (let i = 1; i < L - 1; i += 1) {
      const q = j * L + i
      if (antes !== null && antes[q] < recuo) continue
      const x = (i0 + i + 0.5) / 2 - m.x
      const d = comprimento(x, y)
      if (d >= teto || (d >= chao && d >= raio * noRumo(volta, Math.atan2(y, x)))) continue
      dentro[q] = 1
      quantas += 1
    }
  }
  return { dentro, quantas }
}

/** O contorno da área alta: a beira puxada e, do lado alto, a volta de trás arredondada. */
export function contornoDoPenhasco({ linha, lado, fundo }: Pick<PenhascoDoRelevo, 'linha' | 'lado' | 'fundo'>): Ponto[] {
  const n = linha.length
  const tras = linha.map((ponto, i): Ponto => {
    const a = linha[Math.max(0, i - 1)]
    const b = linha[Math.min(n - 1, i + 1)]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    // Nas pontas a área fecha arredondada, senão o fim do penhasco sai cortado a régua.
    const t = n > 1 ? Math.sin((entre(Math.min(i, n - 1 - i) / Math.max(1, (n - 1) * 0.28), 0, 1) * Math.PI) / 2) : 1
    const d = fundo * (0.45 + 0.55 * t)
    return [ponto[0] + ((b[1] - a[1]) / l) * d * lado, ponto[1] - ((b[0] - a[0]) / l) * d * lado]
  })
  return [...linha, ...tras.reverse()]
}

const penhascosProntos = new WeakMap<PenhascoDoRelevo, DegrausDaForma>()

export function degrausDoPenhasco(p: PenhascoDoRelevo): DegrausDaForma {
  const pronto = penhascosProntos.get(p)
  if (pronto !== undefined) return pronto
  const contorno = contornoDoPenhasco(p)
  const [x0, y0, x1, y1] = caixaDosPontos(contorno, 1)
  const i0 = Math.floor(x0 * 2)
  const j0 = Math.floor(y0 * 2)
  const L = Math.ceil(x1 * 2) - i0
  const A = Math.ceil(y1 * 2) - j0
  const degrau = new Uint8Array(L * A)
  for (let j = 0; j < A; j += 1) for (let i = 0; i < L; i += 1) if (dentroDoContorno(contorno, (i0 + i + 0.5) / 2, (j0 + j + 0.5) / 2)) degrau[j * L + i] = p.altura
  const feito = { i0, j0, L, A, degrau, coube: 1, meios: [] }
  penhascosProntos.set(p, feito)
  return feito
}
