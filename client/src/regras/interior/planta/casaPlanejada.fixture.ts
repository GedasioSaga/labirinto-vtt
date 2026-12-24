import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { gradeDaSala, type GradeDaSala, type Lado, type MapaDaGrade } from '../gradeDaSala'
import { retangulo, salaDeProva } from '../salasDeProva.fixture'
import { ladoDaPorta, portaPrincipal } from '../zonas'
import { aplicarPlanta, type PlantaAplicada } from './aplicarPlanta'
import { candidatasDaCasa, escolherParaATela, type PlantaGerada } from './gerador'
import { opcoesDaPlanta } from './limitesDaPlanta'
import { programaDaCasa } from './programa'
import { arestasDasPortas } from './vaoDaPorta'

/*
 * A CASA PLANEJADA DE PROVA (P5): a sala retangular de `salasDeProva.fixture.ts` com a porta da rua numa aresta, as
 * plantas da Casa de família na vez pedida e a primeira aplicada (paredes, móveis e a marca). Usada pelo robô dos
 * móveis, pela 1ª folha, pela gente com o Senta e pela visão.
 */

export interface CasaPlanejada {
  readonly nome: string
  /** O mapa com a casa, as paredes da planta e os móveis. */
  readonly mapa: MapaDaGrade
  /** A grade da casa sem as paredes da planta (a da geração). */
  readonly grade: GradeDaSala
  /** A porta da rua na grade: a casa colada a ela e o lado. */
  readonly entrada: { readonly casa: number; readonly lado: Lado }
  readonly planta: PlantaGerada
  readonly aplicada: PlantaAplicada
  /** As plantas do conjunto (a 1ª é a aplicada). */
  readonly conjunto: readonly PlantaGerada[]
  /** O tempo do conjunto de plantas e o de aplicar e mobiliar a escolhida. */
  readonly ms: number
  readonly msMobiliar: number
}

/** A porta da rua: a aresta do retângulo (0 em cima, 1 à direita, 2 embaixo, 3 à esquerda) e a casa desde o começo dela. */
export interface PortaDaRua {
  readonly aresta: number
  readonly casa: number
}

/** A casa W x H com a planta da vez aplicada; `null` se não sai planta. `escolha` escolhe qual do conjunto (0 = a 1ª). */
export function casaPlanejada(nome: string, W: number, H: number, porta: PortaDaRua, epoca: Epoca, padrao: PadraoDaZona, vez: number, escolha = 0): CasaPlanejada | null {
  const sala = salaDeProva({ nome, pontos: retangulo(W, H), portas: [porta] })
  const grade = gradeDaSala(sala.mapa, sala.salaId)
  if (grade === null) return null
  const principal = portaPrincipal(grade)
  if (principal === undefined) return null
  const lado = ladoDaPorta(grade, principal.ancora)
  if (lado === undefined) return null
  const programa = programaDaCasa('familia', epoca, padrao, W * H)
  if (programa === null) return null
  const t0 = performance.now()
  const { candidatas } = candidatasDaCasa(grade, { entrada: { casa: principal.ancora, lado, ...arestasDasPortas(grade) }, programa, vez })
  const conjunto = escolherParaATela(candidatas, opcoesDaPlanta(), grade, programa)
  const planta = conjunto[Math.min(escolha, conjunto.length - 1)]
  if (planta === undefined) return null
  const t1 = performance.now()
  let n = 0
  const aplicada = aplicarPlanta(sala.mapa, grade, planta, { epoca, padrao }, () => `planta-${(n += 1)}`)
  const msMobiliar = performance.now() - t1
  const ms = t1 - t0
  if (aplicada === null) return null
  const mapa: MapaDaGrade = {
    ...sala.mapa,
    walls: [...sala.mapa.walls, ...aplicada.paredes],
    props: [...sala.mapa.props, ...aplicada.moveis],
    regions: sala.mapa.regions.map((r) => (r.id === aplicada.sala.id ? aplicada.sala : r)),
  }
  return { nome, mapa, grade, entrada: { casa: principal.ancora, lado }, planta, aplicada, conjunto, ms, msMobiliar }
}
