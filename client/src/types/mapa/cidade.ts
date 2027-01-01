/**
 * A CIDADE DE CASAS LEVES (P30): bairros contornados na tela, cada um com centenas de telhados. A casa leve não é região
 * nem parede: é uma tupla curta, e quem a transforma em parede, em telhado ou em recusa são as contas de `regras/cidade/`.
 * Medida em casas da grade em que a cidade nasceu (`grade`), para mudar o quadriculado do mapa não encolher casa nenhuma.
 */
import type { ConstrutorNoMapa } from '../../regras/construtor/tiposDoArquivo'
import type { EscolhasDaCosta, EscolhasDasIlhas, EscolhasDoMar, MarDaCidade, TipoDaCidade } from './cidadeDoMar'
import type { EscolhasDosMoinhos, EstiloBranco, MoinhosDaCidade } from './estiloDaCidade'
import type { EscolhasDoFormato, ManchaDaCidade } from './formatoDaCidade'
import type { AquedutoDoMapa, ClasseDoBairro, EscolhasDoImperio, MonumentoDoMapa, PaletaDoImperio } from './imperio'
import type { TerrenoDaCidade } from './terrenoDaCidade'
import type { TiradoDaCidade } from './tiradoDaCidade'

/** As escolhas do cartão do bairro. `aperto`, `torto` e `tamanho` vão de 0 a 1. */
export interface EscolhasDoBairro {
  aperto: number
  torto: number
  tamanho: number
  /** Caminhos de terra pelo meio do quarteirão. */
  becos: boolean
  /** Largo calçado onde sobra espaço; sem ele, vira pomar. */
  patio: boolean
  /** Roças, capões e uma linha de árvores no capim livre em volta. Ausente = desligado; no gesto que cria o bairro, ausente = o bairro longe de tudo liga. */
  campo?: boolean
  /** A praça calçada onde as ruas se cruzam no meio. Ausente = desligada. */
  praca?: boolean
}

export type PaletaDoBairro = 'barro' | 'vinho' | 'ardosia' | 'musgo' | 'palha' | PaletaDoImperio

/**
 * `[n, x, y, giro, modelo, pintura, cor, bairro, marcas]`. `n` nunca se repete na cena. A frente é o lado +y da casa sem
 * giro. `marcas` diferente de zero = casa mexida à mão: o bairro que se refaz nunca a tira do lugar.
 */
export type CasaLeve = readonly [n: number, x: number, y: number, giro: number, modelo: number, pintura: number, cor: number, bairro: number, marcas: number]

/** O lote de uma casa apagada: `[x, y, giro, frente, fundo]`. Fica vazio até o mestre encher os vazios. */
export type LoteVazio = readonly [x: number, y: number, giro: number, frente: number, fundo: number]

/** Uma rua que o bairro criou: `[id da peça de chão, chave do sorteio, assinatura]`. Mudou a assinatura, o mestre mexeu: a rua é dele. */
export type RuaDoBairro = readonly [id: string, chave: number, assinatura: string]

/** Uma peça pintada na praça (`PECAS_DO_QUINTAL`), em casas a partir do meio dela; `giro` em radianos. */
export interface PecaDaPraca {
  readonly peca: string
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly tam: number
}

/** O lugar da praça, em casas da grade. Os dois Caminhos de laje dela (a volta e o miolo) estão em `ruasDele`. */
export interface PracaDoBairro {
  readonly x: number
  readonly y: number
  readonly raio: number
  /** O que há nela, depois de o mestre mexer. Ausente = o que nasce do lugar dela. */
  readonly pecas?: readonly PecaDaPraca[]
}

/** SÓ NO RECORTE DO JOGADOR: o nome de um bairro, rua ou praça que ele conhece, em px do mapa. `lado` = quanto do lugar ele conhece. */
export interface NomeVisto {
  readonly nome: string
  readonly x: number
  readonly y: number
  readonly lado: number
}

/** De que zona da População saem os moradores, e quantos por casa. Só do mestre. */
export interface QuemMoraNoBairro {
  readonly zona: string
  readonly porCasa: number
}

export interface BairroDoMapa {
  id: number
  /** Só o mestre vê. */
  nome?: string
  /** Em casas da grade da cidade. */
  contorno: readonly (readonly [number, number])[]
  semente: number
  escolhas: EscolhasDoBairro
  paleta: PaletaDoBairro
  vazios: readonly LoteVazio[]
  ruasDele: readonly RuaDoBairro[]
  /** Ausente = sem praça, ou a praça ligada que ainda não achou lugar. */
  praca?: PracaDoBairro
  quemMora?: QuemMoraNoBairro
  /** Só na capital: quem mora ali. */
  classe?: ClasseDoBairro
}

/**
 * Um pedaço da muralha: `[tipo, x, y, giro, comprimento, largura]`. Tipo 0 = trecho de muro, 1 = torre (redonda: as duas
 * medidas são o diâmetro), 2 = a passagem do portão. O giro fica sempre em meia volta: não conta para que lado o mestre riscou.
 * `altura`, só no muro que segura um degrau: quanto o chão cai do lado de fora, em casas; positiva quando o lado de fora é o esquerdo do giro, na tela.
 */
export type PecaDoMuro = readonly [tipo: number, x: number, y: number, giro: number, comprimento: number, largura: number, altura?: number]

/**
 * Um portão: `[id da parede com a porta, x, y, s, vao]`. A parede apagada pelo mestre continua anotada: a passagem fica livre.
 * `s` (o meio dele, em casas andadas na linha) e `vao` refazem o muro sem o portão que o mestre esconde.
 */
export type PortaoDaMuralha = readonly [parede: string, x: number, y: number, s: number, vao: number]

/** Um lugar no muro: o lado que sai do ponto de número `lado`, e onde ele fica nesse lado, de 0 a 1. Puxar um ponto leva junto o que está preso ali. */
export type LugarNoMuro = readonly [lado: number, parte: number]

/** A linha é do mestre; as peças e os portões saem dela e das ruas que passam (`regras/cidade/muralha.ts`). */
export interface MuralhaDoMapa {
  id: number
  p: readonly (readonly [number, number])[]
  /** Dá a volta: a última quina liga na primeira. */
  fechada: boolean
  largura: number
  /** Uma torre a cada tantas casas de muro reto. */
  cadaTorre: number
  /** A quina que vira mais que isto, em graus, ganha torre. */
  quina: number
  /** Quanto o chão de dentro fica acima do de fora, em casas: é o tamanho da encosta e da sombra dela. Ausente = o mesmo chão dos dois lados. */
  degrau?: number
  /** As torres que o mestre tirou e as que ele pôs à mão. Ausente = só as da conta. */
  tiradas?: readonly LugarNoMuro[]
  postas?: readonly LugarNoMuro[]
  /** Os portões que ele pôs onde rua nenhuma passa. */
  portoesPostos?: readonly LugarNoMuro[]
  /** O muro para na água: os pedaços sem muro, em casas andadas na linha. Ausente = ele atravessa a água. */
  naAgua?: readonly (readonly [de: number, ate: number])[]
  pecas: readonly PecaDoMuro[]
  portoes: readonly PortaoDaMuralha[]
}

/** Os fundos das casas (pátio, puxado, horta, copa) de um quadrado de 16 x 16 casas. `id` = `coluna,linha`; `p` = as peças em base64 (`regras/cidade/blocoDoQuintal.ts`). */
export interface BlocoDoQuintal {
  id: string
  p: string
}

/**
 * A casa que o mestre abriu: virou sala de verdade no mapa (região, paredes e móveis) e saiu de `casas`. `c` é o telhado
 * que ela era: com ele `regras/cidade/abertas.ts` a fecha de volta para a mesa e para as contas do bairro.
 */
export interface CasaAberta {
  readonly c: CasaLeve
  /** O id da sala (`Region`) que ela virou. */
  readonly sala: string
  /** Os ids do que já estava em cima do telhado quando ele a abriu. É da rua, não da casa: a mesa segue vendo como via. */
  readonly jaEstavam?: readonly string[]
  /** O mestre cobriu os cômodos com o telhado de novo. Só muda o desenho dele. */
  readonly telhado?: 'fechado'
  /** A mesa já viu por dentro: não volta a ser só telhado para ela. */
  readonly mostrada?: true
}

/** O desenho das ruas de uma cidade pronta. `sorteado` = a semente escolhe um dos três. */
export type TracadoDaCidade = 'sorteado' | 'redonda' | 'grade' | 'torta'

/** As escolhas do cartão "A cidade". `null` = o tamanho dela decide. */
export interface EscolhasDaCidade {
  /** Ausente = murada. Com ele vêm `noMar` e as escolhas do tipo; sem ele, nenhuma das três. */
  tipo?: TipoDaCidade
  costa?: EscolhasDaCosta
  ilhas?: EscolhasDasIlhas
  noMar?: EscolhasDoMar
  /** Ausente = as casas de telha. */
  estilo?: EstiloBranco
  /** Ausente = nenhum. */
  moinhos?: EscolhasDosMoinhos
  /** Só com o tipo Império. */
  imperio?: EscolhasDoImperio
  /** Ausente = grama em volta. */
  terreno?: TerrenoDaCidade
  /** Ausente = a cidade de um centro só, como sempre foi. */
  formato?: EscolhasDoFormato
  /** Como em `CidadeDoMapa.luzes`. */
  luzes?: number
  /** Como em `CidadeDoMapa.ruasAcesas`. */
  ruasAcesas?: number
  /** Como em `CidadeDoMapa.corDaHora`. */
  corDaHora?: number
  /** Quantas casas o "Encher" pede. */
  casas: number
  /** Quantas casas tem a "Outra cidade pronta", mais ou menos. */
  tamanhoDaPronta: number
  bairros: number | null
  tracado: TracadoDaCidade
  /** As que saem do meio da cidade e chegam à muralha. */
  ruasGrandes: number | null
  muralhas: 0 | 1 | 2
  praca: boolean
  campo: boolean
  /** As cores entre os bairros. Vazia = as cinco. */
  telhados: readonly PaletaDoBairro[]
  /** 0 = casas espaçadas, 1 = juntas. */
  juntas: number
}

/** `encher` = "Encher com N casas"; `pronta` = "Outra cidade pronta". */
export type BotaoDaCidade = 'encher' | 'pronta'

/** A cidade que nasceu do botão. Só do mestre: com ela o cartão repete a mesma cidade e sabe se ele já mexeu nela. */
export interface CidadePronta {
  readonly semente: number
  readonly escolhas: EscolhasDaCidade
  readonly botao: BotaoDaCidade
  /** Quantas casas a planta pediu: menos que as das escolhas quando não coube tudo. */
  readonly casas: number
  /** O canto e os lados do terreno em que ela nasceu, em casas da grade da cidade. */
  readonly origem: readonly [x: number, y: number]
  readonly lados: readonly [largura: number, altura: number]
  /** As ruas que vieram com ela. As outras o mestre puxou, e ficam quando esta dá lugar a outra. */
  readonly ruas: readonly string[]
  /** A peça de Chão que ela pôs embaixo de tudo. */
  readonly grama: string
  /** Os ids dos faróis que vieram com ela. Ausente = nenhum. */
  readonly objetos?: readonly string[]
  /** O meio e a cor de cada bairro do formato, contados do canto do terreno: é por aqui que o quadro do cartão os mostra. Ausente = a cidade não tem formato. */
  readonly manchas?: readonly ManchaDaCidade[]
  /** O resumo de como ela nasceu (`regras/cidade/pronta/lugar.ts`): mudou, o mestre mexeu, e ela é dele. */
  readonly marca: string
}

export interface CidadeDoMapa {
  /** Tamanho da casa da grade, em px, quando a cidade nasceu. */
  grade: number
  /** O próximo número livre, de casa ou de bairro. */
  proximo: number
  bairros: readonly BairroDoMapa[]
  casas: readonly CasaLeve[]
  quintal: readonly BlocoDoQuintal[]
  /** Ausente = nenhuma casa aberta. Nunca vai à mesa: `mapaDaMesa` troca cada uma pelo telhado ou pela sala. */
  abertas?: readonly CasaAberta[]
  /** Ausente = nenhuma. Só do mestre: a mesa recebe as peças que conhece em `casasVistas`. */
  muralhas?: readonly MuralhaDoMapa[]
  /** Ausente = a cidade foi feita à mão. Só do mestre. */
  pronta?: CidadePronta
  /** Ausente = cidade sem mar. Só do mestre. */
  mar?: MarDaCidade
  /** Ausente = as casas de telha. Só do mestre: a mesa recebe as tintas em `estiloDasCasas`. */
  estilo?: EstiloBranco
  /** Ausente = nenhum. Só do mestre: a mesa recebe os que conhece em `quintalVisto`. */
  moinhos?: MoinhosDaCidade
  /** Presente = é a capital de um império. Só do mestre: a mesa recebe o que se vê das casas em `estiloDasCasas`. */
  imperio?: EscolhasDoImperio
  /** Só do mestre: a mesa recebe as partes que conhece em `casasVistas`. */
  monumentos?: readonly MonumentoDoMapa[]
  /** O que está de pé neles, como o `quintal`: sai da conta a cada gesto, e o desenho e as paredes o leem daqui. */
  obras?: readonly ObraDaCapital[]
  /** Só do mestre, pelo mesmo motivo. */
  aquedutos?: readonly AquedutoDoMapa[]
  /** Ausente = grama em volta. Só do mestre: a mesa recebe `terrenoVisto`. */
  terreno?: TerrenoDaCidade
  /** O que o chão que virou areia era antes dela, para voltar igual. Ausente = nada virou. Só do mestre. */
  chaoDeAntes?: ChaoDeAntes
  /** A força das janelas e das lanternas acesas à tarde e à noite, de 0 a 1. Ausente = apagadas. A mesa a recebe em `estiloDasCasas`. */
  luzes?: number
  /** A força dos postes ao longo das ruas à tarde e à noite, de 0 a 1. Ausente = apagados. A mesa a recebe em `estiloDasCasas`. */
  ruasAcesas?: number
  /** Quanto a tarde e a noite pintam a cena, de 0 a 1 (`regras/luz/corDaHora.ts`). Ausente = a tinta de sempre. A mesa a recebe em `estiloDasCasas`. */
  corDaHora?: number
  /** O que o Construtor sabe a mais (formato 82). Ausente = ele nunca mexeu nesta cidade. Só do mestre. */
  construtor?: ConstrutorNoMapa
  /** As plantas e as pedras que o mestre tirou do lugar (formato 84). Ausente = nenhuma. Só do mestre. */
  tirado?: TiradoDaCidade
}

/** O id de cada peça de chão que virou areia e o material que ela tinha. */
export type ChaoDeAntes = readonly (readonly [id: string, material: string])[]

/** Uma parte de um monumento, do aqueduto ou da avenida: a base e o que está empilhado nela, em números (`regras/cidade/imperio/corpos.ts`). */
export type ObraDaCapital = readonly (readonly number[])[]

/**
 * SÓ NO RECORTE DO JOGADOR: uma casa que ele conhece. `id` = o lugar dela no mapa. `c` = `[x, y, giro, modelo, pintura,
 * tinta]`: o que o telhado mostra, e nada além disso. Com `m`, é uma peça de muralha, e de `c` só valem o lugar e o giro.
 */
export interface CasaVista {
  id: string
  c: readonly [x: number, y: number, giro: number, modelo: number, pintura: number, tinta: number]
  /** O tipo e as medidas de `PecaDoMuro`. */
  m?: readonly [tipo: number, comprimento: number, largura: number, altura?: number]
  /** Uma parte de um monumento, com o que está empilhado nela (`regras/cidade/imperio/corpos.ts`). De `c` só vale o lugar e o giro. */
  o?: ObraDaCapital
  /** O nome no mapa, só na parte principal de um monumento e só quando o mestre deixa ver. */
  nome?: string
}
