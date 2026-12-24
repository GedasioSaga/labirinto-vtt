/**
 * A base dos jogos de cartas: baralho, mãos, monte, descarte e a vez.
 *
 * Cada carta física é um texto único ("az5.1" é o azul 5, cópia 1), então a
 * soma do baralho se confere por conjunto e o que viaja é só texto curto. Toda
 * função é pura: devolve mesa nova e não mexe na recebida.
 *
 * SEGREDO: a mesa inteira fica com o mestre. O que cada lugar recebe sai de
 * `visaoDoLugar` do jogo, com a mão dele e a QUANTIDADE do resto. O sorteio
 * também mora aqui (as rodadas seguintes saem dele): quem o tivesse saberia
 * todas as mãos.
 */

/** `<cara>.<cópia>`: o texto antes do ponto é a cara, igual em todas as cópias. */
export type Carta = string

/** Estado do sfc32: 128 bits, para ninguém achar o baralho testando sementes a partir da própria mão. */
export type EstadoDoSorteio = [number, number, number, number]

export interface MesaDeCartas {
  maos: Carta[][]
  /** O fim da lista é o topo. */
  monte: Carta[]
  /** O fim da lista é o topo, a carta virada para todos. */
  descarte: Carta[]
  sorteio: EstadoDoSorteio
}

const DOIS_A_32 = 4294967296
/** Voltas para a semente se espalhar pelos 128 bits antes da primeira carta. */
const VOLTAS_DE_AQUECER = 20

/** Um passo do sfc32, no próprio vetor recebido (sempre uma cópia de quem chama). */
function sortear(s: EstadoDoSorteio): number {
  const t = (s[0] + s[1] + s[3]) | 0
  s[3] = (s[3] + 1) | 0
  s[0] = s[1] ^ (s[1] >>> 9)
  s[1] = (s[2] + (s[2] << 3)) | 0
  s[2] = ((s[2] << 21) | (s[2] >>> 11)) + t | 0
  return (t >>> 0) / DOIS_A_32
}

/** A semente é um inteiro de até 53 bits: as duas metades entram no estado. */
export function sorteioDaSemente(semente: number): EstadoDoSorteio {
  const s: EstadoDoSorteio = [semente >>> 0, Math.floor(semente / DOIS_A_32) >>> 0, 0x9e3779b9, 1]
  for (let i = 0; i < VOLTAS_DE_AQUECER; i++) sortear(s)
  return s
}

/** Embaralha (Fisher-Yates) e devolve também o sorteio que segue. */
export function embaralharCartas(cartas: readonly Carta[], sorteio: EstadoDoSorteio): { cartas: Carta[]; sorteio: EstadoDoSorteio } {
  const s: EstadoDoSorteio = [...sorteio]
  const lista = [...cartas]
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(sortear(s) * (i + 1))
    const guardada = lista[i] as Carta // i vai do último índice a 1
    lista[i] = lista[j] as Carta // j <= i
    lista[j] = guardada
  }
  return { cartas: lista, sorteio: s }
}

/** Um inteiro de 0 a `n - 1`, e o sorteio que segue. */
export function sortearLugar(n: number, sorteio: EstadoDoSorteio): { lugar: number; sorteio: EstadoDoSorteio } {
  const s: EstadoDoSorteio = [...sorteio]
  return { lugar: Math.floor(sortear(s) * n), sorteio: s }
}

/** A cara da carta, igual em todas as cópias. */
export function caraDe(carta: Carta): string {
  const ponto = carta.indexOf('.')
  return ponto < 0 ? carta : carta.slice(0, ponto)
}

/** Embaralha e dá `porMao` cartas a cada lugar que segue na mesa, uma de cada vez. */
export function darAsCartas(baralho: readonly Carta[], sairam: readonly boolean[], porMao: number, sorteio: EstadoDoSorteio): MesaDeCartas {
  const embaralhado = embaralharCartas(baralho, sorteio)
  const monte = embaralhado.cartas
  const maos: Carta[][] = sairam.map(() => [])
  for (let volta = 0; volta < porMao; volta++) {
    maos.forEach((mao, lugar) => {
      const carta = sairam[lugar] ? undefined : monte.pop()
      if (carta !== undefined) mao.push(carta)
    })
  }
  return { maos, monte, descarte: [], sorteio: embaralhado.sorteio }
}

/**
 * Tira até `quantas` cartas do monte para a mão. Monte vazio: o descarte,
 * menos o topo, é embaralhado e vira o monte. Pode vir menos do que o pedido,
 * quando as cartas estão todas nas mãos.
 */
export function comprar<M extends MesaDeCartas>(mesa: M, lugar: number, quantas: number): { mesa: M; compradas: Carta[] } {
  let monte = [...mesa.monte]
  let descarte = mesa.descarte
  let sorteio = mesa.sorteio
  const compradas: Carta[] = []
  while (compradas.length < quantas) {
    if (monte.length === 0) {
      if (descarte.length <= 1) break
      const volta = embaralharCartas(descarte.slice(0, -1), sorteio)
      monte = volta.cartas
      sorteio = volta.sorteio
      descarte = descarte.slice(-1)
    }
    compradas.push(monte.pop() as Carta) // o monte vazio parou acima
  }
  const maos = mesa.maos.map((mao, i) => (i === lugar ? [...mao, ...compradas] : mao))
  return { mesa: { ...mesa, maos, monte, descarte, sorteio }, compradas }
}

/** Ainda há o que comprar: no monte ou embaixo do topo do descarte. */
export function temOQueComprar(mesa: MesaDeCartas): boolean {
  return mesa.monte.length > 0 || mesa.descarte.length > 1
}

/** A carta sai da mão e vira o topo do descarte. */
export function descartar<M extends MesaDeCartas>(mesa: M, lugar: number, carta: Carta): M {
  const maos = mesa.maos.map((mao, i) => (i === lugar ? mao.filter((c) => c !== carta) : mao))
  return { ...mesa, maos, descarte: [...mesa.descarte, carta] }
}

/** Os dois lugares trocam de mão. */
export function trocarMaos<M extends MesaDeCartas>(mesa: M, a: number, b: number): M {
  const daA = mesa.maos[a] as Carta[] // a e b são lugares da mesa
  const daB = mesa.maos[b] as Carta[] // idem
  return { ...mesa, maos: mesa.maos.map((mao, i) => (i === a ? daB : i === b ? daA : mao)) }
}

/** Cada mão passa para o próximo lugar, no sentido do jogo. Quem saiu não entra na roda. */
export function girarMaos<M extends MesaDeCartas>(mesa: M, sentido: 1 | -1, sairam: readonly boolean[]): M {
  const maos = [...mesa.maos]
  mesa.maos.forEach((mao, lugar) => {
    if (!sairam[lugar]) maos[proximoLugar(lugar, sentido, sairam)] = mao
  })
  return { ...mesa, maos }
}

/** Quem sai devolve a mão para o fundo do monte. */
export function devolverAMao<M extends MesaDeCartas>(mesa: M, lugar: number): M {
  const mao = mesa.maos[lugar] ?? []
  return { ...mesa, monte: [...mao, ...mesa.monte], maos: mesa.maos.map((m, i) => (i === lugar ? [] : m)) }
}

/** O próximo lugar que segue na mesa, no sentido dado. Com um só na mesa, é ele mesmo. */
export function proximoLugar(de: number, sentido: 1 | -1, sairam: readonly boolean[]): number {
  const total = sairam.length
  let lugar = de
  for (let i = 0; i < total; i++) {
    lugar = (lugar + sentido + total) % total
    if (!sairam[lugar]) return lugar
  }
  return de
}

/** Quantas cartas cada lugar tem: é tudo o que os outros sabem de uma mão. */
export function quantidades(mesa: MesaDeCartas): number[] {
  return mesa.maos.map((mao) => mao.length)
}

/** Todas as cartas da mesa, para conferir que nenhuma sumiu nem se repetiu. */
export function cartasDaMesa(mesa: MesaDeCartas): Carta[] {
  return [...mesa.maos.flat(), ...mesa.monte, ...mesa.descarte]
}
