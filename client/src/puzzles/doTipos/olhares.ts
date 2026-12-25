/**
 * CADA UM VÊ UMA PARTE no contrato dos puzzles (24/12/2026): só os tipos e as
 * constantes. O `tipos.ts` os reexporta. Só `import type` do app.
 */
import type { QuemMexe } from '../tipos'

/**
 * CADA UM VÊ UMA PARTE (`docs/design/puzzles/FILA.md`): um painel de teclas com
 * símbolos que todos veem iguais. Cada tecla tem ainda uma COR e um número de
 * MARCAS, e uma PLACA diz a sequência ("vermelha com 3 marcas"). São quatro
 * véus: cor das teclas, marcas das teclas, cores da placa e marcas da placa.
 * Cada jogador recebe um pedaço (um ou dois véus abertos), e ninguém resolve
 * sozinho: é preciso falar na mesa. Mora no `futuro`, como os interruptores.
 */
export interface OlharesDoPuzzle {
  tipo: 'olhares'
  material: MaterialDosOlhares
  /** Uma por tecla do painel (6, 9, 12 ou 16), na ordem da leitura. */
  teclas: TeclaDosOlhares[]
  /** A sequência da placa: o índice da tecla de cada etapa, sem repetir. */
  passos: number[]
  /** Em quantos pedaços a pista se divide. */
  pedacos: PedacosDosOlhares
  /** A semente do embaralho dos erros (e a de quem gerou o painel). */
  semente: number
  /** Errar troca as cores e as marcas de tecla: quem chuta não junta pistas. */
  embaralhaNoErro: boolean
  /** Errar apaga as teclas acesas. */
  recomecaNoErro: boolean
  /** As etapas só valem na ordem da placa. */
  naOrdem: boolean
  /** Cada um lê quem está com cada pedaço. */
  mostraQuem: boolean
  /** O pedaço sem ninguém: quem está troca de lado, vê tudo, ou espera. */
  faltaGente: FaltaGente
}

export interface TeclaDosOlhares {
  simbolo: SimboloDosOlhares
  cor: CorDosOlhares
  /** De 1 a `MARCAS_MAX`. */
  marcas: number
}

export type MaterialDosOlhares = 'cofre' | 'pedra'
export const MATERIAIS_DOS_OLHARES: readonly MaterialDosOlhares[] = ['cofre', 'pedra']

export type SimboloDosOlhares = 'sol' | 'lua' | 'estrela' | 'chave' | 'coroa' | 'olho' | 'peixe' | 'cobra' | 'torre' | 'ancora' | 'folha' | 'chama' | 'gota' | 'mao' | 'espada' | 'sino'
export const SIMBOLOS_DOS_OLHARES: readonly SimboloDosOlhares[] = ['sol', 'lua', 'estrela', 'chave', 'coroa', 'olho', 'peixe', 'cobra', 'torre', 'ancora', 'folha', 'chama', 'gota', 'mao', 'espada', 'sino']

export type CorDosOlhares = 'vermelho' | 'azul' | 'verde' | 'amarelo'
export const CORES_DOS_OLHARES: readonly CorDosOlhares[] = ['vermelho', 'azul', 'verde', 'amarelo']

export const MARCAS_MAX = 4

export type PedacosDosOlhares = 2 | 3 | 4
export const PEDACOS_DOS_OLHARES: readonly PedacosDosOlhares[] = [2, 3, 4]

export type FaltaGente = 'troca' | 'tudo' | 'nada'
export const JEITOS_DE_FALTAR_GENTE: readonly FaltaGente[] = ['troca', 'tudo', 'nada']

/** Quantas teclas o painel pode ter, e quantas ficam em cada fileira. */
export const TAMANHOS_DOS_OLHARES: readonly number[] = [6, 9, 12, 16]
export const TECLAS_PADRAO = 12
export const ETAPAS_MIN = 2
export const ETAPAS_MAX = 8
export const ETAPAS_PADRAO = 7
/** Quantos embaralhos o progresso conta (a animação só olha se mudou). */
export const EMBARALHOS_MAX = 100_000

/** O que cada pedaço da pista esconde de quem não o tem. */
export type VeuDosOlhares = 'corDaTecla' | 'marcasDaTecla' | 'corDaPlaca' | 'marcasDaPlaca'

/** Como o painel está agora. */
export interface OlharesNoProgresso {
  /** `arranjo[lugar]` = de qual tecla do puzzle são a cor e as marcas que estão ali agora (o símbolo não anda). */
  arranjo: number[]
  /** Uma por etapa: o lugar da tecla acesa, ou -1. */
  feitos: number[]
  embaralhos: number
  ultima: { tecla: number; certa: boolean; por: QuemMexe } | null
}

/** De quem é cada pedaço, para quem está vendo agora (quem monta é a sessão ou o teste do editor). */
export interface OlharDeQuemVe {
  /** O pedaço dele; `null` = o mestre, que vê tudo. */
  meu: number | null
  /** Os pedaços abertos para ele. */
  vejo: readonly number[]
  /** Os que ele pode pegar agora ("trocar de lado"). */
  livres: readonly number[]
  /** Os nomes de quem está com cada pedaço. */
  quem: readonly (readonly string[])[]
}

/**
 * O painel como o jogador o vê (lista branca do recorte). A cor e as marcas só
 * vêm nos pedaços abertos para ELE: no pedaço alheio o campo não existe, nem
 * depois de resolvido. A sequência certa nunca vai como tecla.
 */
export interface OlharesNaVista {
  material: MaterialDosOlhares
  pedacos: PedacosDosOlhares
  meu: number | null
  vejo: number[]
  livres: number[]
  /** Ausente = o mestre desligou "dizer quem vê o quê". */
  quem?: string[][]
  teclas: TeclaNaVista[]
  placa: EtapaNaVista[]
  naOrdem: boolean
  /** Errar embaralha: a tela avisa antes. */
  embaralha: boolean
  embaralhos: number
  ultima: { tecla: number; certa: boolean; por: string } | null
}

export interface TeclaNaVista {
  simbolo: SimboloDosOlhares
  acesa: boolean
  cor?: CorDosOlhares
  marcas?: number
}

export interface EtapaNaVista {
  feita: boolean
  cor?: CorDosOlhares
  marcas?: number
}
