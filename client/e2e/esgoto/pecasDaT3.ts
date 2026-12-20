/**
 * AS PEÇAS DA T3 (plano `docs/design/esgoto-grande/10-plano-do-abandonado.md`, seção 6): o canal com boca e ralo (a
 * água nasce num cano da parede e some num bueiro, regra do dono de 19/12), o tanque de paredes retas que barra a sala de
 * ponta a ponta, o puzzle de tela das rodas de símbolos (o pórtico) e a alavanca que só engata com a roda na mochila (a
 * Grande Comporta pela alavanca, ordem do dono de 19/12 22:51). Só peças que o app já tem; coordenadas em casas.
 */
import { combinacaoPadrao } from '../../src/puzzles/combinacao'
import type { SimboloDaRoda } from '../../src/puzzles/doTipos/combinacao'
import type { Puzzle } from '../../src/puzzles/tipos'
import type { Agua, AutomacaoDoAcionavel, EfeitoDaAutomacao, MapData } from '../../src/types/map'
import { objeto, px } from './geometria'
import { puzzleComFuturo } from './pecasDaT1b'

const VERDE_DO_LODO = '#3f5539'

/**
 * Um canal (rio que barra) de `de` até `ate`, em Alta: nasce no cano posto na ponta de cima e some no bueiro da ponta de
 * baixo. `deitado` = corre de oeste para leste (as peças giram com ele).
 */
export function canalComBocas(mapa: MapData, id: string, nome: string, de: readonly [number, number], ate: readonly [number, number]): MapData {
  const canal: Agua = { id, nome, tipo: 'rio', cor: VERDE_DO_LODO, largura: 2, barra: true, beira: 'pedra', nivel: 'alta', pontos: [{ x: px(de[0]), y: px(de[1]) }, { x: px(ate[0]), y: px(ate[1]) }] }
  const deitado = de[1] === ate[1]
  const [w, h] = deitado ? [1, 1.5] : [1.5, 1]
  const passo = (a: number, b: number): number => (b > a ? 0.3 : b < a ? -0.3 : 0)
  let m: MapData = { ...mapa, aguas: [...(mapa.aguas ?? []), canal] }
  m = objeto(m, `cano-${id}`, 'cano', de[0] + passo(de[0], ate[0]), de[1] + passo(de[1], ate[1]), w, h)
  return objeto(m, `ralo-${id}`, 'bueiro', ate[0] - passo(de[0], ate[0]), ate[1] - passo(de[1], ate[1]), w, h)
}

/** Um tanque de paredes retas (lago parado que barra), em Alta, no retângulo [x0, y0, x1, y1] em casas. */
export function tanqueReto(mapa: MapData, id: string, nome: string, x0: number, y0: number, x1: number, y1: number): MapData {
  const pontos = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x: px(x), y: px(y) }))
  const tanque: Agua = { id, nome, tipo: 'lago', reto: true, parada: true, cor: VERDE_DO_LODO, barra: true, nivel: 'alta', pontos }
  return { ...mapa, aguas: [...(mapa.aguas ?? []), tanque] }
}

/** Uma ponte de pedra sobre a água; `emPe` = a passagem corre de norte para sul (a ponte gira 90 graus). */
export function ponteDePedra(mapa: MapData, id: string, x: number, y: number, comprimento: number, emPe: boolean): MapData {
  return objeto(mapa, id, 'ponte', x, y, comprimento, 1.5, emPe ? { rotation: 90 } : {})
}

/** O pórtico: rodas de símbolos (a Combinação do app), sem texto e com a moldura Porta, com a resposta dada. */
export function puzzleDeSimbolos(nome: string, resposta: readonly SimboloDaRoda[]): Puzzle {
  const combinacao = combinacaoPadrao('simbolos')
  if (combinacao.forma !== 'simbolos') throw new Error('combinação de símbolos')
  return puzzleComFuturo(nome, { ...combinacao, resposta: [...resposta] })
}

/**
 * A lista de uma alavanca que só engata com um item na mochila de quem toca (a roda da Grande Comporta): a jogadora toca
 * sozinha, de perto, e puxar de novo volta tudo. Não depende do Esgoto: a roda vale nas duas partes.
 */
export function automacaoComItem(item: string, frase: string, efeitos: EfeitoDaAutomacao[]): AutomacaoDoAcionavel {
  return { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, emperrada: { ligada: true, quando: { tipo: 'semItem', item }, frase, fraseAoJogador: true }, efeitos }
}

export const efeitoComporta = (alvo: string, valor: 'abrir' | 'fechar'): EfeitoDaAutomacao => ({ tipo: 'comporta', ligado: true, alvo, valor })
