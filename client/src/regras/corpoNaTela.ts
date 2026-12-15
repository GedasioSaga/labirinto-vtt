/**
 * O CORPO NA TELA (ideia 4 de 14/12/2026, `docs/planos/mecanicas-novas/PLANO.md` §2): o estado da ficha muda a
 * tela de quem joga. Vida baixa = borda vermelha que pulsa; veneno = verde e tremido; bêbado = a vista balança.
 *
 * Só a configuração viaja (`CorpoNaTela`, 3 chaves e números, no snapshot). A página da jogadora calcula o efeito
 * com o que já recebe da PRÓPRIA ficha: a vida em proporção (`health`, só com a ficha do sistema ligada) e as
 * condições (`conditions` de fábrica e `condicoesProprias` do mestre, com `efeitoNaTela`). A Visão de jogador usa a
 * mesma página, e portanto a mesma conta. Nada embutido: sem a configuração, ou com o efeito desligado, nada acende.
 */
import type { EfeitoNaTela, Token, TokenCondition } from '../types/mapa/fichas'

/** Um efeito da campanha: liga, desliga e tem força (0 a 100). */
export interface EfeitoDoCorpo {
  ligado: boolean
  forca: number
}

/** A vida baixa ainda tem o limiar: abaixo desta porcentagem da vida, a borda acende. */
export interface VidaBaixaDoCorpo extends EfeitoDoCorpo {
  limiar: number
}

/** `Adventure.corpoNaTela`: o que o mestre ligou em Grupo › O corpo na tela. Chave ausente = efeito desligado. */
export interface CorpoNaTela {
  vidaBaixa?: VidaBaixaDoCorpo
  veneno?: EfeitoDoCorpo
  bebado?: EfeitoDoCorpo
}

/** O que a tela mostra agora, cada um de 0 (nada) a 1 (força inteira). */
export interface EfeitosDoCorpo {
  /** A borda vermelha que pulsa. */
  pulso: number
  /** O verde do veneno (e o tremor que vem com ele). */
  verde: number
  /** O balanço da vista. */
  balanco: number
}

export const SEM_EFEITOS_DO_CORPO: EfeitosDoCorpo = Object.freeze({ pulso: 0, verde: 0, balanco: 0 })

export const LIMIAR_DA_VIDA_PADRAO = 25
export const LIMIAR_DA_VIDA_MIN = 5
export const LIMIAR_DA_VIDA_MAX = 50
export const FORCA_PADRAO = 60
export const FORCA_MAX = 100
/** Logo abaixo do limiar a borda já aparece com 40% da força; com a vida no zero, com a força inteira. */
const PULSO_NO_LIMIAR = 0.4

const EFEITOS_NA_TELA: readonly EfeitoNaTela[] = ['vidaBaixa', 'veneno', 'balanco']

/**
 * O Envenenado acende o veneno. A condição de fábrica (`lib/condicoes/fabrica.ts`, o `efeitoNaTela` do `envenenado`)
 * lê daqui: o que a lista mostra ao mestre e o que a tela da jogadora acende são o mesmo valor.
 */
export const EFEITO_DO_ENVENENADO: EfeitoNaTela = 'veneno'

/** A condição de fábrica (o id em `Token.conditions`) que já vem com efeito na tela. */
const EFEITO_DA_CONDICAO_DE_FABRICA: Partial<Record<TokenCondition, EfeitoNaTela>> = { envenenado: EFEITO_DO_ENVENENADO }

export function ehEfeitoNaTela(valor: unknown): valor is EfeitoNaTela {
  return typeof valor === 'string' && EFEITOS_NA_TELA.some((efeito) => efeito === valor)
}

function limitar(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor))
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function numeroOu(valor: unknown, padrao: number, min: number, max: number): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? limitar(Math.round(valor), min, max) : padrao
}

function efeitoLido(cru: unknown): EfeitoDoCorpo | undefined {
  if (!ehObjeto(cru)) return undefined
  return { ligado: cru.ligado === true, forca: numeroOu(cru.forca, FORCA_PADRAO, 0, FORCA_MAX) }
}

/** O limiar da vida baixa como vale: inteiro, entre o mínimo e o máximo; o que não é número vira o padrão. */
export function limiarLido(valor: unknown): number {
  return numeroOu(valor, LIMIAR_DA_VIDA_PADRAO, LIMIAR_DA_VIDA_MIN, LIMIAR_DA_VIDA_MAX)
}

/**
 * A leitura tolerante, a mesma no arquivo da aventura e no fio: número torto vira o padrão, número fora da faixa
 * vira a borda dela, chave desconhecida some. Não é objeto: `null` (o leitor tolerante do fio avisa e ignora).
 */
export function lerCorpoNaTela(cru: unknown): CorpoNaTela | null {
  if (!ehObjeto(cru)) return null
  const lido: CorpoNaTela = {}
  const vida = efeitoLido(cru.vidaBaixa)
  if (vida !== undefined) {
    const limiar = ehObjeto(cru.vidaBaixa) ? cru.vidaBaixa.limiar : undefined
    lido.vidaBaixa = { ...vida, limiar: limiarLido(limiar) }
  }
  const veneno = efeitoLido(cru.veneno)
  if (veneno !== undefined) lido.veneno = veneno
  const bebado = efeitoLido(cru.bebado)
  if (bebado !== undefined) lido.bebado = bebado
  return lido
}

/**
 * O que vai no snapshot: só as 3 chaves e os números, e só os efeitos ligados. Nada ligado = `null` (o campo nem sai,
 * e a tela de quem já tinha o efeito apaga).
 */
export function corpoParaOFio(corpo: CorpoNaTela | null | undefined): CorpoNaTela | null {
  if (corpo === null || corpo === undefined) return null
  const lido = lerCorpoNaTela(corpo)
  if (lido === null) return null
  const fio: CorpoNaTela = {}
  if (lido.vidaBaixa?.ligado === true) fio.vidaBaixa = lido.vidaBaixa
  if (lido.veneno?.ligado === true) fio.veneno = lido.veneno
  if (lido.bebado?.ligado === true) fio.bebado = lido.bebado
  return fio.vidaBaixa === undefined && fio.veneno === undefined && fio.bebado === undefined ? null : fio
}

function forcaDe(efeito: EfeitoDoCorpo | undefined): number {
  return efeito === undefined || !efeito.ligado ? 0 : limitar(efeito.forca, 0, FORCA_MAX) / FORCA_MAX
}

/** A ficha como a regra lê: a vida (no jogador, em centésimos) e as condições. */
export type FichaDoCorpo = Pick<Token, 'health' | 'conditions' | 'condicoesProprias'>

/** Os efeitos que as condições da ficha pedem: o `envenenado` de fábrica e as do mestre com `efeitoNaTela`. */
function efeitosDasCondicoes(ficha: FichaDoCorpo): ReadonlySet<EfeitoNaTela> {
  const efeitos = new Set<EfeitoNaTela>()
  for (const condicao of ficha.conditions ?? []) {
    const efeito = EFEITO_DA_CONDICAO_DE_FABRICA[condicao]
    if (efeito !== undefined) efeitos.add(efeito)
  }
  for (const propria of ficha.condicoesProprias ?? []) {
    if (ehEfeitoNaTela(propria.efeitoNaTela)) efeitos.add(propria.efeitoNaTela)
  }
  return efeitos
}

/** A vida em porcentagem (0 a 100), ou `null` sem vida (sem a ficha do sistema não há vida, e a vida baixa não acende). */
function porcentagemDaVida(ficha: FichaDoCorpo): number | null {
  const vida = ficha.health
  if (vida === undefined || vida === null || !(vida.max > 0) || !Number.isFinite(vida.current)) return null
  return limitar((vida.current / vida.max) * 100, 0, 100)
}

/** Os efeitos de UMA ficha, de 0 a 1. */
export function efeitosDoCorpo(ficha: FichaDoCorpo, opcoes: CorpoNaTela | undefined): EfeitosDoCorpo {
  if (opcoes === undefined) return SEM_EFEITOS_DO_CORPO
  const pedidos = efeitosDasCondicoes(ficha)
  const forcaDaVida = forcaDe(opcoes.vidaBaixa)
  let pulso = 0
  if (forcaDaVida > 0 && opcoes.vidaBaixa !== undefined) {
    const limiar = limitar(opcoes.vidaBaixa.limiar, LIMIAR_DA_VIDA_MIN, LIMIAR_DA_VIDA_MAX)
    const vida = porcentagemDaVida(ficha)
    if (vida !== null && vida < limiar) pulso = forcaDaVida * (PULSO_NO_LIMIAR + (1 - PULSO_NO_LIMIAR) * (1 - vida / limiar))
    // A condição do mestre com "Efeito na tela: vida baixa" acende a borda inteira, com ou sem a vida.
    if (pedidos.has('vidaBaixa')) pulso = Math.max(pulso, forcaDaVida)
  }
  const verde = pedidos.has('veneno') ? forcaDe(opcoes.veneno) : 0
  const balanco = pedidos.has('balanco') ? forcaDe(opcoes.bebado) : 0
  return pulso === 0 && verde === 0 && balanco === 0 ? SEM_EFEITOS_DO_CORPO : { pulso, verde, balanco }
}

/**
 * Os efeitos na tela DELA: o mais forte de cada tipo entre as fichas dela (`ownTokens`). Ficha de outro jogador, ou
 * de NPC, nunca entra, nem que a tela dela mostre a condição dessa ficha.
 */
export function efeitosDaJogadora(fichas: readonly (FichaDoCorpo & Pick<Token, 'id'>)[], minhas: readonly string[], opcoes: CorpoNaTela | undefined): EfeitosDoCorpo {
  if (opcoes === undefined || minhas.length === 0) return SEM_EFEITOS_DO_CORPO
  let pulso = 0
  let verde = 0
  let balanco = 0
  for (const ficha of fichas) {
    if (!minhas.includes(ficha.id)) continue
    const daFicha = efeitosDoCorpo(ficha, opcoes)
    pulso = Math.max(pulso, daFicha.pulso)
    verde = Math.max(verde, daFicha.verde)
    balanco = Math.max(balanco, daFicha.balanco)
  }
  return pulso === 0 && verde === 0 && balanco === 0 ? SEM_EFEITOS_DO_CORPO : { pulso, verde, balanco }
}
