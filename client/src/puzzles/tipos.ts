/**
 * CONTRATO DOS PUZZLES (1ª leva, plano `docs/design/puzzles/PLANO.md` §1.2,
 * §1.3, §2.1 e §2.3; protótipo aprovado `docs/design/puzzles/prototipo-v2.html`).
 *
 * O puzzle é um jogo do registro de minigames (`'puzzle'`), guardado num
 * Desafio do mapa (`Desafio.minigame`); o progresso de todos mora ao lado, em
 * `Desafio.progressoDoPuzzle`, para que editar a cópia ou o Ctrl+Z do mestre
 * não apaguem o que os jogadores já puseram.
 *
 * Arquivo só de tipos e constantes: importa do app apenas TIPOS (`import type`),
 * para que `types/map.ts`, `minigames/tipos.ts`, a rede e as telas dependam
 * daqui sem ciclo em tempo de execução.
 *
 * O sufixo "DoPuzzle" é de propósito: `MapData.encaixeNaGrade` já existe e
 * quer dizer outra coisa.
 */
import type { CarriedItem, ItemNoConteudo } from '../types/map'
import type { JogadaNaFechadura } from '../lib/fechaduras/tipos'
import type { CombinacaoDoPuzzle, CombinacaoNaVista } from './doTipos/combinacao'
import type { GiratoriasDoPuzzle, GiratoriasNaVista } from './doTipos/giratorias'
import type { InterruptoresDoPuzzle, InterruptoresNaVista } from './doTipos/interruptores'
import type { AcionamentoDoPonto, CooperacaoDoPuzzle, CooperacaoNaVista } from './doTipos/cooperacao'
import type { MisturaDoPuzzle, MisturaNaVista, RecipienteNoProgresso } from './doTipos/mistura'
import type { CamadasDoPuzzle, CamadasNaVista, CamadasNoProgresso } from './doTipos/camadas'
import type { DeslizantesDoPuzzle, DeslizantesNaVista, DeslizantesNoProgresso } from './doTipos/deslizantes'
import type { SombraDoPuzzle, SombraNaVista, SombraNoProgresso } from './doTipos/sombra'
import type { BolinhaDoPuzzle, BolinhaNaVista, BolinhaNoProgresso, DirecaoDaBolinha } from './doTipos/bolinha'
import type { EspelhosDoPuzzle, EspelhosNaVista, EspelhosNoProgresso } from './doTipos/espelhos'
import type { FiosDoPuzzle, FiosNaVista, FiosNoProgresso } from './doTipos/fios'
import type { CaixaDeMusicaDoPuzzle, CaixaDeMusicaNaVista, CaixaDeMusicaNoProgresso } from './doTipos/caixaDeMusica'
import type { EstatuasDoPuzzle, EstatuasNaVista, EstatuasNoProgresso } from './doTipos/estatuas'
import type { TipoDaPeca, XadrezDoPuzzle, XadrezNaVista, XadrezNoProgresso } from './doTipos/xadrez'
import type { OlharesDoPuzzle, OlharesNaVista, OlharesNoProgresso } from './doTipos/olhares'
import type { BalancaDoPuzzle, BalancaNaVista, BalancaNoProgresso, LugarNaBalanca } from './doTipos/balanca'
import type { AcaoNoBarco, BarcoDoPuzzle, BarcoNaVista, BarcoNoProgresso } from './doTipos/barco'
export * from './doTipos/combinacao'
export * from './doTipos/giratorias'
export * from './doTipos/interruptores'
export * from './doTipos/cooperacao'
export * from './doTipos/mistura'
export * from './doTipos/camadas'
export * from './doTipos/deslizantes'
export * from './doTipos/sombra'
export * from './doTipos/bolinha'
export * from './doTipos/espelhos'
export * from './doTipos/fios'
export * from './doTipos/caixaDeMusica'
export * from './doTipos/estatuas'
export * from './doTipos/xadrez'
export * from './doTipos/olhares'
export * from './doTipos/balanca'
export * from './doTipos/barco'
export type { EscalaDaCaixaDeMusica, MelodiaDeFabrica, PassosDaCaixaDeMusica } from './caixaDeMusica/musica'

/** A versão do desafio gravado. O leitor (`puzzles/leitor.ts`) migra ao subir. */
export const VERSAO_DO_PUZZLE = 1

// ------------------------------------------------------------------ tetos

export const ENCAIXES_MAX = 12
export const NOME_DO_PUZZLE_MAX = 60
export const INSCRICAO_MAX = 80
/** Dica e texto do desfecho: o protótipo não tem teto; este cabe num cartão de leitura. */
export const TEXTO_DO_PUZZLE_MAX = 600
/** O texto do castigo ("Dardos saem das frestas do pedestal."). */
export const TEXTO_DO_CASTIGO_MAX = 140
/** Nome da peça inteira das metades (o nome de peça do protótipo tem 40). */
export const NOME_DA_PECA_MAX = 40
/** O tamanho do encaixe, em % da largura do quadro (a alça do editor do v2). */
export const TAMANHO_DO_ENCAIXE_MIN = 3
export const TAMANHO_DO_ENCAIXE_MAX = 22
/** O tamanho dos controles da combinação (v2), guardado já nesta leva. */
export const ESCALA_DO_CONTROLE_MIN = 0.6
export const ESCALA_DO_CONTROLE_MAX = 1.6
/** Troca de peso: o mostrador do v1 vai de 0 a 8. */
export const PESO_MIN = 1
export const PESO_MAX = 8
/** Pedras que cabem na bandeja: com peso mínimo 1, mais de 8 nunca acerta o pedido. */
export const BANDEJA_MAX = PESO_MAX
/** Peças com peso marcado num puzzle (as pedras do v1 são 3). */
export const PESOS_MAX = 24
/** PV do castigo: o campo do v2 vai de 1 a 20. */
export const PV_DO_CASTIGO_MAX = 20
/** Documentos dados ao resolver. */
export const DOCUMENTOS_DO_DESFECHO_MAX = 10

// ------------------------------------------------------------------ o desafio gravado

/** Desafio gravado: o que entra em `MinigamesPorJogo['puzzle']`. */
export interface MinigamePuzzle {
  jogo: 'puzzle'
  /** `VERSAO_DO_PUZZLE` nesta leva; uma versão maior (app mais novo) é guardada como veio. */
  versao: number
  /** Exigido por `nomeAutomatico` (lib/desafios.ts), que lê `minigame.npc`; sempre vazio. */
  npc: ''
  /** De qual "Meus puzzles" veio; `null` = feito aqui. */
  modeloId: string | null
  /** A cópia mudou depois de sair do modelo ("mudada só aqui"). */
  mudadaAqui?: true
  puzzle: Puzzle
}

export interface Puzzle {
  /** O nome do mestre, só dele. */
  nome: string
  /** O título que o jogador vê (pode ser vazio). */
  nomePublico: string
  regra: RegraDoPuzzle
  visual: VisualDoPuzzle
  /** De 0 a `ENCAIXES_MAX`. */
  encaixes: EncaixeDoPuzzle[]
  /** Troca de peso (v1: o pedestal e a bandeja); `null` = sem troca. */
  troca: TrocaDePeso | null
  dica: DicaDoPuzzle
  desfecho: DesfechoDoPuzzle
  castigo: CastigoDoPuzzle
  /** Posição e tamanho dos controles da combinação (v2), em % do quadro. */
  controle: { x: number; y: number; s: number }
  /**
   * A mecânica que não é de encaixe (§1.6), no lugar que o plano previu: a
   * Combinação (`tipo: 'combinacao'`), que este app joga, ou a de uma leva
   * futura, guardada como veio. Lida sempre por `combinacaoDoPuzzle`
   * (`puzzles/combinacao.ts`): o que ela não reconhece é "versão nova".
   */
  futuro?: CombinacaoDoPuzzle | GiratoriasDoPuzzle | InterruptoresDoPuzzle | CooperacaoDoPuzzle | MisturaDoPuzzle | CamadasDoPuzzle | DeslizantesDoPuzzle | SombraDoPuzzle | BolinhaDoPuzzle | EspelhosDoPuzzle | FiosDoPuzzle | CaixaDeMusicaDoPuzzle | EstatuasDoPuzzle | XadrezDoPuzzle | OlharesDoPuzzle | BalancaDoPuzzle | BarcoDoPuzzle | MecanicaFutura
}

/**
 * `qualquerLugar`: qualquer peça do conjunto em qualquer encaixe (a Fonte).
 * `lugarCerto`: cada encaixe só aceita a dele (o Altar).
 * `ordem`: qualquer peça do conjunto entra em qualquer encaixe, e a tranca só
 * cede com cada uma no seu número (a Porta). Só aqui (e na troca) há erro: no
 * Encaixe a peça errada nem entra.
 */
export type RegraDoPuzzle = 'qualquerLugar' | 'lugarCerto' | 'ordem'
export const REGRAS_DO_PUZZLE: readonly RegraDoPuzzle[] = ['qualquerLugar', 'lugarCerto', 'ordem']

/** Os modelos desenhados em SVG (`puzzles/arte/modelos.ts`): as cores e a moldura Porta são deles. */
export type ModeloDesenhado = 'fonte' | 'porta' | 'cofre' | 'altar'
/** Os visuais de máquina (24/12/2026, `puzzles/maquinas/`): a arte é uma imagem do estúdio, com partes que se mexem. */
export type ModeloDeMaquina =
  | 'engrenagens' | 'oficina' | 'caldeiras' | 'disjuntores' | 'portaDeAco' | 'comporta' | 'relojoeiro' | 'portaDePedra'
  | 'farol' | 'planetario' | 'orgao' | 'elevador' | 'navio' | 'moinho' | 'centralTelefonica' | 'temploDoSol'
export type ModeloDoPuzzle = ModeloDesenhado | ModeloDeMaquina
export const MODELOS_DE_MAQUINA: readonly ModeloDeMaquina[] = [
  'engrenagens', 'oficina', 'caldeiras', 'disjuntores', 'portaDeAco', 'comporta', 'relojoeiro', 'portaDePedra',
  'farol', 'planetario', 'orgao', 'elevador', 'navio', 'moinho', 'centralTelefonica', 'temploDoSol',
]
export const MODELOS_DO_PUZZLE: readonly ModeloDoPuzzle[] = ['fonte', 'porta', 'cofre', 'altar', ...MODELOS_DE_MAQUINA]
export const ehDeMaquina = (modelo: ModeloDoPuzzle): modelo is ModeloDeMaquina => MODELOS_DE_MAQUINA.some((m) => m === modelo)

/** A moldura do modelo: o desenho dele, ou a porta de pedra com os encaixes no mesmo lugar (19/11 21h30). */
export type MolduraDoPuzzle = 'original' | 'porta'

export interface CoresDoModelo {
  parede: string
  chao: string
  objeto: string
}

export type VisualDoPuzzle =
  | { tipo: 'modelo'; modelo: ModeloDoPuzzle; cores: CoresDoModelo; inscricao: string; moldura: MolduraDoPuzzle }
  /** `imagem` = `midia:<id>`; `null` = o mestre ainda não escolheu ("Sem imagem ainda", v2). */
  | { tipo: 'imagem'; imagem: string | null }
  | VisualDoRelevo

// ------------------------------------------------------------------ o painel em relevo (28/11, PEDIDOS item 2)

/**
 * O PAINEL EM RELEVO: um quadro de metal na parede, cortado em placas
 * (`COLUNAS_DO_RELEVO` x `LINHAS_DO_RELEVO`); as placas que faltam são os
 * encaixes (cada um com a `placa` dele) e as peças certas são itens do
 * acervo, um por placa, que os jogadores acham no mapa. A regra é sempre a
 * do lugar certo: a placa errada nem entra.
 *
 * `cena` = um relevo de fábrica (`puzzles/relevo/arte.ts`); `null` = a imagem
 * do mestre (`imagem`, `midia:<id>`; `null` = ainda sem imagem) cortada nas
 * mesmas placas. `metal` pinta a moldura e o relevo.
 */
export interface VisualDoRelevo {
  tipo: 'relevo'
  cena: CenaDoRelevo | null
  imagem: string | null
  metal: MetalDoRelevo
}

export type CenaDoRelevo = 'cavaleiro' | 'dragao' | 'navio' | 'leao' | 'serpente' | 'solELua'
export const CENAS_DO_RELEVO: readonly CenaDoRelevo[] = ['cavaleiro', 'dragao', 'navio', 'leao', 'serpente', 'solELua']

export type MetalDoRelevo = 'bronze' | 'ferro' | 'prata'
export const METAIS_DO_RELEVO: readonly MetalDoRelevo[] = ['bronze', 'ferro', 'prata']

/** As placas do painel: 4 colunas por 3 linhas, numeradas linha a linha (0 a 11). */
export const COLUNAS_DO_RELEVO = 4
export const LINHAS_DO_RELEVO = 3
export const PLACAS_DO_RELEVO = COLUNAS_DO_RELEVO * LINHAS_DO_RELEVO
/** Quantas placas faltam: de 3 a 6 (o pedido do dono). */
export const LACUNAS_DO_RELEVO_MIN = 3
export const LACUNAS_DO_RELEVO_MAX = 6
export const LACUNAS_DO_RELEVO_PADRAO = 4

export type FormaDoEncaixe = 'redondo' | 'brasao' | 'joia' | 'quadrado'
export const FORMAS_DO_ENCAIXE: readonly FormaDoEncaixe[] = ['redondo', 'brasao', 'joia', 'quadrado']

/** Posição e tamanho em % do quadro: o mesmo número serve o editor, o teste e a tela do jogador. */
interface LugarDoEncaixe {
  id: string
  x: number
  y: number
  /** Largura, em % da largura do quadro. */
  t: number
  forma: FormaDoEncaixe
  /**
   * Só no painel em relevo: a placa que falta aqui (0 a `PLACAS_DO_RELEVO` - 1).
   * O desenho do vão sai dela; `x`, `y` e `t` ficam no meio da placa, para o
   * app que não conhece o relevo mostrar ao menos um encaixe no lugar.
   */
  placa?: number
}

export type EncaixeDoPuzzle =
  /** `itemId` = a peça certa, um `ItemDoCatalogo.id` do acervo; `null` = o mestre ainda não escolheu. */
  | (LugarDoEncaixe & { jeito: 'peca'; itemId: string | null })
  /**
   * Juntar peças: as duas metades entram no mesmo encaixe e viram uma peça só,
   * que existe só no puzzle (`vira`). Vale qualquer que seja a regra.
   */
  | (LugarDoEncaixe & { jeito: 'metades'; metades: [string | null, string | null]; vira: { nome: string; imagem: string | null } })

/** Troca de peso: a peça guardada sai do pedestal quando a bandeja pesa o pedido. */
export interface TrocaDePeso {
  /** O `itemId` do acervo que vai para a mochila de quem apertou "Trocar". */
  guarda: string
  /** De `PESO_MIN` a `PESO_MAX`. */
  peso: number
  /** `itemId` -> peso. Mora aqui, e não no item, para não mexer no esquema da mochila nem no lobby. */
  pesos: Record<string, number>
  /** O centro do pedestal e da bandeja, em % do quadro. */
  x: number
  y: number
}

export type DicaDoPuzzle = { tipo: 'texto'; texto: string } | { tipo: 'documento'; docId: string }

export interface DesfechoDoPuzzle {
  /** A escolha que VOLTOU (a decisão 17 do v2 foi desfeita): só o texto, ou a arte se mexe e depois vem o texto. */
  modo: 'texto' | 'cena'
  texto: string
  /** O mesmo tipo do conteúdo do baú. */
  itens: ItemNoConteudo[]
  moedas: number
  /** Ids da biblioteca "Documentos". */
  documentos: string[]
  /** Só com moldura Porta ou o modelo 'porta'; a parede é `Desafio.portaLigada`. */
  abrePorta: boolean
}

export type CastigoDoPuzzle =
  | { tipo: 'nada' }
  | { tipo: 'dano'; pv: number; texto: string }
  | { tipo: 'armadilha'; pv: number; texto: string }
  /** Avisa o mestre com toast. */
  | { tipo: 'barulho'; texto: string }

export type TipoDeCastigo = CastigoDoPuzzle['tipo']

// ------------------------------------------------------------------ levas 2 a 4 (só o lugar, §1.6)

/**
 * As mecânicas previstas, para a tela dizer qual é. Combinação (rodas de
 * números e de símbolos, relógio, sequência de botões, com a resposta só no
 * mestre e conferida no host pelo "Tentar"); peças giratórias; luzes (os
 * fusíveis são encaixes comuns); empurrar estátuas (no mapa, não na tela de perto).
 */
export type MecanicaPrevista = 'combinacao' | 'giratorias' | 'luzes' | 'estatuas'
export const MECANICAS_PREVISTAS: readonly MecanicaPrevista[] = ['combinacao', 'giratorias', 'luzes', 'estatuas']

/**
 * A mecânica de uma leva futura, guardada COMO VEIO: o objeto do disco
 * inteiro, e não `{ tipo, bruto }` embrulhado, porque o mapa é gravado por
 * `JSON.stringify` e o embrulho estragaria o arquivo para o app mais novo. Um
 * app desta leva não joga um puzzle com `futuro` ("Este puzzle é de uma versão
 * mais nova do app"), mas também não o apaga ao salvar.
 */
export interface MecanicaFutura {
  tipo: string
  readonly [campo: string]: unknown
}

// ------------------------------------------------------------------ o progresso (de todos, no mapa)

/** Quem pôs, tirou ou agiu. O nome vai ao jogador ("posto por Bento"); os ids, nunca. */
export interface QuemMexe {
  personagemId: string | null
  tokenId: string
  nome: string
}

export interface PecaPosta {
  /** A vaga inteira (com quantidade 1), para voltar igual à mochila de quem pôs. */
  vaga: CarriedItem
  por: QuemMexe
}

/** As metades de um encaixe `metades`; pelo menos uma está posta (o encaixe vazio é `null`). */
export interface MetadesPostas {
  a: PecaPosta | null
  b: PecaPosta | null
}

export interface ProgressoDoPuzzle {
  /** Sobe a cada mudança; a tela velha é recusada (`velho`). */
  rev: number
  /** Pelo id do encaixe; ausente ou `null` = vazio. */
  encaixes: Record<string, PecaPosta | MetadesPostas | null>
  /** Troca de peso, na ordem em que entraram. Depois da troca ficam presas. */
  bandeja: PecaPosta[]
  trocaFeita: boolean
  resolvido: { por: string; em: number } | null
  erros: number
  /**
   * Os controles da combinação (`rodas`, `relogio` em minutos, `sequencia` =
   * toques certos até agora), e, das levas 3 e 4, as rotações das peças
   * giratórias e as luzes, que o leitor só guarda. Ausente = como nasceu.
   */
  controles?: Record<string, number | number[]>
  rotacoes?: number[]
  luzes?: boolean[]
  /** Na cooperação: o último acionamento de cada ponto (`null` = nenhum, ou a pessoa foi para outro). */
  acionados?: (AcionamentoDoPonto | null)[]
  /** Na mistura de líquidos: o que cada recipiente tem agora. Ausente = o começo. */
  mistura?: RecipienteNoProgresso[]
  /** Em sobrepor camadas: a pilha da mesa e o giro de cada lâmina. Ausente = mesa vazia. */
  camadas?: CamadasNoProgresso
  /** Nas peças deslizantes: onde cada peça está e os lances. Ausente = o começo. */
  deslizantes?: DeslizantesNoProgresso
  /** Na sombra projetada: o giro e a casa de cada recorte, o lampião e os movimentos. Ausente = o começo. */
  sombra?: SombraNoProgresso
  /** No labirinto da bolinha: onde a bolinha está e as contas. Ausente = no começo. */
  bolinha?: BolinhaNoProgresso
  /** Em espelhos e feixe de luz: o giro e a casa de cada peça móvel e os movimentos. Ausente = o começo. */
  espelhos?: EspelhosNoProgresso
  /** Em fios e conexões: o giro de cada peça, o fio de cada par e os movimentos. Ausente = o começo. */
  fios?: FiosNoProgresso
  /** No piano: quem tocou a última nota (o nome vai ao jogador, como as `ultimas` da caixa). Ausente = ninguém, ou um piano salvo antes de 29/11. */
  notaPor?: QuemMexe
  /** Na caixa de música: os pinos do cilindro e os movimentos. Ausente = o começo. */
  caixaDeMusica?: CaixaDeMusicaNoProgresso
  /** Em empurrar estátuas: onde cada estátua está e os empurrões. Ausente = o começo. */
  estatuas?: EstatuasNoProgresso
  /** No xadrez: as peças de agora e os lances. Ausente = o começo. */
  xadrez?: XadrezNoProgresso
  /** No Cada um vê uma parte: onde estão as cores e as marcas agora, e as teclas acesas. Ausente = o começo. */
  olhares?: OlharesNoProgresso
  /** Na Balança: onde está cada peça, as pesagens feitas e as escritas. Ausente = o começo. */
  balanca?: BalancaNoProgresso
  /** Barco no estaleiro: o material posto em cada obra, os passos do gesto e os lugares examinados. */
  barco?: BarcoNoProgresso
}

// ------------------------------------------------------------------ "Meus puzzles" (§1.3)

export interface ModeloDePuzzle {
  id: string
  criadoEm: number
  mudadoEm: number
  puzzle: Puzzle
}

export interface IndiceDeMeusPuzzles {
  versao: 1
  modelos: ModeloDePuzzle[]
}

// ------------------------------------------------------------------ peças de puzzle (§1.4)

/** A categoria do acervo das peças de puzzle (e a pasta de mesmo nome). */
export const CATEGORIA_DA_PECA_DE_PUZZLE = 'Peça de puzzle'

/**
 * As peças desenhadas da biblioteca: as 13 do v2 (`PECAS_BASE`) e as do
 * catálogo grande de 21/11 ("vastos itens, tanto para colocar em um lugar,
 * quanto para combinar quanto chaves"). A arte mora em `puzzles/arte/`. O id
 * é para sempre: o item do acervo é `item_peca_<id>` e os puzzles gravados
 * apontam para ele.
 */
export type IdDaPecaDesenhada = IdDaPecaDoV2 | IdDaPecaDeEncaixe | IdDaPecaDeMecanismo | IdDaPecaDeMaquina | IdDaMetade | IdDaChave

/** Para que serve a peça: pôr num encaixe, montar um mecanismo, juntar com a outra metade, ou abrir (as chaves). Agrupa a biblioteca. */
export type TipoDaPecaDesenhada = 'encaixe' | 'mecanismo' | 'metade' | 'chave'

/**
 * As peças do mecanismo (pedido de 01/12/2026: "que nem no puzzle você cria um
 * acervo de itens pré-prontos"): a peça que falta na fechadura Mecanismo da
 * porta, e serve também num encaixe de puzzle (`puzzles/arte/pecasDeMecanismo.ts`).
 */
export type IdDaPecaDeMecanismo =
  | 'mec-engrenagem-aco'
  | 'mec-pinhao-latao'
  | 'mec-engrenagem-dupla'
  | 'mec-roda-catraca'
  | 'mec-manivela-latao'
  | 'mec-mola'
  | 'mec-eixo-dentado'
  | 'mec-polia-cobre'
  | 'mec-fusivel'
  | 'mec-fusivel-vidro'
  | 'mec-chave-faca'
  | 'mec-ponte-cobre'

/** As peças do segundo lote dos visuais de máquina (24/12/2026, `puzzles/arte/pecasDeMaquina.ts`): servem em qualquer encaixe. */
export type IdDaPecaDeMaquina =
  | 'maq-lente-clara'
  | 'maq-lente-rubra'
  | 'maq-lente-ambar'
  | 'maq-planeta-vermelho'
  | 'maq-planeta-azul'
  | 'maq-planeta-anel'
  | 'maq-boca-estanho'
  | 'maq-boca-cobre'
  | 'maq-boca-latao'
  | 'maq-manipulo'
  | 'maq-botao-subir'
  | 'maq-barometro'
  | 'maq-cronometro'
  | 'maq-nivel-bolha'
  | 'maq-roda-madeira'
  | 'maq-carrete'
  | 'maq-segurelha'
  | 'maq-plugue-vermelho'
  | 'maq-plugue-verde'
  | 'maq-plugue-azul'
  | 'maq-plugue-marfim'
  | 'maq-disco-sol'
  | 'maq-disco-aguia'
  | 'maq-disco-chuva'

/** As peças novas para pôr num encaixe (medalhões, joias, engrenagens, olhos, brasões, estatuetas, orbes, máscaras) e as peças inteiras das metades. */
export type IdDaPecaDeEncaixe =
  | 'med-cervo'
  | 'med-coruja'
  | 'med-peixe'
  | 'med-serpente'
  | 'joia-esmeralda'
  | 'joia-rubi'
  | 'joia-ametista'
  | 'joia-onix'
  | 'engr-latao'
  | 'engr-cobre'
  | 'olho-jade'
  | 'olho-obsidiana'
  | 'bra-torre'
  | 'bra-corvo'
  | 'bra-rosa'
  | 'fig-cavalo'
  | 'fig-gato'
  | 'manivela'
  | 'orbe-cristal'
  | 'orbe-sombra'
  | 'placa-runas'
  | 'mascara-ouro'
  | 'mascara-prata'
  | 'tabua-runas'
  | 'disco-eclipse'
  | 'espelho-bronze'
  | 'selo-real'
  | 'estrela-prata'
  | 'coroa-bronze'

/** As metades: duas a duas, num encaixe de "Duas metades", viram a peça inteira (`puzzles/arte/metades.ts`). */
export type IdDaMetade =
  | 'metade-tabua-esq'
  | 'metade-tabua-dir'
  | 'metade-disco-sol'
  | 'metade-disco-lua'
  | 'metade-espelho-esq'
  | 'metade-espelho-dir'
  | 'metade-selo-esq'
  | 'metade-selo-dir'
  | 'metade-estrela-esq'
  | 'metade-estrela-dir'
  | 'metade-coroa-esq'
  | 'metade-coroa-dir'
  | 'metade-cervo-esq'
  | 'metade-cervo-dir'
  | 'metade-mascara-esq'
  | 'metade-mascara-dir'
  | 'metade-torre-esq'
  | 'metade-torre-dir'
  | 'metade-chave-argola'
  | 'metade-chave-haste'

/** As chaves novas: seis matérias (ferro, bronze, prata, ouro, pedra, osso) e uma argola com desenho em cada. */
export type IdDaChave =
  | 'chave-espadas'
  | 'chave-copas'
  | 'chave-ouros'
  | 'chave-paus'
  | 'chave-sol'
  | 'chave-lua'
  | 'chave-estrela'
  | 'chave-aguia'
  | 'chave-serpente'
  | 'chave-coroa'
  | 'chave-pedra'
  | 'chave-osso'
  | 'chave-cranio'
  | 'chave-mestra'
  | 'chave-roda'

/** As 13 peças desenhadas da biblioteca do v2 (`PECAS_BASE`). */
export type IdDaPecaDoV2 =
  | 'bra-carvalho'
  | 'bra-lobo'
  | 'bra-lua'
  | 'bra-sol'
  | 'chave-jardim'
  | 'chave-latao'
  | 'engr-bronze'
  | 'engr-ferro'
  | 'joia-ambar'
  | 'joia-safira'
  | 'med-garca'
  | 'med-sapo'
  | 'med-junco'

// ------------------------------------------------------------------ o motor (§2.1)

export type AcaoNoPuzzle =
  /** `metade` só escolhe o lado quando as duas metades são o mesmo item. */
  | { tipo: 'por'; encaixeId: string; vagaId: string; metade?: 'a' | 'b' }
  | { tipo: 'tirar'; encaixeId: string }
  | { tipo: 'porNaBandeja'; vagaId: string }
  /** Tira a última pedra posta. */
  | { tipo: 'tirarDaBandeja' }
  | { tipo: 'trocar' }
  /**
   * Combinação: a roda `roda` anda um passo (para cima, +1). Relativo: dois jogadores girando somam.
   * Peças giratórias: o anel `roda` (de fora para dentro) anda um passo; +1 = sentido horário.
   */
  | { tipo: 'girar'; roda: number; passo: 1 | -1 }
  /** Combinação: os ponteiros param em `minutos` depois das 12h (de 5 em 5; o arrasto manda só ao soltar). */
  | { tipo: 'ponteiro'; minutos: number }
  /**
   * Combinação: aperta o botão `botao` (índice nos nomes). Cada toque conta na sequência.
   * Interruptores: puxa a alavanca `botao` (na ordem de leitura do painel). Relativo: duas puxadas desfazem.
   */
  | { tipo: 'apertar'; botao: number }
  /** Combinação de rodas ou de relógio: confere o que está nos controles agora. */
  | { tipo: 'tentar' }
  /**
   * Mistura de líquidos: leva o recipiente `de` (ou a água da torneira) até o
   * `para` (outro recipiente, a pia ou o receptáculo). Relativo ao que o host tem.
   */
  | { tipo: 'despejar'; de: number | 'fonte'; para: number | 'ralo' | 'receptaculo' }
  /** Mistura de líquidos, na receita: joga um item da mochila no recipiente. */
  | { tipo: 'deitar'; vagaId: string; recipiente: number }
  /** Mistura de líquidos: a bancada volta ao começo (os ingredientes voltam a quem os pôs). */
  | { tipo: 'recomecar' }
  /** Sobrepor camadas: põe a lâmina da mochila no alto da pilha (o host acha o encaixe dela). */
  | { tipo: 'empilhar'; vagaId: string }
  /** Sobrepor camadas: a lâmina do encaixe gira um quarto de volta (+1 = sentido horário). Relativo. */
  | { tipo: 'girarLamina'; encaixeId: string; passo: 1 | -1 }
  /** Sobrepor camadas: a lâmina sobe (+1) ou desce (-1) um lugar na pilha. Relativo. */
  | { tipo: 'moverLamina'; encaixeId: string; passo: 1 | -1 }
  /** Peças deslizantes: a peça `peca` desliza para a casa vazia (o host confere que ela é vizinha dela agora). */
  | { tipo: 'deslizar'; peca: number }
  /** Sombra projetada: o recorte `alvo` (ou o lampião, `ALVO_DA_LUZ`) vai para a casa `casa` e fica no giro `giro` (valores absolutos; o que não vier fica). */
  | { tipo: 'mexerSombra'; alvo: number; casa?: number; giro?: number }
  /** Labirinto da bolinha: inclina a caixa para um lado; o host rola a bolinha até bater (o `recomecar` a põe no começo). */
  | { tipo: 'inclinar'; direcao: DirecaoDaBolinha }
  /** Espelhos e feixe de luz: a peça móvel `peca` fica no giro `giro` e na casa `casa` (valores absolutos; o que não vier fica). */
  | { tipo: 'mexerEspelho'; peca: number; casa?: number; giro?: number }
  /** Fios, modo girar: a peça que gira `peca` fica no giro `giro` (valor absoluto). */
  | { tipo: 'girarFio'; peca: number; giro: number }
  /** Fios, modo pares: o fio do par `par` passa a ser `caminho` (as casas, de um terminal; vazio apaga). O host recusa o que cruza. */
  | { tipo: 'ligarFio'; par: number; caminho: number[] }
  /** Caixa de música: põe (`ligado`) ou tira o pino da casa `casa` do cilindro (valor absoluto: repetir não muda nada). */
  | { tipo: 'pino'; casa: number; ligado: boolean }
  /** Empurrar estátuas: a estátua da casa `casa` anda uma casa para `direcao`, empurrada ou puxada (`puxar`, só quando o mestre deixa). O host confere na sala. */
  | { tipo: 'empurrar'; casa: number; direcao: DirecaoDaBolinha; puxar?: true }
  /**
   * Empurrar estátuas NO MAPA (01/12): a ficha `tokenId`, encostada na estátua do
   * selo `estatuas:<propId>`, a empurra (ou puxa) uma casa para `direcao`. Só
   * vale por `net/puzzleNoHost.ts` (`empurrarNoMapaNoHost`), que confere a
   * colisão no mapa; pelo caminho comum do puzzle o motor recusa.
   */
  | { tipo: 'empurrarNoMapa'; tokenId: string; direcao: DirecaoDaBolinha; puxar?: true }
  /** Xadrez: a peça branca da casa `de` vai à casa `para`. O host confere a regra e, no mate, responde pelas pretas. */
  | { tipo: 'lance'; de: number; para: number; promove?: TipoDaPeca }
  /**
   * Cada um vê uma parte: aperta a tecla do lugar `tecla`. Confere o `rev`: com o painel embaralhado
   * por outra pessoa no meio do caminho, a tecla já não é a que ele escolheu, e recusar não castiga.
   */
  | { tipo: 'tecla'; tecla: number }
  /** Cada um vê uma parte: pega o pedaço que está sem ninguém. Quem trata é a sessão (`net/sessao/olharesNaSessao.ts`); o motor recusa. */
  | { tipo: 'trocarDeLado'; pedaco: number }
  /** Balança: a peça vai para este lugar. Não olha o `rev`: vale sobre o que o host tem, e duas pessoas enchem os pratos juntas. */
  | { tipo: 'prato'; peca: number; lugar: LugarNaBalanca }
  /** Balança: puxa a alavanca. Confere o `rev`: com os pratos mudados por outra pessoa, a pesagem não é a que ele viu. */
  | { tipo: 'pesar' }
  /** Balança: "é esta", da peça que está na tampa do cofrinho. Também confere o `rev`. */
  | { tipo: 'acusar' }
  /** Barco no estaleiro: o material, o gesto e o exame. Nenhuma olha o `rev` (`acaoDeControle`): cada uma vale sobre o que o host tem. */
  | AcaoNoBarco
  /**
   * FECHADURAS (docs/design/fechaduras/PLANO.md): o fim do minigame da porta, ou
   * uma tentativa de senha. Só vale no selo `fechadura:<wallId>`; quem a confere
   * é `net/fechaduraNoHost.ts`, nunca o motor dos puzzles.
   */
  | { tipo: 'fechadura'; jogada: JogadaNaFechadura }

/**
 * Por que o pedido não valeu. Os 6 primeiros são os da mensagem
 * `puzzle.recusado` (§2.2): `longe` e `velho` saem do host; o resto, do motor.
 */
export type MotivoDaRecusa =
  | 'longe'
  | 'ocupado'
  | 'velho'
  | 'mudou'
  | 'nao_encaixa'
  // A peça que ela leva sem saber o que é, e que só serve depois de o mestre revelar (26/12).
  | 'desconhecida'
  | 'resolvido'
  | 'vazio'
  | 'sem_vaga'
  | 'sem_peca_certa'
  | 'sem_peso'
  | 'bandeja_cheia'
  | 'troca_feita'
  | 'versao_nova'
  | 'recipiente_vazio'
  | 'recipiente_cheio'
  | 'com_ingredientes'
  | 'nao_e_lamina'
  | 'lamina_repetida'
  | 'peca_presa'
  | 'bolinha_parada'
  | 'casa_tapada'
  | 'peca_que_falta'
  | 'sem_forca'
  | 'estatua_travada'
  | 'sala_no_comeco'
  | 'lance_ilegal'
  | 'casa_guardada'
  | 'partida_parada'
  | 'tabuleiro_no_comeco'
  // CADA UM VÊ UMA PARTE (24/12).
  | 'tecla_acesa'
  | 'lado_ocupado'
  // BALANÇA (25/12).
  | 'pratos_vazios'
  | 'pratos_desiguais'
  | 'ja_pesou'
  | 'sem_pesagens'
  // BARCO NO ESTALEIRO (25/12).
  | 'nao_serve'
  | 'sem_material'
  | 'material_completo'
  | 'falta_material'
  | 'obra_comecada'
  | 'obra_pronta'
  // FECHADURAS: as recusas da porta trancada (`net/fechaduraNoHost.ts`).
  | 'sem_lock_pick'
  | 'fechadura_travada'
  | 'fechadura_travada_por_tempo'
  | 'fechadura_travada_por_rodadas'
  | 'sem_a_peca'
  | 'sem_folego'
  | 'porta_destrancada'
  | 'atributo_nao_confere'
  // ESTÁTUAS NO MAPA (01/12): a galeria é no mapa, e a ficha precisa estar encostada na estátua.
  | 'estatuas_no_mapa'
  | 'estatua_longe'

/** O texto que o jogador lê na recusa (os do v2 e do v1). */
export const TEXTO_DA_RECUSA: Readonly<Record<MotivoDaRecusa, string>> = {
  longe: 'Você está longe demais.',
  ocupado: 'Já tem uma peça aqui. Tire-a antes.',
  velho: 'O puzzle mudou enquanto você mexia.',
  mudou: 'O mestre mudou este puzzle.',
  nao_encaixa: 'Não encaixa aqui.',
  desconhecida: 'Você ainda não sabe o que é isto. Peça ao mestre para revelar.',
  resolvido: 'Preso: o puzzle já foi resolvido.',
  vazio: 'Não há nada aqui para tirar.',
  sem_vaga: 'Essa peça não está mais na mochila.',
  sem_peca_certa: 'Este encaixe ainda não tem peça certa: o mestre não escolheu.',
  sem_peso: 'Na bandeja só vão pedras com peso marcado.',
  bandeja_cheia: 'Não cabe mais nada na bandeja.',
  troca_feita: 'A troca já foi feita.',
  versao_nova: 'Este puzzle é de uma versão mais nova do app.',
  recipiente_vazio: 'Não há líquido nesse recipiente.',
  recipiente_cheio: 'Não cabe mais nada nesse recipiente.',
  com_ingredientes: 'Com ingredientes dentro, ele só vai para o receptáculo ou para a pia.',
  nao_e_lamina: 'Isso não é uma lâmina desta mesa.',
  lamina_repetida: 'Essa lâmina já está na mesa.',
  peca_presa: 'Essa peça não tem para onde deslizar.',
  bolinha_parada: 'A bolinha já está encostada desse lado.',
  casa_tapada: 'A peça que faltava tapa a casa vazia. Tire-a para deslizar.',
  peca_que_falta: 'Esta peça ainda falta: ache-a e encaixe na casa tracejada.',
  sem_forca: 'O painel está sem força: falta o fusível na caixa ao lado.',
  estatua_travada: 'A estátua não sai do lugar para esse lado: falta espaço na frente dela ou atrás, onde você ficaria.',
  sala_no_comeco: 'A sala já está como começou: não há o que recomeçar.',
  lance_ilegal: 'Essa peça não anda assim (ou deixaria o seu rei em xeque).',
  casa_guardada: 'Essa casa está guardada por uma sentinela preta: a peça não pode parar ali.',
  sem_lock_pick: 'Você precisa de um Lock pick na mochila.',
  fechadura_travada: 'A fechadura travou. Só o mestre destrava.',
  fechadura_travada_por_tempo: 'A fechadura travou por um tempo. Espere e tente de novo.',
  fechadura_travada_por_rodadas: 'A fechadura travou por algumas rodadas. Espere a batalha andar e tente de novo.',
  sem_a_peca: 'Falta uma peça no mecanismo. Ache-a e tente de novo.',
  sem_folego: 'Você ainda está sem fôlego. Espere um pouco.',
  porta_destrancada: 'Esta porta já está destrancada.',
  atributo_nao_confere: 'O atributo da sua ficha mudou durante a tentativa. Feche e tente de novo.',
  partida_parada: 'A partida parou: o Recomeçar põe o tabuleiro como estava.',
  tabuleiro_no_comeco: 'O tabuleiro já está como começou: não há o que recomeçar.',
  tecla_acesa: 'Essa tecla já está acesa.',
  lado_ocupado: 'Esse lado já está com alguém.',
  pratos_vazios: 'Os pratos estão vazios: ponha alguma coisa antes de pesar.',
  pratos_desiguais: 'Ponha o mesmo número de peças nos dois pratos: senão, o mais cheio desce sempre.',
  ja_pesou: 'Isto já foi pesado. Mude uma peça de lugar para pesar de novo.',
  sem_pesagens: 'Acabaram as pesagens: agora é dizer qual é a falsa.',
  nao_serve: 'Esta obra não usa isso.',
  sem_material: 'Você não tem na mochila o que falta aqui.',
  material_completo: 'Disso já tem o bastante aqui.',
  falta_material: 'Ainda falta material para começar.',
  obra_comecada: 'O trabalho já começou: o material virou barco e não volta.',
  obra_pronta: 'Esta parte já está pronta.',
  estatuas_no_mapa: 'Estas estátuas estão no mapa: encoste numa delas e empurre.',
  estatua_longe: 'Encoste a ficha na estátua, de frente para o lado em que ela vai.',
}

/** O castigo que de fato faz algo (o `nada` não sai como efeito). */
export type CastigoQueAge = Exclude<CastigoDoPuzzle, { tipo: 'nada' }>

export type EfeitoDoPuzzle =
  | { tipo: 'recusado'; motivo: MotivoDaRecusa }
  /** As duas metades se juntaram neste encaixe. */
  | { tipo: 'juntou'; encaixeId: string }
  /**
   * Tudo cheio na ordem errada, ou a bandeja com o peso errado; na combinação,
   * o "Tentar" com as rodas erradas, a hora errada, ou o botão fora da sequência.
   */
  | { tipo: 'errou'; em: 'ordem' | 'combinacao' | 'hora' | 'sequencia' | 'mistura' | 'giros' | 'puxadas' | 'queda' | 'empurroes' | 'lances' | 'tecla' | 'pesagens' | 'falsa' | 'material' }
  | { tipo: 'errou'; em: 'peso'; soma: number; pedido: number }
  | { tipo: 'resolveu' }
  /** A peça guardada saiu do pedestal e foi para a mochila de quem trocou. */
  | { tipo: 'trocou'; guarda: string }
  /**
   * Uma peça saiu do puzzle e é de OUTRA pessoa (a de quem age já voltou à
   * mochila devolvida pelo motor): quem chamou a põe na ficha dela.
   */
  | { tipo: 'devolver'; para: QuemMexe; vaga: CarriedItem }
  /** Só no jogo, nunca no teste: o desfecho a entregar a quem resolveu. */
  | { tipo: 'entregar'; para: QuemMexe; desfecho: DesfechoDoPuzzle }
  /** Só no jogo, nunca no teste: o castigo de quem errou. */
  | { tipo: 'castigar'; para: QuemMexe; castigo: CastigoQueAge }

/** O item do acervo como ele vai para a mochila (o mesmo formato de `ItemParaDar` em `lib/items.ts`). */
export type PecaDoAcervo = Omit<CarriedItem, 'id' | 'acesa'>

export interface ContextoDoMotor {
  quem: QuemMexe
  /** Relógio do host (ms desde 1970), para o `resolvido.em`. O motor não lê relógio. */
  agora: number
  /**
   * `teste`: o "Testar como jogador" do editor, com uma mochila de mentira. A
   * conta é a MESMA do jogo; só não saem `entregar` nem `castigar`.
   */
  modo: 'jogo' | 'teste'
  /** O item do acervo pelo id (a peça guardada da troca); `null` = o mestre o apagou. */
  pecaDoAcervo: (itemId: string) => PecaDoAcervo | null
  /** Id novo para uma vaga que entra na mochila. */
  novoId: () => string
  /**
   * Na cooperação, no jogo: o ponto onde a ficha de quem age está (o host
   * conferiu o alcance pelo selo daquele ponto). Ausente no jogo = nenhum ponto
   * (recusa `longe`); no teste, o mestre usa qualquer um.
   */
  ponto?: number
  /**
   * Empurrar estátuas NO MAPA (01/12): o host já conferiu e fez o empurrão no
   * mapa (`puzzles/estatuas/noMapa.ts`) e diz se agora toda marca tem estátua.
   * Ausente = a ação não veio do host das estátuas no mapa (o motor recusa).
   */
  estatuasNoMapa?: { nasMarcas: boolean }
}

export interface ResultadoDoMotor {
  progresso: ProgressoDoPuzzle
  /** A mochila de quem agiu, depois da ação. */
  mochila: CarriedItem[]
  efeitos: EfeitoDoPuzzle[]
}

// ------------------------------------------------------------------ o recorte do jogador (§2.3)

/** O que está num encaixe, como o jogador vê. */
export interface PostaNaVista {
  nome: string
  imagem: string | null
  /** Quem pôs ("Lara", ou "Lara e Bento" nas metades juntas). */
  por: string
}

export interface EncaixeNaVista {
  id: string
  x: number
  y: number
  t: number
  forma: FormaDoEncaixe
  jeito: 'peca' | 'metades'
  posta: PostaNaVista | null
  /** Só nas metades: quantas estão postas. */
  metadesPostas?: 0 | 1 | 2
  /** Só no painel em relevo: a placa que falta aqui (o desenho do vão). */
  placa?: number
}

export interface VagaNaVista {
  vagaId: string
  nome: string
  imagem: string | null
  /** Quantas a vaga tem (a pilha de peças iguais): é a mochila dele, nada a esconder. */
  quantidade: number
  /** É da categoria "Peça de puzzle" (as peças vêm primeiro). Nunca quer dizer "serve aqui". */
  peca: boolean
}

/**
 * O puzzle como vai ao jogador, montado por LISTA BRANCA em `puzzles/recorte.ts`.
 * Nunca vão: a peça certa de cada encaixe, a regra e a ordem certa, a peça
 * guardada da troca, os pesos, o castigo antes do erro, o desfecho antes de
 * resolver, a porta ligada, o `modeloId` e o nome do mestre.
 */
export interface VistaDoPuzzle {
  desafioId: string
  rev: number
  /** O `nomePublico`. */
  titulo: string
  /** A arte e a imagem: o que ele vê olhando. */
  visual: VisualDoPuzzle
  encaixes: EncaixeNaVista[]
  /** O peso pedido vai porque o mostrador do v1 o mostra. */
  troca: { x: number; y: number; pesoPedido: number; naBandeja: { nome: string; peso: number }[]; feita: boolean } | null
  /**
   * Num documento que ele não leu, só sabe que existe: `podeLer: false` e título vazio. O que ele já leu leva o
   * `docId`, que já está na lista dele, para o "Ler" reabrir pela lista (`documento.ler` com `daLista`).
   */
  dica: { tipo: 'texto'; texto: string } | { tipo: 'documento'; titulo: string; podeLer: true; docId: string } | { tipo: 'documento'; titulo: string; podeLer: false } | null
  resolvido: boolean
  contagem: { postos: number; total: number }
  /** A mochila DELE. */
  mochila: VagaNaVista[]
  /** O controle da combinação; ausente = o puzzle é de encaixes (que, na combinação, não vão). */
  combinacao?: CombinacaoNaVista
  /** O medalhão das peças giratórias; ausente = não é desse tipo (e então os encaixes não vão). */
  giratorias?: GiratoriasNaVista
  /** O painel dos interruptores com estado; ausente = não é desse tipo (e então os encaixes não vão). */
  interruptores?: InterruptoresNaVista
  /** Os pontos da cooperação em dois lugares; ausente = não é desse tipo (e então os encaixes não vão). */
  cooperacao?: CooperacaoNaVista
  /** A bancada da mistura de líquidos; ausente = não é desse tipo (e então os encaixes não vão). */
  mistura?: MisturaNaVista
  /** A mesa de luz de sobrepor camadas; ausente = não é desse tipo (e então os encaixes não vão: as lâminas vão aqui). */
  camadas?: CamadasNaVista
  /** O tabuleiro das peças deslizantes; ausente = não é desse tipo (e então os encaixes não vão; nas deslizantes, só o da peça que falta, quando ela está fora). */
  deslizantes?: DeslizantesNaVista
  /** A bancada da sombra projetada; ausente = não é desse tipo (e então os encaixes não vão). */
  sombra?: SombraNaVista
  /** A caixa do labirinto da bolinha; ausente = não é desse tipo (e então os encaixes não vão). */
  bolinha?: BolinhaNaVista
  /** O tabuleiro dos espelhos e do feixe de luz; ausente = não é desse tipo (e então os encaixes não vão). */
  espelhos?: EspelhosNaVista
  /** A placa de fios e conexões; ausente = não é desse tipo (e então os encaixes não vão). */
  fios?: FiosNaVista
  /** O cilindro da caixa de música; ausente = não é desse tipo (e então os encaixes não vão). */
  caixaDeMusica?: CaixaDeMusicaNaVista
  /** A sala das estátuas; ausente = não é desse tipo (e então os encaixes não vão). */
  estatuas?: EstatuasNaVista
  /** O tabuleiro do xadrez; ausente = não é desse tipo (e então os encaixes não vão). */
  xadrez?: XadrezNaVista
  /** O painel do Cada um vê uma parte, só com o pedaço de quem recebe; ausente = não é desse tipo. */
  olhares?: OlharesNaVista
  /** Balança: os pratos, as peças e as pesagens escritas (nunca a falsa nem o peso escondido da carga). */
  balanca?: BalancaNaVista
  /** Barco no estaleiro: as obras que o grupo conhece (nunca a avaria que ninguém achou nem o material escondido). */
  barco?: BarcoNaVista
  /** O puzzle traz uma mecânica de uma leva que este app não joga. */
  versaoNova?: true
}

