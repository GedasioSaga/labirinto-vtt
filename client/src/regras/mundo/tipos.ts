/** O MUNDO ERGUIDO: o que a conta devolve e o pintor, a tela e a folha da jogadora leem. Tudo cabe numa mensagem de worker. */
import type { EscolhasDoMundo, GestoDoMundo, MundoDaCena, PecaDaFolha, SoltoDoMar, TemaDoReino, TipoDeLugar } from '../../types/mapa/mundo'

export interface Disco { x: number; y: number; r: number }
/** `dele`: a chave do traço do mestre de que ela nasceu. O nome que ele deu vai por ela, e anda junto quando o traço anda. */
export interface Serra { id: string; pts: Float32Array; largura: number; altura: number; propria: boolean; cortes?: { pts: number[]; raio: number }[]; dele?: string; nome?: string }
export interface Rio {
  id: number
  /** Como na serra. */
  dele?: string
  pts: Float32Array
  /** O traço antes de alisar: um ponto por célula de `nos`. */
  nosPts: Float32Array
  larg: Float32Array
  alt: Float32Array
  vazao: number
  foz: boolean
  nos: number[]
  nome?: string
}
export interface Vulcao extends Disco { id: string; semente: number; dele?: boolean }
export interface Canion { pts: Float32Array; largura: number }

/** Um lago do sorteio: o meio, o tamanho e para onde ele se deita. */
export interface LagoDoSorteio extends Disco { a: number }
/** A temperatura, a umidade e o bioma de cada casa. */
export type Clima = Pick<Chao, 'T' | 'U' | 'bioma'>
/** O que um recorte não muda: o clima e, em `dono`, o reino. `de`: de que casa vem o de cada uma (a própria, longe do recorte; na ilha levada, a de onde ela saiu), ou -1. */
export interface ChaoPreso extends Clima { dono: Int16Array; de: Int32Array }

/** O chão com clima e água: o que reinos, lugares e caminhos consultam célula por célula. */
export interface Chao {
  nota: Float32Array
  /** 0 no mar; na terra, a distância até ele em `u`. */
  terra: Float32Array
  lago: Uint8Array
  /** De que pedaço de terra firme é cada célula. */
  ilha: Int32Array
  altura: Float32Array
  serra: Float32Array
  T: Float32Array
  U: Float32Array
  bioma: Uint8Array
  vazao: Float32Array
  corte: number
  /** Distância até a terra, em `u`. */
  mar: Float32Array
  vulcoes: Vulcao[]
}

export interface Sede { id: number; k: number; forca: number }
export interface Reino {
  id: number
  area: number
  bio: Float32Array
  serra: number
  costa: number
  folga: number
  k: number
  x: number
  y: number
  tema: TemaDoReino
  cor: string
  deFabrica: { cor: string; tema: TemaDoReino }
  nome: string
  /** Pedaço pequeno demais na folha da jogadora: sem nome nem brasão. */
  calado?: boolean
  /** A cor da beira do tema, que a legenda usa. Quem põe é o pintor. */
  corTema?: string
}
export interface Reinos {
  /** O reino de cada célula, ou -1. */
  de: Int16Array
  /** O mesmo, só no chão conhecido: é por ele que o nome escolhe lugar na folha da jogadora. */
  deDoNome?: Int16Array
  lista: Reino[]
  sedes: Sede[]
  linhas: { a: number; b: number; pts: Float32Array }[]
  areas: { id: number; aneis: Float32Array[] }[]
}
export interface Lugar {
  id: string
  tipo: TipoDeLugar
  x: number
  y: number
  reino: number
  bioma: number
  altura: number
  semente: number
  rio: boolean
  costa: boolean
  /** Para onde fica a água do porto. */
  lado?: number
  dele?: boolean
  nome: string
}
export interface Estrada { a: string; b: string; tipo: 'real' | 'trilha'; pts: Float32Array; km: number }
export interface Rota { a: string; b: string; pts: Float32Array; km: number; dias: number }
/** O caminho inteiro de uma estrada, célula por célula, com o pedaço que ela divide com as outras. */
export interface Trajeto { a: string; b: string; tipo: Estrada['tipo']; cel: Int32Array }
export interface Caminhos { estradas: Estrada[]; rotas: Rota[]; estrada: Uint8Array; trajetos: Trajeto[] }

export interface MarComNome { id: string; x: number; y: number; folga: number; oceano: boolean; ang: number; nome: string }
export interface SerraComNome { id: string; pts: Float32Array; nome: string }
/** `escala`: a da ilha em que ela está, que o mestre levou de lugar. `saiu`: foi embora com a ilha. */
export interface RegiaoComNome { id: string; bioma: number; area: number; nivel: number; x: number; y: number; folga: number; nome: string; escala?: number; saiu?: true }

export interface RioComNome { id: string; nivel: number; pts: Float32Array; nome: string }
export interface Geografia {
  /** De que região é cada célula: a posição em `regioes`, ou -1. */
  regiaoDe: Int16Array
  mares: MarComNome[]
  serras: SerraComNome[]
  regioes: RegiaoComNome[]
  rios: RioComNome[]
}
/** `aperto`: quanto de terra a peça tapa, quando foi a conta que escolheu o canto. */
export interface PecaPosta { x: number; y: number; aperto?: number; w: number; h: number }

export interface Mundo extends Chao, Caminhos {
  semente: number
  escolhas: EscolhasDoMundo
  /** Quilômetros por `u`. */
  km: number
  latitudes: [number, number]
  costa: Float32Array[]
  rios: Rio[]
  serras: Serra[]
  reinos: Reinos
  lugares: Lugar[]
  crateras: Disco[]
  redemoinho: Disco[]
  furacao: Disco[]
  canion: Canion | null
  /** Os nomes do mundo de antes do primeiro traço: quem já tinha nome guarda o seu. */
  batismo?: Geografia
  /** A costa do mundo de antes do primeiro traço: é dela que se recortam a ilha e o lago. */
  limpa?: Float32Array
  /** As florestas que ele levou de lugar, para o nome ir atrás. */
  matas?: Extract<GestoDoMundo, { tipo: 'mata' }>[]
  soltos: SoltoDoMar[]
  /** A lista acima é a do mestre, e não a do sorteio. */
  soltosDele?: boolean
  titulo: string
  subtitulo: string
  geografia: Geografia
  pecas: Record<PecaDaFolha, PecaPosta>
  /** Na folha da jogadora, o chão que o grupo conhece. */
  conhecido?: Uint8Array
}
/** O que um traço da mão não pode mudar: o que já existia antes dele. */
export type Lembranca = Pick<Mundo, 'reinos' | 'lugares' | 'terra' | 'geografia' | 'vulcoes' | 'canion' | 'nota' | 'bioma'>

/** O que o mestre trocou sem desenhar: nome, cor e tema, e onde pôs cada peça da folha. */
export type AjustesDoMundo = Pick<MundoDaCena, 'nomes' | 'reinos' | 'pecas' | 'soltos'>
export interface ReceitaDoMundo {
  semente: number
  escolhas: EscolhasDoMundo
  gestos?: readonly GestoDoMundo[]
  ajustes?: AjustesDoMundo
}
