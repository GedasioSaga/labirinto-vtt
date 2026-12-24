import type { Prop, Region, Wall } from '../../../types/map'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { acabarNoMundo } from '../acabamento/indice'
import { movelDaPeca } from '../aplicar'
import type { Arranjo } from '../arranjo'
import type { GradeDaSala, MapaDaGrade } from '../gradeDaSala'
import type { AjustesDoAcabamento } from '../meusArranjos'
import { modeloDeInterior, type ModeloDeInterior } from '../modelos'
import type { PlantaGerada } from './gerador'
import { mobiliarOComodo } from './mobiliaDoComodo'
import { estiloDaCasa, paredesDaPlanta, type EstiloDaParede } from './paredes'
import { comAsPortasFechadas } from './portas'
import { recorteDoComodo } from './recorteDoComodo'
import { mapaEmVolta, mobiliarComoSala, salaDoComodo, type PedidoDaSalaDoComodo, type SalaMobiliada } from './salaDoComodo'

/*
 * A PLANTA APLICADA (P5, §3 e §5 do plano): o resultado puro que a store do P6 põe no mapa num passo só. As paredes
 * da planta (`paredes.ts`), os móveis de cada cômodo e a sala com a marca `planta`. Desde 24/12/2026 cada cômodo com
 * modelo é uma sala do mapa e sai do Mobiliar (`salaDoComodo.ts`), com o modelo do programa e uma semente própria. O
 * corredor e o hall ficam sem móvel. Todo móvel leva a marca `planta` com a casa.
 */

export interface PedidoDeAplicar {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  /** O estilo das paredes da planta (ausente = o da casa). */
  readonly estilo?: EstiloDaParede
  /** As coisas em cima dos móveis (item 15): a chave e a régua da tela. Ausente = o de fábrica. */
  readonly ajustes?: AjustesDoAcabamento
  /** `false` = todas as portas de dentro nascem fechadas (a chave da tela). Ausente = como a planta mandou. */
  readonly portasAbertas?: boolean
}

export interface ComodoMobiliado {
  /** O índice em `PlantaGerada.comodos`. */
  readonly indice: number
  readonly recorte: GradeDaSala
  /** Com o acabamento (22/12/2026): `pecas` são as que foram ao mapa, na ordem de `moveis`. */
  readonly arranjo: Arranjo
  /** Os ids dos móveis do cômodo em `PlantaAplicada.moveis`, um por peça do arranjo. */
  readonly moveis: readonly string[]
}

export interface PlantaAplicada {
  readonly paredes: readonly Wall[]
  /** O id da parede de cada porta da planta, na ordem de `PlantaGerada.portas`. */
  readonly portas: readonly string[]
  readonly moveis: readonly Prop[]
  /** A sala com a marca da planta. */
  readonly sala: Region
  readonly comodos: readonly ComodoMobiliado[]
}

/** A semente de cada cômodo: a mesma planta dá os mesmos móveis; o molde de `casaInteira.ts`. */
const sementeDoComodo = (semente: number, k: number): number => semente * 97 + k * 13 + 1

/**
 * O cômodo que não é um retângulo (só nos moldes de reserva): o recorte da grade da casa, pela régua de densidade do P5.1
 * (`mobiliaDoComodo.ts`).
 */
function noRecorte(grade: GradeDaSala, planta: PlantaGerada, k: number, modelo: ModeloDeInterior, pedido: PedidoDaSalaDoComodo): SalaMobiliada {
  const recorte = recorteDoComodo(grade, planta, k)
  const arranjo = mobiliarOComodo(recorte, modelo, planta.comodos[k].comodo, pedido)
  return { recorte, arranjo: { ...arranjo, pecas: acabarNoMundo(recorte, arranjo.pecas, { ...pedido, modeloId: modelo.id, fixos: [] }) } }
}

/**
 * Os cômodos já mobiliados de cada planta, na última casa e escolha pedidas: a miniatura da tela mobilia a planta num
 * quadro ocioso, e o clique que a põe no mapa não refaz a mesma conta na vez do dono (24/12/2026).
 */
const JA_MOBILIADOS = new WeakMap<PlantaGerada, { readonly chave: string; readonly salas: Map<number, SalaMobiliada> }>()

/** Tudo o que muda os móveis além da planta: a escolha, a casa e o que está em volta dela (os ids não contam, nem a porta aberta ou fechada: a frente dela fica livre dos dois jeitos). */
function chaveDosMoveis(mapa: MapaDaGrade, sala: Region, pedido: PedidoDeAplicar): string {
  const paredes = mapa.walls.map(({ id: _id, ...w }) => w)
  const vizinhas = mapa.regions.map((r) => [r.points, r.piso, r.parentId])
  return JSON.stringify([sala.id, mapa.grid, pedido.epoca, pedido.padrao, pedido.estilo ?? 'daCasa', pedido.ajustes, vizinhas, paredes, mapa.props])
}

function salasJaMobiliadas(planta: PlantaGerada, chave: string): Map<number, SalaMobiliada> {
  const guardadas = JA_MOBILIADOS.get(planta)
  if (guardadas?.chave === chave) return guardadas.salas
  const salas = new Map<number, SalaMobiliada>()
  JA_MOBILIADOS.set(planta, { chave, salas })
  return salas
}

/**
 * Aplica a planta na casa: `grade` é a da casa sem as paredes da planta (a mesma em que a planta foi gerada). Devolve
 * `null` se a sala não existe no mapa.
 */
export function aplicarPlanta(mapa: MapaDaGrade, grade: GradeDaSala, planta: PlantaGerada, pedido: PedidoDeAplicar, novoId: () => string): PlantaAplicada | null {
  const sala = mapa.regions.find((r) => r.id === grade.salaId)
  if (sala === undefined) return null
  const estilo = pedido.estilo === 'padrao' ? {} : estiloDaCasa(mapa.walls, grade.salaId)
  const { paredes, portas } = paredesDaPlanta(grade, pedido.portasAbertas === false ? comAsPortasFechadas(planta) : planta, grade.salaId, novoId, estilo)
  const emVolta = mapaEmVolta(mapa, sala)
  const comParedes: MapaDaGrade = { ...emVolta, walls: [...emVolta.walls, ...paredes] }
  const mobiliadas = salasJaMobiliadas(planta, chaveDosMoveis(emVolta, sala, pedido))
  const moveis: Prop[] = []
  const comodos: ComodoMobiliado[] = []
  planta.comodos.forEach((c, k) => {
    const modelo = c.comodo.modelo === null ? undefined : modeloDeInterior(c.comodo.modelo)
    if (modelo === undefined) return
    const doComodo = { epoca: pedido.epoca, padrao: pedido.padrao, semente: sementeDoComodo(planta.semente, k), ajustes: pedido.ajustes }
    const comoSala = mobiliadas.has(k) ? null : salaDoComodo(sala, grade, planta, k)
    const feita = mobiliadas.get(k) ?? (comoSala === null ? null : mobiliarComoSala(comParedes, comoSala, modelo, c.comodo, doComodo)) ?? noRecorte(grade, planta, k, modelo, doComodo)
    mobiliadas.set(k, feita)
    const ids: string[] = []
    for (const peca of feita.arranjo.pecas) {
      const movel: Prop = { ...movelDaPeca(peca, mapa.grid, novoId(), grade.piso), planta: { casa: grade.salaId } }
      moveis.push(movel)
      ids.push(movel.id)
    }
    comodos.push({ indice: k, ...feita, moveis: ids })
  })
  return { paredes, portas, moveis, sala: { ...sala, planta: planta.marca }, comodos }
}
