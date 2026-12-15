/**
 * O CANO FINO (14/12/2026): um tubo de grossura constante que segue qualquer caminho no espaço (reto, dobrado no chão,
 * mergulhando num buraco), desenhado de cima ou na 3/4. É a peça do feixe de canos (`feixeDeCanos.ts`).
 *
 * A CONTA. O caminho é cortado em elos retos. Num elo de rumo A, o tubo aparece na tela como uma tira em volta do eixo
 * projetado; se `q` é a perpendicular da tira na tela, o vetor Q = (qx, qy, -qy) (na 3/4; (qx, qy, 0) de cima) já é
 * perpendicular a A, e por isso a tira tem meia largura raio x |Q|, e a superfície no ponto que está a `c` (-1 a 1) do
 * meio dela olha para c Q/|Q| + raiz(1 - c²) E, com E perpendicular aos dois e virado para quem olha. A luz de cada elo
 * fica assim em duas multiplicações por pixel. Onde dois elos passam pelo mesmo ponto da tela, aparece o mais perto.
 */
import type { Forma, Ponto } from '../formas'
import { LOMBO_CLARO, LUZ, REBATIDA, type Olhar } from '../tubosEmDuasVistas'

/** Um ponto na tela (planta) com a altura do chão. */
export type Ponto3 = readonly [number, number, number]

/** O que se vê do tubo num ponto da tela (um só, reescrito a cada pixel). */
export interface VistoNoCano {
  /** Quanto andou pelo caminho (px, no espaço), e quanto passou da ponta: aí aparece a testa do corte, e não a pele. */
  s: number
  passou: number
  /** De que lado da tira (-1 a 1) e a altura do eixo ali. */
  c: number
  z: number
  /** Em que lado da volta está, em raios: de través (positivo = à direita de quem segue o caminho) e para cima. */
  a: number
  w: number
  /** A luz direta, o cosseno até o lombo claro e a luz rebatida do chão. */
  direta: number
  lombo: number
  rebatida: number
  /** Quanto a luz vem de través e quanto vem ao longo do caminho. */
  deTraves: number
  aoLongo: number
  /** Quanto da faixa clara um cano deste rumo pega (0 a 1). */
  ganho: number
}

export interface TuboNaTela {
  readonly forma: Forma
  readonly comprimento: number
  ler(x: number, y: number, visto: VistoNoCano): void
  /** O ponto está na sobra de uma ponta de emendar: a forma passa da borda, para o contorno não riscar a emenda. */
  sobra(x: number, y: number): boolean
}

export function novoVistoNoCano(): VistoNoCano {
  return { s: 0, passou: 0, c: 0, z: 0, a: 0, w: 0, direta: 0, lombo: 0, rebatida: 0, deTraves: 0, aoLongo: 0, ganho: 0 }
}

type Vetor = readonly [number, number, number]
/** O que vale de um lado da tira (Q) e o que vale no meio dela (E). */
type Par = readonly [number, number]

/** A caixa de um elo na tela (ou a de vários). */
interface CaixaDoElo {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}

interface Elo extends CaixaDoElo {
  /** Onde começa na tela, o rumo e o comprimento dele nela, e a meia largura da tira. */
  readonly x: number
  readonly y: number
  readonly ux: number
  readonly uy: number
  readonly l: number
  readonly meia: number
  /** Quanto a tira engrossa do começo ao fim: na curva, vista na 3/4, ela passa aos poucos da meia largura de um elo à do outro. */
  readonly engrossa: number
  /** Quanto o caminho de verdade se afasta da corda que é o elo: `barriga` x t x (1 - t), de través. É o que arredonda a curva. */
  readonly barriga: number
  readonly s: number
  readonly ls: number
  readonly z: number
  readonly dz: number
  /** Quão perto de quem olha: no começo, quanto muda até o fim, e o que a superfície soma. */
  readonly perto: number
  readonly dPerto: number
  readonly daPele: Par
  /** A luz e o lado da volta (na ordem de `NO_ELO`), no começo e no fim: entre um e outro eles giram aos poucos. */
  readonly inicio: readonly number[]
  readonly fim: readonly number[]
}
/**
 * O que cada lugar de `Elo.inicio` e `Elo.fim` guarda: os pares (Q, E), as duas componentes da luz no chão, o ganho e
 * quanto o alto da volta aparece adiantado na tela, ao longo da tira (é o que arqueia a luva e o pano vistos de viés), e o
 * rumo e a meia largura da tira.
 */
const NO_ELO = { luz: 0, lombo: 2, volta: 4, a: 6, w: 8, deTraves: 10, aoLongo: 11, ganho: 12, adianta: 13, ux: 14, uy: 15, meia: 16 } as const

function interno(a: Vetor, b: Vetor): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

/** O pedaço que desce fica na sombra da dobra de onde ele vem: quanto da faixa clara ele perde, de pé. */
const SOMBRA_DA_PROPRIA_DOBRA = 0.9

/** Menos que isto na tela, o elo vem de frente para quem olha e aparece como um disco. */
const ELO_DE_FRENTE = 0.05

function eloEntre(a: Ponto3, b: Ponto3, raio: number, olhar: Olhar, s: number, rumo: Ponto): Elo {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const ls = Math.hypot(dx, dy, dz) || 1
  const A: Vetor = [dx / ls, dy / ls, dz / ls]
  const [px, py] = [dx, dy - olhar * dz]
  const l = Math.hypot(px, py)
  // De frente, a tira não tem rumo na tela: vale o do caminho no chão.
  const [ux, uy] = l < ELO_DE_FRENTE ? rumo : [px / l, py / l]
  // A perpendicular da tira é (-uy, ux).
  const n = Math.sqrt(1 + olhar * ux * ux)
  const Q: Vetor = [-uy / n, ux / n, (-olhar * ux) / n]
  const cruz: Vetor = [A[1] * Q[2] - A[2] * Q[1], A[2] * Q[0] - A[0] * Q[2], A[0] * Q[1] - A[1] * Q[0]]
  const paraOlho = cruz[1] * olhar + cruz[2] < 0 ? -1 : 1
  const E: Vetor = [cruz[0] * paraOlho, cruz[1] * paraOlho, cruz[2] * paraOlho]
  const olho: Vetor = [0, olhar, 1]
  const traves: Vetor = [-rumo[1], rumo[0], 0]
  // O rumo da faixa clara, trazido para a volta deste elo: ela corre no ponto da volta mais virado para ele.
  const doLombo = LOMBO_CLARO[olhar]
  const naVolta = Math.hypot(interno(Q, doLombo), interno(E, doLombo)) || 1
  const par = (v: Vetor, k = 1): Par => [interno(Q, v) * k, interno(E, v) * k]
  const valores = [
    ...par(LUZ),
    ...par(doLombo, 1 / naVolta),
    ...par(REBATIDA),
    ...par(traves),
    ...par([0, 0, 1]),
    interno(LUZ, traves),
    interno(LUZ, [rumo[0], rumo[1], 0]),
    (naVolta / Math.hypot(...doLombo)) * (1 - SOMBRA_DA_PROPRIA_DOBRA * A[2] * A[2]),
    raio * (E[0] * ux + (E[1] - olhar * E[2]) * uy),
    ux,
    uy,
    raio * n,
  ]
  const alcance = raio * Math.sqrt(1 + olhar)
  return {
    x: a[0],
    y: a[1] - olhar * a[2],
    ux,
    uy,
    l,
    meia: raio * n,
    engrossa: 0,
    barriga: 0,
    s,
    ls,
    z: a[2],
    dz,
    perto: interno(a, olho),
    dPerto: interno([dx, dy, dz], olho),
    daPele: par(olho, raio),
    x0: Math.min(0, px) + a[0] - alcance,
    y0: Math.min(0, py) + a[1] - olhar * a[2] - alcance,
    x1: Math.max(0, px) + a[0] + alcance,
    y1: Math.max(0, py) + a[1] - olhar * a[2] + alcance,
    inicio: valores,
    fim: valores,
  }
}

/** Um elo mais comprido que isto (em raios) é um pedaço reto de verdade: a luz dele não gira. */
const RETO_DE_VERDADE = 2.4

/** Faz a luz girar aos poucos de um elo curto ao seguinte: sem isso a curva do cano sai em facetas. */
function arredondar(elos: readonly Elo[], raio: number): Elo[] {
  const reto = (e: Elo): boolean => e.ls > RETO_DE_VERDADE * raio
  const naDobra = (a: Elo, b: Elo): readonly number[] => (reto(a) ? a.inicio : reto(b) ? b.inicio : a.inicio.map((v, j) => (v + b.inicio[j]) / 2))
  return elos.map((e, i) => {
    if (reto(e)) return e
    const inicio = i === 0 ? e.inicio : naDobra(elos[i - 1], e)
    const fim = i === elos.length - 1 ? e.fim : naDobra(e, elos[i + 1])
    const vira = inicio[NO_ELO.ux] * fim[NO_ELO.uy] - inicio[NO_ELO.uy] * fim[NO_ELO.ux]
    return { ...e, inicio, fim, meia: inicio[NO_ELO.meia], engrossa: fim[NO_ELO.meia] - inicio[NO_ELO.meia], barriga: (e.l * vira) / 2 }
  })
}

/** Até que inclinação (o seno dela) a ponta ainda se corta reta: o redondo dela seria só um fio. */
const QUASE_DE_PERFIL = 0.25

/** A ponta de um cano vista de perfil é reta (a distância até o corte, positiva fora); de frente ou de viés ela é redonda, como a do próprio elo. */
export function corteDaPonta(de: Ponto3, ate: Ponto3, olhar: Olhar): ((x: number, y: number) => number) | null {
  const [dx, dy, dz] = [ate[0] - de[0], ate[1] - de[1], ate[2] - de[2]]
  const l = Math.hypot(dx, dy, dz) || 1
  if (Math.abs(olhar * dy + dz) / l > QUASE_DE_PERFIL) return null
  const [px, py] = [dx, dy - olhar * dz]
  const n = Math.hypot(px, py) || 1
  const [ex, ey] = [ate[0], ate[1] - olhar * ate[2]]
  return (x, y) => ((x - ex) * px + (y - ey) * py) / n
}

/** O rumo do caminho no chão em cada elo; num elo de pé, o do elo de antes (ou, no começo, o do primeiro que anda). */
function rumosNoChao(caminho: readonly Ponto3[]): Ponto[] {
  const andado = caminho.slice(1).map((b, i): Ponto => [b[0] - caminho[i][0], b[1] - caminho[i][1]])
  let ultimo: Ponto = andado.find((v) => Math.hypot(v[0], v[1]) > 1e-3) ?? [1, 0]
  return andado.map((v): Ponto => {
    if (Math.hypot(v[0], v[1]) > 1e-3) ultimo = v
    const l = Math.hypot(ultimo[0], ultimo[1])
    return [ultimo[0] / l, ultimo[1] / l]
  })
}

/** Dois rumos opostos se anulam: abaixo disto, a média deles não aponta para lado nenhum. */
const SEM_RUMO = 0.05

/** A nota de um ponto fora do elo, e a de um na ponta redonda dele: só valem se nenhum outro elo passa ali. */
const FORA_DO_ELO = -1e6
const NA_PONTA = -1e4

/** Na dobra, do lado de fora, dois elos vizinhos deixam entre si uma cunha fina: até esta largura (em raios) ela ainda é deles. */
const FRESTA_ENTRE_ELOS = 0.12
/** Quanto o elo perde por px que passou da ponta: o vizinho que tem o ponto de verdade ganha sempre, e o pedaço de trás nunca. */
const CEDE_AO_VIZINHO = 4

/** A distância até a tira do elo, com a ponta redonda. */
function ateOElo(e: Elo, x: number, y: number): number {
  const dx = x - e.x
  const dy = y - e.y
  const ao = dx * e.ux + dy * e.uy
  const passa = ao < 0 ? -ao : ao > e.l ? ao - e.l : 0
  const de = dy * e.ux - dx * e.uy + barrigaEm(e, ao)
  return Math.sqrt(passa * passa + de * de) - meiaEm(e, ao)
}

/** De quanto o caminho está afastado da corda, de través, num ponto que andou `ao` px por ela. */
function barrigaEm(e: Elo, ao: number): number {
  return e.barriga === 0 || ao <= 0 || ao >= e.l ? 0 : (e.barriga * ao * (e.l - ao)) / (e.l * e.l)
}

/** A meia largura da tira num ponto que andou `ao` px pelo elo na tela. */
function meiaEm(e: Elo, ao: number): number {
  return e.engrossa === 0 || ao <= 0 ? e.meia : ao >= e.l ? e.meia + e.engrossa : e.meia + (e.engrossa * ao) / e.l
}

/** A distância até a caixa do elo (negativa dentro dela): nunca maior que a distância até ele. */
function ateACaixa(e: CaixaDoElo, x: number, y: number): number {
  return Math.max(e.x0 - x, x - e.x1, e.y0 - y, y - e.y1)
}

/** Quanto a ponta de emendar passa da borda (px). */
const SOBRA_DA_EMENDA = 1.6

/**
 * O tubo de raio `raio` que segue o `caminho` (pontos na tela, com a altura), num dos dois olhares. `emendas` = em quais
 * das duas pontas outro feixe pode encostar.
 */
export function tuboNaTela(caminho: readonly Ponto3[], raio: number, olhar: Olhar, emendas: readonly [boolean, boolean] = [false, false]): TuboNaTela {
  const rumos = rumosNoChao(caminho)
  let s = 0
  const facetas = caminho.slice(1).map((b, i) => {
    const elo = eloEntre(caminho[i], b, raio, olhar, s, rumos[i])
    s += elo.ls
    return elo
  })
  const elos = arredondar(facetas, raio)
  const ultimo = caminho.length - 1
  const pontas = [
    { corte: corteDaPonta(caminho[1], caminho[0], olhar), sobra: emendas[0] ? SOBRA_DA_EMENDA : 0 },
    { corte: corteDaPonta(caminho[ultimo - 1], caminho[ultimo], olhar), sobra: emendas[1] ? SOBRA_DA_EMENDA : 0 },
  ]
  const cortes = pontas.flatMap(({ corte, sobra }) => (corte === null ? [] : [{ corte, sobra }]))
  const deEmendar = cortes.filter((c) => c.sobra > 0)
  const pontos = caminho.map((p): Ponto => [p[0], p[1] - olhar * p[2]])
  const folga = raio * Math.SQRT2
  const n = elos.length
  const compridos = elos.filter((e) => e.ls > RETO_DE_VERDADE * raio)
  const curtos = elos.filter((e) => e.ls <= RETO_DE_VERDADE * raio)
  const caixaDaCurva: CaixaDoElo = {
    x0: Math.min(...curtos.map((e) => e.x0)),
    y0: Math.min(...curtos.map((e) => e.y0)),
    x1: Math.max(...curtos.map((e) => e.x1)),
    y1: Math.max(...curtos.map((e) => e.y1)),
  }
  const fresta = FRESTA_ENTRE_ELOS * raio
  let ganhou = 0
  return {
    comprimento: s,
    forma: {
      b: [Math.min(...pontos.map((p) => p[0])) - folga, Math.min(...pontos.map((p) => p[1])) - folga, Math.max(...pontos.map((p) => p[0])) + folga, Math.max(...pontos.map((p) => p[1])) + folga],
      d(x, y) {
        let menor = Infinity
        for (let i = 0; i < compridos.length; i += 1) menor = Math.min(menor, ateOElo(compridos[i], x, y))
        // Os elos da curva só são olhados perto dela; e, entre eles, primeiro o que ganhou no ponto de antes.
        if (curtos.length > 0 && ateACaixa(caixaDaCurva, x, y) < menor) {
          menor = Math.min(menor, ateOElo(curtos[ganhou], x, y))
          for (let i = 0; i < curtos.length; i += 1) {
            if (i === ganhou || ateACaixa(curtos[i], x, y) >= menor) continue
            const d = ateOElo(curtos[i], x, y)
            if (d < menor) {
              menor = d
              ganhou = i
            }
          }
        }
        for (let i = 0; i < cortes.length; i += 1) menor = Math.max(menor, cortes[i].corte(x, y) - cortes[i].sobra)
        return menor
      },
    },
    sobra: (x, y) => deEmendar.some((c) => c.corte(x, y) > 0),
    ler(x, y, visto) {
      let nota = -Infinity
      let passou = 0
      let e = elos[0]
      let t = 0
      let c = 0
      let w = 1
      // Na primeira passada, só os elos que podem estar no ponto; se não há nenhum (na beira), todos.
      for (let i = 0; i < 2 * n; i += 1) {
        const q = elos[i % n]
        if (i === n && nota > -Infinity) break
        if (i < n && ateACaixa(q, x, y) > 0) continue
        const dx = x - q.x
        const dy = y - q.y
        const ao = dx * q.ux + dy * q.uy
        const de = dy * q.ux - dx * q.uy + barrigaEm(q, ao)
        const meia = meiaEm(q, ao)
        const cAqui = de < -meia ? -1 : de > meia ? 1 : de / meia
        const wAqui = Math.sqrt(1 - cAqui * cAqui)
        // O alto da volta aparece adiantado na tela, e na curva esse tanto muda ao longo do elo. A conta tem de ser a
        // exata: por aproximação abre-se uma fresta entre dois elos, e nela aparece, escuro, o pedaço de trás do cano.
        const adianta = q.inicio[NO_ELO.adianta]
        const naPele = Math.max(ELO_DE_FRENTE, q.l + wAqui * (q.fim[NO_ELO.adianta] - adianta))
        const livre = q.l < ELO_DE_FRENTE ? 0.5 : (ao - wAqui * adianta) / naPele
        const passa = livre < 0 ? -livre * naPele : livre > 1 ? (livre - 1) * naPele : 0
        const tAqui = livre < 0 ? 0 : livre > 1 ? 1 : livre
        const deLado = Math.abs(de) - meia
        const aqui = deLado > 0 ? FORA_DO_ELO - deLado - passa : passa > fresta ? NA_PONTA - passa : q.perto + q.dPerto * tAqui + cAqui * q.daPele[0] + wAqui * q.daPele[1] - CEDE_AO_VIZINHO * passa
        if (aqui <= nota) continue
        nota = aqui
        passou = passa
        e = q
        t = tAqui
        c = cAqui
        w = wAqui
      }
      const { inicio, fim } = e
      if (inicio !== fim) {
        // Na curva, o lado da tira é medido do rumo que ela tem ali, e não do rumo do elo: sem isso aparecem anéis.
        const [ux, uy] = [entre(inicio, fim, t, NO_ELO.ux), entre(inicio, fim, t, NO_ELO.uy)]
        const rumo = Math.hypot(ux, uy)
        // Onde o cano dá meia-volta na tela (some por trás dele mesmo) não há rumo: fica o lado que o elo disse.
        if (rumo > SEM_RUMO) {
          const doEixo = ((y - e.y - e.uy * e.l * t) * ux - (x - e.x - e.ux * e.l * t) * uy) / rumo
          const de = (doEixo + e.barriga * t * (1 - t)) / entre(inicio, fim, t, NO_ELO.meia)
          c = de < -1 ? -1 : de > 1 ? 1 : de
          w = Math.sqrt(1 - c * c)
        }
      }
      visto.s = e.s + e.ls * t
      visto.passou = passou
      visto.c = c
      visto.z = e.z + e.dz * t
      visto.a = entre(inicio, fim, t, NO_ELO.a) * c + entre(inicio, fim, t, NO_ELO.a + 1) * w
      visto.w = entre(inicio, fim, t, NO_ELO.w) * c + entre(inicio, fim, t, NO_ELO.w + 1) * w
      visto.direta = entre(inicio, fim, t, NO_ELO.luz) * c + entre(inicio, fim, t, NO_ELO.luz + 1) * w
      visto.lombo = entre(inicio, fim, t, NO_ELO.lombo) * c + entre(inicio, fim, t, NO_ELO.lombo + 1) * w
      visto.rebatida = entre(inicio, fim, t, NO_ELO.volta) * c + entre(inicio, fim, t, NO_ELO.volta + 1) * w
      visto.deTraves = entre(inicio, fim, t, NO_ELO.deTraves)
      visto.aoLongo = entre(inicio, fim, t, NO_ELO.aoLongo)
      visto.ganho = entre(inicio, fim, t, NO_ELO.ganho)
    },
  }
}

function entre(inicio: readonly number[], fim: readonly number[], t: number, qual: number): number {
  return inicio[qual] + (fim[qual] - inicio[qual]) * t
}

export function comprimentoDe(caminho: readonly Ponto3[]): number {
  return caminho.slice(1).reduce((soma, b, i) => soma + Math.hypot(b[0] - caminho[i][0], b[1] - caminho[i][1], b[2] - caminho[i][2]), 0)
}

/** O pedaço do caminho entre `de` e `ate` (px andados por ele): a luva, o pano, o que passa do chão para baixo. */
export function pedacoDoCaminho(caminho: readonly Ponto3[], de: number, ate: number): Ponto3[] {
  const pedaco: Ponto3[] = []
  let s = 0
  for (let i = 1; i < caminho.length; i += 1) {
    const [a, b] = [caminho[i - 1], caminho[i]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const em = (t: number): Ponto3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
    const [t0, t1] = [(de - s) / l, (ate - s) / l]
    if (t1 > 0 && t0 < 1) {
      if (pedaco.length === 0) pedaco.push(em(Math.max(0, t0)))
      pedaco.push(em(Math.min(1, t1)))
    }
    s += l
  }
  return pedaco
}
