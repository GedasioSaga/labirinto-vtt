/**
 * OS DADOS DO CONSTRUTOR DE CIDADE: um registro para cada coisa que o mestre mexe, e nada que se calcule. Lote, contorno suave,
 * índice e gente saem de contas em cima destes registros, e por isso voltam iguais depois de um desfazer. Medida em casas da
 * grade da cidade. Veio do protótipo aprovado (`docs/design/construtor-a`).
 */
import type { Ponto } from '../cidade/contas'
import type { LugarNoMuro } from '../../types/mapa/cidade'
import type { BeiraDaForma } from '../cidade/mar/campo'

/** De que lado da rua, andando do primeiro ponto ao último. */
export type Lado = 'e' | 'd'
export const LADOS: readonly Lado[] = ['e', 'd']

/** Um pedaço da beira da rua, em partes do comprimento dela. `zona`: o número da dona, 0 sem dona, `VAGO` vazio de propósito. `vez`: quantas vezes ele pediu outras casas ali. */
export type Faixa = readonly [de: number, ate: number, zona: number, vez: number]
export type FaixasDaRua = Readonly<Record<Lado, readonly Faixa[]>>

export type TipoDeLote = 'simples' | 'densas' | 'nobre' | 'comercio' | 'oficina' | 'porto' | 'templo'
/** `vazio` = "Deixar vazio": o bairro em que nada nasce. */
export type TipoDeZona = TipoDeLote | 'vazio'
export type TipoDeArea = 'praca' | 'plantacao'
export type EstiloDaCasa = 'medieval' | 'costeiro' | 'imperio' | 'moderno'
export type Tracado = 'torto' | 'grade' | 'anel' | 'nenhum'

export type FormaDoTelhado = 'duas' | 'quatro' | 'meia' | 'curvo' | 'terraco' | 'patio' | 'cubo' | 'cupula' | 'cone' | 'abobada' | 'laje'
export type MaterialDoTelhado = 'telhas' | 'ardosia' | 'tabuinhas' | 'palha' | 'curva' | 'terraco' | 'cal' | 'laje'
export type CorDaParede = readonly [r: number, g: number, b: number]

export interface Telhado {
  readonly forma: FormaDoTelhado
  readonly cor: string
  readonly material: MaterialDoTelhado
  /** A cumeeira corre de lado, e não da frente ao fundo. */
  readonly atraves: boolean
  readonly chamine: boolean
  readonly mansarda: boolean
  /** Ausente = a parede de sempre do estilo. */
  readonly parede?: CorDaParede
  readonly h: number
}

/** Quem mora num bairro. */
export interface FichaDaGente {
  readonly porCasa: readonly [de: number, ate: number]
  /** Só no bairro ligado à População: com quantos por casa a zona contava quando ele pediu outro tanto. Mudou de lá para cá, ou nunca se escreveu = o pedido não vale mais. */
  readonly contava?: number
  /** O peso de cada ofício no sorteio. */
  readonly oficios: Readonly<Record<string, number>>
  /** A que horas saem e voltam, a mais ou a menos que o ofício manda. */
  readonly sai: number
  readonly volta: number
  readonly movimento: number
  readonly riqueza: number
  readonly perigo: number
}

export interface Zona {
  readonly id: number
  readonly tipo: TipoDeZona
  /** Vazio = nada aparece no mapa. Só o mestre escreve. */
  readonly nome: string
  /** O nome dele vai à jogadora, no pedaço que ela já viu. Ausente = não. */
  readonly conhecida?: boolean
  readonly estilo: EstiloDaCasa
  readonly cores: string
  /** `null` = o de sempre do tipo dela. */
  readonly andares: readonly [de: number, ate: number] | null
  readonly tamanho: number
  readonly aperto: number
  readonly quintal: number
  readonly semente: number
  /** Só o que ele mudou da gente do tipo dela. */
  readonly gente: Partial<FichaDaGente> | null
  readonly verde?: number
  readonly torto?: number
  /** O contorno. Ausente = uma zona pintada na beira da rua. */
  readonly p?: readonly Ponto[]
  readonly curva?: boolean
  readonly tracado?: Tracado
  /** Onde dois contornos se cobrem, manda o maior. */
  readonly ordem?: number
}

export type ChaoDaRua = 'terra-batida' | 'cascalho' | 'paralelepipedo' | 'lajotas' | 'asfalto'
export type TravessiaPedida = 'auto' | 'madeira' | 'pedra' | 'casas' | 'castelo' | 'nada'

export interface Rua {
  readonly id: number
  readonly p: readonly Ponto[]
  readonly tipo: string
  readonly largura: number
  readonly chao: ChaoDaRua
  readonly reta?: boolean
  readonly travessia: TravessiaPedida
  readonly faixas: FaixasDaRua
  /** O bairro que a abriu. Ausente ou 0 = é do mestre, e refazer o bairro não a leva. */
  readonly da?: number
  readonly grande?: boolean
  readonly semLotes?: boolean
  readonly nome?: string
  /** O nome dele vai à jogadora, no pedaço que ela já viu. Ausente = não. */
  readonly conhecida?: boolean
}

export interface Pessoa {
  readonly nome: string
  readonly ela: boolean
  readonly oficio: string
  readonly jeito: string
}

/** O que ele mudou numa pessoa que a conta dá. Ausente = o da conta. */
export interface PessoaMudada extends Partial<Pessoa> {
  readonly idade?: number
  readonly sai?: number
  readonly volta?: number
  /** O que ele anotou, até 200 letras. É só dele. */
  readonly nota?: string
}
/** Uma pessoa que veio de outra casa: vem inteira, porque a conta desta casa não a conhece. */
export interface PessoaPosta extends Pessoa {
  readonly idade: number
  readonly sai: number
  readonly volta: number
  readonly nota?: string
}

/** Até quantos lugares uma casa guarda, com os de quem já saiu. */
export const MAIS_LUGARES_NA_CASA = 1000

/** O que ele mudou em quem mora na casa. */
export interface PessoasDaCasa {
  /** De que número sai a gente daqui. Ausente = do da casa (`Casa.semente`). A casa que trocou de aparência guarda o de antes. */
  readonly semente?: number
  /** Quantos a conta dá, com os que ele tirou dentro. */
  readonly quantos?: number
  readonly mudou?: Readonly<Record<string, PessoaMudada>>
  /** Quem saiu daqui, pelo lugar que tinha na casa (`3`). */
  readonly fora?: readonly string[]
  /** Quem veio de outra casa, pela casa e pelo lugar que tinha lá (`41.3`). */
  readonly vieram?: Readonly<Record<string, PessoaPosta>>
  /** Só no bairro ligado à População: quem do censo mora aqui, e daqui não sai sozinho. */
  readonly familia?: FamiliaDoCenso
}
/** Os números do censo presos a uma casa: vão com ela para onde for, enquanto a zona deles existir na População. */
export interface FamiliaDoCenso {
  readonly zona: string
  readonly moram: readonly number[]
  /** Quem ele tirou desta casa: o número fica sem casa, e não vai parar na do vizinho. */
  readonly fora?: readonly number[]
}

export interface Casa {
  readonly id: number
  readonly rua: number
  readonly lado: Lado
  readonly t: number
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly w: number
  readonly d: number
  /** O fundo do quintal. */
  readonly q: number
  readonly zona: number
  readonly uso: TipoDeZona
  readonly semente: number
  /** Ele mexeu: refazer o bairro não a tira do lugar. */
  readonly mao: boolean
  readonly trancada: boolean
  readonly aberta: boolean
  readonly verde?: number
  readonly andares: number
  readonly telhado: Telhado
  /** `''` = nada funciona ali. Ausente = a casa sorteia. */
  readonly loja?: string
  readonly nome?: string
  readonly pessoas?: PessoasDaCasa
  /** A loja dela no mapa (`Pin.id`). */
  readonly ponto?: string
  /** Posta à mão: não ocupa lote da rua. */
  readonly solta?: boolean
  /** O caminho de terra da porta até a rua. */
  readonly caminho?: readonly Ponto[] | null
  readonly semRua?: boolean
}

export type QualAgua = 'mar' | 'rio' | 'lago' | 'terra'
/** É também a forma que as contas da água leem: com `raio` é linha grossa, com `folga` é contorno. */
export interface AguaDaCidade {
  readonly id: number
  readonly qual: QualAgua
  readonly faz: 'agua' | 'terra'
  readonly p: readonly Ponto[]
  readonly raio?: number
  readonly folga?: number
  readonly beira: BeiraDaForma
  readonly ordem: number
  readonly nome?: string
  /** O nome dela vai à jogadora, no pedaço que ela já viu. Ausente = não. */
  readonly conhecida?: boolean
  readonly trancada?: boolean
}

export type FeitioDaObra = 'quebramar' | 'pier' | 'cais'
export interface Obra {
  readonly id: number
  readonly feitio: FeitioDaObra
  readonly p: readonly Ponto[]
  readonly largura: number
  readonly chao: ChaoDaRua
  readonly reta: boolean
  readonly nome?: string
  /** O nome dela vai à jogadora, no pedaço que ela já viu. Ausente = não. */
  readonly conhecida?: boolean
  readonly trancada?: boolean
}

/** O canhão de verdade que está em cima do muro: `peca` é o objeto do mapa. */
export interface CanhaoDoMuro {
  readonly peca: string
  readonly em: LugarNoMuro
  /** O lado da linha para onde ele atira: 1 é a direita de quem anda do primeiro ponto ao último. */
  readonly lado: 1 | -1
}
export interface Muro {
  readonly id: number
  readonly p: readonly Ponto[]
  readonly fechada: boolean
  readonly largura: number
  readonly cadaTorre: number
  readonly quina: number
  readonly nome: string
  /** O nome dela vai à jogadora, no pedaço que ela já viu. Ausente = não. */
  readonly conhecida?: boolean
  readonly trancada?: boolean
  /** Ausente = o muro atravessa a água. */
  readonly paraNaAgua?: boolean
  /** As torres que ele tirou e as que ele pôs à mão. */
  readonly tiradas?: readonly LugarNoMuro[]
  readonly postas?: readonly LugarNoMuro[]
  /** Os portões postos à mão: o de onde a rua passa nasce sozinho. */
  readonly portoes?: readonly LugarNoMuro[]
  readonly canhoes?: readonly CanhaoDoMuro[]
}

export interface Area {
  readonly id: number
  readonly tipo: TipoDeArea
  readonly p: readonly Ponto[]
  readonly semente: number
  readonly meio?: string
  readonly barracas?: boolean
  readonly arvores?: boolean
  readonly lavoura?: string
  readonly giro?: number
  readonly cerca?: boolean
  readonly nome?: string
  /** O nome dele vai à jogadora, no pedaço que ela já viu. Ausente = não. */
  readonly conhecida?: boolean
}

export type GrupoDePlanta = 'arvore' | 'palmeira' | 'oliveira' | 'moita' | 'flor' | 'pedra'
export interface Planta {
  readonly id: number
  /** `solta` = peça do chão (chafariz, barraca, carroça): `qual` diz qual. */
  readonly grupo: GrupoDePlanta | 'solta'
  readonly qual?: string
  readonly peca: string
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly tam: number
  readonly r: number
  readonly mao: boolean
}

/** Uma pessoa que ele escreveu, morando numa casa. */
export interface Npc {
  readonly id: number
  readonly nome: string
  readonly oficio: string
  readonly ela: boolean
  readonly jeito: string
  /** 0 = sem casa. */
  readonly casa: number
  /** A ficha dele no mapa (`Token.id`): o nome e o lugar que valem são os dela. */
  readonly ficha?: string
}

export interface Registros {
  readonly ruas: Rua
  readonly zonas: Zona
  readonly casas: Casa
  readonly areas: Area
  readonly aguas: AguaDaCidade
  readonly obras: Obra
  readonly muros: Muro
  readonly plantas: Planta
  readonly npcs: Npc
}
export type Tabela = keyof Registros
export const TABELAS: readonly Tabela[] = ['ruas', 'zonas', 'casas', 'areas', 'aguas', 'obras', 'muros', 'plantas', 'npcs']

/** Um registro que mudou num gesto. Nulo antes = nasceu; nulo depois = saiu. */
export type Mudanca = { readonly [T in Tabela]: { readonly tabela: T; readonly id: number; readonly antes: Registros[T] | null; readonly depois: Registros[T] | null } }[Tabela]

/** Uma coisa da cidade: o que se seleciona, o que se copia e o que segurou um gesto. */
export interface Escolhido {
  readonly tabela: Tabela
  readonly id: number
}

/** O gesto aconteceu, ou a frase que diz por que não. */
export type Feito<V> = { readonly ok: true; readonly valor: V } | { readonly ok: false; readonly frase: string; readonly onde: Escolhido | null }

/** O lugar de uma casa que ainda não nasceu. */
export interface Lote {
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly w: number
  readonly d: number
  readonly q: number
  readonly P: Terreno
  readonly rua: number
  readonly lado: Lado
  /** O meio dele, em casas andadas na rua. */
  readonly s: number
  readonly t: number
  readonly faixa: string
  readonly chave: string
  readonly zona: number
  readonly vez: number
  readonly h: number
}

export type Terreno = readonly [Ponto, Ponto, Ponto, Ponto]

/** Um trecho de rua, de obra ou de muro no índice. `r` = metade da largura. */
export interface Segmento {
  readonly a: Ponto
  readonly b: Ponto
  readonly r: number
  readonly id: number
}
