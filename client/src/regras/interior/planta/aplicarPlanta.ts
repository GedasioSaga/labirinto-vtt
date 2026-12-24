import type { Prop, Region, Wall } from '../../../types/map'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { acabarNoMundo } from '../acabamento/indice'
import { movelDaPeca } from '../aplicar'
import type { Arranjo } from '../arranjo'
import type { GradeDaSala, MapaDaGrade } from '../gradeDaSala'
import type { AjustesDoAcabamento } from '../meusArranjos'
import { modeloDeInterior } from '../modelos'
import type { PlantaGerada } from './gerador'
import { mobiliarOComodo } from './mobiliaDoComodo'
import { estiloDaCasa, paredesDaPlanta, type EstiloDaParede } from './paredes'
import { comAsPortasFechadas } from './portas'
import { recorteDoComodo } from './recorteDoComodo'

/*
 * A PLANTA APLICADA (P5, §3 e §5 do plano): o resultado puro que a store do P6 põe no mapa num passo só. As paredes
 * da planta (`paredes.ts`), os móveis de cada cômodo e a sala com a marca `planta`. Cada cômodo com modelo é arrumado
 * pelo `arranjar` comum, no recorte dele (`recorteDoComodo.ts`), com o modelo do programa, uma semente própria, a sala
 * grande desligada (nada de repetir peça para encher), o encostado ligado e, desde o P5.1, a régua de densidade
 * (`mobiliaDoComodo.ts`: a variante pela área, o apoio encostado, a mesa no meio, o assento sem acesso fora). O corredor e o hall ficam
 * sem móvel. Todo móvel leva a marca `planta` com a casa.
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
 * Aplica a planta na casa: `grade` é a da casa sem as paredes da planta (a mesma em que a planta foi gerada). Devolve
 * `null` se a sala não existe no mapa.
 */
export function aplicarPlanta(mapa: MapaDaGrade, grade: GradeDaSala, planta: PlantaGerada, pedido: PedidoDeAplicar, novoId: () => string): PlantaAplicada | null {
  const sala = mapa.regions.find((r) => r.id === grade.salaId)
  if (sala === undefined) return null
  const estilo = pedido.estilo === 'padrao' ? {} : estiloDaCasa(mapa.walls, grade.salaId)
  const { paredes, portas } = paredesDaPlanta(grade, pedido.portasAbertas === false ? comAsPortasFechadas(planta) : planta, grade.salaId, novoId, estilo)
  const moveis: Prop[] = []
  const comodos: ComodoMobiliado[] = []
  planta.comodos.forEach((c, k) => {
    const modelo = c.comodo.modelo === null ? undefined : modeloDeInterior(c.comodo.modelo)
    if (modelo === undefined) return
    const recorte = recorteDoComodo(grade, planta, k)
    // P5.1: o `arranjar` comum, pela régua de densidade (a variante pela área, o apoio encostado, a mesa no meio do
    // jantar e do escritório, o assento sem acesso fora): `mobiliaDoComodo.ts`.
    const arranjo = mobiliarOComodo(recorte, modelo, c.comodo, { epoca: pedido.epoca, padrao: pedido.padrao, semente: sementeDoComodo(planta.semente, k) })
    const ids: string[] = []
    const acabadas = acabarNoMundo(recorte, arranjo.pecas, { modeloId: modelo.id, epoca: pedido.epoca, padrao: pedido.padrao, semente: sementeDoComodo(planta.semente, k), fixos: [], ajustes: pedido.ajustes })
    for (const peca of acabadas) {
      const movel: Prop = { ...movelDaPeca(peca, mapa.grid, novoId(), grade.piso), planta: { casa: grade.salaId } }
      moveis.push(movel)
      ids.push(movel.id)
    }
    comodos.push({ indice: k, recorte, arranjo: { ...arranjo, pecas: acabadas }, moveis: ids })
  })
  return { paredes, portas, moveis, sala: { ...sala, planta: planta.marca }, comodos }
}
