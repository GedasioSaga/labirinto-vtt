/** AS CONTAS DE GUARDAR: de que sala é cada peça do lugar, para onde vai um ponto dele, e qual peça da planta nova faz o papel de qual da antiga. Puro. */
import { pointInPolygonInclusive } from '../../../lib/roomNesting'
import type { RegionPoint } from '../../../types/map'
import type { CaixaNoMapa, TipoDePeca } from '../inteiro'
import { camposDe, meioDa, type Peca } from './peca'

/** Uma peça da planta, na ordem da lista do lugar. */
export interface Vaga {
  readonly n: number
  readonly tipo: TipoDePeca
  readonly id: string
  /** Como o botão a faz. */
  readonly peca: Peca
  /** Só se troca por outra do mesmo feitio: a árvore do mesmo tipo, o móvel igual, o chão do mesmo material. */
  readonly feitio: string
  readonly caixa: CaixaNoMapa | null
}

const texto = (v: unknown): string => (typeof v === 'string' ? v : '')
export const pisoDela = (peca: Peca): number => {
  const { piso } = camposDe(peca)
  return typeof piso === 'number' ? piso : 0
}
/** `doLugar` = o andar do lugar: o de cima de um é o de cima do outro. */
export function feitioDa(tipo: TipoDePeca, peca: Peca, doLugar: number): string {
  const { mobilia, material, tipo: qual, fazer, nome, regionId } = camposDe(peca)
  const proprio = { objeto: texto(mobilia), chao: texto(material), parede: `${texto(material)}${regionId === undefined ? '-solta' : ''}`, arvore: texto(qual), agua: texto(qual), gente: `${texto(fazer)}-${texto(nome)}` }
  return `${pisoDela(peca) - doLugar}|${tipo in proprio ? proprio[tipo as keyof typeof proprio] : ''}` // as: a linha de cima conferiu
}

// ---------------------------------------------------------------- a sala e o que é dela

export interface Grupo {
  /** O número da vaga da sala. */
  readonly sala: number
  /** As paredes, os pisos e os cômodos dela, e ela mesma. */
  readonly membros: readonly number[]
  readonly caixa: CaixaNoMapa
}
const DA_SALA: ReadonlySet<TipoDePeca> = new Set<TipoDePeca>(['chao', 'sala', 'parede'])
/** Folga da conta, em px: a parede está em cima da beira da sala. */
const FOLGA = 1
const contem = (a: CaixaNoMapa, b: CaixaNoMapa, folga = FOLGA): boolean => b.minX >= a.minX - folga && b.minY >= a.minY - folga && b.maxX <= a.maxX + folga && b.maxY <= a.maxY + folga
const areaDa = ({ minX, minY, maxX, maxY }: CaixaNoMapa): number => (maxX - minX) * (maxY - minY)

/** As salas de fora da planta, cada uma com o que é dela. O que cabe em duas é da menor. */
export function gruposDe(vagas: readonly Vaga[]): Grupo[] {
  const deFora = vagas.flatMap(({ n, tipo, peca, caixa }) => (tipo === 'sala' && caixa !== null && camposDe(peca).parentId === undefined ? [{ n, peca, caixa }] : [])).sort((a, b) => areaDa(a.caixa) - areaDa(b.caixa))
  const comDono = new Set(deFora.map((s) => s.n))
  return deFora.map(({ n, peca, caixa }): Grupo => {
    const membros = vagas.filter((v) => {
      if (comDono.has(v.n) || !DA_SALA.has(v.tipo) || v.caixa === null || pisoDela(v.peca) !== pisoDela(peca)) return false
      const { regionId } = camposDe(v.peca)
      return v.tipo === 'parede' && regionId !== undefined ? regionId === peca.id : contem(caixa, v.caixa)
    }).map((v) => v.n)
    membros.forEach((m) => comDono.add(m))
    return { sala: n, membros: [n, ...membros].sort((a, b) => a - b), caixa }
  })
}

// ---------------------------------------------------------------- para onde vai um ponto

export type Leva = (p: RegionPoint) => RegionPoint
const mesmaCaixa = (a: CaixaNoMapa, b: CaixaNoMapa): boolean => Math.abs(a.minX - b.minX) + Math.abs(a.minY - b.minY) + Math.abs(a.maxX - b.maxX) + Math.abs(a.maxY - b.maxY) < 0.01

/** O mesmo canto relativo na outra caixa, com ela virada `quartos` no sentido do relógio. */
export function deCaixaEmCaixa(a: CaixaNoMapa, b: CaixaNoMapa, quartos: number): Leva {
  if (quartos === 0 && mesmaCaixa(a, b)) return (p) => p
  const [w, h] = [Math.max(1, a.maxX - a.minX), Math.max(1, a.maxY - a.minY)]
  return ({ x, y }) => {
    const [u, v] = [(x - a.minX) / w, (y - a.minY) / h]
    const [s, t] = quartos === 1 ? [1 - v, u] : quartos === 2 ? [1 - u, 1 - v] : quartos === 3 ? [v, 1 - u] : [u, v]
    return { x: b.minX + s * (b.maxX - b.minX), y: b.minY + t * (b.maxY - b.minY) }
  }
}

/** Uma sala que tem para onde ir. */
export interface SalaQueVai {
  readonly pontos: readonly RegionPoint[]
  readonly piso: number
  readonly leva: Leva
}
export const naCaixa = ({ x, y }: RegionPoint, { minX, minY, maxX, maxY }: CaixaNoMapa): boolean => x >= minX && y >= minY && x <= maxX && y <= maxY
/** O que está numa sala vai com ela; o resto do terreno, para o mesmo canto relativo; o que está fora do lugar não anda. */
export const destinoDe = (salas: readonly SalaQueVai[], lote: CaixaNoMapa, noLote: Leva) => (p: RegionPoint, piso: number): RegionPoint => {
  const sala = salas.find((s) => s.piso === piso && pointInPolygonInclusive(p, [...s.pontos]))
  return sala !== undefined ? sala.leva(p) : naCaixa(p, lote) ? noLote(p) : p
}

// ---------------------------------------------------------------- qual faz o papel de qual

/** Cada vaga nova com a antiga mais perto de onde ela estaria, do mesmo tipo e feitio. Cada uma serve uma vez só. `ate` em px. */
export function casarPorPerto(antigas: readonly { readonly vaga: Vaga; readonly onde: RegionPoint }[], novas: readonly Vaga[], ate: number): Map<number, number> {
  const pares = antigas.flatMap(({ vaga, onde }) => novas.flatMap((nova) => {
    if (nova.tipo !== vaga.tipo || nova.feitio !== vaga.feitio || nova.caixa === null) return []
    const { x, y } = meioDa(nova.caixa)
    const d = Math.hypot(x - onde.x, y - onde.y)
    return d <= ate ? [{ nova: nova.n, antiga: vaga.n, d }] : []
  })).sort((a, b) => a.d - b.d)
  const [feitos, usadas] = [new Map<number, number>(), new Set<number>()]
  for (const { nova, antiga } of pares) {
    if (feitos.has(nova) || usadas.has(antiga)) continue
    feitos.set(nova, antiga)
    usadas.add(antiga)
  }
  return feitos
}

/** Quanto o meio de uma sala pode ter andado, em casas, e quanto o tamanho dela pode ter mudado, para ainda ser a mesma. */
const SALA_ANDA = 8
const SALA_MUDA = 2.5
/** A sala nova que faz o papel de cada sala antiga, pelo lugar relativo e pelo tamanho. */
export function casarSalas(antigas: readonly Grupo[], novas: readonly Grupo[], deQue: (n: number, nova: boolean) => string, noLote: Leva, escala: number, grid: number): Map<number, number> {
  const pares = antigas.flatMap((a) => novas.flatMap((b) => {
    if (deQue(a.sala, false) !== deQue(b.sala, true)) return []
    const [onde, meio] = [noLote(meioDa(a.caixa)), meioDa(b.caixa)]
    const [d, muda] = [Math.hypot(onde.x - meio.x, onde.y - meio.y) / grid, Math.abs(Math.log2(areaDa(b.caixa) / Math.max(1, areaDa(a.caixa) * escala)))]
    return d <= SALA_ANDA && muda <= SALA_MUDA ? [{ a: a.sala, b: b.sala, d: d + muda }] : []
  })).sort((x, y) => x.d - y.d)
  const [feitos, usadas] = [new Map<number, number>(), new Set<number>()]
  for (const { a, b } of pares) {
    if (feitos.has(a) || usadas.has(b)) continue
    feitos.set(a, b)
    usadas.add(b)
  }
  return feitos
}

// ---------------------------------------------------------------- onde cabe

/** De quanto em quanto se procura, em casas, e quantos lados se olha em cada volta. */
const PASSO_DA_PROCURA = 0.5
const LADOS = 16
/** O ponto mais perto de `p` que serve; `null` = nenhum no lugar inteiro. */
export function maisPerto(p: RegionPoint, lote: CaixaNoMapa, grid: number, serve: (q: RegionPoint) => boolean): RegionPoint | null {
  if (serve(p)) return p
  const dentro = { x: Math.min(lote.maxX, Math.max(lote.minX, p.x)), y: Math.min(lote.maxY, Math.max(lote.minY, p.y)) }
  if (serve(dentro)) return dentro
  const longe = Math.hypot(lote.maxX - lote.minX, lote.maxY - lote.minY)
  for (let r = PASSO_DA_PROCURA * grid; r <= longe; r += PASSO_DA_PROCURA * grid) {
    for (let k = 0; k < LADOS; k += 1) {
      const q = { x: dentro.x + Math.cos((k / LADOS) * 2 * Math.PI) * r, y: dentro.y + Math.sin((k / LADOS) * 2 * Math.PI) * r }
      if (naCaixa(q, lote) && serve(q)) return q
    }
  }
  return null
}
