import { isRecord } from '../lib/fio/validar'
import { FALA_MAX_LENGTH, NPC_MAX_LENGTH } from '../minigames/cassino/tipos'
import { lerPartesDaFesta, type PartesDaFesta } from '../regras/cassino/festa'
import { NOME_DO_SIMBOLO, PECAS_DO_CASSINO, type Aposta, type GanhoNaLinha, type Giro, type PecaDoCassino, type Rodada, type SimboloDoCassino, type TamanhoDaFesta } from '../regras/cassino/maquinas'
import type { ModoDasFichas } from '../types/mapa/cassino'

/**
 * O CASSINO: as mensagens entre o mestre e os jogadores (`docs/planos/cassino-2026-12-26.md`). Aditivo como o resto do
 * protocolo: jogador antigo cai no `default` e ignora; mestre antigo responde `error invalid_message`.
 *
 *  - mestre → jogador: `cassino.maquina` (a máquina ou o balcão abriu), `cassino.giro` (a puxada já decidida e paga),
 *    `cassino.conta` (as fichas dela, o prêmio que cresce e as regras de agora), `cassino.recusado` e `cassino.festa` (alguém
 *    ganhou numa máquina que ela vê: o objeto e o tamanho, sem nome nem valor);
 *  - jogador → mestre: `cassino.pedir`, `cassino.girar`, `cassino.comprar`, `cassino.vender`, `cassino.pilha`, `cassino.sair`, e
 *    `cassino.voltar` (ela está na peça: aceitou o convite, ou a conexão é nova, e a mesa pode ser outra, reaberta).
 *
 * O painel de keno e o globo de bingo abrem, fecham e voltam por aqui como as outras peças; a rodada de cada um tem as próprias
 * mensagens (`protocoloDoKeno.ts`, `protocoloDoBingo.ts`).
 *
 * O QUE NUNCA VAI: o nível, a chance, a vantagem da casa, a fita dos rolos e as fichas de outra pessoa. Do giro vão só os
 * símbolos que ela vê no vidro. Quem sorteia, cobra e paga é o mestre, antes de o primeiro rolo parar.
 *
 * Este módulo não importa `protocol.ts`, que importa daqui.
 */

export const CASSINO_ID_MAX = 64
const VEZ_MAX = 1_000_000
const RODADAS_MAX = 12
const GANHOS_MAX = 12
const ROLOS_MAX = 5
const ALTURA = 3
const NOME_DO_PREMIO_MAX = 120
export const DOURADA_MAX = 10

/**
 * Por que o mestre não deixou: `longe` = nenhuma ficha dela encostada; `batalha` = a cena está em combate; `fichas` = não tem
 * para esta aposta; `moedas` = a bolsa não dá, ou não cabe; `aposta` = a máquina não aceita mais este valor; `pausa` = a cena
 * está em pausa; `sumiu` = a peça saiu do mapa, ou da tela dela; `rodada` = o personagem dela tem cartela numa rodada de bingo que
 * ainda corre; `indisponivel` = o resto. A página antiga não conhece o motivo novo e ignora o recado.
 */
const MOTIVOS = ['longe', 'batalha', 'fichas', 'moedas', 'aposta', 'pausa', 'sumiu', 'rodada', 'indisponivel'] as const
export type CassinoMotivoDaRecusa = (typeof MOTIVOS)[number]

/** As fichas dela e o que vale na mesa agora. */
export interface ContaNaTela {
  saldo: number
  modo: ModoDasFichas
  /** Fichas por moeda. */
  cotacao: number
  /** Moedas na bolsa da ficha dela. */
  bolsa: number
  /** Quantas fichas a pilha nova dá. `0` = não pode pegar agora. */
  pilha: number
  /** O prêmio que cresce, em fichas inteiras. */
  pote: number
}

export interface PremioDoAcervo {
  nome: string
}

export interface CassinoMaquinaMessage {
  type: 'cassino.maquina'
  sessao: string
  pinId: string
  tokenId: string
  peca: PecaDoCassino
  npc: string
  fala: string
  apostaMinima: number
  conta: ContaNaTela
  /** O último gesto dela que o mestre já aplicou nesta peça: a página que volta continua a contagem daqui. */
  vez: number
  /** Dá para mexer nas fichas daqui: é o balcão, ou a cena não tem balcão. */
  balcaoAqui: boolean
  /** O item que sai junto com o prêmio grande. */
  premio?: PremioDoAcervo
  /** Som e festa, de 0 a 100. */
  som: number
  festa: number
  /** As partes da festa que o mestre mexeu. Ausente = todas no cheio. */
  partes?: PartesDaFesta
  /** Só do painel de keno: quantas vezes o prêmio a última bola paga (1 = é uma bola comum). O nível nunca vai. */
  dourada?: number
  /** Só do globo de bingo: não vale ficha nem item. */
  deGraca?: true
  /** O mestre chamou: ela escolhe entrar ou não. */
  convite?: true
  /** O mestre mexeu na peça com ela aberta: as regras de agora, sem tocar no que está no ar. */
  mudou?: true
  /** Repetida porque a conexão é nova; `ultimo` é a puxada que ela pode não ter visto, já paga. */
  volta?: true
  ultimo?: GiroNaTela
  /** O mestre reabriu a mesa com ela na peça: a sessão que a página tinha, e que esta continua. */
  de?: string
}

export interface GiroNaTela {
  vez: number
  aposta: Aposta
  giro: Giro
  /** O prêmio do Acervo entrou na mochila com esta puxada. */
  levouOPremio?: true
}

export interface CassinoGiroMessage extends GiroNaTela {
  type: 'cassino.giro'
  sessao: string
  conta: ContaNaTela
}

export interface CassinoContaMessage {
  type: 'cassino.conta'
  sessao: string
  conta: ContaNaTela
  /** O gesto dela que esta conta responde. Ausente = mudou sem ela pedir. */
  vez?: number
  /** Outra levou o que a mesa juntou: o prêmio novo só aparece na placa dela depois disto. */
  poteEmMs?: number
}

export interface CassinoRecusadoMessage {
  type: 'cassino.recusado'
  pinId: string
  motivo: CassinoMotivoDaRecusa
  /** O pedido é de antes de o mestre reabrir a mesa. */
  reaberta?: true
  /** Com `reaberta`, e a peça já não pode voltar: as fichas dela no mapa do mestre. */
  conta?: ContaNaTela
}

export interface CassinoFestaMessage {
  type: 'cassino.festa'
  propId: string
  tamanho: TamanhoDaFesta
  /** Em quanto tempo o último rolo de quem joga para: a festa do mapa não conta o resultado antes. */
  emMs: number
  /** A força da festa desta máquina, de 0 a 100. */
  forca: number
  /** O volume do som dela no mapa, de 0 a 100. Ausente = muda. */
  som?: number
}

export type CassinoHostMessage = CassinoMaquinaMessage | CassinoGiroMessage | CassinoContaMessage | CassinoRecusadoMessage | CassinoFestaMessage

export interface CassinoPedirMessage {
  type: 'cassino.pedir'
  pinId: string
}

export interface CassinoSairMessage {
  type: 'cassino.sair'
  sessao: string
}

/**
 * O número deste gesto na sessão aberta (1, 2, 3…): a mensagem repetida leva o mesmo, e não cobra nem paga de novo. A peça e a
 * ficha vão junto para o mestre que reabriu a mesa: ele não tem mais a sessão, e sem elas não saberia o que responder.
 */
interface ComVez {
  sessao: string
  vez: number
  pinId: string
  tokenId: string
}

export interface CassinoGirarMessage extends ComVez, Aposta {
  type: 'cassino.girar'
}

export interface CassinoBalcaoMessage extends ComVez {
  type: 'cassino.comprar' | 'cassino.vender'
  moedas: number
}

export interface CassinoPilhaMessage extends ComVez {
  type: 'cassino.pilha'
}

/** "Estou nesta peça": ao aceitar o convite e a cada conexão nova. `vez` = o último gesto que saiu daqui. */
export interface CassinoVoltarMessage extends ComVez {
  type: 'cassino.voltar'
}

export type CassinoGestoMessage = CassinoGirarMessage | CassinoBalcaoMessage | CassinoPilhaMessage
export type CassinoPlayerMessage = CassinoPedirMessage | CassinoSairMessage | CassinoVoltarMessage | CassinoGestoMessage

// ─── Leitura ────────────────────────────────────────────────────────────────

export const ehId = (valor: unknown): valor is string => typeof valor === 'string' && valor !== '' && valor.length <= CASSINO_ID_MAX
const ehTexto = (valor: unknown, teto: number): valor is string => typeof valor === 'string' && valor.length <= teto
export const ehInteiro = (valor: unknown, de = 0, ate = Number.MAX_SAFE_INTEGER): valor is number => typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= de && valor <= ate
const ehSimbolo = (valor: unknown): valor is SimboloDoCassino => typeof valor === 'string' && Object.hasOwn(NOME_DO_SIMBOLO, valor)

/** A mensagem do jogador. `null` = torta. */
export function parseCassinoPlayerMessage(valor: unknown): CassinoPlayerMessage | null {
  if (!isRecord(valor)) return null
  const { type, sessao, vez, pinId, tokenId } = valor
  if (type === 'cassino.pedir') return ehId(pinId) ? { type, pinId } : null
  if (!ehId(sessao)) return null
  if (type === 'cassino.sair') return { type, sessao }
  if (!ehInteiro(vez, type === 'cassino.voltar' ? 0 : 1, VEZ_MAX) || !ehId(pinId) || !ehId(tokenId)) return null
  const gesto = { sessao, vez, pinId, tokenId }
  if (type === 'cassino.voltar' || type === 'cassino.pilha') return { type, ...gesto }
  if (type === 'cassino.girar') return ehInteiro(valor.valor, 1) && ehInteiro(valor.linhas, 1, GANHOS_MAX) ? { type, ...gesto, valor: valor.valor, linhas: valor.linhas } : null
  if (type === 'cassino.comprar' || type === 'cassino.vender') return ehInteiro(valor.moedas, 1) ? { type, ...gesto, moedas: valor.moedas } : null
  return null
}

export function lerConta(valor: unknown): ContaNaTela | null {
  if (!isRecord(valor)) return null
  const { saldo, modo, cotacao, bolsa, pilha, pote } = valor
  if (!ehInteiro(saldo) || (modo !== 'mentira' && modo !== 'moedas') || !ehInteiro(cotacao, 1) || !ehInteiro(bolsa) || !ehInteiro(pilha) || !ehInteiro(pote)) return null
  return { saldo, modo, cotacao, bolsa, pilha, pote }
}

function lerGanho(valor: unknown): GanhoNaLinha | null {
  if (!isRecord(valor) || !ehInteiro(valor.linha, 0, GANHOS_MAX) || !ehSimbolo(valor.simbolo) || !ehInteiro(valor.quantos, 1, ROLOS_MAX) || !ehInteiro(valor.valor)) return null
  return { linha: valor.linha, simbolo: valor.simbolo, quantos: valor.quantos, valor: valor.valor, ...(valor.grande === true ? { grande: true as const } : {}) }
}

/** A lista inteira, ou `null` se algum item é torto ou se passa do teto. */
function lerTodos<T>(valor: unknown, teto: number, ler: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(valor) || valor.length > teto) return null
  const lidos = valor.map(ler)
  return lidos.some((lido) => lido === null) ? null : lidos.filter((lido): lido is T & {} => lido !== null)
}

function lerRodada(valor: unknown): Rodada | null {
  if (!isRecord(valor) || !ehInteiro(valor.premio)) return null
  const janela = lerTodos(valor.janela, ROLOS_MAX, (rolo) => (Array.isArray(rolo) && rolo.length === ALTURA && rolo.every(ehSimbolo) ? [...rolo] : null))
  const ganhos = lerTodos(valor.ganhos, GANHOS_MAX, lerGanho)
  return janela === null || ganhos === null ? null : { janela, ganhos, premio: valor.premio, ...(valor.gratis === true ? { gratis: true as const } : {}) }
}

function lerGiroNaTela(valor: unknown): GiroNaTela | null {
  if (!isRecord(valor) || !isRecord(valor.aposta) || !isRecord(valor.giro)) return null
  const { vez, aposta, giro } = valor
  const rodadas = lerTodos(giro.rodadas, RODADAS_MAX, lerRodada)
  if (!ehInteiro(vez, 1, VEZ_MAX) || !ehInteiro(aposta.valor, 1) || !ehInteiro(aposta.linhas, 1, GANHOS_MAX) || !ehInteiro(giro.premio) || rodadas === null || rodadas.length === 0) return null
  const { tesouro, grande } = giro
  return {
    vez,
    aposta: { valor: aposta.valor, linhas: aposta.linhas },
    giro: {
      rodadas,
      premio: giro.premio,
      ...(isRecord(tesouro) && ehInteiro(tesouro.vezes) && ehInteiro(tesouro.valor) ? { tesouro: { vezes: tesouro.vezes, valor: tesouro.valor } } : {}),
      ...(isRecord(grande) && ehInteiro(grande.doPote) ? { grande: { doPote: grande.doPote } } : {}),
    },
    ...(valor.levouOPremio === true ? { levouOPremio: true as const } : {}),
  }
}

function lerMaquina(valor: Record<string, unknown>, sessao: string): CassinoMaquinaMessage | null {
  const { pinId, tokenId, npc, fala, apostaMinima, som, festa, premio } = valor
  const peca = PECAS_DO_CASSINO.find((nome) => nome === valor.peca)
  const conta = lerConta(valor.conta)
  if (!ehId(pinId) || !ehId(tokenId) || peca === undefined || conta === null || !ehTexto(npc, NPC_MAX_LENGTH) || !ehTexto(fala, FALA_MAX_LENGTH) || !ehInteiro(apostaMinima, 1) || !ehInteiro(valor.vez, 0, VEZ_MAX)) return null
  const ultimo = valor.ultimo === undefined ? null : lerGiroNaTela(valor.ultimo)
  const partes = lerPartesDaFesta(valor.partes)
  return {
    type: 'cassino.maquina', sessao, pinId, tokenId, peca, npc, fala, apostaMinima, conta, vez: valor.vez,
    balcaoAqui: valor.balcaoAqui === true,
    som: ehInteiro(som, 0, 100) ? som : 100,
    festa: ehInteiro(festa, 0, 100) ? festa : 100,
    ...(partes === undefined ? {} : { partes }),
    ...(ehInteiro(valor.dourada, 1, DOURADA_MAX) ? { dourada: valor.dourada } : {}),
    ...(valor.deGraca === true ? { deGraca: true as const } : {}),
    ...(isRecord(premio) && ehTexto(premio.nome, NOME_DO_PREMIO_MAX) && premio.nome !== '' ? { premio: { nome: premio.nome } } : {}),
    ...(valor.convite === true ? { convite: true as const } : {}),
    ...(valor.mudou === true ? { mudou: true as const } : {}),
    ...(valor.volta === true ? { volta: true as const } : {}),
    ...(ultimo === null ? {} : { ultimo }),
    ...(ehId(valor.de) ? { de: valor.de } : {}),
  }
}

const TAMANHOS: readonly TamanhoDaFesta[] = ['nada', 'devolveu', 'pequeno', 'bom', 'otimo', 'grande']
/** O giro mais comprido (cinco giros grátis e o baú) fica longe disto. */
const ESPERA_DA_FESTA_MAX_MS = 60_000

/** A mensagem do mestre. `null` = torta. */
export function parseCassinoHostMessage(valor: unknown): CassinoHostMessage | null {
  if (!isRecord(valor)) return null
  const { type, sessao } = valor
  if (type === 'cassino.recusado') {
    const motivo = MOTIVOS.find((nome) => nome === valor.motivo)
    const conta = lerConta(valor.conta)
    return ehId(valor.pinId) && motivo !== undefined ? { type, pinId: valor.pinId, motivo, ...(valor.reaberta === true ? { reaberta: true as const } : {}), ...(conta === null ? {} : { conta }) } : null
  }
  if (type === 'cassino.festa') {
    const tamanho = TAMANHOS.find((nome) => nome === valor.tamanho)
    return ehId(valor.propId) && tamanho !== undefined && ehInteiro(valor.emMs, 0, ESPERA_DA_FESTA_MAX_MS) && ehInteiro(valor.forca, 0, 100) ? { type, propId: valor.propId, tamanho, emMs: valor.emMs, forca: valor.forca, ...(ehInteiro(valor.som, 0, 100) ? { som: valor.som } : {}) } : null
  }
  if (!ehId(sessao)) return null
  if (type === 'cassino.maquina') return lerMaquina(valor, sessao)
  const conta = lerConta(valor.conta)
  if (conta === null) return null
  if (type === 'cassino.conta') return { type, sessao, conta, ...(ehInteiro(valor.vez, 1, VEZ_MAX) ? { vez: valor.vez } : {}), ...(ehInteiro(valor.poteEmMs, 0, ESPERA_DA_FESTA_MAX_MS) ? { poteEmMs: valor.poteEmMs } : {}) }
  if (type !== 'cassino.giro') return null
  const giro = lerGiroNaTela(valor)
  return giro === null ? null : { type, sessao, ...giro, conta }
}
