/**
 * A MALHA (28/12/2026): como as linhas se ligam. É conta feita da posição, nunca dado gravado: mudou a linha, a ligação de antes não
 * sobra. Ponta em ponta é EMENDA; ponta no meio de outra é DESVIO; duas que se atravessam sem ponta são CRUZAMENTO. Só linhas do
 * mesmo tipo, da mesma bitola e do mesmo piso se ligam; cruzar, qualquer uma cruza. Pura.
 */
import type { RegionPoint } from '../../types/map'
import type { Trilho } from '../../types/mapa/ferrovia'
import { caixaDaLinha, linhaDoTrilho, lugarNaLinha, maisPerto, posDoS, sDaPos, type LinhaDoTrilho } from './linha'

export type PontaDaLinha = 'comeco' | 'fim'

export interface EmendaDeTrilhos {
  a: { id: string; ponta: PontaDaLinha }
  b: { id: string; ponta: PontaDaLinha }
  em: RegionPoint
}

export interface DesvioDeTrilhos {
  /** A linha que nasce (ou termina) aqui, e qual ponta dela. */
  ramo: string
  ponta: PontaDaLinha
  /** A linha que segue reto, e o lugar do desvio nela. */
  principal: string
  s: number
  pos: number
  em: RegionPoint
  /** De que lado da principal, no sentido de ida dela, o ramo sai. */
  lado: 'esquerda' | 'direita'
  /** Dá para o trem passar de uma para a outra sem quina. */
  suave: boolean
  /** No sentido de ida da principal (1) ou no contrário (-1). */
  sentido: 1 | -1
}

export interface CruzamentoDeTrilhos {
  a: string
  b: string
  sa: number
  sb: number
  em: RegionPoint
}

export interface MalhaDosTrilhos {
  emendas: EmendaDeTrilhos[]
  desvios: DesvioDeTrilhos[]
  cruzamentos: CruzamentoDeTrilhos[]
}

/** Até onde uma ponta se liga, em casas. */
export const ALCANCE_DA_LIGACAO = 0.3
const ANGULO_SUAVE = (35 * Math.PI) / 180
const DIFERENCA_DE_BITOLA = 0.05
/** Cruzar tão perto de uma ligação é a própria ligação, em casas. */
const PERTO_DA_LIGACAO = 0.6
/** Na mesma linha, dois pontos mais perto que isto (casas ao longo dela) são vizinhos, e não um cruzamento. */
const VIZINHOS_NA_LINHA = 3
const AMOSTRAS_POR_CAIXA = 24
/** Quantos pontos perto da ponta acompanham a mudança dela, abrindo a curva. */
const PONTOS_QUE_ACOMPANHAM = 8

const sDaPonta = (linha: LinhaDoTrilho, ponta: PontaDaLinha): number => (ponta === 'comeco' ? 0 : linha.total)
const PONTAS: readonly PontaDaLinha[] = ['comeco', 'fim']

const seLigam = (a: Trilho, b: Trilho): boolean =>
  a.tipo === b.tipo && Math.abs(a.bitola - b.bitola) <= DIFERENCA_DE_BITOLA && (a.piso ?? 0) === (b.piso ?? 0)

interface CaixaDeAmostras {
  de: number
  ate: number
  x0: number
  y0: number
  x1: number
  y1: number
}
const caixasDaLinha = new WeakMap<LinhaDoTrilho, CaixaDeAmostras[]>()

function caixas(linha: LinhaDoTrilho): CaixaDeAmostras[] {
  const antes = caixasDaLinha.get(linha)
  if (antes !== undefined) return antes
  const lista: CaixaDeAmostras[] = []
  for (let de = 0; de < linha.s.length - 1; de += AMOSTRAS_POR_CAIXA) {
    const ate = Math.min(linha.s.length - 1, de + AMOSTRAS_POR_CAIXA)
    const caixa = { de, ate, x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
    for (let i = de; i <= ate; i += 1) {
      caixa.x0 = Math.min(caixa.x0, linha.xy[i * 2])
      caixa.y0 = Math.min(caixa.y0, linha.xy[i * 2 + 1])
      caixa.x1 = Math.max(caixa.x1, linha.xy[i * 2])
      caixa.y1 = Math.max(caixa.y1, linha.xy[i * 2 + 1])
    }
    lista.push(caixa)
  }
  caixasDaLinha.set(linha, lista)
  return lista
}

interface Encontro {
  sa: number
  sb: number
  em: RegionPoint
}

/** Onde os segmentos de duas linhas se atravessam (ou os de uma com ela mesma). */
function encontros(a: LinhaDoTrilho, b: LinhaDoTrilho, grid: number): Encontro[] {
  const saida: Encontro[] = []
  const mesma = a === b
  for (const ca of caixas(a)) {
    for (const cb of caixas(b)) {
      if (mesma && cb.de < ca.de) continue
      if (ca.x0 > cb.x1 || cb.x0 > ca.x1 || ca.y0 > cb.y1 || cb.y0 > ca.y1) continue
      for (let i = ca.de; i < ca.ate; i += 1) {
        const ax = a.xy[i * 2]
        const ay = a.xy[i * 2 + 1]
        const vx = a.xy[i * 2 + 2] - ax
        const vy = a.xy[i * 2 + 3] - ay
        for (let j = mesma ? Math.max(cb.de, i + 1) : cb.de; j < cb.ate; j += 1) {
          const wx = b.xy[j * 2 + 2] - b.xy[j * 2]
          const wy = b.xy[j * 2 + 3] - b.xy[j * 2 + 1]
          const det = vx * wy - vy * wx
          if (Math.abs(det) < 1e-9) continue
          const dx = b.xy[j * 2] - ax
          const dy = b.xy[j * 2 + 1] - ay
          const t = (dx * wy - dy * wx) / det
          const u = (dx * vy - dy * vx) / det
          if (t < 0 || t >= 1 || u < 0 || u >= 1) continue
          const [sa, sb] = [a.s[i] + (a.s[i + 1] - a.s[i]) * t, b.s[j] + (b.s[j + 1] - b.s[j]) * u]
          if (mesma) {
            const longe = Math.abs(sb - sa)
            if (Math.min(longe, a.fechada ? a.total - longe : longe) < VIZINHOS_NA_LINHA * grid) continue
          }
          saida.push({ sa, sb, em: { x: ax + vx * t, y: ay + vy * t } })
        }
      }
    }
  }
  return saida
}

const encontrosGuardados = new WeakMap<LinhaDoTrilho, WeakMap<LinhaDoTrilho, Encontro[]>>()

function encontrosEntre(a: LinhaDoTrilho, b: LinhaDoTrilho, grid: number): Encontro[] {
  let doA = encontrosGuardados.get(a)
  if (doA === undefined) {
    doA = new WeakMap()
    encontrosGuardados.set(a, doA)
  }
  const antes = doA.get(b)
  if (antes !== undefined) return antes
  const novos = encontros(a, b, grid)
  doA.set(b, novos)
  return novos
}

function longeDaCaixa(linha: LinhaDoTrilho, p: RegionPoint, folga: number): boolean {
  return !caixas(linha).some((c) => p.x >= c.x0 - folga && p.x <= c.x1 + folga && p.y >= c.y0 - folga && p.y <= c.y1 + folga)
}

/** Para que lado do sentido de ida da principal o ramo abre, e se dá para passar sem quina. */
function comoSai(principal: LinhaDoTrilho, s: number, ramo: LinhaDoTrilho, ponta: PontaDaLinha, grid: number): Pick<DesvioDeTrilhos, 'lado' | 'suave' | 'sentido'> {
  const aqui = lugarNaLinha(principal, s)
  const saida = lugarNaLinha(ramo, sDaPonta(ramo, ponta))
  const rumo = ponta === 'comeco' ? saida.ang : saida.ang + Math.PI
  const adiante = Math.min(ramo.total, 4 * grid)
  const la = lugarNaLinha(ramo, ponta === 'comeco' ? adiante : ramo.total - adiante)
  const cruzado = Math.cos(aqui.ang) * (la.y - aqui.y) - Math.sin(aqui.ang) * (la.x - aqui.x)
  const reto = Math.cos(rumo - aqui.ang)
  // O y do mapa cresce para baixo: produto positivo é a direita de quem anda.
  return { lado: cruzado >= 0 ? 'direita' : 'esquerda', suave: Math.acos(Math.min(1, Math.abs(reto))) <= ANGULO_SUAVE, sentido: reto >= 0 ? 1 : -1 }
}

const malhas = new WeakMap<readonly Trilho[], { grid: number; malha: MalhaDosTrilhos }>()

export function malhaDosTrilhos(trilhos: readonly Trilho[], grid: number): MalhaDosTrilhos {
  const guardada = malhas.get(trilhos)
  if (guardada !== undefined && guardada.grid === grid) return guardada.malha
  const alcance = ALCANCE_DA_LIGACAO * grid
  const linhas = trilhos.map((trilho) => ({ trilho, linha: linhaDoTrilho(trilho, grid) })).filter(({ linha }) => linha.total > 0)
  const malha: MalhaDosTrilhos = { emendas: [], desvios: [], cruzamentos: [] }
  /** As ligações de cada par, para o cruzamento colado nelas não contar. */
  const ligadas: { a: string; b: string; em: RegionPoint }[] = []
  linhas.forEach(({ trilho, linha }, i) => {
    if (linha.fechada) return
    for (const ponta of PONTAS) {
      const { x, y } = lugarNaLinha(linha, sDaPonta(linha, ponta))
      const em = { x, y }
      linhas.forEach((outra, j) => {
        if (!seLigam(trilho, outra.trilho) || longeDaCaixa(outra.linha, em, alcance)) return
        if (!outra.linha.fechada) {
          let emendou = false
          for (const dela of PONTAS) {
            if (i === j && dela === ponta) continue
            const la = lugarNaLinha(outra.linha, sDaPonta(outra.linha, dela))
            if (Math.hypot(la.x - x, la.y - y) > alcance) continue
            emendou = true
            // Uma vez por par: da linha que vem antes para a que vem depois.
            if (j > i || (i === j && ponta === 'comeco')) malha.emendas.push({ a: { id: trilho.id, ponta }, b: { id: outra.trilho.id, ponta: dela }, em })
          }
          if (emendou) {
            ligadas.push({ a: trilho.id, b: outra.trilho.id, em })
            return
          }
        }
        if (i === j) return
        const perto = maisPerto(outra.linha, em)
        if (perto === null || perto.distancia > alcance) return
        malha.desvios.push({
          ramo: trilho.id,
          ponta,
          principal: outra.trilho.id,
          s: perto.s,
          pos: posDoS(outra.linha, perto.s),
          em,
          ...comoSai(outra.linha, perto.s, linha, ponta, grid),
        })
        ligadas.push({ a: trilho.id, b: outra.trilho.id, em })
      })
    }
  })
  linhas.forEach((a, i) => {
    for (let j = i; j < linhas.length; j += 1) {
      const b = linhas[j]
      if ((a.trilho.piso ?? 0) !== (b.trilho.piso ?? 0)) continue
      for (const e of encontrosEntre(a.linha, b.linha, grid)) {
        const naLigacao = ligadas.some(
          (l) => ((l.a === a.trilho.id && l.b === b.trilho.id) || (l.a === b.trilho.id && l.b === a.trilho.id)) && Math.hypot(l.em.x - e.em.x, l.em.y - e.em.y) < PERTO_DA_LIGACAO * grid,
        )
        if (!naLigacao) malha.cruzamentos.push({ a: a.trilho.id, b: b.trilho.id, ...e })
      }
    }
  })
  malhas.set(trilhos, { grid, malha })
  return malha
}

/** As linhas que se alcançam desta por emendas e desvios, em cadeia, sem ela mesma: é o que se solta se só ela trocar de bitola. */
export function linhasLigadas(trilhos: readonly Trilho[], id: string, grid: number): ReadonlySet<string> {
  const { emendas, desvios } = malhaDosTrilhos(trilhos, grid)
  const pares = [...emendas.map((e) => [e.a.id, e.b.id]), ...desvios.map((d) => [d.ramo, d.principal])]
  const alcancadas = new Set([id])
  // O conjunto cresce enquanto é percorrido: cada linha nova entra na fila no próprio laço.
  for (const daqui of alcancadas) for (const [a, b] of pares) if (a === daqui || b === daqui) alcancadas.add(a === daqui ? b : a)
  alcancadas.delete(id)
  return alcancadas
}

/** A linha com uma ponta em outro lugar: os pontos perto dela vão junto, cada vez menos, e a outra ponta fica. */
export function comAPontaEm(trilho: Trilho, ponta: PontaDaLinha, para: RegionPoint): Trilho {
  const { pontos } = trilho
  const ultimo = pontos.length - 1
  const daqui = ponta === 'comeco' ? pontos[0] : pontos[ultimo]
  const [dx, dy] = [para.x - daqui.x, para.y - daqui.y]
  const ate = Math.min(ultimo, PONTOS_QUE_ACOMPANHAM)
  return {
    ...trilho,
    pontos: pontos.map((p, i) => {
      const k = ponta === 'comeco' ? i : ultimo - i
      if (k >= ate) return p
      const peso = (1 - k / ate) ** 2 * (1 + (2 * k) / ate)
      return { x: p.x + dx * peso, y: p.y + dy * peso }
    }),
  }
}

/**
 * As pontas que estavam ligadas a uma linha mexida (`ids`) andam com ela, e as ligadas a essas também. `antes` é a lista de antes do
 * gesto. A ponta da PRÓPRIA linha mexida não volta para onde estava: quem a tira do desvio quis tirar.
 */
export function comPontasLigadas(antes: readonly Trilho[], depois: readonly Trilho[], ids: ReadonlySet<string>, grid: number): Trilho[] {
  const malha = malhaDosTrilhos(antes, grid)
  const agora = new Map(depois.map((t) => [t.id, t]))
  const pontosDeAntes = new Map(antes.map((t) => [t.id, t.pontos.length]))
  const lugar = ({ principal, pos, em }: DesvioDeTrilhos): RegionPoint | null => {
    const t = agora.get(principal)
    if (t === undefined) return null
    const linha = linhaDoTrilho(t, grid)
    // Com outra quantidade de pontos, `pos` já fala de outro lugar: vale o ponto da linha mais perto do desvio.
    const s = pontosDeAntes.get(principal) === t.pontos.length ? sDaPos(linha, pos) : maisPerto(linha, em)?.s
    if (s === undefined) return null
    const { x, y } = lugarNaLinha(linha, s)
    return { x, y }
  }
  const lugarDaPonta = (id: string, ponta: PontaDaLinha): RegionPoint | null => {
    const pontos = agora.get(id)?.pontos
    return pontos === undefined ? null : (ponta === 'comeco' ? pontos[0] : pontos[pontos.length - 1]) ?? null
  }
  const ligacoes = [
    ...malha.desvios.map((d) => ({ quem: d.ramo, ponta: d.ponta, a: d.principal, onde: () => lugar(d) })),
    ...malha.emendas.flatMap(({ a, b }) => [
      { quem: a.id, ponta: a.ponta, a: b.id, onde: () => lugarDaPonta(b.id, b.ponta) },
      { quem: b.id, ponta: b.ponta, a: a.id, onde: () => lugarDaPonta(a.id, a.ponta) },
    ]),
  ]
  const mexidas = new Set(ids)
  /** Quem levou cada ponta: duas ligações na mesma ponta não ficam brigando. */
  const quemLevou = new Map<string, string>()
  for (let volta = 0; volta < antes.length + 2; volta += 1) {
    let andou = false
    for (const { quem, ponta, a, onde } of ligacoes) {
      if (ids.has(quem) || quem === a || !mexidas.has(a)) continue
      const chave = `${quem}|${ponta}`
      if ((quemLevou.get(chave) ?? a) !== a) continue
      const [para, aqui, trilho] = [onde(), lugarDaPonta(quem, ponta), agora.get(quem)]
      if (para === null || aqui === null || trilho === undefined || Math.hypot(para.x - aqui.x, para.y - aqui.y) < 0.01 * grid) continue
      agora.set(quem, comAPontaEm(trilho, ponta, para))
      quemLevou.set(chave, a)
      mexidas.add(quem)
      andou = true
    }
    if (!andou) break
  }
  return depois.map((t) => agora.get(t.id) ?? t)
}

/** O que está perto de um ponto, para o traço novo encostar: a ponta de uma linha, ou o meio dela. */
export function encaixeNoPonto(
  trilhos: readonly Trilho[],
  p: RegionPoint,
  quem: Pick<Trilho, 'tipo' | 'bitola' | 'piso'>,
  alcance: number,
  grid: number,
): { id: string; em: RegionPoint; ang: number; ponta: PontaDaLinha | null } | null {
  let melhor: { id: string; em: RegionPoint; ang: number; ponta: PontaDaLinha | null; peso: number } | null = null
  for (const trilho of trilhos) {
    if (trilho.tipo !== quem.tipo || (trilho.piso ?? 0) !== (quem.piso ?? 0)) continue
    const linha = linhaDoTrilho(trilho, grid)
    const caixa = caixaDaLinha(linha, alcance)
    if (p.x < caixa.minX || p.x > caixa.maxX || p.y < caixa.minY || p.y > caixa.maxY) continue
    const candidatos: { s: number; ponta: PontaDaLinha | null }[] = linha.fechada ? [] : PONTAS.map((ponta) => ({ s: sDaPonta(linha, ponta), ponta }))
    const perto = maisPerto(linha, p)
    if (perto !== null) candidatos.push({ s: perto.s, ponta: null })
    for (const { s, ponta } of candidatos) {
      const em = lugarNaLinha(linha, s)
      const distancia = Math.hypot(em.x - p.x, em.y - p.y)
      if (distancia > alcance) continue
      // A ponta ganha do meio: ligar em ponta continua a linha, e o meio colado nela é a própria ponta.
      const peso = ponta === null ? distancia + alcance : distancia
      if (melhor === null || peso < melhor.peso) melhor = { id: trilho.id, em: { x: em.x, y: em.y }, ang: em.ang, ponta, peso }
    }
  }
  if (melhor === null) return null
  const { peso: _peso, ...encaixe } = melhor
  return encaixe
}
