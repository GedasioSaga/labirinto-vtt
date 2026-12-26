import type { Pin, Token } from '../types/map'
import { PIN_TRAVEL_MAX_TOKENS } from '../net/protocol'
import { estaCongelada } from '../regras/congelado'
import { quemPodeIrAFrente } from '../regras/ajudante'
import { vaiABordoSemDirigir } from '../regras/veiculo'
import { alcancaAPassagem, ehOVeiculoDaPorta, vaiNoVeiculoDaPorta } from '../regras/veiculo/passagem'
import type { AlcancePeloObjeto } from './obstaculosDeObjeto'
import { readContract } from './tokenLoan'
import { isNear, NEAR_SQUARES } from './travelTogether'
import type { Point } from './tokenSize'

/**
 * ESCOLHER FICHAS NO PINO — a conta dividida pelo host (validar a lista que o
 * jogador manda, `net/hostSession.ts`) e pela tela do jogador (quais caixas o
 * cartão do pino oferece, `player/main.tsx`). O que o cartão oferece é o que o
 * host aceita.
 */

/**
 * Quem pode passar pelo pino: a ficha mais perto dele e as outras a até 2
 * casas dela (`isNear`, a regra da montaria e do familiar), da mais perto do
 * pino para a mais longe — a primeira é a que vai à frente. `own` já tem de
 * ser só as fichas do jogador que ele vê: ficha escondida não entra aqui.
 *
 * No máximo `PIN_TRAVEL_MAX_TOKENS`, as mais perto: o cartão marca todas de
 * início, e uma lista maior que o teto seria recusada inteira pelo protocolo.
 */
export function pinTravelGroup<T extends Point>(own: readonly T[], pin: Point, grid: number): T[] {
  const byDistance = own
    .map((token) => ({ token, distance: Math.hypot(token.x - pin.x, token.y - pin.y) }))
    .sort((a, b) => a.distance - b.distance)
    .map((entry) => entry.token)
  const nearest = byDistance[0]
  if (nearest === undefined) return []
  return byDistance.filter((token) => token === nearest || isNear(token, nearest, grid)).slice(0, PIN_TRAVEL_MAX_TOKENS)
}

/**
 * O grupo do pino entre as fichas `mine` do jogador — a mesma conta no cartão
 * (as caixas) e no host (o que ele aceita). O ajudante contratado (`ehAjudante`)
 * não é escolha: ele segue o jogador sozinho (`loanedFollowers` no host). Com
 * ficha própria, o grupo é o das próprias (`quemPodeIrAFrente`). Só com
 * ajudantes na mão, é só o mais perto do pino, que vai à frente: os outros
 * atravessam de qualquer jeito, então oferecer caixa para deixá-los seria uma
 * caixa sem efeito.
 */
export function pinTravelGroupOf<T extends Point>(mine: readonly T[], ehAjudante: (token: T) => boolean, pin: Point, grid: number): T[] {
  const frente = quemPodeIrAFrente(mine, ehAjudante)
  const grupo = pinTravelGroup(frente, pin, grid)
  return frente.some((token) => !ehAjudante(token)) ? grupo : grupo.slice(0, 1)
}

/**
 * Folga, em casas, das fichas escolhidas entre o pedido e o "Deixar ir": cada
 * uma continua valendo até esta distância além de onde estava a escolhida mais
 * longe do pino no pedido. A mesma medida do grupo (`NEAR_SQUARES`).
 */
export const PIN_TRAVEL_CHOSEN_SLACK_CELLS = NEAR_SQUARES

/** Até quantos px do pino as escolhidas de um pedido valem no "Deixar ir": a mais longe delas no pedido, mais a folga. */
export function pinTravelChosenReach(chosen: readonly Point[], pin: Point, grid: number): number {
  const farthest = Math.max(0, ...chosen.map((token) => Math.hypot(token.x - pin.x, token.y - pin.y)))
  return farthest + PIN_TRAVEL_CHOSEN_SLACK_CELLS * grid
}

/**
 * O "Deixar ir" de um pedido com fichas escolhidas: as de `chosenIds` entre
 * `mine` que ainda estão a até `reach` px do pino (`pinTravelChosenReach` do
 * pedido), da mais perto para a mais longe — a primeira vai à frente.
 *
 * Não refaz o grupo (`pinTravelGroupOf`): ele é medido da ficha mais perto do
 * pino, e uma que ficou de fora (ou a própria escolhida da frente) chegar mais
 * perto o encolheria — o pedido que o jogador não desfez seria recusado sem ele
 * ter feito nada. As fichas de onde se escolhe são as mesmas do grupo: com
 * ficha própria na mão, ajudante contratado (`ehAjudante`) não é escolha.
 */
export function pinTravelChosenWithin<T extends Point & { id: string }>(
  mine: readonly T[],
  ehAjudante: (token: T) => boolean,
  pin: Point,
  chosenIds: ReadonlySet<string>,
  reach: number,
): T[] {
  const pool = quemPodeIrAFrente(mine, ehAjudante)
  const distanceOf = (token: T): number => Math.hypot(token.x - pin.x, token.y - pin.y)
  return pool.filter((token) => chosenIds.has(token.id) && distanceOf(token) <= reach).sort((a, b) => distanceOf(a) - distanceOf(b))
}

/** O ajudante contratado chega com o acordo na ficha (`contrato`): é por ele que a tela o reconhece. */
const ehAjudanteContratado = (token: Token): boolean => readContract(token.contrato) !== undefined

/** Uma caixa do "Quem passa?": a ficha e o nome dela. */
export interface PinTravelChoice {
  id: string
  name: string
}

/**
 * As caixas do cartão do pino: o grupo (`pinTravelGroupOf`) das fichas de
 * `ownIds` que estão em `tokens` (o recorte do jogador). O ajudante contratado
 * (com `contrato`) não é caixa — ele segue o jogador sozinho —, e só com
 * ajudantes na mão a caixa é uma só, a do mais perto, como no host.
 * CONGELAR FICHA: a congelada também não é caixa — o host recusa o pedido
 * que a escolhe, e conta o grupo sem ela (`validTravel`).
 * VEÍCULO: a passageira que não dirige também não — lida da marca de fio
 * `aBordo`, que o host só põe na ficha do DONO (`vaiABordoSemDirigir`,
 * `regras/veiculo.ts`); o host recusa com `a_bordo` o pedido que a escolhe.
 * A porta do veículo em que ela vai é a exceção: passa sem descer.
 */
export function pinTravelChoices(tokens: readonly Token[], ownIds: readonly string[], pin: Point & Pick<Pin, 'doVeiculo'>, grid: number): PinTravelChoice[] {
  const owned = new Set(ownIds)
  const mine = tokens.filter((t) => owned.has(t.id) && !ehOVeiculoDaPorta(pin, t.id) && !estaCongelada(t) && (vaiNoVeiculoDaPorta(pin, t.id) || !vaiABordoSemDirigir(t.aBordo)))
  return pinTravelGroupOf(mine, ehAjudanteContratado, pin, grid).map((t) => ({ id: t.id, name: t.name }))
}

/**
 * CONGELAR FICHA — a passagem fica apagada no cartão: das fichas do jogador
 * que podem ir à frente (as próprias; só com ajudantes na mão, eles), as que
 * encostam no pino estão TODAS congeladas. A mesma conta do host
 * (`validTravel`, que recusa com `congelado`). Ninguém encostado não é caso
 * de congelado: é o "Chegue mais perto". `pelosObjetos` (J9): encostar no
 * objeto que barra conta como encostar no pino que está dentro dele.
 */
export function passagemCongelada(tokens: readonly Token[], ownIds: readonly string[], pin: Pick<Pin, 'x' | 'y' | 'escadaId' | 'doVeiculo'>, grid: number, pelosObjetos?: AlcancePeloObjeto): boolean {
  const owned = new Set(ownIds)
  const mine = tokens.filter((t) => owned.has(t.id) && !ehOVeiculoDaPorta(pin, t.id))
  const encostadas = quemPodeIrAFrente(mine, ehAjudanteContratado).filter((t) => alcancaAPassagem(t, pin, grid, pelosObjetos))
  return encostadas.length > 0 && encostadas.every(estaCongelada)
}

/** VEÍCULO: por que a passageira que não dirige não passa — no cartão do pino e no aviso da recusa `a_bordo`. */
export const TEXTO_A_BORDO_VIAGEM = 'A bordo: desça para viajar'

/**
 * VEÍCULO — a passagem fica apagada no cartão com "A bordo: desça para
 * viajar": das fichas do jogador que podem ir à frente (as mesmas de
 * `passagemCongelada`), nenhuma solta pode passar porque as que sobram vão a
 * bordo sem dirigir. A mesma conta do host (`validTravel`): conta as que
 * encostam no pino; ninguém encostado, conta todas — a passageira não anda
 * até o pino a bordo, então "Chegue mais perto" não adiantaria. Congelada não
 * entra na conta (`passagemCongelada` diz por ela). `pelosObjetos` (J9): como
 * em `passagemCongelada`.
 */
export function passagemABordo(tokens: readonly Token[], ownIds: readonly string[], pin: Pick<Pin, 'x' | 'y' | 'escadaId' | 'doVeiculo'>, grid: number, pelosObjetos?: AlcancePeloObjeto): boolean {
  const owned = new Set(ownIds)
  const mine = tokens.filter((t) => owned.has(t.id) && !ehOVeiculoDaPorta(pin, t.id))
  const pool = quemPodeIrAFrente(mine, ehAjudanteContratado)
  const encostadas = pool.filter((t) => alcancaAPassagem(t, pin, grid, pelosObjetos))
  const soltas = (encostadas.length > 0 ? encostadas : pool).filter((t) => !estaCongelada(t))
  return soltas.length > 0 && soltas.every((t) => !vaiNoVeiculoDaPorta(pin, t.id) && vaiABordoSemDirigir(t.aBordo))
}
