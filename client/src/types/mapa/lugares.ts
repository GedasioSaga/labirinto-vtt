/**
 * LUGARES PRONTOS (30/12/2026; os oito últimos, 31/12/2026): o parque de diversões, o circo, o museu e os outros que o mestre põe com um botão. O lugar é feito das
 * peças de sempre (chão, parede, sala, objeto, árvore, água e gente); aqui fica só a lista do que ele pôs, para poder refazer e tirar.
 * É do mestre: nunca vai ao jogador (`lib/nevoa/pacoteDoRecorte.ts`).
 */
import type { CasaLeve } from './cidade'
import type { CrescimentoDoMapa } from './marinha'
import type { NoPiso } from './pisos'

export const TIPOS_DE_LUGAR = ['parque', 'circo', 'jardim', 'teatroAberto', 'teatroFechado', 'arena', 'mirante', 'termas', 'praia', 'zoologico', 'museu', 'feiraNoturna', 'estadio', 'pistaDeCorrida'] as const
export type TipoDePasseio = (typeof TIPOS_DE_LUGAR)[number]
/** Os do dieselpunk (31/12/2026), à parte: a cidade só sorteia os de passeio (`regras/lugares/naCidade.ts`). */
export const TIPOS_DO_DIESELPUNK = ['fabricaDeMotores', 'usina', 'refinaria', 'estacaoDeManobra', 'arranhaCeu', 'bunker'] as const
export type TipoDoDieselpunk = (typeof TIPOS_DO_DIESELPUNK)[number]
/** Os do frostpunk (31/12/2026), à parte pelo mesmo motivo. */
export const TIPOS_DO_FROSTPUNK = ['pracaDoGerador', 'minaDeCarvao', 'estufaERefeitorio', 'casaDasCaldeiras', 'postoNaNevasca', 'portaoDaCidade'] as const
export type TipoDoFrostpunk = (typeof TIPOS_DO_FROSTPUNK)[number]
export const TODOS_OS_LUGARES = [...TIPOS_DE_LUGAR, ...TIPOS_DO_DIESELPUNK, ...TIPOS_DO_FROSTPUNK] as const
/** As cenas prontas da ferramenta Chão (na lista dos lugares desde 01/01/2027), à parte: cada uma é feita à mão, e não por uma planta com semente (`regras/cenaPronta/cenas.ts`). */
export const TIPOS_DE_CENA = ['baseNoCeu', 'baseDeTransmissao', 'quadraDieselpunk', 'bairroDoGerador'] as const
export type TipoDeCena = (typeof TIPOS_DE_CENA)[number]
/** Tudo o que pode estar na lista de lugares do mapa. */
export const TODOS_OS_TIPOS = [...TODOS_OS_LUGARES, ...TIPOS_DE_CENA] as const
export type TipoDeLugar = (typeof TODOS_OS_TIPOS)[number]
export const ehCena = (tipo: TipoDeLugar): tipo is TipoDeCena => TIPOS_DE_CENA.some((t) => t === tipo)
export const ehDoDieselpunk = (tipo: TipoDeLugar): tipo is TipoDoDieselpunk => TIPOS_DO_DIESELPUNK.some((t) => t === tipo)
export const ehDoFrostpunk = (tipo: TipoDeLugar): tipo is TipoDoFrostpunk => TIPOS_DO_FROSTPUNK.some((t) => t === tipo)
/** Os lugares de máquina: têm estado (funcionando, parado, em ruína) e hora, e vêm sem gente. */
export const temEstado = (tipo: TipoDeLugar): tipo is TipoDoDieselpunk | TipoDoFrostpunk => ehDoDieselpunk(tipo) || ehDoFrostpunk(tipo)

export const TAMANHOS_DO_LUGAR = ['pequeno', 'medio', 'grande'] as const
export type TamanhoDoLugar = (typeof TAMANHOS_DO_LUGAR)[number]

export const GENTES_DO_LUGAR = ['nenhuma', 'pouca', 'media', 'cheia'] as const
export type GenteDoLugar = (typeof GENTES_DO_LUGAR)[number]

/** As cores do lugar, em pares que combinam: o pano (lona, toldo, estofado) e o detalhe. */
export const CORES_DO_LUGAR = ['vinho', 'azul', 'verde', 'ocre', 'roxo', 'cinza'] as const
export type CorDoLugar = (typeof CORES_DO_LUGAR)[number]

/** Para que lado do mapa a entrada dá: sul, oeste, norte ou leste, em quartos de volta no sentido do relógio. */
export const ENTRADAS_DO_LUGAR = [0, 1, 2, 3] as const
export type EntradaDoLugar = (typeof ENTRADAS_DO_LUGAR)[number]

/** Como está o lugar: as máquinas andando, tudo desligado (no frostpunk, apagado e congelado), ou quebrado, com entulho e sem um dos tetos. */
export const ESTADOS_DO_LUGAR = ['funcionando', 'parada', 'emRuina'] as const
export type EstadoDoLugar = (typeof ESTADOS_DO_LUGAR)[number]

export const HORAS_DO_LUGAR = ['dia', 'noite'] as const
export type HoraDoLugar = (typeof HORAS_DO_LUGAR)[number]

/** Quanta neve o lugar do frostpunk tem no chão, nos cantos e nos telhados. */
export const NEVES_DO_LUGAR = ['nenhuma', 'pouca', 'media', 'muita'] as const
export type NeveDoLugar = (typeof NEVES_DO_LUGAR)[number]

/** O mais que o mestre pode pedir de chaminés. */
export const TETO_DE_CHAMINES = 6

export const PECAS_DO_LUGAR = ['chao', 'sala', 'parede', 'objeto', 'arvore', 'agua', 'gente', 'escada', 'plataforma', 'trilho', 'trem', 'risco'] as const
export type TipoDePecaDoLugar = (typeof PECAS_DO_LUGAR)[number]

/** Uma coisa que o lugar pôs no mapa: o tipo dela e o id. */
export interface PecaDoLugar {
  readonly tipo: TipoDePecaDoLugar
  readonly id: string
  /** Ficou de outro arranjo porque o mestre mexeu nela, e a planta de hoje não a tem: anda, tranca e sai com o lugar, e Refazer a guarda. Sempre no fim da lista. */
  readonly doMestre?: true
}

/** Um beco do bairro que parou na beira do lugar, como ele era antes. */
export interface BecoCortado {
  readonly id: string
  readonly bairro: number
  readonly chave: number
  /** Em casas da grade da cidade. */
  readonly largura: number
  /** Os pontos do Caminho, em px de mundo: x e y seguidos. */
  readonly p: readonly number[]
  /** Os pedaços que ficaram no chão, do lado de fora do lugar. */
  readonly partes: readonly string[]
}

/** O que a cidade abriu para o lugar caber dentro da muralha. Volta quando ele sai. */
export interface QuarteiraoAberto {
  readonly casas: readonly CasaLeve[]
  readonly becos: readonly BecoCortado[]
}

/** O que uma cena pronta muda na cena do mestre: o fundo do lado de fora, a hora fixa, e a fumaça ou a neve do Ambiente. */
export const POSTOS_DA_CENA = ['fundo', 'hora', 'ar'] as const
export type PostoDaCena = (typeof POSTOS_DA_CENA)[number]

/** O que o mestre escolhe antes de pôr. */
export interface EscolhasDoLugar {
  readonly tipo: TipoDeLugar
  readonly tamanho: TamanhoDoLugar
  readonly cor: CorDoLugar
  readonly entrada: EntradaDoLugar
  readonly gente: GenteDoLugar
  readonly semente: number
  /** Só os do dieselpunk: quantas chaminés (0 a 6). Ausente = as de fábrica do tamanho. */
  readonly chamines?: number
  /** Só os do dieselpunk e os do frostpunk. Ausente = funcionando. */
  readonly estado?: EstadoDoLugar
  /** Só os do dieselpunk, os do frostpunk e as cenas prontas: de dia o letreiro, os faróis, os postes e o holofote nascem apagados. Ausente = acesos. */
  readonly hora?: HoraDoLugar
  /** Só os do frostpunk. Ausente = média. */
  readonly neve?: NeveDoLugar
  /** Só os do frostpunk: até quantas casas o gerador e as torres derretem a neve. Ausente = o de fábrica de cada peça. */
  readonly calor?: number
}

export interface LugarNoMapa extends EscolhasDoLugar, NoPiso {
  readonly id: string
  /** O canto de cima e da esquerda, em px de mundo. */
  readonly x: number
  readonly y: number
  /** O tamanho, em px de mundo, já com a entrada virada. */
  readonly largura: number
  readonly altura: number
  /** O objeto que mostra o nome (o letreiro da entrada). Ausente = o mestre apagou a placa. */
  readonly placa?: string
  readonly pecas: readonly PecaDoLugar[]
  /** Posto pela cidade ("Pontos turísticos"): sai e volta com ela. */
  readonly daCidade?: true
  /** A praia que nasceu na beira de um mar que já existia: ela não traz a própria faixa de água. */
  readonly noMar?: true
  /** As casas e os becos que abriram espaço. Ausente = ele nasceu em terreno livre. */
  readonly abriu?: QuarteiraoAberto
  /** Só nas cenas prontas: o nome na lista. Elas não têm placa no mapa. */
  readonly nome?: string
  /** Só nas cenas prontas: os lugares que nasceram dentro dela, pelo número de cada um. */
  readonly dentro?: readonly string[]
  /** Só nas cenas prontas: o que ela pôs na cena e volta quando ela sai, se ninguém mudou. */
  readonly pos?: readonly PostoDaCena[]
  /** Só nas cenas prontas: o mapa cresceu para ela caber. */
  readonly cresceu?: CrescimentoDoMapa
}
