/**
 * A FACE DA PEDRA NA NÉVOA (30/12/2026, saiu de `cavernaNaCena.ts`): a névoa corta na linha da rocha, e a face fica do lado de lá.
 * `faixasDaRocha` descobre um palmo dela em cada trecho de beira que ela vê ou lembra; `desfazerPontas` afina esse palmo até nada onde
 * a beira conhecida acaba, para a pedra sumir na névoa sem corte. A linha da beira continua a do desenho do mestre. A beira do chão
 * alto do relevo (`alturasNaCena.ts`) usa a mesma conta.
 */
import { dentroDoAnel } from '../../lib/faixasDoPoligono'
import { CELULAS } from '../../regras/caverna/malha'
import { rochasDoMapa, type RochaDePe } from '../../regras/caverna/paredes'
import { cruzamentoDosTrechos } from '../../regras/cidade/contas'
import type { MapData, RegionPoint } from '../../types/map'

/** Quanto da face da pedra aparece para dentro da beira, em quadrados. */
const FACE_A_VISTA = 1.4
/**
 * A que distância da beira, do lado aberto, se pergunta se ela está à vista, em quadrados: encostado nela, e uma célula para cá.
 * Só com o de perto, a pedra que se vê de raspão ficava com um pedaço escuro de corte reto.
 */
const DO_LADO_DE_CA = 0.06
const UMA_CELULA = 1 / CELULAS
/** Na quina a faixa estica para não abrir um vão, até isto; do lado aberto, menos. */
const ESTICA_ATE = 2.5
const ESTICA_NO_ABERTO = 1.5
/** Em quantos quadrados, andando pela beira, a face vai de nada até inteira a partir da ponta. */
const PONTA_SE_DESFAZ_EM = 1.5
/** Antes disto a face ainda é nada: um pedaço curto, com as duas pontas soltas, não vira um bico. */
const PONTA_COMECA_EM = 0.35
/** De quanto em quanto o fundo da face é medido perto da ponta, em quadrados. */
const PASSO_DO_FUNDO = 0.25

/** Um pedaço que a névoa descobre além da linha em que a vista para: a face da pedra, ou a beira do chão alto (`alturasNaCena.ts`). */
export interface FaixaNaNevoa {
  /** Os pontos do lado aberto, no meio do trecho, em que se pergunta se ela está à vista. */
  readonly deCa: readonly RegionPoint[]
  readonly face: readonly RegionPoint[]
}

export interface FaixaDaRocha extends FaixaNaNevoa {
  /** O trecho da beira, com a rocha à direita. */
  readonly beira: readonly [RegionPoint, RegionPoint]
  readonly grade: number
  /** Quanto da face aparece onde ela está inteira, em quadrados. */
  readonly fundo: number
  /** As pontas em que a beira acaba de verdade, e não por ela não conhecer o resto: ali a face não se desfaz. */
  readonly firmes: readonly RegionPoint[]
  /** Dois pontos do lado aberto e dois do fundo: o do fim do trecho e o do começo. */
  readonly face: readonly RegionPoint[]
}

export const SEM_FAIXAS: readonly FaixaDaRocha[] = []
const deCadaRocha = new WeakMap<RochaDePe, readonly FaixaDaRocha[]>()

const rochaDela = (map: MapData): RochaDePe | undefined => (map.cavernaVista === undefined ? undefined : rochasDoMapa(map)[0])
const chave = (x: number, y: number): string => `${Math.round(x * 8)},${Math.round(y * 8)}`

/** A face da pedra em cada trecho de beira que ela conhece. A mesma caverna devolve a MESMA lista. */
export function faixasDaRocha(map: MapData): readonly FaixaDaRocha[] {
  const rocha = rochaDela(map)
  if (rocha === undefined) return SEM_FAIXAS
  const prontas = deCadaRocha.get(rocha)
  if (prontas !== undefined) return prontas
  const faixas = faixasDasParedes(rocha.paredes, rocha.grade)
  deCadaRocha.set(rocha, faixas)
  return faixas
}

/** O tamanho da faixa, em quadrados, e onde a beira acaba de verdade. */
export interface JeitoDaFaixa {
  readonly fundo: number
  readonly aberto: number
  readonly firme: (p: RegionPoint) => boolean
}
const DA_ROCHA: JeitoDaFaixa = { fundo: FACE_A_VISTA, aberto: UMA_CELULA, firme: () => false }

/** A volta anda com a rocha à direita. Em cada ponta a faixa sai pela média dos dois trechos que se encontram nela, e os dois usam o mesmo ponto. */
export function faixasDasParedes(paredes: readonly Pick<RochaDePe['paredes'][number], 'x1' | 'y1' | 'x2' | 'y2'>[], grade: number, { fundo, aberto, firme } = DA_ROCHA): readonly FaixaDaRocha[] {
  const pontas = new Map<string, { x: number; y: number }>()
  const trechos = paredes.flatMap(({ x1, y1, x2, y2 }) => {
    const comprido = Math.hypot(x2 - x1, y2 - y1)
    if (comprido < 1e-6) return []
    const [nx, ny] = [-(y2 - y1) / comprido, (x2 - x1) / comprido]
    for (const k of [chave(x1, y1), chave(x2, y2)]) {
      const soma = pontas.get(k) ?? { x: 0, y: 0 }
      pontas.set(k, { x: soma.x + nx, y: soma.y + ny })
    }
    return [{ x1, y1, x2, y2, nx, ny }]
  })
  /** O ponto a `quanto` da ponta (x, y): para dentro da pedra, ou para o lado aberto quando `quanto` é negativo. */
  const naPonta = (x: number, y: number, nx: number, ny: number, quanto: number, esticaAte: number): RegionPoint => {
    const soma = pontas.get(chave(x, y)) ?? { x: nx, y: ny }
    const tamanho = Math.hypot(soma.x, soma.y)
    const [ux, uy] = tamanho < 1e-6 ? [nx, ny] : [soma.x / tamanho, soma.y / tamanho]
    const esticado = Math.min(esticaAte, 1 / Math.max(1e-6, ux * nx + uy * ny)) * quanto
    return { x: x + ux * esticado, y: y + uy * esticado }
  }
  return trechos.map(({ x1, y1, x2, y2, nx, ny }): FaixaDaRocha => {
    const [a, b] = [{ x: x1, y: y1 }, { x: x2, y: y2 }]
    /** Os dois cantos da faixa. Na pedra estreita os lados se encontram antes do fim, e a faixa acaba no encontro: cruzada, ela deixava um buraco. */
    const cantos = (quanto: number, esticaAte: number): readonly [RegionPoint, RegionPoint] => {
      const [deA, deB] = [naPonta(x1, y1, nx, ny, quanto, esticaAte), naPonta(x2, y2, nx, ny, quanto, esticaAte)]
      const cruzam = cruzamentoDosTrechos([a.x, a.y], [deA.x, deA.y], [b.x, b.y], [deB.x, deB.y])
      if (cruzam === null) return [deA, deB]
      const encontro = { x: cruzam[0], y: cruzam[1] }
      return [encontro, encontro]
    }
    // Na rocha, uma célula para o lado aberto, a mesma do ponto de fora: o chão rente à pedra vista de raspão não fica escuro entre o anel da visão e ela.
    const [[abertoA, abertoB], [fundoA, fundoB]] = [cantos(-aberto * grade, ESTICA_NO_ABERTO), cantos(fundo * grade, ESTICA_ATE)]
    return { deCa: [DO_LADO_DE_CA * grade, UMA_CELULA * grade].map((d) => ({ x: (x1 + x2) / 2 - nx * d, y: (y1 + y2) / 2 - ny * d })), beira: [a, b], grade, fundo, firmes: [a, b].filter(firme), face: [abertoA, abertoB, fundoB, fundoA] }
  })
}

/** As faixas que encostam no que ela vê agora. */
export function faixasAVista<F extends FaixaNaNevoa>(faixas: readonly F[], aneis: readonly RegionPoint[][]): F[] {
  const caixas = aneis.map((anel) => {
    const [xs, ys] = [anel.map((p) => p.x), anel.map((p) => p.y)]
    const [menor, maior] = [(v: number[]): number => v.reduce((a, b) => Math.min(a, b), Infinity), (v: number[]): number => v.reduce((a, b) => Math.max(a, b), -Infinity)]
    return { anel, x0: menor(xs), y0: menor(ys), x1: maior(xs), y1: maior(ys) }
  })
  return faixas.filter(({ deCa }) => caixas.some((c) => deCa.some((p) => p.x >= c.x0 && p.x <= c.x1 && p.y >= c.y0 && p.y <= c.y1 && dentroDoAnel(p, c.anel))))
}

/** Quanto falta, andando pela beira, até a ponta solta mais perto de cada ponto dela. Sem ponta solta por perto, o ponto não entra. */
function ateAPontaSolta(faixas: readonly FaixaDaRocha[], naBorda: (p: RegionPoint) => boolean): ReadonlyMap<string, number> {
  const vizinhos = new Map<string, { ate: string; quanto: number }[]>()
  const soltas: string[] = []
  const pontos = new Map<string, RegionPoint>()
  for (const { beira: [a, b] } of faixas) {
    const quanto = Math.hypot(b.x - a.x, b.y - a.y)
    for (const [p, q] of [[a, b], [b, a]] as const) {
      const k = chave(p.x, p.y)
      pontos.set(k, p)
      vizinhos.set(k, [...(vizinhos.get(k) ?? []), { ate: chave(q.x, q.y), quanto }])
    }
  }
  const firmes = new Set(faixas.flatMap((faixa) => faixa.firmes.map((p) => chave(p.x, p.y))))
  for (const [k, p] of pontos) if (vizinhos.get(k)?.length === 1 && !firmes.has(k) && !naBorda(p)) soltas.push(k)
  const falta = new Map(soltas.map((k) => [k, 0]))
  // Anda da ponta para dentro, um trecho por vez, só até onde a face já é inteira.
  const porAndar = [...soltas]
  for (let k = porAndar.shift(); k !== undefined; k = porAndar.shift()) {
    const aqui = falta.get(k) ?? 0
    for (const { ate, quanto } of vizinhos.get(k) ?? []) {
      const la = aqui + quanto
      if (la >= PONTA_SE_DESFAZ_EM * faixas[0].grade || la >= (falta.get(ate) ?? Infinity)) continue
      falta.set(ate, la)
      porAndar.push(ate)
    }
  }
  return falta
}

const suave = (t: number): number => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}
/** Quanto da face inteira aparece a `falta` da ponta solta: de 0 a 1. */
const quantoDaFace = (falta: number, grade: number): number => suave((falta / grade - PONTA_COMECA_EM) / (PONTA_SE_DESFAZ_EM - PONTA_COMECA_EM))
const entre = (a: RegionPoint, b: RegionPoint, t: number): RegionPoint => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

/**
 * A mesma lista com a face afinando até nada onde a beira acaba. Cada face nova cabe na de antes; longe das pontas é a própria. A
 * beira que acaba na borda do mapa (0 a `largura`, 0 a `altura`) não é ponta: ali quem acaba é o mapa.
 */
export function desfazerPontas(faixas: readonly FaixaDaRocha[], largura: number, altura: number): readonly FaixaDaRocha[] {
  if (faixas.length === 0) return faixas
  const falta = ateAPontaSolta(faixas, (p) => p.x <= 1 || p.y <= 1 || p.x >= largura - 1 || p.y >= altura - 1)
  if (falta.size === 0) return faixas
  return faixas.map((faixa) => {
    const [a, b] = faixa.beira
    const [deA, deB] = [falta.get(chave(a.x, a.y)) ?? Infinity, falta.get(chave(b.x, b.y)) ?? Infinity]
    if (deA === Infinity && deB === Infinity) return faixa
    const comprido = Math.hypot(b.x - a.x, b.y - a.y)
    const [ladoA, ladoB, fundoB, fundoA] = faixa.face
    const passos = Math.max(1, Math.ceil(comprido / (PASSO_DO_FUNDO * faixa.grade)))
    const fundo = Array.from({ length: passos + 1 }, (_, i) => {
      const t = 1 - i / passos
      const [naBeira, inteiro] = [entre(a, b, t), entre(fundoA, fundoB, t)]
      const quanto = quantoDaFace(Math.min(deA + t * comprido, deB + (1 - t) * comprido), faixa.grade)
      // A quina esticada só estica com a face inteira: perto da ponta ela faria um bico.
      const esticou = Math.max(1, Math.hypot(inteiro.x - naBeira.x, inteiro.y - naBeira.y) / (faixa.fundo * faixa.grade))
      return entre(naBeira, inteiro, quanto / (esticou + (1 - esticou) * quanto))
    })
    return { ...faixa, face: [entre(a, ladoA, quantoDaFace(deA, faixa.grade)), entre(b, ladoB, quantoDaFace(deB, faixa.grade)), ...fundo] }
  })
}

const inteiras = new WeakMap<readonly FaixaDaRocha[], { readonly largura: number; readonly altura: number; readonly faixas: readonly FaixaDaRocha[] }>()

/** As de tudo o que ela conhece, guardadas pela lista: a névoa se refaz a cada passo, e elas só mudam com a caverna. */
export function facesConhecidas(faixas: readonly FaixaDaRocha[], largura: number, altura: number): readonly FaixaDaRocha[] {
  const pronta = inteiras.get(faixas)
  if (pronta !== undefined && pronta.largura === largura && pronta.altura === altura) return pronta.faixas
  const feitas = desfazerPontas(faixas, largura, altura)
  inteiras.set(faixas, { largura, altura, faixas: feitas })
  return feitas
}
