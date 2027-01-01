/**
 * A CAVERNA QUE CABE NUM LUGAR FECHADO: cercada de campo, com a rocha e o chão dela na zona oculta ou na sala secreta, ela não
 * existe para quem não conhece o lugar, e o que fica ali é o chão de antes. A que sai do lugar segue a regra dos túneis e dos
 * salões (`cavernaEscondida.ts`). Na lembrança, a célula que ela conhecia vira campo, e a que não conhecia segue desconhecida. Pura.
 */
import { CELULAS, DESCONHECIDA, SEM, comCelulas, malhaInteira, manchas, medidaDaMalha, type MedidaDaMalha } from '../../regras/caverna/malha'
import type { MapData, RegionPoint } from '../../types/map'
import type { BlocoDaCaverna } from '../../types/mapa/caverna'

type Blocos = readonly BlocoDaCaverna[]
type Ponto = (p: RegionPoint) => boolean

/** O lugar fechado, visto da caverna. */
export interface LugarDaCaverna {
  readonly chave: string
  readonly escondido: Ponto
  /** Faz parte do lugar, escondido ou já aberto pelo pincel de revelar. */
  readonly noAnel: Ponto
}

interface Olhada {
  readonly malha: Uint8Array
  /** O número da ilha de cada célula; 0 = nenhuma. */
  readonly dono: Int32Array
  readonly moram: readonly number[]
  /** Por lista do mapa e por quais saem. */
  readonly prontas: WeakMap<Blocos, Map<string, Blocos>>
}

const MAX_OLHADAS = 8
/** A beira da rocha pode passar do lugar, em quadrados. */
const FOLGA = 0.5
const AO_REDOR = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const
const olhadas = new WeakMap<Blocos, Map<string, Olhada>>()

function asQueMoram(malha: Uint8Array, dono: Int32Array, { L, A }: MedidaDaMalha, grade: number, { escondido, noAnel }: LugarDaCaverna): number[] {
  const lado = grade / CELULAS
  const centro = (q: number): RegionPoint => ({ x: ((q % L) + 0.5) * lado, y: (Math.floor(q / L) + 0.5) * lado })
  const cabe = (p: RegionPoint): boolean => escondido(p) || AO_REDOR.some(([i, j]) => escondido({ x: p.x + i * FOLGA * grade, y: p.y + j * FOLGA * grade }))
  const saldo = new Map<number, number>()
  const fora: number[] = []
  for (let q = 0; q < dono.length; q += 1) {
    if (dono[q] === 0) continue
    const dentro = escondido(centro(q))
    if (!dentro) fora.push(q)
    saldo.set(dono[q], (saldo.get(dono[q]) ?? 0) + (dentro ? 1 : -1))
  }
  const moram = new Set([...saldo].flatMap(([ilha, quanto]) => (quanto > 0 ? [ilha] : [])))
  for (const q of fora) if (moram.has(dono[q]) && (noAnel(centro(q)) || !cabe(centro(q)))) moram.delete(dono[q])
  // A que encosta no que ela não conhece fora do lugar pode seguir por lá.
  for (let q = 0; q < dono.length && moram.size > 0; q += 1) {
    if (!moram.has(dono[q])) continue
    const [i, j] = [q % L, Math.floor(q / L)]
    const segue = [i > 0 ? q - 1 : -1, i < L - 1 ? q + 1 : -1, j > 0 ? q - L : -1, j < A - 1 ? q + L : -1].some((n) => n >= 0 && malha[n] === DESCONHECIDA && !cabe(centro(n)))
    if (segue) moram.delete(dono[q])
  }
  return [...moram]
}

function olhar(blocos: Blocos, medida: MedidaDaMalha, grade: number, lugar: LugarDaCaverna, falta: number): Olhada {
  const daLista = olhadas.get(blocos) ?? new Map<string, Olhada>()
  olhadas.set(blocos, daLista)
  const chave = `${lugar.chave}|${medida.L}x${medida.A}|${falta}`
  const pronta = daLista.get(chave)
  if (pronta !== undefined) return pronta
  const malha = malhaInteira(blocos, medida, falta)
  const dono = manchas(medida, (q) => malha[q] !== SEM && malha[q] !== DESCONHECIDA)
  const olhada = { malha, dono, moram: asQueMoram(malha, dono, medida, grade, lugar), prontas: new WeakMap<Blocos, Map<string, Blocos>>() }
  if (daLista.size >= MAX_OLHADAS) daLista.clear()
  daLista.set(chave, olhada)
  return olhada
}

/**
 * Os blocos sem as cavernas que cabem no lugar; nada saiu: a própria lista. `fichas`: aquela em que uma ficha dela pisa fica.
 * `doMapa`: para a lembrança, os blocos do mapa de agora, porque o que sai dele sai dela também.
 */
export function blocosSemAsIlhas(blocos: Blocos, map: Pick<MapData, 'width' | 'height' | 'grid'>, grade: number, lugar: LugarDaCaverna, fichas: readonly RegionPoint[], falta: number = SEM, doMapa: Blocos = blocos): Blocos {
  const medida = medidaDaMalha(map, grade)
  const dela = olhar(blocos, medida, grade, lugar, falta)
  const agora = doMapa === blocos ? dela : olhar(doMapa, medida, grade, lugar, SEM)
  if (dela.moram.length === 0 && agora.moram.length === 0) return blocos
  const pisadas = fichas.flatMap(({ x, y }) => {
    const [i, j] = [Math.floor((x / grade) * CELULAS), Math.floor((y / grade) * CELULAS)]
    return i >= 0 && j >= 0 && i < medida.L && j < medida.A ? [j * medida.L + i] : []
  })
  const doMapaSaem = new Set(agora.moram.filter((ilha) => !pisadas.some((q) => agora.dono[q] === ilha)))
  const qual = [...doMapaSaem].join()
  const prontas = dela.prontas.get(doMapa) ?? new Map<string, Blocos>()
  dela.prontas.set(doMapa, prontas)
  const pronta = prontas.get(qual)
  if (pronta !== undefined) return pronta
  const soDela = new Set(agora === dela ? [] : dela.moram)
  if (soDela.size > 0) for (let q = 0; q < dela.dono.length; q += 1) if (agora.dono[q] !== 0 && !doMapaSaem.has(agora.dono[q])) soDela.delete(dela.dono[q])
  const nova = dela.malha.map((v, q) => (v !== DESCONHECIDA && (doMapaSaem.has(agora.dono[q]) || soDela.has(dela.dono[q])) ? SEM : v))
  const cortados = comCelulas(blocos, nova, medida, undefined, falta)
  if (prontas.size >= MAX_OLHADAS) prontas.clear()
  prontas.set(qual, cortados)
  return cortados
}
