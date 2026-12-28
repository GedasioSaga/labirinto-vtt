/**
 * A MÁQUINA DE PACHINKO, passo a passo: a mola, as bolas, as bocas, os três números e a festa. O mestre e a página dela rodam
 * ESTA função, com os mesmos números, e chegam ao mesmo estado (`conferencia`).
 *
 * O TEMPO ANDA EM TRECHOS de uma bola. A página diz a força; só depois o mestre sorteia a semente daquele trecho, roda, guarda a
 * conta e devolve força e semente. Ninguém conhece o futuro, porque ele ainda não foi sorteado. Dos três números, o trecho leva
 * só os que param nele: a chance e o que ainda gira ficam com o mestre (`casa.ts`).
 *
 * O DINHEIRO anda em quintos de ficha: uma aposta são cinco bolas, e cada bola custa a aposta em quintos. Tudo é inteiro.
 */
import { criarSorteio, type Sorteio } from '../../../lib/jogosDeMesa/sorteio'
import type { FestaGuardada } from '../../../types/mapa/cassino'
import { bolaNova, foiAoRalo, moverBolas, PASSOS_POR_SEGUNDO, type Bola, type OndeBateu } from './fisica'
import { BOCAS, LUGAR_DA_BOCA, mesaCom, type Boca } from './mesa'
import type { EscolhasDoPachinko } from './opcoes'

export const BOLAS_POR_APOSTA = 5
export const FORCA_MAXIMA = 100
/** Quantos giros esperam a vez atrás do que está na tela. */
export const RESERVAS_MAX = 4
/** O que os três números mostram. */
export const NUMEROS_DA_TELA = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const
export const NUMERO_DA_SORTE = 7
/** Os três iguais que a tabela de prêmios mostra na festa curta. */
export const TRINCA_DO_EXEMPLO = 3

const passos = (segundos: number): number => Math.round(segundos * PASSOS_POR_SEGUNDO)
/** Quando cada número para, desde o começo do giro. */
export const PARADAS = [passos(1.6), passos(2.2), passos(2.8)] as const
/** Com os dois primeiros iguais, o terceiro demora isto a mais. */
export const SUSPENSE = passos(3.5)
/** O resultado fica à vista antes do próximo giro. */
export const A_VISTA = passos(0.4)

/** O portão abre depois da frase da festa, e entre uma abertura e outra. */
export const ABRE_EM = passos(2)
export const REABRE_EM = passos(0.8)
export const BOLAS_POR_ABERTURA = 6
export const ABERTO = passos(20)
/** A trinca que não é de setes abre o portão um terço das vezes. */
const PARTE_DA_CURTA = 3

export type FestaDoPachinko = 'grande' | 'curta'
/** Quantas vezes o portão abre em cada festa. */
export const aberturasDaFesta = (tipo: FestaDoPachinko, aberturas: number): number => (tipo === 'grande' ? aberturas : Math.max(1, Math.round(aberturas / PARTE_DA_CURTA)))

export type RegrasDoPachinko = Pick<EscolhasDoPachinko, 'ritmo' | 'peso' | 'quique' | 'folga' | 'meio' | 'lados' | 'portao' | 'aberturas'>

export interface GiroDosNumeros {
  passo: number
  /** Os que já pararam, da esquerda para a direita. */
  numeros: number[]
}

export interface FestaNaMesa {
  tipo: FestaDoPachinko
  /** Quantas vezes o portão ainda abre, contando a de agora. */
  aberturas: number
  /** Em quantas ela começou: o mestre pode mudar o número da máquina no meio, e esta festa não muda. */
  de: number
  /** Bolas que entraram nesta abertura. */
  entraram: number
  /** Desde que abriu; negativo = ainda vai abrir. */
  passo: number
  /** Quanto cada bola desta festa vale: o preço de quando ela saiu. */
  valor: number
  /** O que ela já pagou, em quintos. */
  ganhou: number
  /** O número dos três iguais que a abriram, na curta. */
  trinca?: number
}

export interface EstadoDaMaquina {
  regras: RegrasDoPachinko
  /** A aposta, em fichas: cinco bolas. É também o preço de uma bola, em quintos de ficha. */
  valor: number
  /** Quantos trechos já rodaram. */
  n: number
  /** As fichas dela, em quintos, como esta mesa as mostra: a bola que ainda cai não pagou nada. */
  quintos: number
  bolas: Bola[]
  reservas: number
  giro: GiroDosNumeros | null
  festa: FestaNaMesa | null
}

/** Um pedaço do jogo, do tempo de uma bola. É o que o mestre manda, e basta para a página chegar ao mesmo lugar. */
export interface Trecho {
  n: number
  semente: number
  /** `null` = nenhuma bola saiu. */
  forca: number | null
  valor: number
  /** As fichas no começo do trecho, em quintos: o mestre pode ter mexido nelas. */
  quintos: number
  /** Os números que param neste trecho, na ordem. */
  numeros: readonly number[]
  /** Ela não pode lançar agora (a cena em pausa, a peça longe): o que está no ar cai, e a festa espera. */
  festaEspera?: true
}

export type EventoDaMaquina =
  | { tipo: 'soltou'; forca: number }
  | { tipo: 'bateu'; onde: OndeBateu; forca: number; x: number; y: number; prego: number }
  | { tipo: 'entrou'; boca: Boca; ganhou: number }
  | { tipo: 'girou' }
  | { tipo: 'parouNumero'; qual: number; numero: number }
  /** Os dois primeiros iguais: o terceiro demora. */
  | { tipo: 'quase' }
  | { tipo: 'festa'; festa: FestaDoPachinko }
  | { tipo: 'abriu' }
  | { tipo: 'fechou' }
  | { tipo: 'fim'; festa: FestaDoPachinko; ganhou: number }
export type AoAcontecer = (evento: EventoDaMaquina) => void

export const maquinaVazia = (regras: RegrasDoPachinko, valor: number, quintos: number): EstadoDaMaquina => ({ regras, valor, n: 0, quintos, bolas: [], reservas: 0, giro: null, festa: null })

/** Uma festa que já vinha de antes: o portão abre de novo, do ponto em que ela estava. A guardada por versão antiga conta do que falta. */
export const festaDeVolta = (guardada: FestaGuardada): FestaNaMesa => ({ ...guardada, de: guardada.de ?? guardada.aberturas, passo: -ABRE_EM, ganhou: guardada.ganhou ?? 0 })

/** Os três iguais que abriram a festa. A curta guardada sem eles mostra os do exemplo da tabela de prêmios. */
export const trincaDaFesta = ({ tipo, trinca }: Pick<FestaNaMesa, 'tipo' | 'trinca'>): number => (tipo === 'grande' ? NUMERO_DA_SORTE : (trinca ?? TRINCA_DO_EXEMPLO))

/** Nada caindo, girando nem esperando: só aqui se troca a aposta ou a regra. */
export const vazia = ({ bolas, reservas, giro, festa }: EstadoDaMaquina): boolean => bolas.length === 0 && reservas === 0 && giro === null && festa === null

/** Só a festa na mesa: nada cai nem gira, e o que falta é ela lançar. */
export const soAFesta = ({ bolas, giro, festa }: Pick<EstadoDaMaquina, 'bolas' | 'giro' | 'festa'>): boolean => festa !== null && bolas.length === 0 && giro === null

export const portaoAberto = ({ festa }: Pick<EstadoDaMaquina, 'festa'>): boolean => festa !== null && festa.passo >= 0

/** Quantos passos tem um trecho nesta mesa. */
export const passosDoTrecho = ({ ritmo }: Pick<RegrasDoPachinko, 'ritmo'>): number => Math.round((ritmo * PASSOS_POR_SEGUNDO) / 100)

/** A trinca que está parada na tela, se for uma. */
function festaDosNumeros([a, b, c]: readonly number[]): FestaDoPachinko | null {
  if (a !== b || b !== c) return null
  return a === NUMERO_DA_SORTE ? 'grande' : 'curta'
}

/** Quando o número da vez para: o terceiro espera mais se os dois primeiros são iguais. */
export const paradaDoNumero = (qual: number, numeros: readonly number[]): number => PARADAS[qual] + (qual === 2 && numeros[0] === numeros[1] ? SUSPENSE : 0)

function girarNumeros(estado: EstadoDaMaquina, proximoNumero: () => number, aoAcontecer?: AoAcontecer): void {
  const { giro } = estado
  if (giro === null) {
    // Na festa os números esperam: as bolas que caírem no meio continuam guardando giro.
    if (estado.reservas === 0 || estado.festa !== null) return
    estado.reservas--
    estado.giro = { passo: 0, numeros: [] }
    aoAcontecer?.({ tipo: 'girou' })
    return
  }
  giro.passo++
  const qual = giro.numeros.length
  if (qual < PARADAS.length) {
    if (giro.passo < paradaDoNumero(qual, giro.numeros)) return
    const numero = proximoNumero()
    giro.numeros.push(numero)
    aoAcontecer?.({ tipo: 'parouNumero', qual, numero })
    if (qual === 1 && giro.numeros[0] === numero) aoAcontecer?.({ tipo: 'quase' })
    if (qual < PARADAS.length - 1) return
    const tipo = festaDosNumeros(giro.numeros)
    if (tipo === null) return
    estado.giro = null
    const aberturas = aberturasDaFesta(tipo, estado.regras.aberturas)
    estado.festa = { tipo, aberturas, de: aberturas, entraram: 0, passo: -ABRE_EM, valor: estado.valor, ganhou: 0, ...(tipo === 'curta' ? { trinca: numero } : {}) }
    aoAcontecer?.({ tipo: 'festa', festa: tipo })
    return
  }
  if (giro.passo >= paradaDoNumero(2, giro.numeros) + A_VISTA) estado.giro = null
}

/**
 * O portão só gasta o tempo dele com quem pode lançar: aberto, ele espera quem o mestre diz que não pode (`espera`), e quem não tem
 * fichas para a próxima bola, depois que a última caiu. Cheio, fecha do mesmo jeito.
 */
function andarFesta(estado: EstadoDaMaquina, espera: boolean, aoAcontecer?: AoAcontecer): void {
  const { festa, bolas, quintos, valor } = estado
  if (festa === null) return
  const semBola = bolas.length === 0 && quintos < valor
  if (festa.passo >= 0 && festa.entraram < BOLAS_POR_ABERTURA && (espera || semBola)) return
  festa.passo++
  if (festa.passo === 0) aoAcontecer?.({ tipo: 'abriu' })
  if (festa.passo < 0 || (festa.entraram < BOLAS_POR_ABERTURA && festa.passo < ABERTO)) return
  aoAcontecer?.({ tipo: 'fechou' })
  festa.aberturas--
  festa.entraram = 0
  festa.passo = -REABRE_EM
  if (festa.aberturas > 0) return
  estado.festa = null
  aoAcontecer?.({ tipo: 'fim', festa: festa.tipo, ganhou: festa.ganhou })
}

/** Em que boca a bola caiu neste passo. */
function bocaDaBola(bola: Bola, yAntes: number, aberto: boolean): Boca | null {
  for (const boca of BOCAS) {
    const { x, y, meia } = LUGAR_DA_BOCA[boca]
    if (yAntes < y && bola.y >= y && bola.x >= x - meia && bola.x <= x + meia && (boca !== 'portao' || aberto)) return boca
  }
  return null
}

function pagar(estado: EstadoDaMaquina, boca: Boca, aoAcontecer?: AoAcontecer): void {
  const { regras, festa } = estado
  const daFesta = boca === 'portao' && festa !== null
  const bolas = boca === 'meio' ? regras.meio : boca === 'portao' ? regras.portao : regras.lados
  const ganhou = bolas * (daFesta ? festa.valor : estado.valor)
  estado.quintos += ganhou
  if (daFesta) {
    festa.entraram++
    festa.ganhou += ganhou
  }
  if (boca === 'meio') estado.reservas = Math.min(RESERVAS_MAX, estado.reservas + 1)
  aoAcontecer?.({ tipo: 'entrou', boca, ganhou })
}

/** Um passo da máquina inteira. Mexe no estado no lugar. `proximoNumero` só é chamado na hora em que um número para. */
export function umPasso(estado: EstadoDaMaquina, sorte: Sorteio, proximoNumero: () => number, aoAcontecer?: AoAcontecer, festaEspera = false): void {
  const { bolas, regras } = estado
  const antes = bolas.map(({ y }) => y)
  moverBolas(bolas, mesaCom(regras.folga), regras, sorte, aoAcontecer === undefined ? undefined : (bola, forca, onde, prego) => {
    if (forca > 0) aoAcontecer({ tipo: 'bateu', onde, forca, x: bola.x, y: bola.y, prego })
  })
  let sairam = false
  const ficam = bolas.filter((bola, i) => {
    const boca = bocaDaBola(bola, antes[i], portaoAberto(estado))
    if (boca !== null) pagar(estado, boca, aoAcontecer)
    const sai = boca !== null || foiAoRalo(bola)
    sairam ||= sai
    return !sai
  })
  if (sairam) estado.bolas = ficam
  andarFesta(estado, festaEspera, aoAcontecer)
  girarNumeros(estado, proximoNumero, aoAcontecer)
}

/** O começo do trecho: as fichas e a aposta que o mestre diz, e a bola, se a mola soltou. Devolve a sorte dos passos dele. */
export function comecarTrecho(estado: EstadoDaMaquina, { n, semente, forca, valor, quintos }: Omit<Trecho, 'numeros'>, aoAcontecer?: AoAcontecer): Sorteio {
  const sorte = criarSorteio(semente)
  estado.n = n
  estado.valor = valor
  estado.quintos = quintos
  if (forca !== null) {
    estado.quintos -= valor
    estado.bolas.push(bolaNova(n, forca, estado.regras, sorte))
    aoAcontecer?.({ tipo: 'soltou', forca })
  }
  return sorte
}

/** O trecho inteiro de uma vez: o mestre roda assim, e a página, quando volta de outra aba. */
export function andarTrecho(estado: EstadoDaMaquina, trecho: Omit<Trecho, 'numeros'>, proximoNumero: () => number, aoAcontecer?: AoAcontecer): void {
  const sorte = comecarTrecho(estado, trecho, aoAcontecer)
  for (let passo = passosDoTrecho(estado.regras); passo > 0; passo--) umPasso(estado, sorte, proximoNumero, aoAcontecer, trecho.festaEspera === true)
}

const palavras = new Uint32Array(2)
const decimal = new Float64Array(palavras.buffer)

/** Um número só que resume o estado, até o último bit de cada bola. A página o compara com o do mestre: diferente, ela pede a foto. */
export function conferencia({ valor, n, quintos, bolas, reservas, giro, festa }: EstadoDaMaquina): number {
  let soma = 0x811c9dc5
  const juntar = (numero: number): void => {
    // `+ 0` tira o zero negativo, que o JSON da foto perde.
    decimal[0] = numero + 0
    soma = Math.imul(soma ^ palavras[0], 0x01000193)
    soma = Math.imul(soma ^ palavras[1], 0x01000193)
  }
  for (const numero of [valor, n, quintos, reservas, bolas.length]) juntar(numero)
  for (const bola of bolas) for (const numero of [bola.n, bola.x, bola.y, bola.vx, bola.vy, bola.idade]) juntar(numero)
  if (giro !== null) for (const numero of [giro.passo, ...giro.numeros]) juntar(numero)
  if (festa !== null) for (const numero of [festa.tipo === 'grande' ? 1 : 2, festa.aberturas, festa.entraram, festa.passo, festa.valor, festa.ganhou]) juntar(numero)
  return soma >>> 0
}
