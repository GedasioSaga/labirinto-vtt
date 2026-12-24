import { casasDaArestaNaGrade } from './arestaDaGrade'
import type { GradeDaSala, MapaDaGrade } from '../gradeDaSala'
import { portasDeFora } from './portasDeFora'
import type { PlantaGerada } from './gerador'
import { casasEstreitas, maiorReta } from './larguraDoCorredor'
import type { ProgramaDaCasa } from './programa'
import { semCorredorEm, temCota } from './salaoNaTela'

/*
 * AS FALTAS DA CASA COMO CASA, POR REGRA (24/12/2026, o conselho dos cômodos, itens 8 a 13): o conjunto que vai à tela e
 * cada planta dele, contra o que uma casa é. Cada defeito é uma regra com o número dela, sem porcentagem única: a meta de
 * toda regra é 0. O que é do desenho das peças e das paredes está em `faltasDaPlanta.testkit.ts`.
 */

export type RegraDaCasa =
  // Item 8: a casa de salão, sem corredor.
  | 'corredorDemaisNaTela'
  | 'primeiroCartaoSemSalao'
  | 'salaoNaoEOMaior'
  // Item 9: o corredor na medida da casa.
  | 'corredorEstreitoNaCasaGrande'
  | 'corredorTunel'
  // Item 10: as portas que faltavam.
  | 'salaSemCorredor'
  | 'depositoLongeDaLoja'
  | 'oficinaSemRua'
  | 'quintalSemPortao'

export interface FaltaDaCasa {
  readonly regra: RegraDaCasa
  readonly quem: string
}

/** O conjunto que o mestre vê para uma casa. */
export interface CasaNaTela {
  readonly nome: string
  readonly programa: ProgramaDaCasa
  readonly plantas: readonly PlantaGerada[]
  /** A largura da grade da casa. */
  readonly colunas: number
  readonly grade: GradeDaSala
  readonly mapa: MapaDaGrade
}

/** Os números do pedido, escritos aqui de novo: se o gerador mudar os dele, a régua acusa. */
const CASA_GRANDE = 200
const RETA_DO_CORREDOR = 8

const tem = (p: PlantaGerada, uso: string): boolean => p.comodos.some((c) => c.comodo.uso === uso)

/** Item 8: quantos cartões não têm corredor, qual vem primeiro, e o salão que é o maior cômodo da casa. */
export function faltasDoSalao({ nome, programa, plantas }: CasaNaTela): FaltaDaCasa[] {
  if (!temCota(programa) || plantas.length === 0) return []
  const saida: FaltaDaCasa[] = []
  const sem = plantas.filter((p) => !tem(p, 'corredor'))
  const pede = semCorredorEm(programa, plantas.length)
  // Com dois cartões, o segundo é o que houver: uma planta só não é escolha.
  if (plantas.length > 2 && sem.length < pede) saida.push({ regra: 'corredorDemaisNaTela', quem: `${nome}: ${sem.length} de ${plantas.length} sem corredor, pedia ${pede}` })
  if (programa.epoca === 'medieval' && tem(plantas[0], 'corredor')) saida.push({ regra: 'primeiroCartaoSemSalao', quem: nome })
  for (const p of sem) {
    const outros = p.comodos.filter((c) => c.comodo.uso !== 'quintal' && c.comodo.uso !== 'salaDeEstar').map((c) => c.casas.length)
    const salao = p.comodos.find((c) => c.comodo.uso === 'salaDeEstar')?.casas.length ?? 0
    if (salao < Math.max(...outros, 0)) saida.push({ regra: 'salaoNaoEOMaior', quem: `${nome}: ${salao} contra ${Math.max(...outros)}` })
  }
  return saida
}

/** Item 9: o corredor da casa grande com 2 casas de largura; o da pequena com 1, sem virar túnel. */
export function faltasDoCorredor({ nome, plantas, colunas }: CasaNaTela): FaltaDaCasa[] {
  return plantas.flatMap((p) => {
    const de = (...usos: string[]): number[] => p.comodos.filter((c) => usos.includes(c.comodo.uso)).flatMap((c) => c.casas)
    const doCorredor = de('corredor')
    const casas = p.comodos.filter((c) => c.comodo.uso !== 'quintal').reduce((s, c) => s + c.casas.length, 0)
    const estreitas = casasEstreitas(doCorredor, new Set(de('corredor', 'hall')), colunas)
    const reta = maiorReta(doCorredor, colunas)
    if (casas >= CASA_GRANDE) return estreitas > 0 ? [{ regra: 'corredorEstreitoNaCasaGrande' as const, quem: `${nome}: ${casas} casas por dentro` }] : []
    return estreitas > 0 && reta > RETA_DO_CORREDOR ? [{ regra: 'corredorTunel' as const, quem: `${nome}: ${reta} em reta` }] : []
  })
}

/** Os cômodos ligados a cada um, por porta ou por boca sem parede. */
function vizinhosDe(p: PlantaGerada, colunas: number): ReadonlySet<number>[] {
  const dono = new Map<number, number>()
  p.comodos.forEach((c, k) => c.casas.forEach((i) => dono.set(i, k)))
  const saida = p.comodos.map(() => new Set<number>())
  const ligar = (a: number | undefined, b: number | undefined): void => {
    if (a === undefined || b === undefined || a === b) return
    saida[a].add(b)
    saida[b].add(a)
  }
  for (const porta of p.portas) ligar(porta.comodos[0], porta.comodos[1])
  for (const chave of p.passagens) {
    const [a, b] = casasDaArestaNaGrade(colunas, chave)
    ligar(dono.get(a), dono.get(b))
  }
  return saida
}

/** Item 10: a sala abre para o corredor; o depósito, para a loja; e a oficina, para a rua. */
export function faltasDasPortas({ nome, plantas, colunas, grade, mapa }: CasaNaTela): FaltaDaCasa[] {
  return plantas.flatMap((p, n) => {
    const vizinhos = vizinhosDe(p, colunas)
    const usos = p.comodos.map((c) => c.comodo.uso)
    const liga = (a: string, b: string): boolean => usos.some((u, k) => u === a && [...vizinhos[k]].some((v) => usos[v] === b))
    const quem = `${nome} planta ${n + 1}`
    const saida: FaltaDaCasa[] = []
    if (usos.includes('salaDeEstar') && usos.includes('corredor') && !usos.includes('loja') && !liga('salaDeEstar', 'corredor')) saida.push({ regra: 'salaSemCorredor', quem })
    if (usos.includes('loja') && usos.includes('deposito') && !liga('deposito', 'loja')) saida.push({ regra: 'depositoLongeDaLoja', quem })
    const deFora = portasDeFora(grade, p, mapa)
    if (usos.includes('oficina') && !deFora.some((f) => f.tipo === 'rua')) saida.push({ regra: 'oficinaSemRua', quem })
    // Item 11: o muro do quintal tem portão.
    if (usos.includes('quintal') && !deFora.some((f) => f.tipo === 'portao')) saida.push({ regra: 'quintalSemPortao', quem })
    return saida
  })
}
