import { novoCartao, novoPersonagem, type CartaoDaFicha, type Personagem } from '../personagem'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'
import type { IdDaOpcao } from './respostasDaSaude'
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

interface FamiliaDeSentido {
  nome: string
  campo: CampoDaSaude
  /** A frase de comparação, e a resposta que ela traz marcada (`null` = nenhuma). */
  certa: string
  palpite: IdDaOpcao | null
  /** A mesma ideia com outras palavras ou outro número: fica na mesma pergunta. */
  iguais: readonly string[]
  /** Quase as mesmas palavras e outra regra: nunca na pergunta da `certa`, e nunca com resposta marcada. */
  destoam: readonly string[]
}

/** O que muda o sentido de uma frase da ficha, por família. Textos inventados, e nenhum deles a batalha lê sozinha. */
export const FAMILIAS_DE_SENTIDO: readonly FamiliaDeSentido[] = [
  {
    nome: 'SP: gasta, devolve, ganha, rouba',
    campo: 'custo',
    certa: 'Gasta 10 de SP no total',
    palpite: 'custoSp',
    iguais: ['gasta 12 SP no total.', 'Custa 15 de SP', '20 de SP por uso'],
    destoam: ['Devolve 10 de SP no total', 'Recupera 10 de SP no total', 'Ganha 10 de SP no total', 'Rouba 10 de SP no total', 'Reduz 10 de SP no total', 'Empresta 10 de SP no total', 'Dá 10 de SP no total', '10 de SP para ele', '+10 de SP'],
  },
  {
    nome: 'SP: condição, negação, fração e número que depende',
    campo: 'custo',
    certa: 'Gasta 10 de SP',
    palpite: 'custoSp',
    iguais: ['Consome 12 SP'],
    destoam: [
      'Gasta 10 de SP se estiver molhado',
      'Só gasta 10 de SP quando chove',
      'Gasta 10 de SP, a menos que esteja no mar',
      'Gasta 10 de SP enquanto voa',
      'Gasta 10 de SP no mar',
      'Não gasta 10 de SP',
      'Pode gastar 10 de SP',
      'Gasta metade de 10 de SP',
      'Gasta o dobro de 10 de SP',
      'Gasta 10 por cento de SP',
      'Gasta até 10 de SP',
      'Gasta 10 de SP a mais',
      'Gasta uns 10 de SP',
      'Gasta 10 de SP por aliado',
      'Gasta 10 de SP por nível',
      'Gasta 10 de SP?',
    ],
  },
  {
    nome: 'Custo sem número',
    campo: 'custo',
    certa: 'Seguir as condições do ritual',
    palpite: 'regra:custoComFrase',
    iguais: ['Seguir todas as condições do ritual'],
    destoam: [
      'metade do SP que sobrou',
      'Não gasta SP se estiver molhado',
      'Todo o SP que ele tem',
      'Gasta dez de SP',
      'Igual ao nível do alvo',
      'O dobro da outra técnica',
      'O mesmo da outra técnica',
      'Seguir metade das condições do ritual',
      'Não seguir as condições do ritual',
      'Seguir as condições do ritual se estiver molhado',
      'Sem custo se errar',
      'Nenhum aliado perto',
    ],
  },
  {
    nome: 'HP',
    campo: 'custo',
    certa: 'Perde 15 de vida ao usar',
    palpite: 'custoHp',
    iguais: ['perde 20 HP ao usar'],
    destoam: ['Perde a vez e 15 de vida ao usar', 'Recupera 15 de vida ao usar', 'Rouba 15 de vida ao usar', 'O alvo perde 15 de vida ao usar', 'Perde 15 de vida ao usar se errar', 'Não perde 15 de vida ao usar', 'Perde até 15 de vida ao usar', 'HP < 15', 'Com menos de 15 de vida'],
  },
  {
    nome: 'Por turno',
    campo: 'custo',
    certa: 'Gasta 10 de SP a cada turno',
    palpite: 'custoPorTurno',
    iguais: ['gasta 12 SP em cada rodada', 'Gasta 15 de SP todos os turnos'],
    destoam: ['Gasta 10 de SP no turno em que usa', 'Devolve 10 de SP a cada turno', 'Gasta 10 de SP a cada turno do inimigo', 'Gasta 10 de SP a cada turno enquanto voa', 'Gasta 10 de SP no fim de cada turno', 'Não gasta 10 de SP a cada turno'],
  },
  {
    nome: 'Vezes por batalha',
    campo: 'tempo',
    certa: 'Só 3 vezes por batalha',
    palpite: 'usos',
    iguais: ['até duas vezes por combate', 'Pode usar 4 vezes em cada luta', 'Dá para usar 3 vezes por batalha', '2 vezes por batalha, no máximo'],
    destoam: ['3 vezes por batalha se estiver molhado', 'Nunca 3 vezes por batalha', 'Pelo menos 3 vezes por batalha', 'Depois de 3 vezes na batalha', 'Recarrega 3 vezes por batalha', '3 vezes por batalha em cada aliado', '3 vezes por batalha por nível', '3 vezes na vida', '3 vezes cada'],
  },
  {
    nome: 'Turnos de espera',
    campo: 'tempo',
    certa: 'Espera 3 turnos para usar de novo',
    palpite: 'recarga',
    iguais: ['espera 2 rodadas pra usar de novo', 'Espera 4 turnos depois de usar'],
    destoam: ['Não espera 3 turnos para usar de novo', 'Espera 3 turnos para usar de novo se errar', 'Espera até 3 turnos para usar de novo', 'Espera 3 turnos a menos para usar de novo', 'O inimigo espera 3 turnos para usar de novo', 'Espera metade dos 3 turnos para usar de novo', 'Espera 3 turnos por aliado', 'Dura 3 turnos'],
  },
  {
    nome: 'Duração, e em quem',
    campo: 'tempo',
    certa: 'Dura 3 turnos no alvo',
    palpite: null,
    iguais: ['dura 2 rodadas no alvo'],
    destoam: ['Dura 3 turnos no aliado', 'Dura 3 turnos no inimigo', 'Dura 3 turnos em todos os alvos', 'Dura até 3 turnos no alvo', 'Não dura 3 turnos no alvo', 'Espera 3 turnos no alvo', 'Dura 3 dias no alvo'],
  },
  {
    nome: 'Sem espera',
    campo: 'tempo',
    certa: 'Sempre',
    palpite: 'semEspera',
    iguais: [],
    destoam: ['Sempre que cair', 'Livre para aliados', 'Sem recarga no mar', 'Depois do Overload'],
  },
  {
    nome: 'Dano em palavras',
    campo: 'dano',
    certa: '10 de dano mais a Força dele',
    palpite: null,
    iguais: ['Causa 12 de dano + Agilidade', 'Dá 15 de dano mais Força'],
    destoam: ['Cura 10 mais a Força dele', '10 de dano - Força dele', '10 de dano menos a Força dele', '10 de dano mais metade da Força dele', '10 de dano mais a Força do alvo', '10 de dano mais a Força dele se errar', '10 de dano por turno mais a Força dele', 'Leva 10 de dano mais a Força dele'],
  },
  {
    nome: 'Dano com dado',
    campo: 'dano',
    certa: '2d6 + 10',
    palpite: 'regra:dadoNaMedia',
    iguais: ['3d6 + 12'],
    destoam: ['Cura 2d6 + 10', '2d6 + 10 se errar', '2d6 + 10 enquanto queimar', '2d6 + 10 por aliado', 'metade de 2d6 + 10', 'Não dá 2d6 + 10'],
  },
  {
    nome: 'Ação',
    campo: 'acao',
    certa: 'Usa a ação bônus do turno',
    palpite: 'acao:bonus',
    iguais: ['Gasta ação bônus'],
    destoam: ['Não usa a ação bônus do turno', 'Usa a ação bônus do turno se errar', 'Devolve a ação bônus do turno', 'Usa a ação bônus do aliado', 'Usa metade da ação bônus do turno', 'Pode usar a ação bônus do turno', 'Dá uma ação bônus', 'Ação bônus para ele', 'Usa a ação bônus no mar'],
  },
]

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
