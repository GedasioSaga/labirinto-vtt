import { novoCartao, novoPersonagem, type CartaoDaFicha, type Personagem } from '../personagem'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'
import { CAMPO_DO_CARTAO, type CampoDaSaude } from './saude'

/**
 * As fichas de mentira do "Corrigir em lote": 40 fichas inventadas com 300
 * textos que a batalha não lê, de 12 ideias, 25 cartas por ideia. O id da
 * carta diz a ideia ("usos-07"): o teste confere que nenhum grupo mistura duas.
 */

export const FICHAS_DO_KIT = 40
export const CARTAS_POR_IDEIA = 25

interface IdeiaDoKit {
  campo: CampoDaSaude
  /** O texto da carta `n` (0 a 24): a mesma ideia escrita de jeitos diferentes, com o número e o atributo dela. */
  texto: (n: number) => string
}

const ATRIBUTOS = ['Força', 'Agilidade', 'Percepção'] as const
const ABREVIADOS = ['FOR.', 'AGI.', 'PER.'] as const
const POR_EXTENSO = ['duas', 'três', 'quatro'] as const

const um = <T>(lista: readonly T[], n: number): T => lista[n % lista.length]

/** O número da carta `n` nas ideias que contam vezes ou turnos: 2, 3 ou 4. */
export const contagemDaCarta = (n: number): number => 2 + (n % 3)
/** O número da carta `n` nas ideias de custo e de dano. */
export const valorDaCarta = (n: number): number => 10 + n
export const atributoDaCarta = (n: number): string => um(ATRIBUTOS, n)

export const IDEIAS = {
  usos: { campo: 'tempo', texto: (n) => um([`Só ${contagemDaCarta(n)} vezes por batalha`, `Pode usar ${contagemDaCarta(n)} vezes em cada luta`, `até ${um(POR_EXTENSO, n)} vezes por combate`, `${contagemDaCarta(n)} vezes por batalha, no máximo`], n) },
  recarga: { campo: 'tempo', texto: (n) => um([`Espera ${contagemDaCarta(n)} turnos para usar de novo`, `espera ${contagemDaCarta(n)} rodadas pra usar de novo`], n) },
  descanso: { campo: 'tempo', texto: (n) => um(['Só depois de um descanso longo', 'só após descanso longo'], n) },
  acaoSemA: { campo: 'acao', texto: (n) => um(['ção Bônus', 'cao simples', 'ção Completa'], n) },
  bonus: { campo: 'acao', texto: (n) => um(['Usa a ação bônus do turno', 'usa ação bônus no turno'], n) },
  frase: { campo: 'custo', texto: (n) => um(['Seguir todas as condições do ritual', 'seguir as condições do ritual'], n) },
  sp: { campo: 'custo', texto: (n) => um([`Gasta ${valorDaCarta(n)} de SP no total`, `gasta ${valorDaCarta(n)} SP no total.`], n) },
  vida: { campo: 'custo', texto: (n) => um([`Perde ${valorDaCarta(n)} de vida ao usar`, `perde ${valorDaCarta(n)} HP ao usar`], n) },
  abreviacao: { campo: 'dano', texto: (n) => `${um(ABREVIADOS, n)} + ${valorDaCarta(n)}` },
  dado: { campo: 'dano', texto: (n) => `${contagemDaCarta(n)}d6 + ${valorDaCarta(n)}` },
  escudo: { campo: 'dano', texto: (n) => `${atributoDaCarta(n)} + ${valorDaCarta(n)} (ignora escudo)` },
  conta: { campo: 'dano', texto: (n) => um([`${valorDaCarta(n)} de dano mais a ${atributoDaCarta(n)}`, `${valorDaCarta(n)} de dano mais ${atributoDaCarta(n)} dele`], n) },
} as const satisfies Record<string, IdeiaDoKit>

export type NomeDaIdeia = keyof typeof IDEIAS
export const NOMES_DAS_IDEIAS = Object.keys(IDEIAS) as NomeDaIdeia[]

/** "usos-07" = "usos". */
export const ideiaDaCarta = (cartaoId: string): string => cartaoId.split('-')[0]
/** "usos-07" = 7. */
export const numeroDaCarta = (cartaoId: string): number => Number(cartaoId.split('-')[1])

/** A carta `n` da ideia: só o campo dela preenchido. */
export function cartaDoKit(ideia: NomeDaIdeia, n: number): CartaoDaFicha {
  const { campo, texto } = IDEIAS[ideia]
  return { ...novoCartao(`Golpe ${ideia} ${n + 1}`), id: `${ideia}-${String(n).padStart(2, '0')}`, campos: { [CAMPO_DO_CARTAO[campo]]: texto(n), descricao: 'Um golpe inventado.' } }
}

/** Uma ficha com estas cartas nas Habilidades. */
export function fichaDoKit(id: string, nome: string, cartas: CartaoDaFicha[]): Personagem {
  return { ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', nome), id, recursos: { hp: 300, sp: 100 }, maximos: { hp: 300, sp: 100 }, abas: { habilidades: cartas } }
}

/** Uma ficha para cada texto, com uma carta só ("carta-0", "carta-1"...). */
export const fichasComTextos = (campo: CampoDaSaude, textos: readonly string[]): Personagem[] =>
  textos.map((texto, n) => fichaDoKit(`ficha-${n}`, `Marujo ${n + 1}`, [{ ...novoCartao(`Golpe ${n + 1}`), id: `carta-${n}`, campos: { [CAMPO_DO_CARTAO[campo]]: texto, descricao: 'Um golpe inventado.' } }]))

/** As 40 fichas com os 300 textos, espalhados de ficha em ficha; uma carta de cada 10 mora dentro de uma transformação. */
export function fichasDoKit(): Personagem[] {
  const porFicha: CartaoDaFicha[][] = Array.from({ length: FICHAS_DO_KIT }, () => [])
  const todas = NOMES_DAS_IDEIAS.flatMap((ideia) => Array.from({ length: CARTAS_POR_IDEIA }, (_, n) => cartaDoKit(ideia, n)))
  todas.forEach((carta, i) => porFicha[i % FICHAS_DO_KIT].push(carta))
  return porFicha.map((cartas, i) => {
    const ficha = fichaDoKit(`ficha-${i}`, `Marujo ${i + 1}`, cartas)
    if (i % 10 !== 0) return ficha
    const [primeira, ...resto] = cartas
    return { ...ficha, abas: { habilidades: resto, transformacoes: [{ ...novoCartao('Forma de Bruma'), id: `forma-${i}`, subcartoes: [primeira] }] } }
  })
}
