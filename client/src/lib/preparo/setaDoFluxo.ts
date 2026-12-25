import { PASSO_DO_FLUXO, TAMANHO_DA_CAIXA } from './arrumarFluxo'
import type { Ponto } from './posicoesDaTeia'

/**
 * O DESENHO DE UMA SETA DO FLUXO, só pelo lugar das caixas: sai de baixo de uma
 * e chega em cima da outra, ou vai de lado a lado na mesma fileira. Ela nunca
 * passa por trás de outra caixa: isso esconderia a seta e faria parecer que as
 * do meio estão ligadas. Tenta os caminhos do mais simples ao mais comprido e
 * fica com o primeiro livre em que também se lê o que está escrito nela.
 */

const { w: L, h: A } = TAMANHO_DA_CAIXA
/** A ponta para um pouco antes da borda. */
const RESPIRO = 5
const TAMANHO_DA_PONTA = 9
const ABERTURA_DA_PONTA = 0.5
/** O ar entre a seta e uma caixa em que ela não toca. */
const FOLGA = 8
/** De quanto em quanto se confere (e se acerta com o ponteiro) o caminho. */
const PASSO_DA_AMOSTRA = 20

type Curva = readonly [Ponto, Ponto, Ponto, Ponto]

/** O lugar do que está escrito, no tamanho em que se lê: `x` e `y` são o meio dele. */
export interface LugarDoRotulo extends Ponto {
  readonly w: number
  readonly h: number
}

export interface Area {
  readonly x0: number
  readonly x1: number
  readonly y0: number
  readonly y1: number
}

export interface SetaDesenhada {
  readonly d: string
  /** O caminho em pontos, do começo à ponta. */
  readonly pontos: readonly Ponto[]
  /** `null` = não há nada escrito nela. */
  readonly rotulo: LugarDoRotulo | null
  /** Tudo o que ela ocupa: a curva e o que está escrito. */
  readonly area: Area
  /** Nenhum caminho livre: ela passa atrás de uma caixa, e só mudando as caixas de lugar isso se resolve. */
  readonly apertada: boolean
  /** Não é o desenho mais simples: alguém por perto a fez desviar, ou tirou do meio o que está escrito. */
  readonly desviada: boolean
}

export interface ComoDesenhar {
  readonly rotulo?: string
  /** Quantas setas saem de `a` e chegam em `b`: o que está escrito fica do lado em que não encosta no da vizinha. */
  readonly saidas?: number
  readonly entradas?: number
  /** As outras caixas da folha. */
  readonly outras?: readonly Ponto[]
  /** O que já está escrito nas outras setas. */
  readonly rotulos?: Iterable<LugarDoRotulo>
  /** Com centenas de caixas andando ao mesmo tempo: o primeiro caminho, sem conferir quem está na frente. O desenho certo vem quando elas chegam. */
  readonly depressa?: boolean
}

// ─── O que está escrito ──────────────────────────────────────────────────────

/** A letra da seta de um degrau afastado (17 px): cabendo nesta, cabe na de perto. */
const LARGURA_DA_LETRA = 8.2
const BORDA_DO_ROTULO = 22
const LARGURA_MAXIMA = 190
const LINHA_DO_ROTULO = 21
/** Quanto do escrito, para cada lado do meio, existe também com a letra menor (a de perto): afastado até aqui, ele ainda encosta na linha. */
const AINDA_NA_LINHA = 0.36

function tamanhoDoRotulo(rotulo: string): { readonly w: number; readonly h: number } {
  const inteiro = rotulo.trim().length * LARGURA_DA_LETRA + BORDA_DO_ROTULO
  return { w: Math.min(LARGURA_MAXIMA, inteiro), h: (inteiro > LARGURA_MAXIMA ? 2 : 1) * LINHA_DO_ROTULO + 5 }
}

export const cobre = (a: LugarDoRotulo, b: LugarDoRotulo, folga: number): boolean => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + folga && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + folga

/** Por onde se tenta pôr o que está escrito, do começo (0) à ponta (1), depois do lugar de sempre. */
const AO_LONGO = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82]

/** De quanto em quanto se procura um lugar em volta quando não há nenhum na seta. */
const ANEL = 22
const RUMOS = Array.from({ length: 16 }, (_, indice) => (indice * Math.PI) / 8)

/** O lugar mais perto deste em que o que está escrito não cobre caixa nenhuma. Há sempre um: as caixas acabam. */
function foraDasCaixas(lugar: LugarDoRotulo, caixas: readonly LugarDoRotulo[], escritos: readonly LugarDoRotulo[]): LugarDoRotulo {
  const livre = (qual: LugarDoRotulo) => !caixas.some((caixa) => cobre(qual, caixa, 3)) && !escritos.some((outro) => cobre(qual, outro, 2))
  for (let raio = ANEL; raio < ANEL * 500; raio += ANEL)
    for (const rumo of RUMOS) {
      const qual = { ...lugar, x: lugar.x + Math.cos(rumo) * raio, y: lugar.y + Math.sin(rumo) * raio }
      if (livre(qual)) return qual
    }
  return lugar
}

// ─── Os caminhos ─────────────────────────────────────────────────────────────

const ponto = (x: number, y: number): Ponto => ({ x, y })

/** De um ponto a outro, saindo e chegando na vertical. */
const emS = (a: Ponto, b: Ponto, puxa = Math.abs(b.y - a.y) / 2): Curva => {
  const rumo = b.y >= a.y ? 1 : -1
  return [a, ponto(a.x, a.y + rumo * puxa), ponto(b.x, b.y - rumo * puxa), b]
}

/** Quantas caixas cabem entre as duas: quanto mais longe a seta vai, mais por fora ela passa, e uma não anda em cima da outra. */
const puladas = (distancia: number, passo: number): number => Math.max(0, Math.min(3, Math.round(Math.abs(distancia) / passo) - 1))

/** Os desvios que a seta que desce tenta, do mais reto ao mais aberto. */
const DESVIOS = [0.86, -0.86, 1.5, -1.5]
const DESVIO_POR_CAIXA = 0.24

function* descendo(a: Ponto, b: Ponto): Generator<readonly Curva[]> {
  const de = ponto(a.x, a.y + A / 2)
  const ate = ponto(b.x, b.y - A / 2 - RESPIRO)
  const puxa = Math.max(26, Math.min((b.y - a.y - A) * 0.5, 130))
  // Entre dois desvios iguais, o do lado de onde ela sai.
  const lado = a.x < b.x ? -1 : 1
  const maisLonge = 0.86 + DESVIO_POR_CAIXA * Math.max(0, puladas(b.y - a.y, PASSO_DO_FLUXO.y) - 1)
  for (const quanto of [0, maisLonge, -maisLonge, ...DESVIOS]) yield [[de, ponto(a.x + quanto * lado * L, de.y + puxa), ponto(b.x + quanto * lado * L, ate.y - puxa), ate]]
}

/** A altura do arco por cima (ou por baixo) da fileira: 3/4 dela é o quanto ele se afasta das caixas. */
const ARCO = 66
const ARCO_POR_CAIXA = 22
const OUTROS_ARCOS = [66, 100, 150, 230]
/** A que vai para a esquerda corre um pouco abaixo: ida e volta entre duas vizinhas são duas linhas. */
const ABAIXO_DA_IDA = 16

function* aoLado(a: Ponto, b: Ponto): Generator<readonly Curva[]> {
  const lado = b.x > a.x ? 1 : -1
  const puxa = Math.max(20, (Math.abs(b.x - a.x) - L) * 0.45)
  const desce = lado > 0 ? 0 : ABAIXO_DA_IDA
  yield [[ponto(a.x + (lado * L) / 2, a.y + desce), ponto(a.x + lado * (L / 2 + puxa), a.y + desce), ponto(b.x - lado * (L / 2 + puxa), b.y + desce), ponto(b.x - lado * (L / 2 + RESPIRO), b.y + desce)]]
  // Fora do meio da caixa: ali chega (em cima) e sai (embaixo) a seta de quem está nas outras fileiras.
  const [x0, x1] = [a.x + (lado * L) / 4, b.x - (lado * L) / 4]
  // A ida vai por cima, a volta por baixo.
  for (const altura of [ARCO + ARCO_POR_CAIXA * Math.max(0, puladas(b.x - a.x, PASSO_DO_FLUXO.x) - 1), ...OUTROS_ARCOS])
    for (const rumo of [-lado, lado]) {
      const y = rumo < 0 ? Math.min(a.y, b.y) - A / 2 - altura : Math.max(a.y, b.y) + A / 2 + altura
      yield [[ponto(x0, a.y + (rumo * A) / 2), ponto(x0, y), ponto(x1, y), ponto(x1, b.y + rumo * (A / 2 + RESPIRO))]]
    }
}

/** O quanto a volta se afasta do lado das caixas. */
const VOLTAS_POR_FORA = [84, 46] as const
const VOLTA_POR_CAIXA = 26

function* voltando(a: Ponto, b: Ponto): Generator<readonly Curva[]> {
  // Pelo lado de fora: o de quem está mais longe do meio. Na mesma coluna, à esquerda; à direita desvia a que desce.
  const primeiro = a.x > b.x ? 1 : -1
  const aMais = VOLTA_POR_CAIXA * puladas(b.y - a.y, PASSO_DO_FLUXO.y)
  for (const fora of [VOLTAS_POR_FORA[0] + aMais, ...VOLTAS_POR_FORA])
    for (const lado of [primeiro, -primeiro]) {
      const x = lado > 0 ? Math.max(a.x, b.x) + L / 2 + fora : Math.min(a.x, b.x) - L / 2 - fora
      yield [[ponto(a.x + (lado * L) / 2, a.y), ponto(x, a.y), ponto(x, b.y), ponto(b.x + lado * (L / 2 + RESPIRO), b.y)]]
    }
}

/** Até onde se procura um vão, para cada lado das duas caixas. */
const LONGE = L * 1.9

/**
 * Pelos vãos: em cada fileira do caminho, desce reto pelo vão mais perto, e só
 * anda de lado entre uma fileira e a outra. `null` = não há vão.
 */
function pelosVaos(a: Ponto, b: Ponto, outras: readonly Ponto[], lado: number): readonly Curva[] | null {
  const rumo = b.y > a.y ? 1 : -1
  // A que volta para cima sai e chega fora do meio, ao lado da que desce.
  const aoLadoDoMeio = rumo > 0 ? 0 : (lado * L) / 4
  const de = ponto(a.x + aoLadoDoMeio, a.y + (rumo * A) / 2)
  const ate = ponto(b.x + aoLadoDoMeio, b.y - rumo * (A / 2 + RESPIRO))
  if ((ate.y - de.y) * rumo < 20) return null
  // Daqui em diante a conta é para baixo: `y` cresce no rumo da seta.
  const [comeco, fim] = [de.y * rumo, ate.y * rumo]
  const fileiras: { cima: number; baixo: number; xs: number[] }[] = []
  const noCaminho = outras.filter((outra) => outra.y * rumo + A / 2 + FOLGA > comeco && outra.y * rumo - A / 2 - FOLGA < fim).sort((uma, outra) => (uma.y - outra.y) * rumo)
  for (const { x, y } of noCaminho) {
    const [cima, baixo] = [y * rumo - A / 2 - FOLGA, y * rumo + A / 2 + FOLGA]
    const ultima = fileiras.at(-1)
    if (ultima !== undefined && cima < ultima.baixo + 12) {
      ultima.baixo = Math.max(ultima.baixo, baixo)
      ultima.xs.push(x)
    } else fileiras.push({ cima, baixo, xs: [x] })
  }
  const curvas: Curva[] = []
  let daqui = de
  for (const { cima, baixo, xs } of fileiras) {
    const livre = (x: number) => xs.every((outro) => Math.abs(outro - x) >= L / 2 + FOLGA)
    const presoNoComeco = cima <= comeco + 12
    const presoNoFim = baixo >= fim - 12
    const candidatos = presoNoComeco ? [daqui.x] : presoNoFim ? [ate.x] : [daqui.x, ate.x, ...xs.flatMap((x) => [x - L / 2 - 22, x + L / 2 + 22])]
    const custo = (x: number) => Math.abs(x - daqui.x) + Math.abs(x - ate.x)
    const x = candidatos.filter((qual) => livre(qual) && qual > Math.min(a.x, b.x) - LONGE && qual < Math.max(a.x, b.x) + LONGE).sort((um, outro) => custo(um) - custo(outro))[0]
    if (x === undefined || (presoNoComeco && presoNoFim && daqui.x !== ate.x)) return null
    const [entra, sai] = [ponto(x, Math.max(cima, comeco) * rumo), ponto(x, Math.min(baixo, fim) * rumo)]
    if (entra.y !== daqui.y || entra.x !== daqui.x) curvas.push(emS(daqui, entra))
    curvas.push(emS(entra, sai))
    daqui = sai
  }
  if (daqui.y !== ate.y) curvas.push(emS(daqui, ate))
  return curvas
}

function* caminhos(a: Ponto, b: Ponto, outras: readonly Ponto[]): Generator<readonly Curva[]> {
  const lado = b.x >= a.x ? 1 : -1
  const desce = b.y - a.y - A >= 20
  if (desce) yield* descendo(a, b)
  else if (Math.abs(b.y - a.y) < A && Math.abs(b.x - a.x) > L) yield* aoLado(a, b)
  else yield* voltando(a, b)
  for (const qual of [lado, -lado]) {
    const vaos = pelosVaos(a, b, outras, qual)
    if (vaos !== null) yield vaos
  }
  // Uma caixa largada em cima da saída (ou da chegada): a que desce sai pelo lado.
  if (desce) yield* voltando(a, b)
}

// ─── Escolher ────────────────────────────────────────────────────────────────

function amostrar(curvas: readonly Curva[]): Ponto[] {
  const pontos: Ponto[] = []
  for (const [p0, p1, p2, p3] of curvas) {
    const tamanho = Math.hypot(p1.x - p0.x, p1.y - p0.y) + Math.hypot(p2.x - p1.x, p2.y - p1.y) + Math.hypot(p3.x - p2.x, p3.y - p2.y)
    const passos = Math.min(70, Math.max(4, Math.ceil(tamanho / PASSO_DA_AMOSTRA)))
    for (let passo = pontos.length === 0 ? 0 : 1; passo <= passos; passo += 1) {
      const t = passo / passos
      const s = 1 - t
      const [k0, k1, k2, k3] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]
      pontos.push(ponto(k0 * p0.x + k1 * p1.x + k2 * p2.x + k3 * p3.x, k0 * p0.y + k1 * p1.y + k2 * p2.y + k3 * p3.y))
    }
  }
  return pontos
}

function areaDe(pontos: readonly Ponto[]): Area {
  let [x0, x1, y0, y1] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]
  for (const { x, y } of pontos) {
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  return { x0, x1, y0, y1 }
}

const comORotulo = ({ x0, x1, y0, y1 }: Area, { x, y, w, h }: LugarDoRotulo): Area => ({ x0: Math.min(x0, x - w / 2), x1: Math.max(x1, x + w / 2), y0: Math.min(y0, y - h / 2), y1: Math.max(y1, y + h / 2) })

/** Quantas caixas ficam na frente deste caminho; com `basta`, para de contar ali. */
function naFrente(pontos: readonly Ponto[], a: Ponto, b: Ponto, outras: readonly Ponto[], basta: number): number {
  const { x0, x1, y0, y1 } = areaDe(pontos)
  let quantas = 0
  const conferir = (caixa: Ponto, folga: number): void => {
    const [meiaL, meiaA] = [L / 2 + folga, A / 2 + folga]
    if (caixa.x + meiaL < x0 || caixa.x - meiaL > x1 || caixa.y + meiaA < y0 || caixa.y - meiaA > y1) return
    // As pontas encostam nas duas caixas da seta: elas não contam.
    for (let indice = 1; indice < pontos.length - 1; indice += 1) {
      const p = pontos[indice]
      if (p === undefined || Math.abs(caixa.x - p.x) >= meiaL || Math.abs(caixa.y - p.y) >= meiaA) continue
      quantas += 1
      return
    }
  }
  conferir(a, -2)
  if (quantas < basta) conferir(b, -2)
  for (let indice = 0; indice < outras.length && quantas < basta; indice += 1) {
    const outra = outras[indice]
    if (outra !== undefined) conferir(outra, FOLGA - 1)
  }
  return quantas
}

/** Esta caixa, aqui, ficaria na frente da seta ou do que está escrito nela. */
export function atrapalha(caixa: Ponto, { pontos, rotulo, area }: SetaDesenhada): boolean {
  const [meiaL, meiaA] = [L / 2 + FOLGA, A / 2 + FOLGA]
  if (caixa.x + meiaL < area.x0 || caixa.x - meiaL > area.x1 || caixa.y + meiaA < area.y0 || caixa.y - meiaA > area.y1) return false
  return (rotulo !== null && cobre(rotulo, { ...caixa, w: L, h: A }, 3)) || pontos.some(({ x, y }) => Math.abs(caixa.x - x) < meiaL && Math.abs(caixa.y - y) < meiaA)
}

const n = (valor: number) => Math.round(valor * 10) / 10

function desenho(curvas: readonly Curva[]): string {
  const [[p0] = [ponto(0, 0)]] = curvas
  const [, , p2, p3] = curvas.at(-1) ?? [p0, p0, p0, p0]
  const rumo = Math.atan2(p3.y - p2.y, p3.x - p2.x)
  const asa = (abre: number) => `${n(p3.x - Math.cos(rumo + abre) * TAMANHO_DA_PONTA)} ${n(p3.y - Math.sin(rumo + abre) * TAMANHO_DA_PONTA)}`
  const traco = curvas.map(([, c1, c2, fim]) => `C${n(c1.x)} ${n(c1.y)} ${n(c2.x)} ${n(c2.y)} ${n(fim.x)} ${n(fim.y)}`).join('')
  return `M${n(p0.x)} ${n(p0.y)}${traco}M${asa(ABERTURA_DA_PONTA)}L${n(p3.x)} ${n(p3.y)}L${asa(-ABERTURA_DA_PONTA)}`
}

export function desenharSeta(a: Ponto, b: Ponto, { rotulo = '', saidas = 1, entradas = 1, outras = [], rotulos = [], depressa = false }: ComoDesenhar = {}): SetaDesenhada {
  // Só quem está por perto: o arco mais alto e a volta mais aberta não passam disto.
  const [x0, x1] = [Math.min(a.x, b.x) - L * 2.6, Math.max(a.x, b.x) + L * 2.6]
  const [y0, y1] = [Math.min(a.y, b.y) - A * 3.5, Math.max(a.y, b.y) + A * 3.5]
  const perto: Ponto[] = []
  for (let indice = 0; indice < outras.length; indice += 1) {
    const outra = outras[indice]
    if (outra !== undefined && outra.x > x0 && outra.x < x1 && outra.y > y0 && outra.y < y1 && !(outra.x === a.x && outra.y === a.y) && !(outra.x === b.x && outra.y === b.y)) perto.push(outra)
  }

  const escrito = rotulo.trim() !== ''
  const tamanho = tamanhoDoRotulo(rotulo)
  const caixas = [a, b, ...perto].map((caixa): LugarDoRotulo => ({ ...caixa, w: L, h: A }))
  const escritos = escrito ? [...rotulos] : []
  const deSempre = saidas > 1 ? 0.62 : entradas > 1 ? 0.38 : 0.5
  const noMeio = (pontos: readonly Ponto[]): LugarDoRotulo => ({ ...(pontos[Math.round(deSempre * (pontos.length - 1))] ?? a), ...tamanho })
  /** O primeiro lugar em que nada cobre o que está escrito; de preferência, sem encostar no de outra seta. */
  const lugarNele = (pontos: readonly Ponto[]): { readonly lugar: LugarDoRotulo; readonly folgado: boolean } | null => {
    let apertado: LugarDoRotulo | null = null
    const tentar = (lugar: LugarDoRotulo): boolean => {
      if (caixas.some((caixa) => cobre(lugar, caixa, 3))) return false
      if (!escritos.some((outro) => cobre(lugar, outro, 2))) return true
      apertado ??= lugar
      return false
    }
    for (const t of [deSempre, ...AO_LONGO]) {
      const { x, y } = pontos[Math.round(t * (pontos.length - 1))] ?? a
      // Em cima da linha; senão, aberto para um dos lados dela.
      for (const deLado of [0, 1, -1]) {
        const lugar = { x: x + deLado * tamanho.w * AINDA_NA_LINHA, y, ...tamanho }
        if (tentar(lugar)) return { lugar, folgado: true }
      }
    }
    // Entre duas vizinhas não cabe: sobe para cima delas.
    if (Math.abs(a.y - b.y) < A) {
      const lugar = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - A / 2 - 5 - tamanho.h / 2, ...tamanho }
      if (tentar(lugar)) return { lugar, folgado: true }
    }
    return apertado === null ? null : { lugar: apertado, folgado: false }
  }

  interface Escolhida {
    readonly curvas: readonly Curva[]
    readonly pontos: readonly Ponto[]
    /** `null` = nela não há lugar: o que está escrito fica ao lado, fora de toda caixa. */
    readonly lugar: LugarDoRotulo | null
  }
  const pronta = ({ curvas, pontos, lugar }: Escolhida, { apertada = false, desviada = true } = {}): SetaDesenhada => {
    const deLado = () => foraDasCaixas(noMeio(pontos), [a, b, ...outras].map((caixa) => ({ ...caixa, w: L, h: A })), escritos)
    const rotulo = escrito ? (lugar ?? deLado()) : null
    const area = areaDe(pontos)
    return { d: desenho(curvas), pontos, rotulo, area: rotulo === null ? area : comORotulo(area, rotulo), apertada, desviada }
  }
  if (depressa) {
    const [curvas = [emS(a, b)]] = caminhos(a, b, [])
    const pontos = amostrar(curvas)
    return pronta({ curvas, pontos, lugar: noMeio(pontos) })
  }
  let primeira = true
  let encostada: Escolhida | null = null
  let semLugar: Escolhida | null = null
  for (const curvas of caminhos(a, b, perto)) {
    const maisSimples = primeira
    primeira = false
    const pontos = amostrar(curvas)
    if (naFrente(pontos, a, b, perto, 1) > 0) continue
    if (!escrito) return pronta({ curvas, pontos, lugar: null }, { desviada: !maisSimples })
    const achado = lugarNele(pontos)
    const { x, y } = noMeio(pontos)
    if (achado?.folgado === true) return pronta({ curvas, pontos, lugar: achado.lugar }, { desviada: !maisSimples || achado.lugar.x !== x || achado.lugar.y !== y })
    if (achado !== null) encostada ??= { curvas, pontos, lugar: achado.lugar }
    else semLugar ??= { curvas, pontos, lugar: null }
  }
  const livre = encostada ?? semLugar
  if (livre !== null) return pronta(livre)
  // Caixas amontoadas, sem nenhum caminho livre: o que passa atrás de menos delas.
  let melhor: readonly Curva[] = [emS(a, b)]
  let tapam = Number.POSITIVE_INFINITY
  for (const curvas of caminhos(a, b, perto)) {
    const quantas = naFrente(amostrar(curvas), a, b, perto, tapam)
    if (quantas < tapam) {
      melhor = curvas
      tapam = quantas
    }
  }
  const pontos = amostrar(melhor)
  // Rente a uma caixa ainda se vê: apertada é a que some atrás dela.
  const some = perto.some((caixa) => pontos.some(({ x, y }) => Math.abs(caixa.x - x) < L / 2 - 2 && Math.abs(caixa.y - y) < A / 2 - 2))
  return pronta({ curvas: melhor, pontos, lugar: escrito ? (lugarNele(pontos)?.lugar ?? null) : null }, { apertada: some })
}
