import { isRecord } from '../lib/fio/validar'
import { CARTELAS_MAX, ehCartela, ehNumeroDoBingo, NUMEROS, PREMIOS_DO_BINGO, type CartelaDoBingo, type PremioDoBingo } from '../regras/cassino/bingo/cartela'
import type { RitmoDoBingo } from '../regras/cassino/bingo/ritmo'
import { ehId, ehInteiro, lerConta, type ContaNaTela } from './protocoloDoCassino'

/**
 * O BINGO: as mensagens da rodada, por cima da peça aberta do cassino (`protocoloDoCassino.ts`), que diz a sessão, as fichas e
 * as regras do globo. Aditivo como o resto: página antiga ignora; mestre antigo recusa (`error invalid_message`).
 *
 *  - jogador → mestre: `bingo.cartelas` (quantas ela quer nesta rodada; 0 devolve) e `bingo.gritar`;
 *  - mestre → jogador: só `bingo.mesa`, a FOTO INTEIRA da rodada como ela a pode ver, a cada mudança. Quem volta de uma queda
 *    recebe a mesma foto, e a tela dela segue dali.
 *
 * `rodada` é um nome sorteado: pedido e grito de uma rodada que já passou não valem, e volta a foto de agora. O grito diz por
 * qual prêmio foi: o de "linha" que chega depois de a linha sair é tarde, e não alarme falso.
 *
 * O QUE NUNCA VAI: bola antes de cantada; o nível, a chance, a parte que vira prêmio e quantos robôs há; e, dos outros, a
 * cartela, as marcas, a aposta, o saldo e o prêmio. Quantas faltam a eles só vai se o mestre ligou. Vão as contagens e o nome
 * de quem gritou e de quem ganhou.
 */

const FASES = ['aberta', 'cantando', 'conferindo', 'fim'] as const
/** `aberta` = a venda; `conferindo` = alguém gritou certo e o globo parou; `fim` = o resultado, até a venda abrir de novo. */
export type FaseDoBingo = (typeof FASES)[number]

const VALES = ['certo', 'toa', 'tarde'] as const

export interface GritoNaTela {
  /** Conta os gritos da rodada: a página faz a cena uma vez só por número. */
  n: number
  quem: string
  premio: PremioDoBingo
  deu: (typeof VALES)[number]
  /** Foi ela. */
  seu?: true
}

export interface QuemGanhou {
  nomes: readonly string[]
  /** Com quantas bolas na mesa. */
  bola: number
  /** O prêmio é dela, sozinha ou repartido. No empate o último grito pode ser de outra pessoa. */
  seu?: true
}

/** O que a rodada é para ela até agora, em fichas. O prêmio 0 é de quem ganhou na rodada de graça. */
export interface MeuNoBingo {
  custo: number
  linha?: number
  bingo?: number
  /** O prêmio a mais do bingo que saiu cedo; já está fora do `bingo`. */
  relampago?: number
  /** O prêmio do Acervo entrou na mochila com esta rodada. */
  levouOPremio?: true
}

export interface FaltaDeAlguem {
  nome: string
  n: number
}

export interface FotoDoBingo {
  rodada: string
  fase: FaseDoBingo
  /** O globo está parado: a cena está em pausa, ou todos os que têm cartela caíram. */
  parada?: true
  /** Acabou antes da hora: as cartelas não foram cobradas. */
  encerrada?: true
  naMesa: number
  prontos: number
  deGraca?: true
  preco: number
  vale: { linha: number; bingo: number }
  /** Ausente = normal. */
  ritmo?: Exclude<RitmoDoBingo, 'normal'>
  /** O que se disputa agora. */
  premio: PremioDoBingo
  /** Na ordem em que saíram. */
  sairam: readonly number[]
  minhas?: readonly CartelaDoBingo[]
  /** O número da compra dela: o próximo pedido conta daqui. */
  sorte?: number
  /** Gritou à toa: quantas bolas ainda sem poder gritar. */
  calada?: number
  grito?: GritoNaTela
  ganhou: { linha?: QuemGanhou; bingo?: QuemGanhou }
  meu?: MeuNoBingo
  /** Só com a opção do mestre ligada: quem está mais perto do prêmio em jogo. */
  faltas?: readonly FaltaDeAlguem[]
  /** A próxima bola só sai quando o mestre apertar: sem isto a tela dela mostra um globo que gira sem fim. */
  mestreCanta?: true
}

export interface BingoMesaMessage {
  type: 'bingo.mesa'
  sessao: string
  mesa: FotoDoBingo
  /** Quanto falta para o que vem: a venda fechar, a próxima bola, o fim da conferência ou a rodada nova. */
  faltaMs?: number
  /** Há quanto tempo a última bola saiu. */
  desdeMs?: number
  /** As fichas dela depois da rodada paga. Ausente = não jogou, ou a peça já veio com as de agora. */
  conta?: ContaNaTela
}

export interface BingoCartelasMessage {
  type: 'bingo.cartelas'
  sessao: string
  rodada: string
  /** Para o mestre que reabriu a mesa: sem elas ele não saberia que peça reabrir. */
  pinId: string
  tokenId: string
  quantas: number
  /** Repetida, não muda nada; nova, troca as cartelas. */
  sorte: number
  /** O preço que ela leu: se o mestre o mudou, a compra não vale. */
  preco: number
}

export interface BingoGritarMessage {
  type: 'bingo.gritar'
  sessao: string
  rodada: string
  premio: PremioDoBingo
}

export type BingoHostMessage = BingoMesaMessage
export type BingoPlayerMessage = BingoCartelasMessage | BingoGritarMessage

// ─── Leitura ────────────────────────────────────────────────────────────────

const PESSOAS_MAX = 1_000
const SORTE_MAX = 1_000_000
const GRITOS_MAX = 100_000
const NOME_MAX = 120
const TEMPO_MAX_MS = 3_600_000
/** Quem empata e quem está perto cabem numa linha da tela. */
export const NOMES_NA_FOTO = 8

const ehNome = (valor: unknown): valor is string => typeof valor === 'string' && valor !== '' && valor.length <= NOME_MAX
const lerPremio = (valor: unknown): PremioDoBingo | undefined => PREMIOS_DO_BINGO.find((premio) => premio === valor)
const seTiver = (campo: 'linha' | 'bingo' | 'relampago' | 'sorte' | 'calada' | 'faltaMs' | 'desdeMs', valor: unknown, de: number, ate?: number) => (ehInteiro(valor, de, ate) ? { [campo]: valor } : {})

/** A mensagem do jogador. `null` = torta. */
export function parseBingoPlayerMessage(valor: unknown): BingoPlayerMessage | null {
  if (!isRecord(valor)) return null
  const { type, sessao, rodada, pinId, tokenId, quantas, sorte, preco } = valor
  if (!ehId(sessao) || !ehId(rodada)) return null
  if (type === 'bingo.gritar') {
    const premio = lerPremio(valor.premio)
    return premio === undefined ? null : { type, sessao, rodada, premio }
  }
  if (type !== 'bingo.cartelas' || !ehId(pinId) || !ehId(tokenId)) return null
  if (!ehInteiro(quantas, 0, CARTELAS_MAX) || !ehInteiro(sorte, 0, SORTE_MAX) || !ehInteiro(preco, 1)) return null
  return { type, sessao, rodada, pinId, tokenId, quantas, sorte, preco }
}

function lerGrito(valor: unknown): GritoNaTela | null {
  if (!isRecord(valor)) return null
  const premio = lerPremio(valor.premio)
  const deu = VALES.find((um) => um === valor.deu)
  if (!ehInteiro(valor.n, 1, GRITOS_MAX) || !ehNome(valor.quem) || premio === undefined || deu === undefined) return null
  return { n: valor.n, quem: valor.quem, premio, deu, ...(valor.seu === true ? { seu: true as const } : {}) }
}

function lerQuemGanhou(valor: unknown): QuemGanhou | null {
  if (!isRecord(valor) || !Array.isArray(valor.nomes) || valor.nomes.length > NOMES_NA_FOTO || !valor.nomes.every(ehNome) || !ehInteiro(valor.bola, 1, NUMEROS)) return null
  return { nomes: [...valor.nomes], bola: valor.bola, ...(valor.seu === true ? { seu: true as const } : {}) }
}

function lerMeu(valor: unknown): MeuNoBingo | null {
  if (!isRecord(valor) || !ehInteiro(valor.custo)) return null
  return {
    custo: valor.custo, ...seTiver('linha', valor.linha, 0), ...seTiver('bingo', valor.bingo, 0), ...seTiver('relampago', valor.relampago, 1),
    ...(valor.levouOPremio === true ? { levouOPremio: true as const } : {}),
  }
}

function lerFoto(valor: unknown): FotoDoBingo | null {
  if (!isRecord(valor) || !isRecord(valor.vale) || !isRecord(valor.ganhou)) return null
  const { rodada, naMesa, prontos, preco, vale, sairam, minhas, ganhou, faltas, ritmo } = valor
  const fase = FASES.find((uma) => uma === valor.fase)
  const premio = lerPremio(valor.premio)
  if (!ehId(rodada) || fase === undefined || premio === undefined || !ehInteiro(naMesa, 0, PESSOAS_MAX) || !ehInteiro(prontos, 0, PESSOAS_MAX)) return null
  if (!ehInteiro(preco, 1) || !ehInteiro(vale.linha) || !ehInteiro(vale.bingo)) return null
  if (!Array.isArray(sairam) || sairam.length > NUMEROS || !sairam.every(ehNumeroDoBingo) || new Set(sairam).size !== sairam.length) return null
  if (minhas !== undefined && (!Array.isArray(minhas) || minhas.length > CARTELAS_MAX || !minhas.every(ehCartela))) return null
  const [grito, meu, linha, bingo] = [lerGrito(valor.grito), lerMeu(valor.meu), lerQuemGanhou(ganhou.linha), lerQuemGanhou(ganhou.bingo)]
  const perto = Array.isArray(faltas) ? faltas.flatMap((um) => (isRecord(um) && ehNome(um.nome) && ehInteiro(um.n, 0, NUMEROS) ? [{ nome: um.nome, n: um.n }] : [])) : []
  return {
    rodada, fase, naMesa, prontos, preco, vale: { linha: vale.linha, bingo: vale.bingo }, premio, sairam: [...sairam],
    ganhou: { ...(linha === null ? {} : { linha }), ...(bingo === null ? {} : { bingo }) },
    ...(valor.parada === true ? { parada: true as const } : {}),
    ...(valor.encerrada === true ? { encerrada: true as const } : {}),
    ...(valor.deGraca === true ? { deGraca: true as const } : {}),
    ...(ritmo === 'calmo' || ritmo === 'rapido' ? { ritmo } : {}),
    ...(minhas === undefined || minhas.length === 0 ? {} : { minhas: minhas.map((cartela) => [...cartela]) }),
    ...seTiver('sorte', valor.sorte, 0, SORTE_MAX), ...seTiver('calada', valor.calada, 1, NUMEROS),
    ...(grito === null ? {} : { grito }),
    ...(meu === null ? {} : { meu }),
    ...(perto.length === 0 ? {} : { faltas: perto.slice(0, NOMES_NA_FOTO) }),
    ...(valor.mestreCanta === true ? { mestreCanta: true as const } : {}),
  }
}

/** A mensagem do mestre. `null` = torta. */
export function parseBingoHostMessage(valor: unknown): BingoHostMessage | null {
  if (!isRecord(valor) || valor.type !== 'bingo.mesa' || !ehId(valor.sessao)) return null
  const mesa = lerFoto(valor.mesa)
  const conta = lerConta(valor.conta)
  if (mesa === null) return null
  return { type: 'bingo.mesa', sessao: valor.sessao, mesa, ...seTiver('faltaMs', valor.faltaMs, 0, TEMPO_MAX_MS), ...seTiver('desdeMs', valor.desdeMs, 0, TEMPO_MAX_MS), ...(conta === null ? {} : { conta }) }
}
