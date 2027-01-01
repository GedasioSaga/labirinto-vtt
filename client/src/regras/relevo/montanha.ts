/**
 * A MONTANHA e o PENHASCO em degraus: que altura cada um soma a cada meio quadrado. Cada andar da montanha é um contorno torto,
 * recuado o bastante para caber a face e ainda sobrar chão, e puxado para o norte. O andar em que o mestre mexeu tem o contorno dele. Puro.
 */
import type { AndarDaMao, MontanhaDoRelevo, PenhascoDoRelevo, PontoDoRelevo } from '../../types/mapa/relevo'
import type { VulcaoDaMontanha } from '../../types/mapa/vulcao'
import { caixaDosPontos, comprimento, dentroDoContorno, entre, sorte, type Ponto } from '../cidade/contas'
import { caixaDasDuas, encherVoltas, naCaixa, voltasExatas, type CelulasNaCaixa } from '../formaDoTraco/voltas'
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
export function alturasDosAndares({ altura, andares, andaresDaMao }: Pick<MontanhaDoRelevo, 'altura' | 'andares' | 'andaresDaMao'>): number[] {
  if (andaresDaMao !== undefined) return andaresDaMao.map((a) => a.altura)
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
export function paraDentro(dentro: Uint8Array, L: number, A: number): Float32Array {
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

type CaixaDeCelulas = Omit<CelulasNaCaixa, 'dentro'>

interface AndarEmCelulas {
  readonly dentro: Uint8Array
  readonly meio: MeioDoAndar
}

/** Os andares que couberam, do pé ao topo, todos na mesma caixa. */
interface AndaresNaCaixa {
  readonly caixa: CaixaDeCelulas
  readonly andares: readonly AndarEmCelulas[]
}

/** A distância que o andar de cima guarda da beira do de baixo: a face dele e o chão que sobra. */
export const recuoDoAndar = (sobe: number, beira: MontanhaDoRelevo['beira']): number => larguraDaFace(sobe, BEIRAS.indexOf(beira)) + SOBRA_DO_ANDAR

/** O meio e o raio de um contorno qualquer: é dali que a escada procura por onde subir. */
function meioDasCelulas({ i0, j0, L, dentro }: CelulasNaCaixa): readonly [number, number, number] {
  let [sx, sy, n] = [0, 0, 0]
  for (let q = 0; q < dentro.length; q += 1) {
    if (dentro[q] === 0) continue
    sx += q % L
    sy += Math.floor(q / L)
    n += 1
  }
  return n === 0 ? [i0 / 2, j0 / 2, 0] : [(i0 + sx / n + 0.5) / 2, (j0 + sy / n + 0.5) / 2, Math.sqrt(n / 4 / Math.PI)]
}

function andarDaMao({ voltas, altura, meio }: AndarDaMao, baixo: number, caixa: CaixaDeCelulas): AndarEmCelulas {
  const celulas = naCaixa(encherVoltas(voltas), caixa)
  const [x, y, raio] = meio ?? meioDasCelulas(celulas)
  return { dentro: celulas.dentro, meio: { x, y, raio, altura, baixo } }
}

function andaresGuardados(lista: readonly AndarDaMao[]): AndaresNaCaixa {
  const caixa = lista.map(({ voltas }) => encherVoltas(voltas)).reduce<CaixaDeCelulas>((a, c) => caixaDasDuas(a, c), { i0: 0, j0: 0, L: 0, A: 0 })
  return { caixa, andares: lista.map((andar, n) => andarDaMao(andar, n === 0 ? 0 : lista[n - 1].altura, caixa)) }
}

/** Os andares que o sorteio dá. `guardados[n]` = este fica como o mestre o deixou, e os de cima recuam a partir dele. */
function andaresDoSorteio(m: MontanhaDoRelevo, alturas: readonly number[], guardados: readonly (AndarDaMao | undefined)[] = []): AndaresNaCaixa {
  const alcance = m.raio * 1.9 + 2
  const lado = Math.ceil(alcance * 4) + 2
  const caixa = guardados.reduce<CaixaDeCelulas>((a, g) => (g === undefined ? a : caixaDasDuas(a, encherVoltas(g.voltas))), { i0: Math.floor((m.x - alcance) * 2), j0: Math.floor((m.y - alcance) * 2), L: lado, A: lado })
  const andares: AndarEmCelulas[] = []
  let antes: Float32Array | null = null
  let cy = m.y
  let raio = m.raio
  for (let n = 0; n < alturas.length; n += 1) {
    const baixo = n === 0 ? 0 : alturas[n - 1]
    const recuo = n === 0 ? 0 : recuoDoAndar(alturas[n] - baixo, m.beira)
    if (n > 0) {
      // O que sobra da largura é repartido entre os andares; o meio sobe para o norte: na frente fica o patamar largo.
      const livre = Math.max(0, m.raio - RAIO_DO_TOPO - recuo * (alturas.length - 1)) * (m.vulcao === undefined ? 0.3 : APERTO_DO_VULCAO)
      const passo = recuo + livre / Math.max(1, alturas.length - 1)
      raio -= passo
      cy -= Math.min(3.4, passo * 0.42)
      if (raio < RAIO_DO_TOPO * 0.75 && guardados[n] === undefined) break
    }
    const guardado = guardados[n]
    if (guardado !== undefined) andares.push(andarDaMao(guardado, baixo, caixa))
    else {
      const daBoca = m.vulcao !== undefined && n === alturas.length - 1
      const { dentro, quantas } = andarDaMontanha(daBoca ? { ...m, irregular: m.irregular * TORTO_DA_BOCA } : m, n, cy, raio, caixa, antes, recuo)
      if (quantas < MENOR_ANDAR) break
      andares.push({ dentro, meio: { x: m.x, y: cy, raio, altura: alturas[n], baixo } })
    }
    antes = paraDentro(andares[n].dentro, caixa.L, caixa.A)
  }
  return { caixa, andares }
}

const andaresDaMontanha = (m: MontanhaDoRelevo): AndaresNaCaixa => (m.andaresDaMao === undefined ? andaresDoSorteio(m, alturasDosAndares(m)) : andaresGuardados(m.andaresDaMao))

const montanhasProntas = new WeakMap<MontanhaDoRelevo, DegrausDaForma>()

/** A forma não muda depois de feita: a conta sai uma vez só. */
export function degrausDaMontanha(m: MontanhaDoRelevo): DegrausDaForma {
  const pronta = montanhasProntas.get(m)
  if (pronta !== undefined) return pronta
  const { caixa, andares } = andaresDaMontanha(m)
  const degrau = new Uint8Array(caixa.L * caixa.A)
  for (const { dentro, meio } of andares) for (let q = 0; q < dentro.length; q += 1) if (dentro[q] === 1) degrau[q] = meio.altura
  const topo = andares.at(-1)
  const boca = m.vulcao === undefined || topo === undefined ? null : abrirABoca(degrau, topo.dentro, caixa, m.vulcao)
  const feita = { ...caixa, degrau, coube: andares.length, meios: andares.map((a) => a.meio), ...(boca === null ? {} : { boca }) }
  montanhasProntas.set(m, feita)
  return feita
}

const guardar = ({ caixa, andares }: AndaresNaCaixa, daMao: readonly (AndarDaMao | undefined)[] = []): AndarDaMao[] =>
  andares.map(({ dentro, meio: { x, y, raio, altura } }, n) => daMao[n] ?? { voltas: voltasExatas({ ...caixa, dentro }), altura, meio: [x, y, raio] })

const contornosProntos = new WeakMap<MontanhaDoRelevo, MontanhaDoRelevo>()
/** A montanha com cada andar em contorno, sem mudar célula nenhuma: é o que o primeiro toque da mão faz. */
export function emContorno(m: MontanhaDoRelevo): MontanhaDoRelevo {
  if (m.andaresDaMao !== undefined) return m
  const pronta = contornosProntos.get(m)
  if (pronta !== undefined) return pronta
  const andaresDaMao = guardar(andaresDaMontanha(m))
  const feita = { ...m, andares: andaresDaMao.length, altura: andaresDaMao.at(-1)?.altura ?? m.altura, andaresDaMao }
  contornosProntos.set(m, feita)
  return feita
}

/** O sorteio (a semente, o tamanho ou o quanto é torta) mudou: só os andares em que o mestre não mexeu trocam, cada um na altura que já tinha. */
export function comOSorteioNovo(m: MontanhaDoRelevo): MontanhaDoRelevo {
  const { andaresDaMao: lista, ...solta } = m
  if (lista === undefined) return m
  const daMao = lista.map((a) => (a.daMao === true ? a : undefined))
  if (daMao.every((a) => a === undefined)) return solta
  const nova = guardar(andaresDoSorteio(solta, lista.map((a) => a.altura), daMao), daMao)
  // O andar que não coube no sorteio novo fica como era: sumir com ele seria tirar um andar sem ele pedir.
  return { ...m, andaresDaMao: lista.map((antes, n) => nova[n] ?? antes) }
}

/** Abaixa o miolo do topo. A borda sobra em volta com a mesma largura, e a pedra de dentro sai da conta das faces, como a de fora. */
function abrirABoca(degrau: Uint8Array, topo: Uint8Array, caixa: CaixaDeCelulas, { cratera, fundo, bocaDaMao }: VulcaoDaMontanha): Uint8Array | null {
  const boca = bocaDaMao === undefined ? mioloDoTopo(topo, caixa, cratera) : naCaixa(encherVoltas(bocaDaMao), caixa).dentro.map((v, q) => v & topo[q])
  if (boca.reduce((n, v) => n + v, 0) < MENOR_ANDAR) return null
  // 0 é "fora da montanha": a boca nunca chega ao pé dela.
  for (let q = 0; q < boca.length; q += 1) if (boca[q] === 1) degrau[q] = Math.max(1, degrau[q] - fundo)
  return boca
}

function mioloDoTopo(topo: Uint8Array, { L, A }: CaixaDeCelulas, cratera: number): Uint8Array {
  const daBorda = paraDentro(topo, L, A)
  const borda = daBorda.reduce((a, b) => Math.max(a, b), 0) * (1 - cratera)
  return topo.map((v, q) => (v === 0 || daBorda[q] < borda ? 0 : 1))
}

function andarDaMontanha(m: MontanhaDoRelevo, n: number, cy: number, raio: number, { i0, j0, L, A }: CaixaDeCelulas, antes: Float32Array | null, recuo: number): { readonly dentro: Uint8Array; readonly quantas: number } {
  const dentro = new Uint8Array(L * A)
  const volta = voltaDoAndar(m.semente, n, m.irregular)
  const teto = raio * Math.min(1.9, volta.reduce((a, b) => Math.max(a, b), 0))
  const chao = raio * volta.reduce((a, b) => Math.min(a, b), 9)
  let quantas = 0
  for (let j = 1; j < A - 1; j += 1) {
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
  const feito = p.area === undefined ? penhascoDaLinha(p) : penhascoDaArea(p.area, p.altura)
  penhascosProntos.set(p, feito)
  return feito
}

function penhascoDaArea(area: readonly PontoDoRelevo[][], altura: number): DegrausDaForma {
  const { dentro, ...caixa } = encherVoltas(area)
  return { ...caixa, degrau: dentro.map((v) => v * altura), coube: 1, meios: [] }
}

function penhascoDaLinha(p: PenhascoDoRelevo): DegrausDaForma {
  const contorno = contornoDoPenhasco(p)
  const [x0, y0, x1, y1] = caixaDosPontos(contorno, 1)
  const i0 = Math.floor(x0 * 2)
  const j0 = Math.floor(y0 * 2)
  const L = Math.ceil(x1 * 2) - i0
  const A = Math.ceil(y1 * 2) - j0
  const degrau = new Uint8Array(L * A)
  for (let j = 0; j < A; j += 1) for (let i = 0; i < L; i += 1) if (dentroDoContorno(contorno, (i0 + i + 0.5) / 2, (j0 + j + 0.5) / 2)) degrau[j * L + i] = p.altura
  return { i0, j0, L, A, degrau, coube: 1, meios: [] }
}
