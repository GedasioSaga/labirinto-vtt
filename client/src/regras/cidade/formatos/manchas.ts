/**
 * OS BAIRROS com cara própria: a cidade se reparte em manchas, e cada uma tem a cor de telhado, o aperto e o traçado dela. O que o mestre
 * escolheu para um bairro vale; o resto a semente sorteia, e "Sortear as caras" troca o sorteio. Puro.
 */
import type { PaletaDoBairro } from '../../../types/mapa/cidade'
import type { CaraDoBairro, EscolhasDoFormato, TracadoDoBairro } from '../../../types/mapa/formatoDaCidade'
import type { ClasseDoBairro } from '../../../types/mapa/imperio'
import { caixaDosPontos, comprimento, type Ponto } from '../contas'
import { areaDaVolta, recortar, type Conta } from './contorno'
import type { NucleoDoPlano } from './plano'
import type { Sorteio, Sorteios } from './sorteio'
import { emGrade, emRoda, espalhar, type Tracado } from './tracados'

const VOLTA = Math.PI * 2
export type CorDoBairro = Exclude<PaletaDoBairro, `imperio-${string}`>
export const CORES_DO_BAIRRO: readonly CorDoBairro[] = ['vinho', 'ardosia', 'palha', 'musgo', 'barro']
const TRACADOS_SORTEADOS: readonly (TracadoDoBairro | null)[] = [null, 'redondo', 'grade', 'torto']
const PASSO_DO_CHAO = 18

/** O que o quadro mostra de um bairro e o que as casas dele seguem. */
export interface JeitoDoBairro {
  readonly paleta: PaletaDoBairro
  readonly aperto: number
  readonly torto: number
  readonly tamanho: number
  readonly traca: TracadoDoBairro | null
  /** O mestre escolheu a cor ou o aperto: o centro velho não muda isso. */
  readonly pedida: boolean
  readonly semCasas: boolean
  readonly classe?: ClasseDoBairro
}
export interface Mancha extends JeitoDoBairro {
  readonly onde: Ponto
  /** Quanto um ponto é dela, positivo dentro. */
  readonly regiao: Conta
  /** As ruas dela, quando o traçado é próprio. */
  readonly ruas?: Tracado
}

export const SEM_CARA: CaraDoBairro = { cor: null, aperto: null, traca: null }
const ehCor = (cor: CaraDoBairro['cor']): cor is CorDoBairro => CORES_DO_BAIRRO.some((c) => c === cor)

/** O que o bairro `k` é antes de a cidade existir: o quadro do cartão mostra isto. */
export function caraDoBairro(k: number, { caras, sorteioDasCaras }: Pick<EscolhasDoFormato, 'caras' | 'sorteioDasCaras'>, h: Sorteio): JeitoDoBairro {
  const pedida = caras[k] ?? SEM_CARA
  const s = sorteioDasCaras * 31
  return {
    paleta: ehCor(pedida.cor) ? pedida.cor : CORES_DO_BAIRRO[(k + Math.floor(h(800 + s) * 5)) % 5],
    aperto: pedida.aperto === null ? 1 - h(830 + k + s) * 0.12 : pedida.aperto / 100,
    torto: 0.15 + h(810 + k + s) * 0.5,
    tamanho: 0.08 + h(820 + k + s) * 0.3,
    traca: pedida.traca ?? (sorteioDasCaras > 0 ? TRACADOS_SORTEADOS[Math.floor(h(840 + k + s) * 4)] : null),
    pedida: pedida.cor !== null || pedida.aperto !== null,
    semCasas: pedida.semCasas === true,
  }
}

const meioDe = (p: readonly Ponto[]): Ponto => {
  const [x0, y0, x1, y1] = caixaDosPontos(p)
  return [(x0 + x1) / 2, (y0 + y1) / 2]
}

interface ChaoDasManchas extends Sorteios {
  readonly jeito: EscolhasDoFormato
  readonly R: number
  readonly serve: (x: number, y: number) => boolean
  readonly L: number
  readonly A: number
  readonly quadra: number
}

/** As manchas da cidade, espalhadas. */
export function manchasDaCidade(nucleos: readonly NucleoDoPlano[], { jeito, h, q, R, serve, L, A, quadra }: ChaoDasManchas): Mancha[] {
  const lugares = nucleos.flatMap((n) => n.traca.celas.map(meioDe).filter(([x, y]) => n.f(x, y) > 6 && serve(x, y)))
  // Com muitos rios o meio das quadras cai na água: aí vale qualquer chão seco da cidade.
  if (lugares.length < jeito.bairros * 2) for (let y = PASSO_DO_CHAO / 2; y < A; y += PASSO_DO_CHAO) for (let x = PASSO_DO_CHAO / 2; x < L; x += PASSO_DO_CHAO) if (nucleos.some((n) => n.f(x, y) > 6) && serve(x, y)) lugares.push([x, y])
  const meios = espalhar(lugares, jeito.bairros, () => true)
  return meios.map((onde, k): Mancha => {
    const cara = caraDoBairro(k, jeito, h)
    const regiao: Conta = (x, y) => meios.reduce((menor, o) => (o === onde ? menor : Math.min(menor, comprimento(o[0] - x, o[1] - y))), 999) / 2 - comprimento(onde[0] - x, onde[1] - y) / 2
    if (cara.traca === null) return { onde, ...cara, regiao }
    const alcance = R * 0.9
    const meu: Sorteio = (v) => q(v + 400 + k * 53)
    const ruas = cara.traca === 'redondo'
      ? emRoda({ quadra, x: onde[0], y: onde[1], de: 13, ate: alcance, q: meu, angulos: Array.from({ length: 6 }, (_, i) => ((i + meu(i) * 0.4) / 6) * VOLTA), passo: 31 })
      : emGrade({ quadra, x: onde[0], y: onde[1], alcance, q: meu, giro: h(850 + k) * 1.5, torto: cara.traca === 'torto' ? 1 : 0 })
    return { onde, ...cara, regiao, ruas }
  })
}

/** Em que mancha este lote está: a de meio mais perto. A que tem a cara escolhida só fica com o que é dela (`partesDoLote`). */
function manchaDoLote(manchas: readonly Mancha[], p: readonly Ponto[]): number {
  const [x, y] = meioDe(p)
  const longe = ({ onde }: Mancha): number => comprimento(onde[0] - x, onde[1] - y)
  const doSorteio = manchas.flatMap((m, k) => (temEscolha(m) ? [] : [k]))
  return (doSorteio.length === 0 ? manchas.map((_, k) => k) : doSorteio).reduce((m, k) => (longe(manchas[k]) < longe(manchas[m]) ? k : m))
}

/** O mestre escolheu a cor, a distância ou a falta de casas deste bairro? */
const temEscolha = ({ pedida, semCasas }: Pick<Mancha, 'pedida' | 'semCasas'>): boolean => pedida || semCasas
/** Do lote partido, o menor pedaço que ainda dá um bairro, em quadrados. */
const LASCA = 480

export interface ParteDoLote {
  readonly p: readonly Ponto[]
  readonly mancha: number
}

/**
 * O lote inteiro segue a cara da mancha mais perto, como no protótipo. Já o que o mestre escolheu para um bairro vale no chão todo dele, e só
 * nele: o lote que atravessa a divisa se parte ali. A lasca de cor fica com o lado maior; a de um bairro sem casas sai do mesmo jeito.
 */
export function partesDoLote(p: readonly Ponto[], manchas: readonly Mancha[], menor: number): ParteDoLote[] {
  const partes: ParteDoLote[] = []
  const area = (voltas: readonly (readonly Ponto[])[]): number => voltas.reduce((s, v) => s + areaDaVolta(v), 0)
  let resto: (readonly Ponto[])[] = [p]
  // Os sem casas primeiro: a lasca que um bairro de outra cor leva do vizinho não pode ser de um deles.
  for (const [k, m] of [...manchas.entries()].filter(([, v]) => temEscolha(v)).sort(([, a], [, b]) => Number(b.semCasas) - Number(a.semCasas))) {
    const lasca = m.semCasas ? menor : LASCA
    resto = resto.flatMap((r): readonly (readonly Ponto[])[] => {
      const dentro = recortar(r, m.regiao)
      const [dela, toda] = [area(dentro), areaDaVolta(r)]
      if (dentro.length === 0 || (!m.semCasas && dela < LASCA)) return [r]
      if (toda - dela < lasca) {
        partes.push({ p: r, mancha: k })
        return []
      }
      partes.push(...dentro.map((parte): ParteDoLote => ({ p: parte, mancha: k })))
      const fora = recortar(r, (x, y) => -m.regiao(x, y))
      if (area(fora) < toda - dela / 2) return fora
      // O bairro ficou inteiro no meio do lote, e um contorno não tem buraco: o que sobra em volta vai em duas metades.
      return [1, -1].flatMap((lado) => recortar(r, (x, y) => Math.min(-m.regiao(x, y), (x - m.onde[0]) * lado)))
    })
  }
  return [...resto.map((r): ParteDoLote => ({ p: r, mancha: manchaDoLote(manchas, r) })), ...partes].filter((parte) => areaDaVolta(parte.p) > menor)
}
