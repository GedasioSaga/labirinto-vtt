/**
 * O que é um jogo de Buraco, como conta pura: a mesa guarda só o conjunto de
 * cartas, e a cada carta que entra o jogo inteiro é lido de novo. Limpo, sujo e
 * o lugar do curinga nunca são guardados: por isso a canastra suja fica limpa
 * sozinha quando a carta de verdade chega e o 2 anda para o lugar dele.
 *
 * O curinga: um por jogo. O 2 do naipe do jogo, logo abaixo do 3, é carta
 * comum; em outro lugar, ou de outro naipe, é curinga.
 */

import { caraDe, type Carta } from './cartas.ts'
import type { OpcoesDaPartida } from './contrato.ts'
import { lerCartaFrancesa, NAIPES, VALORES, type Naipe } from './frances.ts'

export const CARTAS_DA_CANASTRA = 7
/** Do ás ao ás: nada mais entra. */
const SEQUENCIA_INTEIRA = 14
const DO_AS_AO_REI = 13
const AS_ALTO = 14
const POSICAO_DO_2 = 2
const MENOR_JOGO = 3

/** Trinca vale pela opção, e sempre com o lixo fechado: é ela que faz o lixo fechado andar. */
export const valeTrinca = (opcoes: OpcoesDaPartida): boolean => opcoes.trinca === 1 || lixoFechado(opcoes)
export const lixoFechado = (opcoes: OpcoesDaPartida): boolean => opcoes.lixo === 1

export interface JogoArrumado {
  tipo: 'sequencia' | 'trinca'
  /** As cartas na ordem em que ficam na mesa, com o curinga no lugar que ele ocupa. */
  ordem: Carta[]
  /** O curinga; `null` = jogo limpo. */
  curinga: Carta | null
}

/** O 2 e o curinga impresso: as cartas que podem fazer o papel de outra. */
export const fazPapelDeOutra = (carta: Carta): boolean => {
  const { valor } = lerCartaFrancesa(carta)
  return valor === null || valor === '2'
}

interface Posta {
  carta: Carta
  em: number
}

/** Os jeitos de pôr os ases: embaixo do 2, depois do rei, ou os dois. */
function lugaresDosAses(ases: readonly Carta[]): Posta[][] {
  const [um, dois, ...mais] = ases
  if (um === undefined) return [[]]
  if (mais.length > 0) return []
  if (dois !== undefined) return [[{ carta: um, em: 1 }, { carta: dois, em: AS_ALTO }]]
  return [[{ carta: um, em: 1 }], [{ carta: um, em: AS_ALTO }]]
}

function encaixar(postas: readonly Posta[], curingas: readonly Carta[]): JogoArrumado | null {
  if (curingas.length > 1) return null
  const ordenadas = [...postas].sort((a, b) => a.em - b.em)
  const [primeira] = ordenadas
  const ultima = ordenadas[ordenadas.length - 1]
  if (primeira === undefined || ultima === undefined || new Set(ordenadas.map((p) => p.em)).size !== ordenadas.length) return null
  const faltam = ultima.em - primeira.em + 1 - ordenadas.length
  const [curinga] = curingas
  if (curinga === undefined) return faltam === 0 ? { tipo: 'sequencia', ordem: ordenadas.map((p) => p.carta), curinga: null } : null
  if (faltam > 1) return null
  let em: number
  if (faltam === 1) em = ordenadas.find((p, i) => ordenadas[i + 1]?.em !== p.em + 1)?.em ?? 0
  else if (ultima.em < AS_ALTO) em = ultima.em
  else if (primeira.em > 1) em = 0
  else return null
  const antes = ordenadas.filter((p) => p.em <= em).map((p) => p.carta)
  return { tipo: 'sequencia', ordem: [...antes, curinga, ...ordenadas.filter((p) => p.em > em).map((p) => p.carta)], curinga }
}

function lerSequencia(cartas: readonly Carta[]): JogoArrumado | null {
  const lidas = cartas.map((carta) => ({ carta, ...lerCartaFrancesa(carta) }))
  const comuns = lidas.filter((c) => !fazPapelDeOutra(c.carta))
  const naipe = comuns[0]?.naipe
  if (naipe === undefined || comuns.some((c) => c.naipe !== naipe)) return null
  const fixas = comuns.flatMap((c) => (c.valor === null || c.valor === 'A' ? [] : [{ carta: c.carta, em: VALORES.indexOf(c.valor) + 1 }]))
  const ases = comuns.flatMap((c) => (c.valor === 'A' ? [c.carta] : []))
  const papeis = lidas.filter((c) => fazPapelDeOutra(c.carta)).map((c) => c.carta)
  const doisDoNaipe = lidas.filter((c) => c.valor === '2' && c.naipe === naipe).map((c) => c.carta)
  // O 2 do naipe no lugar dele, primeiro: o jogo limpo vale mais que o sujo.
  const jeitosDoDois: (Carta | null)[] = [...doisDoNaipe.slice(0, 1), null]
  for (const natural of jeitosDoDois) {
    const doDois = natural === null ? [] : [{ carta: natural, em: POSICAO_DO_2 }]
    for (const dosAses of lugaresDosAses(ases)) {
      const jogo = encaixar([...fixas, ...doDois, ...dosAses], papeis.filter((c) => c !== natural))
      if (jogo !== null) return jogo
    }
  }
  return null
}

function lerTrinca(cartas: readonly Carta[]): JogoArrumado | null {
  const comuns = cartas.filter((c) => !fazPapelDeOutra(c))
  const curingas = cartas.filter(fazPapelDeOutra)
  if (comuns.length < 2 || curingas.length > 1 || new Set(comuns.map((c) => lerCartaFrancesa(c).valor)).size !== 1) return null
  const porNaipe = [...comuns].sort((a, b) => pesoDoNaipe(a) - pesoDoNaipe(b) || a.localeCompare(b))
  return { tipo: 'trinca', ordem: [...porNaipe, ...curingas], curinga: curingas[0] ?? null }
}

const pesoDoNaipe = (carta: Carta): number => {
  const { naipe } = lerCartaFrancesa(carta)
  return naipe === null ? NAIPES.length : NAIPES.indexOf(naipe)
}

/** As cartas formam um jogo? Devolve a arrumação, ou `null`. */
export function lerJogo(cartas: readonly Carta[], comTrinca: boolean): JogoArrumado | null {
  if (cartas.length < MENOR_JOGO || cartas.length > SEQUENCIA_INTEIRA) return null
  return lerSequencia(cartas) ?? (comTrinca ? lerTrinca(cartas) : null)
}

/** O naipe de uma sequência; `null` = trinca. */
export function naipeDoJogo(jogo: JogoArrumado): Naipe | null {
  const comum = jogo.tipo === 'trinca' ? undefined : jogo.ordem.find((c) => !fazPapelDeOutra(c))
  return comum === undefined ? null : lerCartaFrancesa(comum).naipe
}

/** Curinga 20; ás 15; 2 e de 8 a rei 10; de 3 a 7, 5. */
export function pontosDaCarta(carta: Carta): number {
  const { valor } = lerCartaFrancesa(carta)
  if (valor === null) return 20
  if (valor === 'A') return 15
  return valor === '2' || VALORES.indexOf(valor) >= VALORES.indexOf('8') ? 10 : 5
}

export const somaDasCartas = (cartas: readonly Carta[]): number => cartas.reduce((soma, c) => soma + pontosDaCarta(c), 0)

export type TipoDeCanastra = 'limpa' | 'suja'

export function canastraDe(jogo: JogoArrumado): TipoDeCanastra | null {
  if (jogo.ordem.length < CARTAS_DA_CANASTRA) return null
  return jogo.curinga === null ? 'limpa' : 'suja'
}

/** O prêmio da canastra: suja 100, limpa 200 e, com `reais`, do ás ao rei 500 e do ás ao ás 1000. */
export function premioDaCanastra(jogo: JogoArrumado, reais: boolean): number {
  const canastra = canastraDe(jogo)
  if (canastra === null) return 0
  if (canastra === 'suja') return 100
  if (!reais || jogo.tipo === 'trinca' || jogo.ordem.length < DO_AS_AO_REI) return 200
  return jogo.ordem.length === SEQUENCIA_INTEIRA ? 1000 : 500
}

/** Um passo de cada vez: três cartas para abrir, e daí uma por uma. */
export type PassoDeBaixar = { tipo: 'baixar'; cartas: Carta[] } | { tipo: 'completar'; carta: Carta }

/**
 * Os passos que levam as cartas marcadas a um jogo novo (`mesa` vazia) ou a um que já está na mesa; `null` = elas não
 * cabem. Cada passo sozinho é um jogo válido, então a mesa nunca fica no meio de uma jogada torta.
 */
export function passosParaBaixar(marcadas: readonly Carta[], mesa: readonly Carta[], comTrinca: boolean): PassoDeBaixar[] | null {
  const inteiro = marcadas.length === 0 ? null : lerJogo([...mesa, ...marcadas], comTrinca)
  if (inteiro === null) return null
  if (mesa.length === 0) {
    const [a, b, c, ...resto] = inteiro.ordem
    if (a === undefined || b === undefined || c === undefined) return null
    return [{ tipo: 'baixar', cartas: [a, b, c] }, ...resto.map((carta): PassoDeBaixar => ({ tipo: 'completar', carta }))]
  }
  const seguir = (naMesa: readonly Carta[], faltam: readonly Carta[]): Carta[] | null => {
    if (faltam.length === 0) return []
    for (const carta of faltam) {
      const depois = [...naMesa, carta]
      if (lerJogo(depois, comTrinca) === null) continue
      const resto = seguir(depois, faltam.filter((c) => c !== carta))
      if (resto !== null) return [carta, ...resto]
    }
    return null
  }
  return seguir(mesa, marcadas)?.map((carta): PassoDeBaixar => ({ tipo: 'completar', carta })) ?? null
}

/** Os jeitos de abrir um jogo com três cartas da mão, sem repetir o que só muda de cópia. */
export function jogosDeTres(mao: readonly Carta[], comTrinca: boolean): Carta[][] {
  const umaDeCada = new Map(mao.map((c) => [caraDe(c), c]))
  const curingas = [...umaDeCada.values()].filter(fazPapelDeOutra)
  const limpos: Carta[][] = []
  const sujos: Carta[][] = []
  const vistos = new Set<string>()
  const tentar = (cartas: readonly (Carta | undefined)[]): void => {
    const todas = cartas.flatMap((c) => c ?? [])
    if (todas.length !== MENOR_JOGO || new Set(todas).size !== MENOR_JOGO) return
    const chave = todas.map(caraDe).sort().join(' ')
    if (vistos.has(chave)) return
    const jogo = lerJogo(todas, comTrinca)
    if (jogo === null) return
    vistos.add(chave)
    ;(jogo.curinga === null ? limpos : sujos).push(jogo.ordem)
  }
  for (const naipe of NAIPES) {
    const doNaipe = [...umaDeCada.values()].filter((c) => lerCartaFrancesa(c).naipe === naipe)
    const na = (em: number): Carta | undefined => doNaipe.find((c) => lerCartaFrancesa(c).valor === VALORES[(em - 1) % VALORES.length])
    for (let em = 1; em < AS_ALTO; em++) {
      if (em + 2 <= AS_ALTO) tentar([na(em), na(em + 1), na(em + 2)])
      for (const curinga of curingas) {
        tentar([na(em), na(em + 1), curinga])
        if (em + 2 <= AS_ALTO) tentar([na(em), na(em + 2), curinga])
      }
    }
  }
  if (comTrinca) {
    for (const valor of VALORES) {
      if (valor === '2') continue
      const iguais = mao.filter((c) => lerCartaFrancesa(c).valor === valor)
      iguais.forEach((a, i) =>
        iguais.slice(i + 1).forEach((b, j) => {
          for (const c of iguais.slice(i + j + 2)) tentar([a, b, c])
          for (const curinga of curingas) tentar([a, b, curinga])
        }),
      )
    }
  }
  return [...limpos, ...sujos]
}
