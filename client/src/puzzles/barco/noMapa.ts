import type { Light, MapData, Token } from '../../types/map'
import type { MelhoriaDoVeiculo } from '../../types/mapa/fichas'
import { comMelhorias, VEHICLE_SEATS_MAX, VEHICLE_SEATS_MIN, vehicleOf } from '../../lib/vehicle'
import { barcoDoPuzzle, barcoNoProgresso, EFEITO_DA_MELHORIA, obraNoProgresso, soNoDesenho } from './barco'
import { MELHORIAS_DO_BARCO, type MelhoriaDoBarco, type MelhoriaDoPuzzle } from '../tipos'

/**
 * A MELHORIA VALENDO NO BARCO DO MAPA (25/12/2026). O barco é uma ficha que leva gente (`Token.veiculo`), ligada ao puzzle
 * em `Desafio.barcoLigado`. Vela e remos somam casas ao passo de quem dirige; porão e cabine, lugares; a lanterna é uma
 * luz presa à ficha. A ficha guarda o que cada melhoria somou (`TokenVehicle.melhorias`), e a luz, de que puzzle ela veio
 * (`Light.daMelhoria`): a cópia do barco leva os dois, tirar devolve a conta de antes, e a mesma melhoria nunca soma duas
 * vezes. Puro; quem grava é uma mudança comum do mapa, que o Ctrl+Z desfaz.
 */

const RAIO_MINIMO_DA_LUZ = 1
const COR_DA_LANTERNA = '#ffd59a'

const ehALanterna = (tokenId: string, desafioId: string) => (luz: Light): boolean => luz.attachedTokenId === tokenId && luz.daMelhoria === desafioId

/** As fichas deste mapa que levam gente: são elas que podem ser o barco. */
export function barcosDoMapa(map: MapData): Token[] {
  return map.tokens.filter((token) => vehicleOf(token) !== null)
}

function doPuzzle(map: MapData, desafioId: string) {
  const desafio = map.desafios?.find((outro) => outro.id === desafioId)
  if (desafio === undefined || desafio.minigame.jogo !== 'puzzle') return null
  const barco = barcoDoPuzzle(desafio.minigame.puzzle)
  if (barco === null || barco.modo !== 'melhorar') return null
  const token = map.tokens.find((outro) => outro.id === desafio.barcoLigado)
  return { desafio, barco, token: token !== undefined && vehicleOf(token) !== null ? token : null }
}

const daMelhoria = (desafioId: string, id: MelhoriaDoBarco) => (outra: MelhoriaDoVeiculo) => outra.de === desafioId && outra.id === id

/** Esta melhoria está somada no barco ligado agora? */
export function valendoNoBarco(map: MapData, desafioId: string, id: MelhoriaDoBarco): boolean {
  const token = doPuzzle(map, desafioId)?.token ?? null
  if (token === null) return false
  if (EFEITO_DA_MELHORIA[id] === 'luz') return map.lights.some(ehALanterna(token.id, desafioId))
  return (vehicleOf(token)?.melhorias ?? []).some(daMelhoria(desafioId, id))
}

function comLuz(map: MapData, desafioId: string, token: Token, melhoria: MelhoriaDoPuzzle): MapData {
  const luz: Light = {
    id: crypto.randomUUID(),
    x: token.x,
    y: token.y,
    radius: Math.max(RAIO_MINIMO_DA_LUZ, melhoria.valor) * map.grid,
    color: COR_DA_LANTERNA,
    intensity: 0.8,
    attachedTokenId: token.id,
    daMelhoria: desafioId,
    ...(token.piso === undefined ? {} : { piso: token.piso }),
  }
  return { ...map, lights: [...map.lights, luz] }
}

/** Soma a melhoria no barco ligado. Sem barco, com o efeito desligado ou já somada: o MESMO mapa. */
export function porNoBarco(map: MapData, desafioId: string, id: MelhoriaDoBarco): MapData {
  const alvo = doPuzzle(map, desafioId)
  const melhoria = alvo?.barco.melhorias.find((outra) => outra.id === id)
  if (alvo === null || alvo.token === null || melhoria === undefined || !melhoria.efeito || melhoria.valor === 0 || valendoNoBarco(map, desafioId, id)) return map
  const efeito = EFEITO_DA_MELHORIA[id]
  if (efeito === 'luz') return comLuz(map, desafioId, alvo.token, melhoria)
  const veiculo = vehicleOf(alvo.token)
  if (veiculo === null) return map
  const antes = veiculo.melhorias ?? []
  if (efeito === 'casas') return comMelhorias(map, alvo.token.id, veiculo.lugares, [...antes, { id, de: desafioId, casas: melhoria.valor }])
  if (efeito !== 'lugares') return map
  const coube = quantoCabe(melhoria.valor, veiculo.lugares)
  return comMelhorias(map, alvo.token.id, veiculo.lugares + coube, [...antes, { id, de: desafioId, lugares: coube }])
}

/** Uma melhoria que a ficha tem agora: qual, de que puzzle (que pode nem existir mais) e quanto ela somou de verdade. */
export interface MelhoriaNaFicha {
  id: MelhoriaDoBarco
  de: string
  valor: number
}

/** Tudo o que os puzzles do barco puseram nesta ficha. Não depende do puzzle: apagado ou trocado, ela continua dizendo o que tem. */
export function melhoriasDaFicha(map: MapData, tokenId: string): MelhoriaNaFicha[] {
  const token = map.tokens.find((outro) => outro.id === tokenId)
  const somadas = (token === undefined ? [] : (vehicleOf(token)?.melhorias ?? [])).flatMap(({ id, de, casas, lugares }) => {
    const qual = MELHORIAS_DO_BARCO.find((nome) => nome === id)
    return qual === undefined ? [] : [{ id: qual, de, valor: casas ?? lugares ?? 0 }]
  })
  const lanternas = map.lights.flatMap(({ attachedTokenId, daMelhoria, radius }) => (attachedTokenId !== tokenId || daMelhoria === undefined ? [] : [{ id: 'lanterna' as const, de: daMelhoria, valor: Math.round(radius / map.grid) }])) // as const: só fixa o id no tipo da melhoria
  return [...somadas, ...lanternas]
}

/** As que este puzzle pôs no barco ligado a ele, qualquer que seja o jogo dele agora. */
export function melhoriasDoPuzzleNoBarco(map: MapData, desafioId: string): MelhoriaNaFicha[] {
  const barco = map.desafios?.find((desafio) => desafio.id === desafioId)?.barcoLigado
  return barco === undefined ? [] : melhoriasDaFicha(map, barco).filter(({ de }) => de === desafioId)
}

/** Tira do barco o que a melhoria somou. Não estava: o MESMO mapa. */
export function tirarDoBarco(map: MapData, desafioId: string, id: MelhoriaDoBarco): MapData {
  const barco = map.desafios?.find((desafio) => desafio.id === desafioId)?.barcoLigado
  return barco === undefined ? map : tirarDaFicha(map, barco, { id, de: desafioId })
}

/** Tira tudo o que este puzzle pôs no barco: apagar ou trocar o puzzle, quando o mestre escolhe "Tirar do barco". */
export function semAsMelhorias(map: MapData, desafioId: string): MapData {
  return melhoriasDoPuzzleNoBarco(map, desafioId).reduce((atual, { id }) => tirarDoBarco(atual, desafioId, id), map)
}

/** Tira uma melhoria pela ficha do barco, exista o puzzle dela ou não. Não estava: o MESMO mapa. */
export function tirarDaFicha(map: MapData, tokenId: string, { id, de: desafioId }: Pick<MelhoriaNaFicha, 'id' | 'de'>): MapData {
  const token = map.tokens.find((outro) => outro.id === tokenId)
  if (token === undefined || !melhoriasDaFicha(map, tokenId).some((outra) => outra.id === id && outra.de === desafioId)) return map
  if (EFEITO_DA_MELHORIA[id] === 'luz') return { ...map, lights: map.lights.filter((luz) => !ehALanterna(token.id, desafioId)(luz)) }
  const veiculo = vehicleOf(token)
  if (veiculo === null) return map
  const somada = (veiculo.melhorias ?? []).find(daMelhoria(desafioId, id))
  return comMelhorias(map, token.id, veiculo.lugares - (somada?.lugares ?? 0), (veiculo.melhorias ?? []).filter((outra) => outra !== somada))
}

/** O que esta melhoria soma num barco com `semEla` lugares: o teto é o do veículo, e guarda-se o que coube, para tirar a conta certa. */
const quantoCabe = (valor: number, semEla: number): number => Math.min(valor, VEHICLE_SEATS_MAX - semEla)

/** A melhoria que já está no barco passa a valer o número novo, de uma vez: quem está a bordo só desce se o barco ficar menor. */
function comOValorNovo(map: MapData, tokenId: string, desafioId: string, { id, valor }: MelhoriaDoPuzzle): MapData {
  if (EFEITO_DA_MELHORIA[id] === 'luz') {
    const radius = Math.max(RAIO_MINIMO_DA_LUZ, valor) * map.grid
    const daqui = ehALanterna(tokenId, desafioId)
    return map.lights.some((luz) => daqui(luz) && luz.radius !== radius) ? { ...map, lights: map.lights.map((luz) => (daqui(luz) ? { ...luz, radius } : luz)) } : map
  }
  const token = map.tokens.find((outro) => outro.id === tokenId)
  const veiculo = token === undefined ? null : vehicleOf(token)
  const somada = veiculo?.melhorias?.find(daMelhoria(desafioId, id))
  if (veiculo === null || somada === undefined) return map
  const semEla = Math.max(VEHICLE_SEATS_MIN, veiculo.lugares - (somada.lugares ?? 0))
  const nova = EFEITO_DA_MELHORIA[id] === 'casas' ? { casas: valor } : { lugares: quantoCabe(valor, semEla) }
  if (nova.casas === somada.casas && nova.lugares === somada.lugares) return map
  return comMelhorias(map, tokenId, semEla + (nova.lugares ?? 0), (veiculo.melhorias ?? []).map((outra) => (outra === somada ? { id, de: desafioId, ...nova } : outra)))
}

/**
 * O BARCO DIZ O MESMO QUE O PAINEL: salvo o puzzle, a melhoria que já está no barco passa a valer o número de agora, e a que
 * o mestre desligou ou tirou da lista sai dele. O puzzle que deixou de ser o Melhorar não mexe em nada aqui: a tela pergunta.
 */
export function comBarcoEmDia(map: MapData, desafioId: string): MapData {
  const alvo = doPuzzle(map, desafioId)
  if (alvo === null || alvo.token === null) return map
  const { id: tokenId } = alvo.token
  return melhoriasDoPuzzleNoBarco(map, desafioId).reduce((atual, { id }) => {
    const agora = alvo.barco.melhorias.find((outra) => outra.id === id)
    return agora === undefined || soNoDesenho(agora) ? tirarDoBarco(atual, desafioId, id) : comOValorNovo(atual, tokenId, desafioId, agora)
  }, map)
}

const prontas = (map: MapData, desafioId: string): MelhoriaDoBarco[] => {
  const alvo = doPuzzle(map, desafioId)
  const estado = barcoNoProgresso(alvo?.desafio.progressoDoPuzzle ?? {})
  return (alvo?.barco.melhorias ?? []).filter(({ id }) => obraNoProgresso(estado, id).pronta !== null).map(({ id }) => id)
}

/** Troca o barco do mapa ligado ao puzzle: o de antes devolve o que ganhou, e o novo recebe as que já estão prontas. */
export function ligarOBarco(map: MapData, desafioId: string, tokenId: string | null): MapData {
  const semAntes = MELHORIAS_DO_BARCO.reduce((atual, id) => tirarDoBarco(atual, desafioId, id), map)
  const ligado: MapData = {
    ...semAntes,
    desafios: (semAntes.desafios ?? []).map((desafio) => {
      if (desafio.id !== desafioId) return desafio
      const { barcoLigado: _antes, ...resto } = desafio
      return tokenId === null ? resto : { ...resto, barcoLigado: tokenId }
    }),
  }
  return prontas(ligado, desafioId).reduce((atual, id) => porNoBarco(atual, desafioId, id), ligado)
}

export const melhoriaPronta = (map: MapData, desafioId: string, id: MelhoriaDoBarco): boolean => prontas(map, desafioId).includes(id)
