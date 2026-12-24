import { abrivelParaJogador, ehMobiliaQueAbre } from '../lib/conteudoDoObjeto'
import type { Desafio, MapData, Prop } from '../types/map'

/**
 * O PUZZLE PRESO AO COFRE OU AO BAÚ É A TRANCA DELE (23/12/2026). Enquanto não é resolvido, o que há dentro não abre: o
 * recorte vai sem `abrivel`, o host recusa o pedido e a ficha do mestre diz por quê. Resolvido, o objeto se abre como
 * sempre (com um toque, com a senha ou com o jogo do baú); "Zerar progresso" no puzzle tranca de novo. O prêmio do puzzle é
 * dele e sai quando ele se resolve. A caixa e o barril ficam de fora: eles se quebram.
 */

type ComDesafios = Pick<MapData, 'desafios'>
type ObjetoQueAbre = Pick<Prop, 'id' | 'mobilia' | 'conteudo'>

export interface PuzzlePreso {
  desafio: Desafio
  resolvido: boolean
}

function resolvido(desafio: Desafio): boolean {
  return desafio.progressoDoPuzzle?.resolvido != null
}

/** Os puzzles postos em objetos, com o id de cada objeto. */
function puzzlesNosObjetos({ desafios }: ComDesafios): { propId: string; desafio: Desafio }[] {
  return (desafios ?? []).flatMap((desafio) => (desafio.minigame.jogo === 'puzzle' && desafio.lugar.tipo === 'objeto' ? [{ propId: desafio.lugar.propId, desafio }] : []))
}

/** O puzzle preso ao objeto; com mais de um, o que ainda falta resolver. `null` = nenhum. */
export function puzzlePresoAo(map: ComDesafios, propId: string): PuzzlePreso | null {
  const presos = puzzlesNosObjetos(map).filter((preso) => preso.propId === propId)
  const preso = presos.find(({ desafio }) => !resolvido(desafio)) ?? presos.at(0)
  return preso === undefined ? null : { desafio: preso.desafio, resolvido: resolvido(preso.desafio) }
}

/** Os ids dos objetos com um puzzle por resolver em cima (uma conta só para o mapa inteiro). */
export function trancadosPeloPuzzle(map: ComDesafios): ReadonlySet<string> {
  return new Set(puzzlesNosObjetos(map).flatMap(({ propId, desafio }) => (resolvido(desafio) ? [] : [propId])))
}

/** O objeto está fechado por um puzzle que ninguém resolveu? */
export function puzzleTranca(prop: ObjetoQueAbre, trancados: ReadonlySet<string>): boolean {
  return ehMobiliaQueAbre(prop.mobilia) && prop.conteudo?.aberto === undefined && trancados.has(prop.id)
}

/** O que o recorte do jogador leva do objeto (`abrivelParaJogador`), já com a tranca do puzzle. */
export function abrivelNoMapa(prop: ObjetoQueAbre, trancados: ReadonlySet<string>): 'fechado' | 'aberto' | undefined {
  return puzzleTranca(prop, trancados) ? undefined : abrivelParaJogador(prop)
}

/**
 * O cofre ou o baú que o toque no selo deste puzzle abre agora: o selo do puzzle resolvido continua em cima do objeto, e
 * sem isto só a beirada dele abriria. `null` = o toque é do puzzle.
 */
export function objetoSobOPuzzle(map: ComDesafios & Pick<MapData, 'props'>, desafio: Desafio): Prop | null {
  const { lugar } = desafio
  if (lugar.tipo !== 'objeto' || !resolvido(desafio)) return null
  const prop = map.props.find((p) => p.id === lugar.propId)
  if (prop === undefined || !ehMobiliaQueAbre(prop.mobilia)) return null
  return abrivelNoMapa(prop, trancadosPeloPuzzle(map)) === 'fechado' ? prop : null
}
