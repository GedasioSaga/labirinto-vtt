/**
 * A CAVERNA (29/12/2026): a rocha em que o mestre cava com o mouse. Cada meio quadrado guarda um código (rocha, chão ou
 * nada), em blocos curtos de texto, como o quintal da cidade. A rocha não é parede no mapa: quem a transforma em parede, em
 * desenho e no que a jogadora conhece são as contas de `regras/caverna/`, `texturas/caverna/` e `lib/nevoa/`.
 * Medida em quadrados do mapa em que ela nasceu (`grade`), para mudar o quadriculado depois não encolher caverna nenhuma.
 */
import type { NoPiso } from './pisos'
import type { ManchaDeCelulas, PontoDoRelevo, TrechoDePassagem } from './relevo'

export type RochaDaCaverna = 'cinza' | 'parda' | 'vulcanica' | 'gelo' | 'arenito' | 'cristal'

/** O que os controles do cartão mudam. Nada aqui mexe em onde se pisa. De 0 a 1. */
export interface AparenciaDaCaverna {
  rocha: RochaDaCaverna
  enrugada: number
  pedras: number
  plantas: number
  umidade: number
  /** Cogumelos e raízes, e as pontas de pedra do chão. Ausente = na mesma medida das plantas, como sempre foi. */
  cogumelos?: number
  estalagmites?: number
  /** `#rrggbb`: a rocha pronta tingida de outra cor. Ausente = a cor dela. */
  corDaPedra?: string
  corDoChao?: string
  /** O quanto ela é escura por natureza, com a luz própria à vista. Só desenho: não muda o que se enxerga. Ausente = clara. */
  escuro?: number
  /** `#rrggbb` do escuro. Ausente = o azul fundo de sempre. */
  corDoEscuro?: string
  /** Quantos patamares a beira do abismo mostra antes do escuro. Só desenho. Ausente = o de fábrica. */
  patamares?: number
}

export type TipoDeLigacao = 'tabua' | 'madeira' | 'pedra' | 'corda' | 'escada' | 'rampa'

/** O que liga dois níveis ou as duas bordas do abismo, em quadrados da caverna. As alturas das pontas saem do chão em que elas estão. */
export interface LigacaoDaCaverna {
  /** `c1`, `c2`...: nunca o de uma ponte do relevo. */
  id: string
  que: TipoDeLigacao
  a: PontoDoRelevo
  b: PontoDoRelevo
  largura: number
  /** `#rrggbb`. Ausente = a cor do material. */
  cor?: string
}

/** Quanto vale cada nível, em alturas do relevo. */
export type DegrauDaCaverna = 1 | 2 | 3

/** 16 x 16 quadrados, ou 32 x 32 células. `id` = `coluna,linha`; `p` = os códigos em base64 (`regras/caverna/malha.ts`). */
export interface BlocoDaCaverna {
  id: string
  p: string
}

/** O que nasce solto no chão da caverna, cada um com a sua régua. */
export type TipoDeEnfeite = 'plantas' | 'cogumelos' | 'pedras' | 'estalagmites'
/**
 * As tiradas de uma em uma (01/01/2027): de que sorteio a peça saiu. Cada célula guarda até três bits, um por peça que pode cair nela
 * (`regras/caverna/enfeites.ts`): só a peça do bit some, e as vizinhas ficam.
 */
export type UmaTirada = 'umaPlanta' | 'umaPedra' | 'umaDoMonte' | 'umaDaMao'
/** Cada lista de marcas que a caverna guarda. */
export type EnfeiteDaCaverna = TipoDeEnfeite | UmaTirada

/**
 * O que a mão tirou ou pôs de cada um, por célula: 0 segue a régua, 1 tirado, 2 poucos, 3 muitos (`regras/caverna/enfeites.ts`). É do lugar, e
 * não da planta: vale depois de outro sorteio e de outra rocha. Bloco que falta é todo 0.
 */
export type EnfeitesDaCaverna = { readonly [k in EnfeiteDaCaverna]?: readonly BlocoDaCaverna[] }

export interface CaraDaCaverna {
  /** O quadrado da caverna, em px de mundo. */
  grade: number
  /** O sorteio das dobras, das pedras e das plantas ("Sorteio novo"). */
  grao: number
  aparencia: AparenciaDaCaverna
  /** Ausente = 2. */
  degrau?: DegrauDaCaverna
  enfeites?: EnfeitesDaCaverna
  /** Só no recorte de quem joga: os pedaços de ponte, escada e rampa que ela já viu. */
  passagens?: TrechoDePassagem[]
}

export type TipoDeParte = 'salao' | 'tunel' | 'nivel' | 'abismo'

/** Um pedaço da caverna que se move, gira, cresce e sai depois de feito (`regras/caverna/partes/`). */
export interface ParteDaCaverna {
  /** `p1`, `p2`... */
  id: string
  que: TipoDeParte
  celulas: ManchaDeCelulas
  /** O código do nível, só nele. */
  nivel?: number
  /** O túnel que ainda é o que se puxou: por onde ele passa e a largura, em quadrados. */
  linha?: readonly PontoDoRelevo[]
  largura?: number
  /** O cadeado: nem a mão nem outra caverna pronta mexem nela. */
  trancada?: true
}

/** A caverna de um andar. Bloco que não está na lista é um bloco sem caverna nenhuma. */
export interface CavernaDoMapa extends CaraDaCaverna, NoPiso {
  blocos: readonly BlocoDaCaverna[]
  ligacoes?: LigacaoDaCaverna[]
  /** A rocha é só esta largura, em quadrados, em volta do que se cavou. Ausente = no mapa todo, ou de antes desta escolha. Nunca vai para quem joga. */
  casca?: number
  /** O que se escolhe com um clique, na ordem em que nasceu. Nunca vai para quem joga. */
  partes?: readonly ParteDaCaverna[]
  /** O que haveria sem as partes, só onde é diferente do que se vê (o código 6 = igual). Nunca vai para quem joga. */
  embaixo?: readonly BlocoDaCaverna[]
  /** De que botão ela nasceu: é o que "Outra" troca sem perguntar. Nunca vai para quem joga. */
  pronta?: CavernaPronta
}

export type TipoDaPronta = 'mina' | 'lago' | 'abismo' | 'toca' | 'cristal' | 'forja'
/** Nenhum, o de sempre, mais. */
export type Quanto = 0 | 1 | 2

/** O que o cartão da caverna pronta deixa escolher. */
export interface EscolhasDaPronta {
  /** A largura, em quadrados. */
  tamanho: number
  saloes: Quanto
  /** Água e lava. */
  agua: Quanto
  luz: Quanto
  abismo: Quanto
  niveis: Quanto
  pontes: Quanto
  teias: Quanto
  ossadas: Quanto
  /** Barril, caixa, trilho, minério. */
  pecas: Quanto
}

export interface CavernaPronta {
  tipo: TipoDaPronta
  semente: number
  escolhas: EscolhasDaPronta
  /** Os objetos, as luzes e as águas que nasceram com ela. */
  pecas: readonly string[]
  aguas: readonly string[]
  /** Um resumo de como ela nasceu: se não bate mais, o mestre a mudou, e trocá-la pede um sim. */
  marca: number
  nasceu?: NascimentoDaPronta
}

/**
 * Como ela era antes da mão do mestre, para trocá-la sem perder o que ele mexeu. Entra na primeira mudança, e dos blocos só guarda os que mudaram
 * desde então. Ausente = ninguém mexeu, ou mexeram antes de isto existir.
 */
export interface NascimentoDaPronta extends Pick<CavernaDoMapa, 'aparencia' | 'degrau' | 'ligacoes'> {
  blocos: readonly BlocoDaCaverna[]
}
