/**
 * DADO ROLADO NA SALA, a parte pura: o que se pode pedir, como a mesa lê a
 * rolagem ("2d6+3") e a rolagem em si. Quem rola é SEMPRE o host: o jogador
 * só pede (quantidade, dado, modificador) e recebe o resultado de volta, igual
 * a todo mundo — assim ninguém rola "20" na própria máquina.
 */
import { nameSkeleton } from './chat'

/**
 * Os dados da mesa. Outro número de lados não existe no pedido nem na volta. O d100 (E6 dos dados 3D) é um dado só
 * aqui, de 1 a 100, e a mesa 3D o mostra como o par dezena + unidade (lib/dados3d/rolagemLivre.ts).
 */
export const DICE_SIDES = [4, 6, 8, 10, 12, 20, 100] as const // as const: só congela a lista em tupla literal (o tipo DiceSides sai dela)
export type DiceSides = (typeof DICE_SIDES)[number]

export const DICE_COUNT_MIN = 1
/** Punhado grande o bastante para a bola de fogo, pequeno para a mensagem não inchar. */
export const DICE_COUNT_MAX = 20
/** Modificador vai de −99 a +99: sobra para qualquer ficha, segura quem inventa número. */
export const DICE_MODIFIER_LIMIT = 99

/** Quantas rolagens cada tela guarda. Passou, sai a mais antiga. */
export const DICE_FEED_MAX = 20
/** Quantas a lista mostra sobre o mapa: as últimas, sem cobrir o jogo. */
export const DICE_FEED_VISIBLE = 4

/** Como o mestre aparece na rolagem dele. */
export const MASTER_ROLLER_NAME = 'Mestre'

/** Menos tipográfico (U+2212): é o que a tela mostra, e o leitor de tela lê "menos". */
const MINUS = '−'

/** Quantos grupos a mais cabem numa fórmula ("2d6+1d4" tem um). */
export const DICE_TERMOS_MAX = 5
/** Letras de uma fórmula escrita à mão. */
export const DICE_FORMULA_MAX = 60

/** Um grupo a mais da fórmula: "+1d4", ou "−1d4" com `menos`. */
export interface TermoDeDados {
  count: number
  sides: DiceSides
  menos?: true
}

export interface DiceRequest {
  count: number
  sides: DiceSides
  modifier: number
  /** FÓRMULA (22/12/2026, item 41): os grupos depois do primeiro, na ordem escrita. Ausente = um tipo de dado só, como antes. */
  mais?: TermoDeDados[]
}

/**
 * Uma rolagem como a mesa a vê. `id` é do host; `from` é o nome de quem rolou
 * na sala (o mestre: `MASTER_ROLLER_NAME`, com `master`). Nada de cena, de
 * posição ou de id de jogador: a rolagem vai a todos.
 */
export interface DiceRollEntry extends DiceRequest {
  id: string
  from: string
  master?: true
  /** As faces do primeiro grupo e depois as de cada `mais`, na ordem. */
  results: number[]
  total: number
  /** Hora do host (ms desde 1970). */
  at: number
  /** RESERVADA (22/12/2026, item 41): só quem rolou e o mestre veem. No fio, só a quem rolou. */
  soMestre?: true
}

/**
 * A rolagem como o HOST a guarda: a da mesa mais a marca `hidden` da rolagem
 * escondida do mestre, que só a tela dele mostra e nunca vai ao fio.
 */
export interface HostDiceRoll extends DiceRollEntry {
  hidden?: true
}

/** O dado injetável: devolve uma face de 1 a `sides`. */
export type RollDie = (sides: DiceSides) => number

export function isDiceSides(value: unknown): value is DiceSides {
  return DICE_SIDES.some((sides) => sides === value)
}

function isIntegerIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

export function isDiceCount(value: unknown): value is number {
  return isIntegerIn(value, DICE_COUNT_MIN, DICE_COUNT_MAX)
}

export function isDiceModifier(value: unknown): value is number {
  return isIntegerIn(value, -DICE_MODIFIER_LIMIT, DICE_MODIFIER_LIMIT)
}

function lerTermo(value: unknown): TermoDeDados | null {
  if (typeof value !== 'object' || value === null) return null
  const count: unknown = Reflect.get(value, 'count')
  const sides: unknown = Reflect.get(value, 'sides')
  const menos: unknown = Reflect.get(value, 'menos')
  if (!isDiceCount(count) || !isDiceSides(sides) || (menos !== undefined && menos !== true)) return null
  return menos === true ? { count, sides, menos } : { count, sides }
}

/** Os grupos a mais; `null` = algum torto, ou dados demais na soma: rolar outra coisa é pior que não rolar. */
function lerTermos(value: unknown, noPrimeiro: number): TermoDeDados[] | null {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > DICE_TERMOS_MAX) return null
  const termos: TermoDeDados[] = []
  let dados = noPrimeiro
  for (const bruto of value) {
    const termo = lerTermo(bruto)
    if (termo === null) return null
    dados += termo.count
    termos.push(termo)
  }
  return dados > DICE_COUNT_MAX ? null : termos
}

/**
 * Valida o pedido que vem de fora (a rede, o formulário). Devolve cópia só com
 * os campos do pedido: resultado ou total que viessem junto ficam para trás.
 */
export function parseDiceRequest(value: unknown): DiceRequest | null {
  if (typeof value !== 'object' || value === null) return null
  const count: unknown = Reflect.get(value, 'count')
  const sides: unknown = Reflect.get(value, 'sides')
  const modifier: unknown = Reflect.get(value, 'modifier')
  if (!isDiceCount(count) || !isDiceSides(sides) || !isDiceModifier(modifier)) return null
  const mais = lerTermos(Reflect.get(value, 'mais'), count)
  if (mais === null) return null
  return mais.length === 0 ? { count, sides, modifier } : { count, sides, modifier, mais }
}

/** Os grupos do pedido na ordem das faces de `results`: o primeiro e depois cada `mais`. */
export function termosDoPedido(request: DiceRequest): readonly TermoDeDados[] {
  return [{ count: request.count, sides: request.sides }, ...(request.mais ?? [])]
}

/** Quantos dados o pedido rola, somando os grupos. */
export function contaDosDados(request: DiceRequest): number {
  return termosDoPedido(request).reduce((soma, { count }) => soma + count, 0)
}

/** Os lados do dado de cada face de `results`, na mesma ordem: a mesa 3D desenha o d6 e o d4 da mesma rolagem por aqui. */
export function ladosDeCadaDado(request: DiceRequest): DiceSides[] {
  return termosDoPedido(request).flatMap(({ count, sides }) => Array.from({ length: count }, () => sides))
}

/** Quanto cada face de `results` pesa na conta, na mesma ordem: 1 soma, −1 tira ("−1d4"). */
export function sinalDeCadaDado(request: DiceRequest): (1 | -1)[] {
  return termosDoPedido(request).flatMap(({ count, menos }) => Array.from({ length: count }, (): 1 | -1 => (menos === true ? -1 : 1)))
}

/** Por que a fórmula escrita à mão não serve. Quem explica em português é a tela (`components/dados/CampoDaFormula.tsx`). */
export type ErroDaFormula = 'vazia' | 'torta' | 'dado' | 'quantidade' | 'modificador' | 'termos' | 'sem_dado'

export type FormulaLida = { ok: true; pedido: DiceRequest } | { ok: false; erro: ErroDaFormula }

/** Um pedaço da fórmula: o sinal e "2d6", "d20", "d%" ou um número solto. O menos é o do teclado ou o da tela. */
const PEDACO_DA_FORMULA = /\s*([+−-]?)\s*(?:(\d*)\s*d\s*(\d+|%)|(\d+))\s*/iy

/**
 * Lê "2d6+1d4+3" como se escreve à mão: com espaço, `D`, `d20` sem número e `d%`. O primeiro dado SOMADO vem na frente
 * ("3−1d4+2d6" vira "2d6−1d4+3"): a conta é a mesma, e o pedido antigo tem de ter um dado que soma.
 */
export function lerFormulaDeDados(texto: string): FormulaLida {
  const recusa = (erro: ErroDaFormula): FormulaLida => ({ ok: false, erro })
  if (texto.trim() === '') return recusa('vazia')
  if (texto.length > DICE_FORMULA_MAX) return recusa('termos')
  const grupos: TermoDeDados[] = []
  let modifier = 0
  // A fórmula inteira primeiro: o primeiro motivo de recusa espera, porque "2d7 fogo" é torta antes de ser dado que não existe.
  let erro: ErroDaFormula | null = null
  PEDACO_DA_FORMULA.lastIndex = 0
  while (PEDACO_DA_FORMULA.lastIndex < texto.length) {
    const noComeco = PEDACO_DA_FORMULA.lastIndex === 0
    const pedaco = PEDACO_DA_FORMULA.exec(texto)
    if (pedaco === null) return recusa('torta')
    const [, sinal, quantos, lados, numero] = pedaco
    // Só o primeiro pedaço vem sem sinal: "2d6 1d4" não diz se soma.
    if (sinal === '' && !noComeco) return recusa('torta')
    const menos = sinal !== '' && sinal !== '+'
    if (lados === undefined) {
      modifier += menos ? -Number(numero) : Number(numero)
      continue
    }
    const count = quantos === '' ? 1 : Number(quantos)
    const sides = lados === '%' ? 100 : Number(lados)
    if (!isDiceSides(sides)) erro ??= 'dado'
    else if (!isDiceCount(count)) erro ??= 'quantidade'
    else grupos.push(menos ? { count, sides, menos } : { count, sides })
  }
  if (erro !== null) return recusa(erro)
  const naFrente = grupos.findIndex((grupo) => grupo.menos !== true)
  if (naFrente < 0) return recusa('sem_dado')
  const { count, sides } = grupos[naFrente]
  const mais = grupos.filter((_, i) => i !== naFrente)
  if (mais.length > DICE_TERMOS_MAX) return recusa('termos')
  const pedido: DiceRequest = { count, sides, modifier, ...(mais.length === 0 ? {} : { mais }) }
  if (contaDosDados(pedido) > DICE_COUNT_MAX) return recusa('quantidade')
  return isDiceModifier(modifier) ? { ok: true, pedido } : recusa('modificador')
}

/**
 * A fórmula com mais um dado de `sides`, para o botão do dado: o mesmo dado aumenta o grupo dele ("1d6" vira "2d6"), e o
 * outro entra antes do número solto. Texto que ainda não se lê ganha o dado no fim: quem digita não perde o que escreveu.
 */
export function somarDadoNaFormula(texto: string, sides: DiceSides): string {
  if (texto.trim() === '') return `1d${sides}`
  const lida = lerFormulaDeDados(texto)
  if (!lida.ok) return `${texto.trimEnd().replace(/[+−-]$/, '')}+1d${sides}`
  const { pedido } = lida
  if (pedido.sides === sides) return formatDiceExpression({ ...pedido, count: pedido.count + 1 })
  const mais = pedido.mais ?? []
  const jaTem = mais.findIndex((grupo) => grupo.sides === sides && grupo.menos !== true)
  const somados = jaTem < 0 ? [...mais, { count: 1, sides }] : mais.map((grupo, i) => (i === jaTem ? { ...grupo, count: grupo.count + 1 } : grupo))
  return formatDiceExpression({ ...pedido, mais: somados })
}

export function rollDice(request: DiceRequest, rollDie: RollDie): { results: number[]; total: number } {
  const results: number[] = []
  let total = request.modifier
  for (const { count, sides, menos } of termosDoPedido(request)) {
    for (let i = 0; i < count; i += 1) {
      const face = rollDie(sides)
      results.push(face)
      total += menos === true ? -face : face
    }
  }
  return { results, total }
}

/** Faixa de uma palavra de 32 bits: o maior múltiplo de `sides` que cabe nela. */
const UINT32_RANGE = 0x1_0000_0000

/**
 * Face de 1 a `sides` pelo gerador do sistema (`crypto`), sem viés: o sorteio
 * que cai no pedaço que não fecha um múltiplo de `sides` é jogado fora.
 */
export function secureRollDie(sides: DiceSides): number {
  const limit = UINT32_RANGE - (UINT32_RANGE % sides)
  const word = new Uint32Array(1)
  for (;;) {
    crypto.getRandomValues(word)
    const value = word[0]
    if (value < limit) return (value % sides) + 1
  }
}

/** "2d6+3", "1d20", "1d4−5", "2d6+1d4−1d8+3". */
export function formatDiceExpression(request: DiceRequest): string {
  const termos = (request.mais ?? []).map(({ count, sides, menos }) => `${menos === true ? MINUS : '+'}${count}d${sides}`)
  const base = `${request.count}d${request.sides}${termos.join('')}`
  if (request.modifier === 0) return base
  return request.modifier > 0 ? `${base}+${request.modifier}` : `${base}${MINUS}${-request.modifier}`
}

export function formatDiceTotal(total: number): string {
  return total < 0 ? `${MINUS}${-total}` : String(total)
}

/**
 * Quem rolou, como a lista mostra. O jogador que entrou com um nome que se lê
 * "Mestre" ganha " (jogador)": a rolagem dele não se passa pela do mestre. A
 * comparação é pelo esqueleto (`nameSkeleton`, `lib/chat.ts`), a mesma do
 * `chatSpeakerLabel`: invisível, letra larga ou letra cirílica ou grega não
 * tiram a marca.
 */
export function rollerLabel(roll: DiceRollEntry): string {
  if (roll.master === true) return MASTER_ROLLER_NAME
  return nameSkeleton(roll.from) === nameSkeleton(MASTER_ROLLER_NAME) ? `${roll.from} (jogador)` : roll.from
}
