import { isRecord } from '../lib/fio/validar'
import { BOLAS, ehNumeroDoKeno, numerosValem, type CartelaDoKeno, type PremioDaCartela } from '../regras/cassino/keno/cartela'
import { DOURADA_MAX, ehId, ehInteiro, lerConta, type ContaNaTela } from './protocoloDoCassino'

/**
 * O KENO: as mensagens da rodada, por cima da peça aberta do cassino (`protocoloDoCassino.ts`), que diz a sessão, as fichas e
 * as regras do painel. Aditivo como o resto: página antiga ignora; mestre antigo recusa (`error invalid_message`).
 *
 *  - jogador → mestre: `keno.apostar` (a cartela desta rodada; repetida, troca a de antes), `keno.tirar` e `keno.vi` (a tela
 *    dela já mostrou o sorteio inteiro);
 *  - mestre → jogador: `keno.mesa` (a rodada aberta: quantos estão, quantos confirmaram, quanto falta e a cartela DELA) e
 *    `keno.sorteio` (as 20 bolas e o que ela ganhou).
 *
 * `rodada` é um nome sorteado: a cartela que chega para uma rodada que já fechou não vale, e volta o estado de agora. Recusa e
 * saída da rodada usam o `cassino.recusado`.
 *
 * O QUE NUNCA VAI: bola nenhuma antes de a rodada fechar; o nível, a chance e a vantagem da casa; e, dos outros, a cartela, os
 * números, a aposta, o prêmio e o nome. Só as contagens.
 */

export type MinhaCartela = CartelaDoKeno

/** O que ela tinha nesta rodada, com o resultado. */
export interface MinhaNoSorteio extends MinhaCartela, Pick<PremioDaCartela, 'acertos' | 'premio'> {
  /** A última bola era dela e multiplicou o prêmio. */
  douradaDela?: true
  /** Acertou tudo com 7 números ou mais. */
  grande?: true
  /** O prêmio do Acervo entrou na mochila com esta rodada. */
  levouOPremio?: true
}

export interface KenoMesaMessage {
  type: 'keno.mesa'
  sessao: string
  rodada: string
  naMesa: number
  prontos: number
  /** Quanto falta para a rodada fechar. Ausente = ninguém confirmou ainda, ou quem confirmou caiu e o relógio espera. */
  faltaMs?: number
  minha?: MinhaCartela
}

export interface KenoSorteioMessage {
  type: 'keno.sorteio'
  sessao: string
  rodada: string
  /** Na ordem em que caem; a última é a dourada. */
  bolas: number[]
  /** Quantas vezes o prêmio a última bola paga. */
  dourada: number
  /** Há quanto tempo o sorteio começou: quem volta de uma queda entra no meio, ou já no fim. */
  passaramMs: number
  /** Ausente = ela só assiste. */
  minha?: MinhaNoSorteio
  /** As fichas dela depois da rodada. Ausente = ela não jogou, ou a peça já veio com as de agora. */
  conta?: ContaNaTela
}

export type KenoHostMessage = KenoMesaMessage | KenoSorteioMessage

export interface KenoApostarMessage extends MinhaCartela {
  type: 'keno.apostar'
  sessao: string
  rodada: string
  /** Para o mestre que reabriu a mesa: sem elas ele não saberia que peça reabrir. */
  pinId: string
  tokenId: string
}

export interface KenoTirarMessage {
  type: 'keno.tirar'
  sessao: string
  rodada: string
}

export interface KenoViMessage {
  type: 'keno.vi'
  sessao: string
  rodada: string
}

export type KenoPlayerMessage = KenoApostarMessage | KenoTirarMessage | KenoViMessage

// ─── Leitura ────────────────────────────────────────────────────────────────

const PESSOAS_MAX = 1_000
/** A espera e o sorteio ficam longe disto; quem volta muito depois só precisa saber que já acabou. */
const TEMPO_MAX_MS = 3_600_000

const lerNumeros = (valor: unknown): number[] | null => (Array.isArray(valor) && valor.every(ehNumeroDoKeno) && numerosValem(valor) ? [...valor] : null)

function lerCartela(valor: unknown): MinhaCartela | null {
  if (!isRecord(valor)) return null
  const numeros = lerNumeros(valor.numeros)
  return numeros === null || !ehInteiro(valor.valor, 1) ? null : { numeros, valor: valor.valor }
}

function lerMinhaNoSorteio(valor: unknown): MinhaNoSorteio | null {
  const cartela = lerCartela(valor)
  if (cartela === null || !isRecord(valor) || !ehInteiro(valor.acertos, 0, cartela.numeros.length) || !ehInteiro(valor.premio)) return null
  return {
    ...cartela, acertos: valor.acertos, premio: valor.premio,
    ...(valor.douradaDela === true ? { douradaDela: true as const } : {}),
    ...(valor.grande === true ? { grande: true as const } : {}),
    ...(valor.levouOPremio === true ? { levouOPremio: true as const } : {}),
  }
}

/** A mensagem do jogador. `null` = torta. */
export function parseKenoPlayerMessage(valor: unknown): KenoPlayerMessage | null {
  if (!isRecord(valor)) return null
  const { type, sessao, rodada, pinId, tokenId } = valor
  if (!ehId(sessao) || !ehId(rodada)) return null
  if (type === 'keno.tirar' || type === 'keno.vi') return { type, sessao, rodada }
  const cartela = lerCartela(valor)
  return type !== 'keno.apostar' || cartela === null || !ehId(pinId) || !ehId(tokenId) ? null : { type, sessao, rodada, pinId, tokenId, ...cartela }
}

/** A mensagem do mestre. `null` = torta. */
export function parseKenoHostMessage(valor: unknown): KenoHostMessage | null {
  if (!isRecord(valor)) return null
  const { type, sessao, rodada } = valor
  if (!ehId(sessao) || !ehId(rodada)) return null
  if (type === 'keno.mesa') {
    const { naMesa, prontos, faltaMs } = valor
    const minha = valor.minha === undefined ? null : lerCartela(valor.minha)
    if (!ehInteiro(naMesa, 0, PESSOAS_MAX) || !ehInteiro(prontos, 0, PESSOAS_MAX)) return null
    return { type, sessao, rodada, naMesa, prontos, ...(ehInteiro(faltaMs, 0, TEMPO_MAX_MS) ? { faltaMs } : {}), ...(minha === null ? {} : { minha }) }
  }
  if (type !== 'keno.sorteio') return null
  const { bolas, dourada, passaramMs } = valor
  if (!Array.isArray(bolas) || bolas.length !== BOLAS || !bolas.every(ehNumeroDoKeno) || new Set(bolas).size !== BOLAS) return null
  if (!ehInteiro(dourada, 1, DOURADA_MAX) || !ehInteiro(passaramMs, 0, TEMPO_MAX_MS)) return null
  const minha = valor.minha === undefined ? null : lerMinhaNoSorteio(valor.minha)
  const conta = lerConta(valor.conta)
  return { type, sessao, rodada, bolas: [...bolas], dourada, passaramMs, ...(minha === null ? {} : { minha }), ...(conta === null ? {} : { conta }) }
}

/** O tempo que cabe na mensagem. */
export const tempoNoFio = (ms: number): number => Math.min(Math.max(0, Math.round(ms)), TEMPO_MAX_MS)
