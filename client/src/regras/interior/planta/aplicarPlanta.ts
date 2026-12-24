import type { Prop, Region, Wall } from '../../../types/map'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { acabarNoMundo } from '../acabamento/indice'
import { movelDaPeca } from '../aplicar'
import type { Arranjo } from '../arranjo'
import type { GradeDaSala, MapaDaGrade } from '../gradeDaSala'
import type { AjustesDoAcabamento } from '../meusArranjos'
import { modeloDeInterior, type ModeloDeInterior } from '../modelos'
import { QUINTAL_SEM_POCO } from '../modelos/anexos'
import { conferirNoMundo } from '../naFace'
import { ehMovelDoChao } from '../../../lib/doMobilia/catalogo'
import { meiaDoCorpo } from '../../posicaoValida'
import type { PlantaGerada } from './gerador'
import { mobiliarOComodo } from './mobiliaDoComodo'
import { estiloDaCasa, paredesDaPlanta, type EstiloDaParede } from './paredes'
import { comAsPortasFechadas } from './portas'
import { comPortasDeFora, portasDeFora, type ContornoComPortas } from './portasDeFora'
import type { ComodoDoPrograma } from './programa'
import { recorteDoComodo } from './recorteDoComodo'
import { mapaEmVolta, deUmaVez, mobiliarComoSala, mobiliarOQuintalEmL, salaDoComodo, type EmFatias, type PedidoDaSalaDoComodo, type SalaMobiliada } from './salaDoComodo'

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
  /** `false` = o muro do quintal fica sem portão (a chave da tela). Ausente = com ele. */
  readonly portao?: boolean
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
  /** As paredes do mapa com a porta da oficina e o portão do quintal abertos na parede de fora; `postas` = as peças novas. */
  readonly contorno: ContornoComPortas
  readonly paredes: readonly Wall[]
  /** O id da parede de cada porta da planta, na ordem de `PlantaGerada.portas`. */
  readonly portas: readonly string[]
  readonly moveis: readonly Prop[]
  /** A sala com a marca da planta. */
  readonly sala: Region
  readonly comodos: readonly ComodoMobiliado[]
}

/** A casa moderna tem água encanada: o quintal dela é o da cidade, sem o poço de pedra (24/12/2026). */
const quintalDaEpoca = (comodo: ComodoDoPrograma, epoca: Epoca): ComodoDoPrograma =>
  comodo.uso === 'quintal' && epoca === 'moderno' ? { ...comodo, variante: QUINTAL_SEM_POCO } : comodo

/** A semente de cada cômodo: a mesma planta dá os mesmos móveis; o molde de `casaInteira.ts`. */
const sementeDoComodo = (semente: number, k: number): number => semente * 97 + k * 13 + 1

/**
 * O cômodo que não é um retângulo (só nos moldes de reserva): o recorte da grade da casa, pela régua de densidade do P5.1
 * (`mobiliaDoComodo.ts`). O recorte não leva as paredes, e uma peça grande saía por cima da parede da casa: cada peça passa pela conferência no mundo com as `paredes` antes do acabamento, como no cômodo retangular (24/12/2026).
 */
function noRecorte(grade: GradeDaSala, paredes: readonly Wall[], planta: PlantaGerada, k: number, modelo: ModeloDeInterior, comodo: ComodoDoPrograma, pedido: PedidoDaSalaDoComodo): SalaMobiliada {
  const recorte = recorteDoComodo(grade, planta, k)
  const arranjo = mobiliarOComodo(recorte, modelo, comodo, pedido)
  const comParedes: GradeDaSala = { ...recorte, paredes: paredes.map((w) => ({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, meia: meiaDoCorpo(w, grade.lado), porta: w.door !== null })) }
  const { pecas } = conferirNoMundo(comParedes, arranjo.pecas, arranjo.pecas.map((p) => ehMovelDoChao(p.tipo)), [], true)
  return { recorte, arranjo: { ...arranjo, pecas: acabarNoMundo(recorte, pecas, { ...pedido, modeloId: modelo.id, fixos: [] }) } }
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

interface CasaComParedes {
  readonly sala: Region
  readonly contorno: ContornoComPortas
  readonly paredes: readonly Wall[]
  readonly portas: readonly string[]
  /** O cômodo `k` ainda não foi mobiliado nesta casa e escolha. */
  readonly falta: (k: number) => boolean
  /** Os móveis do cômodo `k`, feitos agora ou já guardados; `null` = o cômodo não leva móvel (corredor, hall). */
  readonly mobiliar: (k: number) => EmFatias<SalaMobiliada | null>
}

/** A casa com as paredes da planta postas e o Mobiliar de cada cômodo à mão; `null` = a sala não existe no mapa. */
function casaComParedes(mapa: MapaDaGrade, grade: GradeDaSala, planta: PlantaGerada, pedido: PedidoDeAplicar, novoId: () => string): CasaComParedes | null {
  const sala = mapa.regions.find((r) => r.id === grade.salaId)
  if (sala === undefined) return null
  const estilo = pedido.estilo === 'padrao' ? {} : estiloDaCasa(mapa.walls, sala, grade.lado)
  const { paredes, portas } = paredesDaPlanta(grade, pedido.portasAbertas === false ? comAsPortasFechadas(planta) : planta, grade.salaId, novoId, estilo)
  const emVolta = mapaEmVolta(mapa, sala)
  const abertas = portasDeFora(grade, planta, mapa)
  const contorno = comPortasDeFora(mapa.walls, grade, pedido.portao === false ? abertas.filter((p) => p.tipo !== 'portao') : abertas, novoId)
  // Para os móveis, o portão está sempre lá: ligar a chave depois não acha uma caixa na frente dele.
  let n = 0
  const deFora = comPortasDeFora(emVolta.walls, grade, abertas, () => `para-os-moveis-${(n += 1)}`)
  const comParedes: MapaDaGrade = { ...emVolta, walls: [...deFora.walls, ...paredes] }
  const mobiliadas = salasJaMobiliadas(planta, chaveDosMoveis(emVolta, sala, pedido))
  const modeloDe = (k: number): ModeloDeInterior | undefined => {
    const { modelo } = planta.comodos[k].comodo
    return modelo === null ? undefined : modeloDeInterior(modelo)
  }
  const mobiliar = function* (k: number): EmFatias<SalaMobiliada | null> {
    const modelo = modeloDe(k)
    if (modelo === undefined) return null
    const guardada = mobiliadas.get(k)
    if (guardada !== undefined) return guardada
    const doComodo = { epoca: pedido.epoca, padrao: pedido.padrao, semente: sementeDoComodo(planta.semente, k), ajustes: pedido.ajustes }
    const comoSala = salaDoComodo(sala, grade, planta, k)
    const comodo = quintalDaEpoca(planta.comodos[k].comodo, pedido.epoca)
    const emL = comoSala === null && comodo.uso === 'quintal' ? yield* mobiliarOQuintalEmL(comParedes, sala, grade, planta, k, modelo, comodo, doComodo) : null
    const feita = emL ?? (comoSala === null ? null : yield* mobiliarComoSala(comParedes, comoSala, modelo, comodo, doComodo)) ?? noRecorte(grade, comParedes.walls, planta, k, modelo, comodo, doComodo)
    mobiliadas.set(k, feita)
    return feita
  }
  return { sala, contorno, paredes, portas, falta: (k) => modeloDe(k) !== undefined && !mobiliadas.has(k), mobiliar }
}

/**
 * Mobilia a planta um cômodo por vez e guarda: cada passo do gerador é um pedaço de um cômodo, e quem chama respira entre eles. Depois
 * do último, `aplicarPlanta` com o mesmo pedido só monta as peças. A casa inteira de uma vez travava a tela de 164 a
 * 303 ms (24/12/2026).
 */
export function* mobiliarAosPoucos(mapa: MapaDaGrade, grade: GradeDaSala, planta: PlantaGerada, pedido: PedidoDeAplicar): EmFatias<void> {
  let n = 0
  const casa = casaComParedes(mapa, grade, planta, pedido, () => `aos-poucos-${(n += 1)}`)
  if (casa === null) return
  for (let k = 0; k < planta.comodos.length; k += 1) {
    if (!casa.falta(k)) continue
    yield* casa.mobiliar(k)
    yield
  }
}

/**
 * Aplica a planta na casa: `grade` é a da casa sem as paredes da planta (a mesma em que a planta foi gerada). Devolve
 * `null` se a sala não existe no mapa.
 */
export function aplicarPlanta(mapa: MapaDaGrade, grade: GradeDaSala, planta: PlantaGerada, pedido: PedidoDeAplicar, novoId: () => string): PlantaAplicada | null {
  const casa = casaComParedes(mapa, grade, planta, pedido, novoId)
  if (casa === null) return null
  const { contorno, paredes, portas, sala } = casa
  const moveis: Prop[] = []
  const comodos: ComodoMobiliado[] = []
  planta.comodos.forEach((_, k) => {
    const feita = deUmaVez(casa.mobiliar(k))
    if (feita === null) return
    const ids: string[] = []
    for (const peca of feita.arranjo.pecas) {
      const movel: Prop = { ...movelDaPeca(peca, mapa.grid, novoId(), grade.piso), planta: { casa: grade.salaId, posto: { x: peca.x, y: peca.y, giro: peca.giro } } }
      moveis.push(movel)
      ids.push(movel.id)
    }
    comodos.push({ indice: k, ...feita, moveis: ids })
  })
  return { contorno, paredes, portas, moveis, sala: { ...sala, planta: { ...planta.marca, epoca: pedido.epoca, padrao: pedido.padrao, semente: planta.semente } }, comodos }
}
