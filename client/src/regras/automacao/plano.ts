/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS: o PLANO de um toque. Recebe o acionável, quem tocou, os estados da aventura e a
 * mochila, e devolve os passos na ordem em que rodam (a ida, de cima para baixo; a volta, de baixo para cima com o
 * contrário de cada efeito) ou a recusa. Não aplica nada: quem aplica é o `AplicadorDeEfeitos` (`aplicador.ts`).
 *
 * A recusa vira a resposta de sempre do `pin.lever.answer` (fatia e): `soOMestre` = `unavailable`, `longe` = `far`,
 * `emperrada` = `stuck` (com a frase só se o mestre a ligou), e `trava`, `gasta` e `semEfeitos` = `pulled` sem fazer
 * nada (o jogador não descobre se o objeto faz algo).
 */
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao } from '../../types/map'
import { emperraAgora, estadoVale, type EstadoAgora } from './condicao'

/** Um toque no acionável. */
export interface ToqueNoAcionavel {
  /** O jogador (pelo mapa dele) ou o mestre ("Acionar agora", que força: ignora quem aciona, perto, trava e emperrada). */
  origem: 'jogador' | 'mestre'
  /** Os estados da aventura agora. */
  estados: readonly EstadoAgora[]
  /** Os nomes dos itens que quem tocou carrega. */
  mochila: readonly string[]
  /** Uma ficha de quem tocou encosta no acionável (a regra de alcance de hoje, `fichaAlcancaObjeto`). */
  perto: boolean
  /** Agora (ms). */
  agoraMs: number
  /** O último toque que VALEU neste acionável (ms; ausente = nunca). Guardado pela sessão, nunca no arquivo. */
  ultimoToqueMs?: number
}

/** Como a volta desfaz um efeito: devolve o `antes` guardado, ou faz o contrário do valor (o relógio que somou tira). */
export type ComoVolta = 'antes' | 'contrario'

/** Um passo do plano. `indice` é a posição do efeito na lista (onde a regra grava o `antes` e o `usado`). */
export type PassoDoPlano =
  | { sentido: 'ida'; indice: number; efeito: EfeitoDaAutomacao; atrasoS: number }
  | { sentido: 'volta'; indice: number; efeito: EfeitoDaAutomacao; atrasoS: number; como: ComoVolta; antes: string }

export interface PlanoDoToque {
  sentido: 'ida' | 'volta'
  /** O jogador tocou num acionável "eu aprovo": o mestre deixa (Pedidos) antes de rodar. */
  aprovar: boolean
  /** Na ordem em que rodam; `atrasoS` 0 = na hora. */
  passos: PassoDoPlano[]
}

export type RecusaDoToque =
  | { recusa: 'soOMestre' }
  | { recusa: 'longe' }
  | { recusa: 'trava' }
  | { recusa: 'emperrada'; frase?: string }
  | { recusa: 'gasta' }
  | { recusa: 'semEfeitos' }

/** Como o efeito volta; `null` = não tem volta (o aviso já foi dito; a esteira já andou). */
export function comoVolta(efeito: EfeitoDaAutomacao): ComoVolta | null {
  switch (efeito.tipo) {
    case 'avisar':
    case 'esteira':
    // Os do pino: o que foi mostrado, dado ou dito não volta. O revelar mexe no mapa, e volta.
    case 'mostrar':
    case 'som':
    case 'darItem':
    case 'guardar':
    case 'aparecer':
    case 'batalha':
    case 'avisarMestre':
    case 'levar':
      return null
    case 'relogio':
      return efeito.valor === 'somar' ? 'contrario' : 'antes'
    default:
      return 'antes'
  }
}

/** Ausente = na hora (o caso comum, não um remendo). */
const atrasoDe = (efeito: EfeitoDaAutomacao): number => efeito.atrasoS ?? 0

/** A ida: os ligados, de cima para baixo, menos o "uma vez só" gasto e o "só se" que não vale agora. */
export function passosDaIda(acionavel: AutomacaoDoAcionavel, estados: readonly EstadoAgora[]): PassoDoPlano[] {
  const passos: PassoDoPlano[] = []
  acionavel.efeitos.forEach((efeito, indice) => {
    if (!efeito.ligado || (efeito.umaVezSo === true && efeito.usado === true)) return
    if (efeito.soSe !== undefined && !estadoVale(efeito.soSe, estados)) return
    passos.push({ sentido: 'ida', indice, efeito, atrasoS: atrasoDe(efeito) })
  })
  return passos
}

/**
 * A volta: os que rodaram na última ida (têm `antes`) e têm volta, de baixo para cima. O "uma vez só" não volta.
 * O atraso é espelhado (o último a rodar na ida é o primeiro na volta): PALPITE do Claude.
 */
export function passosDaVolta(acionavel: AutomacaoDoAcionavel): PassoDoPlano[] {
  const voltam = acionavel.efeitos.flatMap((efeito, indice) => {
    const como = comoVolta(efeito)
    if (como === null || efeito.antes === undefined || efeito.umaVezSo === true) return []
    return [{ indice, efeito, como, antes: efeito.antes }]
  })
  const maior = Math.max(0, ...voltam.map((v) => atrasoDe(v.efeito)))
  return voltam.reverse().map((v): PassoDoPlano => ({ sentido: 'volta', ...v, atrasoS: maior - atrasoDe(v.efeito) }))
}

function dentroDaTrava(travaS: number, toque: ToqueNoAcionavel): boolean {
  return toque.ultimoToqueMs !== undefined && toque.agoraMs - toque.ultimoToqueMs < travaS * 1000
}

function recusaEmperrada(acionavel: AutomacaoDoAcionavel): RecusaDoToque {
  const { emperrada } = acionavel
  return emperrada !== undefined && emperrada.fraseAoJogador && emperrada.frase !== '' ? { recusa: 'emperrada', frase: emperrada.frase } : { recusa: 'emperrada' }
}

/**
 * O PLANO DO TOQUE. O jogador passa por quem aciona, só de perto, a trava e a emperrada, nessa ordem; o mestre força.
 * Depois o "puxar de novo": com a lista puxada, `volta` faz a volta (sem nada a desfazer, a ida de novo), `repete`
 * faz a ida de novo e `nada` recusa (gasta).
 */
export function planoDoToque(acionavel: AutomacaoDoAcionavel, toque: ToqueNoAcionavel): PlanoDoToque | RecusaDoToque {
  const doJogador = toque.origem === 'jogador'
  if (doJogador) {
    if (acionavel.quem === 'mestre') return { recusa: 'soOMestre' }
    if (acionavel.soDePerto && !toque.perto) return { recusa: 'longe' }
    if (dentroDaTrava(acionavel.travaS, toque)) return { recusa: 'trava' }
    if (emperraAgora(acionavel.emperrada, toque.estados, toque.mochila)) return recusaEmperrada(acionavel)
  }
  const puxada = acionavel.puxada === true
  if (puxada && acionavel.deNovo === 'nada') return { recusa: 'gasta' }
  const aprovar = doJogador && acionavel.quem === 'aprova'
  if (puxada && acionavel.deNovo === 'volta') {
    const volta = passosDaVolta(acionavel)
    if (volta.length > 0) return { sentido: 'volta', aprovar, passos: volta }
  }
  const ida = passosDaIda(acionavel, toque.estados)
  return ida.length === 0 ? { recusa: 'semEfeitos' } : { sentido: 'ida', aprovar, passos: ida }
}
