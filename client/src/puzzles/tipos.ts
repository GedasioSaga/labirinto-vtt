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
import type { EscalaDaCaixaDeMusica, MelodiaDeFabrica, PassosDaCaixaDeMusica } from './caixaDeMusica/musica'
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
  /** Exigido por `nomePadraoDoDesafio`, que lê `minigame.npc`; sempre vazio. */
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
  futuro?: CombinacaoDoPuzzle | GiratoriasDoPuzzle | InterruptoresDoPuzzle | CooperacaoDoPuzzle | MisturaDoPuzzle | CamadasDoPuzzle | DeslizantesDoPuzzle | SombraDoPuzzle | BolinhaDoPuzzle | EspelhosDoPuzzle | FiosDoPuzzle | CaixaDeMusicaDoPuzzle | EstatuasDoPuzzle | XadrezDoPuzzle | MecanicaFutura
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

export type ModeloDoPuzzle = 'fonte' | 'porta' | 'cofre' | 'altar'
export const MODELOS_DO_PUZZLE: readonly ModeloDoPuzzle[] = ['fonte', 'porta', 'cofre', 'altar']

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

// ------------------------------------------------------------------ a combinação (leva 2, antecipada em 20/11)

/**
 * Os 4 tipos do grilling de 19/11 (rodas de números, rodas de símbolos,
 * ponteiros de relógio e sequência de botões) e o piano (29/11, o 9º da fila
 * de puzzles: a sequência musical, com som). Um app de antes do piano lê o
 * piano como "versão mais nova" e o guarda como veio.
 */
export type FormaDaCombinacao = 'numeros' | 'simbolos' | 'relogio' | 'botoes' | 'piano'
export const FORMAS_DA_COMBINACAO: readonly FormaDaCombinacao[] = ['numeros', 'simbolos', 'relogio', 'botoes', 'piano']

/** Os 6 glifos das rodas de símbolos do v2 (`SIMBOLOS`), nesta ordem: a roda gira por eles. */
export type SimboloDaRoda = 'ancora' | 'estrela' | 'peixe' | 'coroa' | 'chave' | 'olho'
export const SIMBOLOS_DA_RODA: readonly SimboloDaRoda[] = ['ancora', 'estrela', 'peixe', 'coroa', 'chave', 'olho']

/** O editor do v2: de 3 a 6 rodas, de 2 a 6 botões e uma sequência de até 12 toques. */
export const RODAS_MIN = 3
export const RODAS_MAX = 6
export const BOTOES_MIN = 2
export const BOTOES_MAX = 6
export const SEQUENCIA_MAX = 12
/** O nome de um botão ("IV", "Lua"): cabe no botão redondo do v2. */
export const ROTULO_DO_BOTAO_MAX = 12
/** O relógio guarda a hora em minutos depois das 12h (0 a 715), de 5 em 5, como o mostrador do v2. */
export const MINUTOS_NO_MOSTRADOR = 720
export const PASSO_DO_RELOGIO = 5

/**
 * A combinação, como o mestre a guarda (o `futuro` do plano §1.6, agora
 * jogado): a resposta mora SÓ aqui, e nunca vai ao jogador (o recorte manda o
 * número de rodas, os nomes dos botões e o tamanho da sequência). A hora é em
 * minutos depois das 12h (`2:50` = 170). Os botões são pelo índice em `rotulos`.
 * `type`, e não `interface`, para caber no `futuro` guardado como veio.
 */
export type CombinacaoDoPuzzle =
  | { tipo: 'combinacao'; forma: 'numeros'; resposta: number[] }
  | { tipo: 'combinacao'; forma: 'simbolos'; resposta: SimboloDaRoda[] }
  | { tipo: 'combinacao'; forma: 'relogio'; resposta: number }
  | { tipo: 'combinacao'; forma: 'botoes'; rotulos: string[]; resposta: number[] }
  /** A melodia em teclas (0 = Dó ... 12 = Dó agudo, `piano/piano.ts`); `nomesDasNotas` = os nomes nas teclas. */
  | { tipo: 'combinacao'; forma: 'piano'; resposta: number[]; nomesDasNotas: boolean; oitavas?: 1 | 2; bemois?: boolean }

/** O controle como o jogador o vê (lista branca do recorte): onde está, e o que está nele agora. */
export type CombinacaoNaVista = { x: number; y: number; s: number } & (
  /** `rodas` = o algarismo de cada roda; nos símbolos, o índice em `SIMBOLOS_DA_RODA`. */
  | { forma: 'numeros' | 'simbolos'; rodas: number[] }
  | { forma: 'relogio'; minutos: number }
  /** `total` = os toques da sequência (as luzes do v2); `certos` = quantos já acenderam. */
  | { forma: 'botoes'; rotulos: string[]; total: number; certos: number }
  /**
   * O piano não diz o tamanho da melodia nem quantas notas já valem (como nos
   * jogos). `tocadas` conta as notas tocadas por todos e `ultima` é a tecla da
   * mais recente: quem não tocou ouve a nota quando a conta muda.
   */
  | { forma: 'piano'; nomesDasNotas: boolean; tocadas: number; ultima: number | null; oitavas: 1 | 2; bemois: boolean; por: string | null }
)

// ------------------------------------------------------------------ as peças giratórias (28/11, 2º da fila de puzzles)

/**
 * AS PEÇAS GIRATÓRIAS (`docs/design/puzzles/FILA.md`): um medalhão na parede
 * com 3 a 6 anéis em volta de um miolo fixo. Cada anel gira de 45 em 45 graus
 * (`PASSOS_DO_GIRO` posições); o puzzle cede com todos na posição certa. Mora
 * no `futuro`, como a combinação (o app de antes guarda "como veio").
 *
 * O desenho gravado nos anéis: uma cena de fábrica (as do painel em relevo,
 * recortadas num círculo), uma imagem do mestre (`imagem`, `midia:<id>`) ou
 * símbolos (cada anel com os 8 de `SIMBOLOS_DO_ANEL`; `simbolos[k]` é o que o
 * anel `k` precisa mostrar na marca de cima). Os anéis contam de fora para dentro.
 *
 * `vizinhas`: girar um anel leva junto os dois vizinhos (o modo difícil).
 * `embaralho`: a semente do começo; o começo sai dela por giros de verdade,
 * então sempre tem solução. A posição certa e o começo ficam só no host.
 */
export interface GiratoriasDoPuzzle {
  tipo: 'giratorias'
  desenho: DesenhoDasGiratorias
  cena: CenaDoRelevo
  imagem: string | null
  material: MaterialDasGiratorias
  aneis: number
  simbolos: SimboloDoAnel[]
  vizinhas: boolean
  embaralho: number
  /** Castiga a cada N giros (de `CASTIGO_A_CADA_MIN` a `CASTIGO_A_CADA_MAX`); ausente = nunca, como antes de 29/11. */
  castigoACada?: number
  /** O começo montado à mão pelo mestre (29/11): `comeco[k]` = quantos dentes de 45 graus o anel `k` começa fora. Ausente = o sorteado. */
  comeco?: number[]
}

export type DesenhoDasGiratorias = 'cena' | 'imagem' | 'simbolos'
export const DESENHOS_DAS_GIRATORIAS: readonly DesenhoDasGiratorias[] = ['cena', 'imagem', 'simbolos']

export type MaterialDasGiratorias = 'bronze' | 'ferro' | 'prata' | 'pedra'
export const MATERIAIS_DAS_GIRATORIAS: readonly MaterialDasGiratorias[] = ['bronze', 'ferro', 'prata', 'pedra']

/** Os 8 símbolos de cada anel, um por posição. */
export type SimboloDoAnel = 'sol' | 'lua' | 'estrela' | 'olho' | 'peixe' | 'coroa' | 'chave' | 'ancora'
export const SIMBOLOS_DO_ANEL: readonly SimboloDoAnel[] = ['sol', 'lua', 'estrela', 'olho', 'peixe', 'coroa', 'chave', 'ancora']

/** Quantas posições um anel tem numa volta (de 45 em 45 graus). */
export const PASSOS_DO_GIRO = 8
export const ANEIS_MIN = 3
export const ANEIS_MAX = 6
export const ANEIS_PADRAO = 4

/**
 * O medalhão como o jogador o vê (lista branca do recorte): o desenho, o
 * material e onde cada anel está agora. Nunca vão a posição certa nem o começo.
 * `giros[k]` = a posição do anel `k` (de fora para dentro), em passos no
 * sentido horário; nos símbolos, o que está na marca sai dela (`simboloNaMarca`).
 */
export interface GiratoriasNaVista {
  desenho: DesenhoDasGiratorias
  /** Só no desenho `cena`. */
  cena: CenaDoRelevo | null
  /** Só no desenho `imagem` (`null` = o mestre ainda não escolheu). */
  imagem: string | null
  material: MaterialDasGiratorias
  giros: number[]
  vizinhas: boolean
}

// ------------------------------------------------------------------ os interruptores com estado (28/11, 3º da fila de puzzles)

/**
 * OS INTERRUPTORES COM ESTADO (`docs/design/puzzles/FILA.md`): um painel de
 * metal na parede com 3 a 9 lampiões, cada um com a sua alavanca embaixo.
 * Puxar uma alavanca abre ou fecha o gás do lampião dela e o dos ligados a ela
 * (`ligacao`); o puzzle cede quando os lampiões ficam como o `objetivo` pede.
 * Mora no `futuro`, como as peças giratórias.
 *
 * `ligacao`: `vizinhos` (os do lado, na grade: em cima, embaixo, à esquerda, à
 * direita), `linha` (todos da mesma linha e da mesma coluna) ou `propria`
 * (`ligados[i]` = os OUTROS que a alavanca `i` vira; a dela vira sempre).
 * `objetivo`: `todas` acesas, ou `desenho` (`desenho[i]` = o lampião `i` aceso);
 * `desenhoNoPainel` põe o desenho numa plaqueta do painel (senão, ele fica com
 * o mestre, para dar como pista). `embaralho`: a semente do começo, que sai do
 * objetivo por puxadas de verdade (sempre tem volta). Só o host conhece a regra.
 */
export interface InterruptoresDoPuzzle {
  tipo: 'interruptores'
  material: MaterialDosInterruptores
  quantos: number
  ligacao: LigacaoDosInterruptores
  ligados: number[][]
  objetivo: ObjetivoDosInterruptores
  desenho: boolean[]
  desenhoNoPainel: boolean
  embaralho: number
  /** Alavanca (ausente, como antes de 29/11), botão de apertar ou disjuntor. */
  controle?: ControleDosInterruptores
  /** Castiga a cada N puxadas (de `CASTIGO_A_CADA_MIN` a `CASTIGO_A_CADA_MAX`); ausente = nunca. */
  castigoACada?: number
  /** O fusível que falta (29/11): está fora, como um item (o fusível de rosca); sem ele o painel fica sem força. Ausente = já vem no painel. */
  pecaFora?: boolean
  /** O começo montado à mão pelo mestre (29/11): `comeco[i]` = o lampião `i` aceso. Ausente = o sorteado pelo `embaralho`. */
  comeco?: boolean[]
}

export type MaterialDosInterruptores = 'latao' | 'ferro'
export const MATERIAIS_DOS_INTERRUPTORES: readonly MaterialDosInterruptores[] = ['latao', 'ferro']

/**
 * O que o jogador aciona em cada lampião (29/11, os exemplos do pedido da fila:
 * chaves e disjuntores): a alavanca que desce e volta na mola, o botão de
 * apertar que afunda, ou o disjuntor, cuja alça fica em cima com o circuito
 * ligado e embaixo desligado. Só a arte e o som mudam; a regra é a mesma.
 */
export type ControleDosInterruptores = 'alavanca' | 'botao' | 'disjuntor'
export const CONTROLES_DOS_INTERRUPTORES: readonly ControleDosInterruptores[] = ['alavanca', 'botao', 'disjuntor']

/**
 * O castigo a cada N movimentos (29/11; o grilling de 19/11: o mestre escolhe o
 * castigo de cada puzzle, padrão nada). Vale nas peças giratórias (giros) e nos
 * interruptores (puxadas); ausente ou 0 = nunca castiga, como antes.
 */
export const CASTIGO_A_CADA_MIN = 3
export const CASTIGO_A_CADA_MAX = 99
export const CASTIGO_A_CADA_PADRAO = 12

export type LigacaoDosInterruptores = 'vizinhos' | 'linha' | 'propria'
export const LIGACOES_DOS_INTERRUPTORES: readonly LigacaoDosInterruptores[] = ['vizinhos', 'linha', 'propria']

export type ObjetivoDosInterruptores = 'todas' | 'desenho'
export const OBJETIVOS_DOS_INTERRUPTORES: readonly ObjetivoDosInterruptores[] = ['todas', 'desenho']

export const INTERRUPTORES_MIN = 3
export const INTERRUPTORES_MAX = 9
export const INTERRUPTORES_PADRAO = 6

/**
 * O painel como o jogador o vê (lista branca do recorte): o material, o que
 * cada lampião mostra agora e o objetivo. A regra (quem vira quem) e o começo
 * nunca vão; o desenho só vai quando o mestre o pôs na plaqueta do painel.
 */
export interface InterruptoresNaVista {
  material: MaterialDosInterruptores
  luzes: boolean[]
  objetivo: ObjetivoDosInterruptores
  /** Só no objetivo `desenho` com a plaqueta no painel. */
  desenho: boolean[] | null
  /** O que se aciona: alavanca, botão ou disjuntor (a vista de antes de 29/11 lê como alavanca). */
  controle: ControleDosInterruptores
  /** O fusível que falta (29/11): se já foi posto na caixa. Ausente = o painel não tem fusível fora. */
  pecaQueFalta?: PecaQueFaltaNaVista
}

// ------------------------------------------------------------------ a cooperação em dois lugares (28/11, 4º da fila de puzzles)

/**
 * A COOPERAÇÃO EM DOIS LUGARES (`docs/design/puzzles/FILA.md`): dois ou três
 * pontos do mapa ligados ao MESMO puzzle (uma alavanca numa sala e outra noutra,
 * uma placa de pressão, o botão de um painel). Cada ponto só obedece a quem tem
 * a ficha encostada nele (o host confere o alcance, a régua do selo), e o puzzle
 * cede quando todos foram acionados dentro da mesma janela (`janela`, em
 * segundos). Uma pessoa vale por um ponto só: acionar outro solta o de antes.
 *
 * O primeiro ponto é o lugar do desafio; os outros moram no desafio
 * (`Desafio.outrosLugares`), porque são do mapa e não do puzzle: a cópia que
 * volta do modelo não os apaga. Mora no `futuro`, como os interruptores.
 */
export interface CooperacaoDoPuzzle {
  tipo: 'cooperacao'
  material: MaterialDosInterruptores
  /** Em segundos, de `JANELA_MIN` a `JANELA_MAX`. */
  janela: number
  /** De `PONTOS_MIN` a `PONTOS_MAX`, um por lugar no mapa, na ordem do mestre. */
  pontos: PontoDaCooperacao[]
}

export interface PontoDaCooperacao {
  /** O que o jogador encontra ali. */
  arte: ArteDoPonto
  /** O nome que todos leem ("Cripta"); vazio = "Ponto 2". */
  rotulo: string
}

export type ArteDoPonto = 'alavanca' | 'placa' | 'painel'
export const ARTES_DO_PONTO: readonly ArteDoPonto[] = ['alavanca', 'placa', 'painel']

export const PONTOS_MIN = 2
export const PONTOS_MAX = 3
export const JANELA_MIN = 2
export const JANELA_MAX = 30
export const JANELA_PADRAO = 5
export const ROTULO_DO_PONTO_MAX = 24

/** Quem acionou um ponto e quando (o relógio do host). */
export interface AcionamentoDoPonto {
  em: number
  por: QuemMexe
}

/**
 * A cooperação como o jogador a vê (lista branca do recorte): cada ponto com o
 * que tem, o nome, se está aceso, quanto falta para apagar (`restaMs`, contado
 * no host na hora da vista) e quem o acionou (só o nome). `meuPonto` = onde a
 * ficha dele está; `null` = o teste do editor, em que o mestre usa todos. Os
 * lugares no mapa nunca vão.
 */
export interface CooperacaoNaVista {
  material: MaterialDosInterruptores
  janela: number
  meuPonto: number | null
  pontos: PontoNaVista[]
}

export interface PontoNaVista {
  arte: ArteDoPonto
  rotulo: string
  aceso: boolean
  restaMs: number
  /** O nome de quem acionou; `''` = ninguém (ou já apagou). */
  por: string
}

// ------------------------------------------------------------------ a mistura de líquidos (28/11, 5º da fila de puzzles)

/**
 * A MISTURA DE LÍQUIDOS (`docs/design/puzzles/FILA.md`): uma bancada de vidro e
 * latão na parede, com 2 a 5 recipientes, uma pia com torneira (a `fonte` de
 * água; sem ela, só há o que os recipientes já trazem) e um receptáculo. O
 * jogador leva um recipiente até outro (despeja até um esvaziar ou o outro
 * encher), até a torneira (enche) ou até a pia (esvazia), e por fim até o
 * receptáculo, que confere o alvo do `modo`:
 * - `volumes`: os `litros` exatos (o "meça 4 com jarras de 3 e 5");
 * - `cores`: a cor certa (a proporção de `cor`, nas partes de cada líquido);
 * - `receita`: os `ingredientes` (itens do acervo achados no mapa, na ordem se
 *   `emOrdem`) na água, com `litros` exatos ou qualquer quantidade (`null`).
 * Errar no receptáculo castiga e, por `aoErrar`, derrama só o que foi posto ou
 * faz a bancada voltar ao começo. O começo é o que cada recipiente traz
 * (`comeca` e `quanto`). Mora no `futuro`, como a cooperação.
 */
export interface MisturaDoPuzzle {
  tipo: 'mistura'
  modo: ModoDaMistura
  material: MaterialDosInterruptores
  /** De `RECIPIENTES_MIN` a `RECIPIENTES_MAX`, na ordem da bancada. */
  recipientes: RecipienteDaMistura[]
  /** A torneira da pia (água sem fim). Nas cores nunca há. */
  fonte: boolean
  /** Volumes: os litros pedidos. Receita: os litros de água pedidos; `null` = qualquer quantidade. */
  litros: number | null
  /** Cores: as partes de cada líquido (na ordem de `LIQUIDOS_DA_MISTURA`), na menor proporção. */
  cor: number[]
  /** Receita: os itens do acervo, na ordem da receita. */
  ingredientes: IngredienteDaMistura[]
  emOrdem: boolean
  /** Receita: o ingrediente fora da receita turva a mistura na hora (senão, só o receptáculo diz). */
  turvaNaHora: boolean
  aoErrar: AoErrarNaMistura
  /** O alvo numa plaqueta da bancada; senão, fica com o mestre (para dar como pista). */
  alvoNaPlaqueta: boolean
}

export type ModoDaMistura = 'volumes' | 'cores' | 'receita'
export const MODOS_DA_MISTURA: readonly ModoDaMistura[] = ['volumes', 'cores', 'receita']

/** Os líquidos da bancada; as `partes` de um recipiente vêm nesta ordem. */
export type LiquidoDaMistura = 'agua' | 'vermelho' | 'amarelo' | 'azul' | 'branco'
export const LIQUIDOS_DA_MISTURA: readonly LiquidoDaMistura[] = ['agua', 'vermelho', 'amarelo', 'azul', 'branco']

export type AoErrarNaMistura = 'derrama' | 'recomeca'
export const AO_ERRAR_NA_MISTURA: readonly AoErrarNaMistura[] = ['derrama', 'recomeca']

export interface RecipienteDaMistura {
  /** Em litros, de 1 a `CAPACIDADE_MAX`. */
  capacidade: number
  /** O líquido do começo (`null` = vazio). Nos volumes e na receita, só água. */
  comeca: LiquidoDaMistura | null
  /** Quanto dele no começo, de 0 à capacidade. */
  quanto: number
}

export interface IngredienteDaMistura {
  /** Um `ItemDoCatalogo.id` do acervo. */
  itemId: string
  /** O nome de quando o mestre o escolheu (a plaqueta e o editor o mostram). */
  nome: string
}

export const RECIPIENTES_MIN = 2
export const RECIPIENTES_MAX = 5
export const CAPACIDADE_MIN = 1
export const CAPACIDADE_MAX = 10
export const INGREDIENTES_MAX = 4
/** Quantos ingredientes cabem num recipiente (a receita mais os errados que alguém jogar). */
export const ITENS_NO_RECIPIENTE_MAX = 8
export const NOME_DO_INGREDIENTE_MAX = 60

/** Um recipiente no progresso: quanto de cada líquido, os ingredientes postos (na ordem) e se turvou. */
export interface RecipienteNoProgresso {
  partes: number[]
  itens: PecaPosta[]
  turvo: boolean
}

/**
 * A bancada como o jogador a vê (lista branca do recorte): o que cada
 * recipiente tem e o alvo, só se o mestre o pôs na plaqueta. Na cor vai a tinta
 * pronta (`#rrggbb`), nunca a proporção.
 */
export interface MisturaNaVista {
  modo: ModoDaMistura
  material: MaterialDosInterruptores
  fonte: boolean
  aoErrar: AoErrarNaMistura
  recipientes: RecipienteNaVista[]
  alvo: AlvoDaMisturaNaVista | null
  /** A bancada está como o mestre a deixou (o "Recomeçar a bancada" não teria o que fazer). */
  noComeco: boolean
}

export interface RecipienteNaVista {
  capacidade: number
  partes: number[]
  itens: PostaNaVista[]
  turvo: boolean
}

export type AlvoDaMisturaNaVista =
  | { tipo: 'litros'; litros: number }
  | { tipo: 'cor'; cor: string }
  | { tipo: 'receita'; ingredientes: string[]; emOrdem: boolean; litros: number | null }

// ------------------------------------------------------------------ sobrepor camadas (28/11, 6º da fila de puzzles)

/**
 * SOBREPOR CAMADAS (`docs/design/puzzles/FILA.md`): uma mesa de luz e 2 a 5
 * lâminas (vidro pintado, papel vegetal ou grade de ferro), cada uma com um
 * pedaço da mesma figura, cortada em cacos. As lâminas são itens do acervo
 * (pasta "Peça de puzzle"), um por encaixe, que o grupo acha no mapa e põe na
 * mesa. Na mesa, cada uma gira de 90 em 90 graus (se `rotacaoImporta`; ela
 * pousa torta) e muda de altura na pilha (se `ordemImporta`; então cada uma tem
 * manchas que só as de cima tapam). Cede com todas na mesa, de pé e na ordem.
 * Mora no `futuro`; os encaixes do puzzle são as lâminas, na ordem certa, de
 * baixo para cima (a regra é a do lugar certo: cada lâmina tem o seu encaixe).
 */
export interface CamadasDoPuzzle {
  tipo: 'camadas'
  material: MaterialDasCamadas
  figura: FiguraDasCamadas
  /** Na figura `codigo`: letras e números, de 1 a `CODIGO_MAX`. */
  codigo: string
  /** Na figura `imagem`: `midia:<id>`; `null` = ainda sem imagem. */
  imagem: string | null
  ordemImporta: boolean
  rotacaoImporta: boolean
  /** O corte dos cacos, quem fica com cada um, as manchas e o giro de cada lâmina ao pousar. */
  semente: number
}

export type MaterialDasCamadas = 'vidro' | 'papel' | 'ferro'
export const MATERIAIS_DAS_CAMADAS: readonly MaterialDasCamadas[] = ['vidro', 'papel', 'ferro']

export type FiguraDasCamadas = 'farol' | 'rosa' | 'chave' | 'mariposa' | 'codigo' | 'imagem'
export const FIGURAS_DAS_CAMADAS: readonly FiguraDasCamadas[] = ['farol', 'rosa', 'chave', 'mariposa', 'codigo', 'imagem']

/** A marca gravada no canto de cada lâmina (sorteada pela semente: não diz a ordem). */
export type MarcaDaLamina = 'sol' | 'lua' | 'estrela' | 'olho' | 'coroa'
export const MARCAS_DAS_LAMINAS: readonly MarcaDaLamina[] = ['sol', 'lua', 'estrela', 'olho', 'coroa']

export const LAMINAS_MIN = 2
export const LAMINAS_MAX = 5
export const LAMINAS_PADRAO = 3
export const CODIGO_DAS_CAMADAS_MAX = 6
/** Os cacos da figura (a grade de 5 x 5 com algumas casas partidas em dois): o leitor da vista não aceita índice maior. */
export const CACOS_MAX = 50

/** Na mesa: a pilha (ids dos encaixes, de baixo para cima) e o giro de cada lâmina posta (quartos de volta, sentido horário). */
export interface CamadasNoProgresso {
  pilha: string[]
  giros: Record<string, number>
}

/**
 * A mesa como o jogador a vê (lista branca do recorte): a figura, o corte e as
 * lâminas que estão nela, de baixo para cima, com os cacos e as manchas de
 * cada uma. Nunca vão: a ordem certa, o giro de quando pousa, a semente e as
 * lâminas que ainda não estão na mesa (só quantas são).
 */
export interface CamadasNaVista {
  material: MaterialDasCamadas
  figura: FiguraDasCamadas
  /** Só na figura `codigo`. */
  codigo: string
  /** Só na figura `imagem` (`midia:<id>`; `null` = sem imagem ainda). */
  imagem: string | null
  /** A semente do corte (só a forma dos cacos). */
  corte: number
  ordemImporta: boolean
  rotacaoImporta: boolean
  total: number
  pilha: LaminaNaVista[]
}

export interface LaminaNaVista {
  encaixeId: string
  nome: string
  imagem: string | null
  /** Quem a pôs ("Lara"). */
  por: string
  /** Quartos de volta no sentido horário (0 a 3). */
  giro: number
  marca: MarcaDaLamina
  /** Os cacos que ela pinta e as manchas que ela tem (índices do corte). */
  cacos: number[]
  manchas: number[]
}

// ------------------------------------------------------------------ as peças deslizantes (28/11, 7º da fila de puzzles)

/**
 * AS PEÇAS DESLIZANTES (`docs/design/puzzles/FILA.md`): um tabuleiro de madeira
 * entalhada ou de bronze na parede, com a figura cortada numa grade de `lado` x
 * `lado` (3 a 5) e uma casa vazia (a de baixo à direita, na figura pronta). Só a
 * peça vizinha da casa vazia desliza, para dentro dela. Mora no `futuro`, como
 * as peças giratórias.
 *
 * As peças contam pela casa onde moram na figura pronta (0 = a de cima à
 * esquerda, na ordem de leitura); a peça `lado² - 1` é a vazia.
 *
 * `modo`: `figura` = cede com todas as peças no lugar; `chave` = só a peça-chave
 * (`chave`) precisa chegar à casa `alvo`, e as outras são blocos lisos.
 * `embaralho`: a semente do começo, que sai dela por deslizadas de verdade a
 * partir da figura pronta (então sempre tem volta). O começo e a semente ficam
 * só no host.
 */
export interface DeslizantesDoPuzzle {
  tipo: 'deslizantes'
  modo: ModoDasDeslizantes
  material: MaterialDasDeslizantes
  figura: FiguraDasDeslizantes
  /** Só na figura `imagem` (`midia:<id>`; `null` = sem imagem ainda). */
  imagem: string | null
  lado: number
  chave: number
  alvo: number
  embaralho: number
  /**
   * A peça que falta (29/11, pedido do dono): `true` = está FORA do quadro e
   * vira um item do acervo (o encaixe `peca-que-falta`, em `encaixes`), que o
   * mestre esconde no mapa. O jogador desliza as outras; o tabuleiro só fecha
   * quando alguém com o item o encaixa na casa vazia com a figura certa.
   * Ausente = a peça já vem no quadro e assenta sozinha (como antes). Só vale no
   * modo `figura`.
   */
  pecaFora?: true
}

export type ModoDasDeslizantes = 'figura' | 'chave'
export const MODOS_DAS_DESLIZANTES: readonly ModoDasDeslizantes[] = ['figura', 'chave']

export type MaterialDasDeslizantes = 'madeira' | 'bronze'
export const MATERIAIS_DAS_DESLIZANTES: readonly MaterialDasDeslizantes[] = ['madeira', 'bronze']

/** As figuras de fábrica são as da mesa de luz (sem o código), ou a imagem do mestre. */
export type FiguraDasDeslizantes = 'farol' | 'rosa' | 'chave' | 'mariposa' | 'imagem'
export const FIGURAS_DAS_DESLIZANTES: readonly FiguraDasDeslizantes[] = ['farol', 'rosa', 'chave', 'mariposa', 'imagem']

export const LADO_DAS_DESLIZANTES_MIN = 3
export const LADO_DAS_DESLIZANTES_MAX = 5
export const LADO_DAS_DESLIZANTES_PADRAO = 3
/** Quantas pessoas ficam com a última peça acesa no tabuleiro. */
export const ULTIMAS_DESLIZADAS_MAX = 6

/** No tabuleiro: a peça de cada casa, os lances feitos e a última peça de cada pessoa (a mais recente no fim). */
export interface DeslizantesNoProgresso {
  casas: number[]
  lances: number
  ultimas: { peca: number; por: QuemMexe }[]
}

/**
 * O tabuleiro como o jogador o vê (lista branca do recorte): a figura, onde
 * cada peça está, os lances e quem mexeu por último. No modo `chave`, a peça e a
 * casa da saída vão, porque o tabuleiro as mostra. Nunca vão a semente nem o começo.
 */
export interface DeslizantesNaVista {
  modo: ModoDasDeslizantes
  material: MaterialDasDeslizantes
  figura: FiguraDasDeslizantes
  imagem: string | null
  lado: number
  casas: number[]
  lances: number
  /** Só no modo `chave` (senão `null`). */
  chave: number | null
  alvo: number | null
  /** A última peça de cada pessoa ("Bento"), para acender. */
  ultimas: { peca: number; por: string }[]
  /** A peça que falta está fora do quadro: a casa vazia é um encaixe (o dela vai em `encaixes`). Ausente = como antes. */
  pecaFora?: true
}

// ------------------------------------------------------------------ a sombra projetada (28/11, 8º da fila de puzzles)

/**
 * A SOMBRA PROJETADA (`docs/design/puzzles/FILA.md`): um lampião numa bancada
 * diante de uma parede de pedra, e entre os dois de 1 a 4 recortes, cada um num
 * trilho (uma fileira da bancada). Cada recorte é uma faixa da figura; o
 * jogador gira (de 45 em 45 graus) e corre cada um pelo trilho até as sombras,
 * juntas, formarem a figura na moldura da parede. Com `luzMove`, o lampião
 * também corre no trilho dele, e a sombra de cada fileira anda de um tanto
 * diferente (a de perto do lampião aumenta mais e anda mais).
 *
 * `embaralho`: a semente de tudo o que o jogador não vê (em que fileira vai cada
 * faixa, a casa certa de cada uma, a casa certa do lampião e o começo). O certo
 * sai da semente, então sempre tem solução. Mora no `futuro`.
 */
export interface SombraDoPuzzle {
  tipo: 'sombra'
  figura: FiguraDaSombra
  /** Só na figura `imagem` (`midia:<id>`; `null` = sem imagem ainda): o escuro dela vira sombra. */
  imagem: string | null
  material: MaterialDaSombra
  /** Quantos recortes (faixas da figura), de 1 a 4. */
  pecas: number
  luzMove: boolean
  embaralho: number
}

export type FiguraDaSombra = 'corvo' | 'gato' | 'lobo' | 'chave' | 'imagem'
export const FIGURAS_DA_SOMBRA: readonly FiguraDaSombra[] = ['corvo', 'gato', 'lobo', 'chave', 'imagem']

export type MaterialDaSombra = 'madeira' | 'ferro'
export const MATERIAIS_DA_SOMBRA: readonly MaterialDaSombra[] = ['madeira', 'ferro']

export const PECAS_DA_SOMBRA_MIN = 1
export const PECAS_DA_SOMBRA_MAX = 4
export const PECAS_DA_SOMBRA_PADRAO = 2
/** Os giros de um recorte: 8 posições de 45 graus (0 = em pé, o certo). */
export const GIROS_DA_SOMBRA = 8
/** As casas do trilho de cada recorte e as do trilho do lampião. */
export const CASAS_DO_TRILHO = 7
export const CASAS_DA_LUZ = 5
/** O alvo do lampião nas ações (os recortes vão de 0 a `pecas - 1`). */
export const ALVO_DA_LUZ = -1

/** Na bancada: o giro e a casa de cada recorte (na ordem das faixas), a casa do lampião, os movimentos e quem mexeu por último. */
export interface SombraNoProgresso {
  giros: number[]
  casas: number[]
  luz: number
  movimentos: number
  ultimas: { peca: number; por: QuemMexe }[]
}

/**
 * A bancada como o jogador a vê (lista branca do recorte). Cada recorte leva a
 * fileira (o que se vê na bancada), a casa, o giro e o `desvio`: quanto a sombra
 * dele está fora do lugar dela na moldura, em unidades do quadro (é o que a
 * parede mostra). Nunca vão a semente, as casas certas nem a do lampião.
 */
export interface SombraNaVista {
  figura: FiguraDaSombra
  imagem: string | null
  material: MaterialDaSombra
  luzMove: boolean
  luz: number
  movimentos: number
  pecas: { fileira: number; casa: number; giro: number; desvio: number }[]
  /** A última peça de cada pessoa ("Bento"); -1 = o lampião. */
  ultimas: { peca: number; por: string }[]
}

// ------------------------------------------------------------------ o labirinto da bolinha (28/11, 9º da fila de puzzles)

/**
 * O LABIRINTO DA BOLINHA (`docs/design/puzzles/FILA.md`): uma caixa de madeira
 * entalhada (ou de latão) com um labirinto e uma bolinha de aço. O jogador
 * inclina a caixa para um dos quatro lados e a bolinha rola até bater numa
 * parede; leva a bolinha até a saída sem cair nos buracos, quando o mestre os
 * liga. Por lances: cabe na mesa por turno.
 *
 * O labirinto é um dos de fábrica ou sai da `semente` no `lado` pedido; nos
 * dois, a busca em largura confere que a saída se alcança (sempre tem solução)
 * e dá o mínimo de inclinações, que só o mestre vê. Cada efeito é uma opção que
 * o mestre liga ou desliga: os buracos, para onde a bolinha volta ao cair, o
 * tempo de cada tentativa e o botão Recomeçar do jogador. Mora no `futuro`.
 */
export interface BolinhaDoPuzzle {
  tipo: 'bolinha'
  desenho: DesenhoDaBolinha
  /** No desenho `fabrica`: qual dos labirintos de fábrica. */
  fabrica: LabirintoDeFabrica
  /** No desenho `gerado`: quantas casas por lado (5 a 9) e a semente. */
  lado: number
  semente: number
  material: MaterialDaBolinha
  /** Os buracos ligados: a bolinha que passa por um deles cai e volta (`aoCair`). */
  buracos: boolean
  aoCair: AoCairNaBolinha
  /** Os segundos de cada tentativa, contados da primeira inclinação; 0 = sem limite. Acabou: a bolinha volta ao começo. */
  tempo: number
  /** O jogador pode pôr a bolinha de volta no começo quando quiser. */
  recomecar: boolean
  /** Cair num buraco castiga quem inclinou (29/11, com o castigo da ficha); ausente = cair só faz voltar. */
  castigoNaQueda?: boolean
  /**
   * O desenho à mão (29/11): (2L+1) linhas de (2L+1) letras, como os de fábrica
   * (`#` parede, espaço passagem, `S` começo, `E` saída, `o` buraco). Vale no
   * desenho `mao`; fica guardado quando o mestre troca de desenho e volta.
   */
  mapa?: string[]
}

/** O labirinto: um de fábrica, gerado pela semente ou desenhado à mão pelo mestre (`mao`, 29/11, com o `mapa`). */
export type DesenhoDaBolinha = 'fabrica' | 'gerado' | 'mao'
export const DESENHOS_DA_BOLINHA: readonly DesenhoDaBolinha[] = ['fabrica', 'gerado', 'mao']
export type LabirintoDeFabrica = 'primeiro' | 'claustro' | 'relojoeiro' | 'cripta' | 'serpente'
export const LABIRINTOS_DE_FABRICA: readonly LabirintoDeFabrica[] = ['primeiro', 'claustro', 'relojoeiro', 'cripta', 'serpente']
export type MaterialDaBolinha = 'madeira' | 'latao'
export const MATERIAIS_DA_BOLINHA: readonly MaterialDaBolinha[] = ['madeira', 'latao']
export type AoCairNaBolinha = 'comeco' | 'antes'
export const AO_CAIR_NA_BOLINHA: readonly AoCairNaBolinha[] = ['comeco', 'antes']
export type DirecaoDaBolinha = 'cima' | 'direita' | 'baixo' | 'esquerda'
export const DIRECOES_DA_BOLINHA: readonly DirecaoDaBolinha[] = ['cima', 'direita', 'baixo', 'esquerda']
export const LADO_DA_BOLINHA_MIN = 5
export const LADO_DA_BOLINHA_MAX = 9
export const LADO_DA_BOLINHA_PADRAO = 7
/** O maior tempo de uma tentativa (s). */
export const TEMPO_DA_BOLINHA_MAX = 600

/** Na caixa: a casa da bolinha, as contas, quando a tentativa de agora começou (relógio do host; `null` = não começou) e a última inclinação. */
export interface BolinhaNoProgresso {
  casa: number
  inclinacoes: number
  quedas: number
  esgotados: number
  desde: number | null
  /** `n` é o número da inclinação (as `inclinacoes` depois dela): a tela de quem não inclinou rola a bolinha uma vez por `n`. */
  ultima: { n: number; de: number; direcao: DirecaoDaBolinha; por: QuemMexe } | null
}

/**
 * A caixa como o jogador a vê (lista branca do recorte): o labirinto inteiro
 * (as paredes de cada casa num algarismo hexadecimal: 1 em cima, 2 à direita,
 * 4 embaixo, 8 à esquerda), os buracos ligados, a bolinha e as contas. Nunca
 * vão a semente nem o mínimo de inclinações.
 */
export interface BolinhaNaVista {
  material: MaterialDaBolinha
  lado: number
  paredes: string
  buracos: number[]
  saida: number
  inicio: number
  casa: number
  aoCair: AoCairNaBolinha
  recomecar: boolean
  inclinacoes: number
  quedas: number
  /** Os segundos de cada tentativa (0 = sem limite), quanto falta da de agora (ms; `null` = o relógio não corre) e quantas vezes o tempo acabou. */
  tempo: number
  restaMs: number | null
  esgotados: number
  /** A última inclinação: de onde a bolinha saiu, para que lado, o número dela e quem inclinou. */
  ultima: { n: number; de: number; direcao: DirecaoDaBolinha; por: string } | null
  /** Só no quadro do editor, nunca no fio: as casas onde a bolinha para no caminho mais curto, do começo à saída. */
  rota?: number[]
}

// ------------------------------------------------------------------ espelhos e feixe de luz (28/11, 10º da fila de puzzles)

/**
 * ESPELHOS E FEIXE DE LUZ (`docs/design/puzzles/FILA.md`): uma grade de pedra
 * na parede, um lampião que lança um feixe e espelhos de bronze que o jogador
 * gira de 45 em 45 graus (e, se o mestre ligar, muda de casa) até o feixe
 * chegar a todos os olhos de cristal. Pedras barram o feixe; o prisma divide o
 * feixe (metade passa reto, metade reflete) e, com as cores ligadas, o tinge, e
 * então cada olho só acende com a cor dele. Por lances: cabe na mesa por turno.
 *
 * O tabuleiro é um dos de fábrica ou o que o mestre monta (`pecas`). A casa e o
 * giro de cada peça montada são o resolvido do mestre; a busca do editor confere
 * que algum giro das peças móveis acende todos os olhos (sempre solucionável).
 * O começo sai do `embaralho`. Mora no `futuro`.
 */
export interface EspelhosDoPuzzle {
  tipo: 'espelhos'
  desenho: DesenhoDosEspelhos
  /** No desenho `fabrica`: qual dos tabuleiros de fábrica. */
  fabrica: TabuleiroDeFabrica
  /** No desenho `montado`: casas por lado (5 a 9) e as peças, na casa e no giro do resolvido. */
  lado: number
  pecas: PecaDeLuz[]
  material: MaterialDosEspelhos
  /** Os prismas tingem o feixe e cada olho pede a cor dele; desligado, qualquer luz acende qualquer olho. */
  cores: boolean
  /** As peças móveis também mudam de casa; desligado, só giram. */
  mover: boolean
  embaralho: number
  /**
   * O espelho que falta (29/11, pedido do dono): `true` = o primeiro espelho
   * móvel que o feixe toca no resolvido está FORA da grade e vira um item do
   * acervo (o encaixe `peca-que-falta`, em `encaixes`), que o mestre esconde no
   * mapa. A casa dele fica tracejada até alguém encaixar o item; depois ele gira
   * (e muda de casa) como os outros. Só resolve com ele na grade. Ausente = como
   * antes.
   */
  pecaFora?: true
}

/**
 * A peça que falta na vista (espelhos e fios, 29/11): o índice dela em `pecas`
 * e se já foi encaixada. Fora (`posta: false`), a casa é um encaixe tracejado e a
 * peça não conta para o feixe nem para a corrente.
 */
export interface PecaQueFaltaNaVista {
  peca: number
  posta: boolean
}

/** Uma peça do tabuleiro dos espelhos. */
export interface PecaDeLuz {
  tipo: TipoDaPecaDeLuz
  /** A casa (linha × lado + coluna). */
  casa: number
  /** Espelho e prisma: 0 a 3, de 45 em 45 graus no sentido horário (0 —, 1 \, 2 |, 3 /). Lampião: para onde lança (0 cima, 1 direita, 2 baixo, 3 esquerda). Pedra e olho: 0. */
  giro: number
  /** O jogador não mexe nela. Lampião, pedra e olho são sempre fixos. */
  fixa: boolean
  /** Prisma: a cor com que tinge o feixe; olho: a cor que pede. `branca` = sem cor (o prisma não tinge, o olho aceita qualquer luz). */
  cor: CorDaLuz
  /** Prisma: divide o feixe (metade passa reto, metade reflete como um espelho); desligado, o feixe só atravessa. */
  divide: boolean
}

export type DesenhoDosEspelhos = 'fabrica' | 'montado'
export const DESENHOS_DOS_ESPELHOS: readonly DesenhoDosEspelhos[] = ['fabrica', 'montado']
export type TabuleiroDeFabrica = 'primeiro' | 'colunas' | 'dois' | 'vitral' | 'cripta'
export const TABULEIROS_DE_FABRICA: readonly TabuleiroDeFabrica[] = ['primeiro', 'colunas', 'dois', 'vitral', 'cripta']
export type MaterialDosEspelhos = 'bronze' | 'prata'
export const MATERIAIS_DOS_ESPELHOS: readonly MaterialDosEspelhos[] = ['bronze', 'prata']
export type TipoDaPecaDeLuz = 'lampiao' | 'espelho' | 'prisma' | 'pedra' | 'olho'
export const TIPOS_DAS_PECAS_DE_LUZ: readonly TipoDaPecaDeLuz[] = ['lampiao', 'espelho', 'prisma', 'pedra', 'olho']
export type CorDaLuz = 'branca' | 'vermelha' | 'verde' | 'azul' | 'ambar'
export const CORES_DA_LUZ: readonly CorDaLuz[] = ['branca', 'vermelha', 'verde', 'azul', 'ambar']
export const LADO_DOS_ESPELHOS_MIN = 5
export const LADO_DOS_ESPELHOS_MAX = 9
export const LADO_DOS_ESPELHOS_PADRAO = 7
/** As posições de um espelho ou prisma (de 45 em 45 graus; meia volta dá o mesmo espelho) e os lados do lampião. */
export const GIROS_DO_ESPELHO = 4
/** O máximo de peças que o jogador mexe (a busca da solução fica curta). */
export const MOVEIS_DOS_ESPELHOS_MAX = 10
/** O máximo de peças num tabuleiro. */
export const PECAS_DOS_ESPELHOS_MAX = 48

/** No tabuleiro: o giro e a casa de cada peça móvel (na ordem das peças), os movimentos e a última peça de cada pessoa. */
export interface EspelhosNoProgresso {
  giros: number[]
  casas: number[]
  movimentos: number
  ultimas: { peca: number; por: QuemMexe }[]
}

/** Uma peça como o jogador a vê: onde está agora e, se ele a mexe, o número dela nas ações (`movel`). */
export type PecaDeLuzNaVista = Omit<PecaDeLuz, 'fixa'> & { movel: number | null }

/**
 * O tabuleiro como o jogador o vê (lista branca do recorte): todas as peças onde
 * estão agora; a tela traça o feixe a partir delas. Nunca vão a semente nem a
 * casa do resolvido das peças que mudam de casa.
 */
export interface EspelhosNaVista {
  material: MaterialDosEspelhos
  lado: number
  cores: boolean
  mover: boolean
  pecas: PecaDeLuzNaVista[]
  movimentos: number
  /** A última peça móvel de cada pessoa ("Bento"). */
  ultimas: { peca: number; por: string }[]
  /** O espelho que falta, quando ele está fora da grade (o encaixe dele vai em `encaixes`). Ausente = como antes. */
  pecaQueFalta?: PecaQueFaltaNaVista
}

// ------------------------------------------------------------------ fios e conexões (28/11, 11º da fila de puzzles)

/**
 * FIOS E CONEXÕES (`docs/design/puzzles/FILA.md`): um painel elétrico na parede,
 * numa grade de 4 x 4 a 8 x 8, em dois modos à escolha do mestre.
 *
 * - `girar`: cada casa tem uma peça de fio de cobre (reta, curva, tê ou cruz) que
 *   o jogador gira de 90 em 90 graus até a corrente sair das fontes e chegar a
 *   todas as lâmpadas. Com `cores`, cada lâmpada só acende com a fonte da cor
 *   dela, e duas fontes de cores diferentes na mesma rede dão curto.
 * - `pares`: terminais de cor aos pares; o jogador puxa um fio de um terminal até
 *   o outro da mesma cor, casa a casa, sem cruzar outro fio. Com `cobrir`, toda
 *   casa precisa de fio.
 *
 * A placa é de fábrica, gerada (tamanho, quantos, semente) ou montada pelo
 * mestre (`pecas`). Sempre solucionável: a gerada e a de fábrica nascem da
 * solução, e a montada o editor confere (e mostra uma solução). Mora no `futuro`.
 */
export interface FiosDoPuzzle {
  tipo: 'fios'
  modo: ModoDosFios
  desenho: DesenhoDosFios
  /** No desenho `fabrica`: qual das placas de fábrica (ela decide o modo). */
  fabrica: PlacaDeFabrica
  /** Na gerada e na montada: casas por lado (4 a 8). */
  lado: number
  /** Na gerada: no modo girar, quantas lâmpadas (1 a 6); no de pares, quantos pares (2 a 6). */
  quantos: number
  /** Na gerada, no modo girar: quantas fontes (1 a 3; cada uma com a sua cor). */
  fontes: number
  semente: number
  /** Na montada: as peças no giro do resolvido (girar) ou os terminais (pares). */
  pecas: PecaDeFio[]
  material: MaterialDosFios
  /** Girar: cada lâmpada só acende com a fonte da cor dela (e cores diferentes na mesma rede dão curto). */
  cores: boolean
  /** Pares: toda casa precisa de fio para resolver. */
  cobrir: boolean
  /** O começo do modo girar: os giros das peças saem desta semente. */
  embaralho: number
  /**
   * O fusível que falta (29/11, pedido do dono), só no modo girar: `true` = o
   * primeiro cano reto que a corrente atravessa no resolvido vira um fusível
   * cravado no giro certo, FORA do painel: um item do acervo (o encaixe
   * `peca-que-falta`), que o mestre esconde no mapa. Sem ele a corrente para no
   * soquete vazio; só resolve com ele encaixado. Ausente = como antes.
   */
  pecaFora?: true
}

/** Uma peça da placa. */
export interface PecaDeFio {
  forma: FormaDoFio
  /** A casa (linha × lado + coluna). */
  casa: number
  /** Em passos de 90 graus no sentido horário (0 a 3). Fonte e lâmpada: para onde sai o fio (0 cima, 1 direita, 2 baixo, 3 esquerda). Terminal: 0. */
  giro: number
  /** O jogador não gira esta peça. Fonte, lâmpada, terminal e cruz são sempre fixas. */
  fixa: boolean
  /** A cor (0 a 5) da fonte, da lâmpada e do terminal; as outras peças, 0. */
  cor: number
}

export type ModoDosFios = 'girar' | 'pares'
export const MODOS_DOS_FIOS: readonly ModoDosFios[] = ['girar', 'pares']
export type DesenhoDosFios = 'fabrica' | 'gerado' | 'montado'
export const DESENHOS_DOS_FIOS: readonly DesenhoDosFios[] = ['fabrica', 'gerado', 'montado']
export type PlacaDeFabrica = 'caixa' | 'elevador' | 'maquinas' | 'tomadas' | 'central' | 'telefonista'
export const PLACAS_DE_FABRICA: readonly PlacaDeFabrica[] = ['caixa', 'elevador', 'maquinas', 'tomadas', 'central', 'telefonista']
export type MaterialDosFios = 'latao' | 'ferro'
export const MATERIAIS_DOS_FIOS: readonly MaterialDosFios[] = ['latao', 'ferro']
export type FormaDoFio = 'fonte' | 'destino' | 'reta' | 'curva' | 'te' | 'cruz' | 'terminal'
export const FORMAS_DO_FIO: readonly FormaDoFio[] = ['fonte', 'destino', 'reta', 'curva', 'te', 'cruz', 'terminal']
export const LADO_DOS_FIOS_MIN = 4
export const LADO_DOS_FIOS_MAX = 8
export const LADO_DOS_FIOS_PADRAO = 5
/** As cores dos fios (vermelho, azul, verde, amarelo, violeta, laranja): no máximo 6 pares. */
export const CORES_DOS_FIOS = 6
export const FONTES_DOS_FIOS_MAX = 3
export const LAMPADAS_DOS_FIOS_MAX = 6
export const PARES_DOS_FIOS_MIN = 2
export const PARES_DOS_FIOS_MAX = 6
/** As posições de uma peça (de 90 em 90 graus). */
export const GIROS_DO_FIO = 4

/** Na placa: o giro de cada peça que gira (modo girar), o fio de cada par (modo pares), os movimentos e a última peça de cada pessoa. */
export interface FiosNoProgresso {
  giros: number[]
  /** O fio de cada par: as casas, a partir de um dos terminais; vazio = sem fio. */
  caminhos: number[][]
  movimentos: number
  /** `peca`: a peça que gira (girar) ou o par (pares). */
  ultimas: { peca: number; por: QuemMexe }[]
}

/** Uma peça como o jogador a vê: onde está e o giro de agora e, se ele a gira, o número dela nas ações (`movel`). */
export type PecaDeFioNaVista = Omit<PecaDeFio, 'fixa'> & { movel: number | null }

/**
 * A placa como o jogador a vê (lista branca do recorte): as peças no giro de
 * agora e os fios puxados; a tela calcula a corrente com a mesma regra do host.
 * Nunca vão a semente, o embaralho nem a solução.
 */
export interface FiosNaVista {
  modo: ModoDosFios
  material: MaterialDosFios
  lado: number
  cores: boolean
  cobrir: boolean
  pecas: PecaDeFioNaVista[]
  caminhos: number[][]
  movimentos: number
  /** A última peça (ou par) de cada pessoa ("Bento"). */
  ultimas: { peca: number; por: string }[]
  /** O fusível que falta (o soquete; o encaixe dele vai em `encaixes`). Ausente = como antes. */
  pecaQueFalta?: PecaQueFaltaNaVista
}

// ------------------------------------------------------------------ a caixa de música (29/11, 8º da fila de puzzles)

/**
 * A CAIXA DE MÚSICA (`docs/design/puzzles/FILA.md`): um cilindro de latão com
 * uma grade de furos (passos x lâminas do pente). O jogador põe e tira pinos
 * até a volta do cilindro tocar a melodia da partitura; aí a tampa destrava.
 * O pino da casa `passo * notas + nota` toca a lâmina `nota` no passo `passo`.
 * A melodia é uma das cinco de fábrica ou a do mestre (`montado`). Mora no `futuro`.
 */
export interface CaixaDeMusicaDoPuzzle {
  tipo: 'caixaDeMusica'
  /** `fabrica` = uma das cinco melodias; `montado` = a do mestre (`melodia`, `passos`, `escala`). */
  desenho: 'fabrica' | 'montado'
  fabrica: MelodiaDeFabrica
  passos: PassosDaCaixaDeMusica
  escala: EscalaDaCaixaDeMusica
  /** A melodia do mestre: uma nota ou `PAUSA` (-1) por passo. Só vale no `montado`. */
  melodia: number[]
  /** Os nomes das notas no pente e na partitura. */
  nomesDasNotas: boolean
  /** A partitura presa na tampa; `false` = o mestre a entrega de outro jeito (um documento no mapa). */
  partituraNaTampa: boolean
  material: MaterialDaCaixaDeMusica
  embaralho: number
}

export type MaterialDaCaixaDeMusica = 'nogueira' | 'ebano'
export const MATERIAIS_DA_CAIXA_DE_MUSICA: readonly MaterialDaCaixaDeMusica[] = ['nogueira', 'ebano']
export const ESCALAS_DA_CAIXA_DE_MUSICA: readonly EscalaDaCaixaDeMusica[] = ['pentatonica', 'maior']
/** Os passos de uma volta e as lâminas do pente no maior caso (a escala maior tem 8). */
export const PASSOS_DA_CAIXA_DE_MUSICA_MAX = 16
export const LAMINAS_DA_CAIXA_DE_MUSICA_MAX = 8
/** O teto dos movimentos contados (o leitor corta o que passar). */
export const MOVIMENTOS_DA_CAIXA_DE_MUSICA_MAX = 99_999

/** No cilindro: a forma da grade quando os pinos foram postos (`passos x notas`), as casas com pino (sem repetir, em ordem) e os movimentos. */
export interface CaixaDeMusicaNoProgresso {
  grade: string
  pinos: number[]
  movimentos: number
  /** O último furo que cada pessoa mexeu (`peca` = a casa), o mais recente no fim. Ausente = ninguém ainda (a caixa salva antes de 29/11). */
  ultimas?: { peca: number; por: QuemMexe }[]
}

/**
 * A caixa como o jogador a vê (lista branca do recorte): o pente, os pinos de
 * agora e a partitura, se ela está na tampa. Nunca vão a semente nem, sem a
 * partitura na tampa, a melodia.
 */
export interface CaixaDeMusicaNaVista {
  material: MaterialDaCaixaDeMusica
  passos: PassosDaCaixaDeMusica
  escala: EscalaDaCaixaDeMusica
  nomesDasNotas: boolean
  /** A melodia da partitura; `null` = ela não está na tampa. */
  partitura: number[] | null
  pinos: number[]
  movimentos: number
  /** O último furo que cada pessoa mexeu (`peca` = a casa), com o nome ("Bento"), para acender. */
  ultimas: { peca: number; por: string }[]
}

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
export type IdDaPecaDesenhada = IdDaPecaDoV2 | IdDaPecaDeEncaixe | IdDaPecaDeMecanismo | IdDaMetade | IdDaChave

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
  | { tipo: 'errou'; em: 'ordem' | 'combinacao' | 'hora' | 'sequencia' | 'mistura' | 'giros' | 'puxadas' | 'queda' | 'empurroes' | 'lances' }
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
  /** O puzzle traz uma mecânica de uma leva que este app não joga. */
  versaoNova?: true
}

// ------------------------------------------------------------------ empurrar estátuas (29/11, 2ª leva)

/**
 * EMPURRAR ESTÁTUAS: uma galeria vista de cima, numa grade de 5 a 7 casas, com
 * pilares, 1 a 3 estátuas iguais e o mesmo número de marcas no chão. A porta
 * abre quando toda marca tem estátua. A sala inteira (pilares, marcas e o
 * começo) sai da `semente`. Mora no `futuro`.
 */
export interface EstatuasDoPuzzle {
  tipo: 'estatuas'
  /** O lado da grade, de 5 a 7 casas. */
  lado: number
  /** Quantas estátuas (e marcas), de 1 a 3. */
  estatuas: number
  pilares: PilaresDasEstatuas
  material: MaterialDasEstatuas
  /** Também dá para puxar (mais fácil); desligado = só empurrar, como no RE. */
  puxar: boolean
  semente: number
  /** O castigo a cada N empurrões (29/11); ausente = sem castigo. */
  castigoACada?: number
  /**
   * A sala montada à mão (29/11, 4ª leva): pilares, marcas e onde as estátuas
   * começam, casa por casa (`linha * lado + coluna`). Ausente = a sala sai da
   * semente. Sala que não vale (contas diferentes, já resolvida ou sem solução
   * pela busca) = o jogo usa a sorteada, e a ficha avisa.
   */
  mao?: SalaAMaoDasEstatuas
  /**
   * NO MAPA (pedido de 19/11, feito em 01/12): as estátuas são objetos do mapa
   * e as marcas, outros objetos no chão (a placa de pressão, por exemplo). A
   * jogadora empurra no mapa, com a colisão do mapa, e a porta ligada abre
   * quando toda marca tem estátua. Com isto, a sala da tela (lado, pilares,
   * semente) não vale. Ausente = a galeria na tela, como antes.
   */
  noMapa?: EstatuasNoMapa
}

/** Uma estátua do mapa que anda: o objeto e onde ela começa (o centro, em px), para o "Pôr no começo" do mestre. */
export interface EstatuaNoMapa {
  propId: string
  x: number
  y: number
}

/** Uma marca no chão do mapa: o objeto e, se o mestre quiser, a estátua que ela pede (ausente = qualquer uma). */
export interface MarcaNoMapa {
  propId: string
  estatua?: string
}

/** As estátuas e as marcas no mapa (até `ESTATUAS_NO_MAPA_MAX` de cada). */
export interface EstatuasNoMapa {
  estatuas: EstatuaNoMapa[]
  marcas: MarcaNoMapa[]
}

/** O teto de estátuas (e de marcas) no mapa: a busca do mínimo fica pequena. */
export const ESTATUAS_NO_MAPA_MAX = 4

/** As casas da sala montada à mão; as estátuas e as marcas vão de 1 a 3, em número igual. */
export interface SalaAMaoDasEstatuas {
  pilares: number[]
  marcas: number[]
  comeco: number[]
}

export type MaterialDasEstatuas = 'marmore' | 'bronze'
export const MATERIAIS_DAS_ESTATUAS: readonly MaterialDasEstatuas[] = ['marmore', 'bronze']
export type PilaresDasEstatuas = 'nenhum' | 'poucos' | 'muitos'
export const PILARES_DAS_ESTATUAS: readonly PilaresDasEstatuas[] = ['nenhum', 'poucos', 'muitos']
export const LADO_DAS_ESTATUAS_MIN = 5
export const LADO_DAS_ESTATUAS_MAX = 7
export const ESTATUAS_MAX = 3
/** O teto dos empurrões contados (o leitor corta o que passar). */
export const EMPURROES_MAX = 99_999

/** Na sala: a forma dela quando as estátuas foram postas (`lado|estatuas|pilares|semente`), as casas das estátuas (em ordem) e os empurrões. */
export interface EstatuasNoProgresso {
  sala: string
  casas: number[]
  empurroes: number
  /** O último empurrão (ou puxão): de onde a estátua saiu, para onde foi e quem foi. Ausente = ninguém ainda, ou depois do Recomeçar. */
  ultima?: { de: number; para: number; por: QuemMexe; puxou?: true }
}

/**
 * A sala como o jogador a vê (lista branca do recorte): a grade, os pilares, as
 * marcas e as estátuas de agora. Nunca vai a semente. `presa` = daqui nenhum
 * caminho leva as estátuas às marcas (o host confere pela busca).
 */
export interface EstatuasNaVista {
  lado: number
  material: MaterialDasEstatuas
  pilares: number[]
  marcas: number[]
  casas: number[]
  puxar: boolean
  empurroes: number
  presa: boolean
  ultima: { de: number; para: number; por: string; puxou: boolean } | null
}

// ------------------------------------------------------------------ xadrez com regras (29/11, 4ª leva)

export type CorDaPeca = 'branca' | 'preta'
export type TipoDaPeca = 'rei' | 'dama' | 'torre' | 'bispo' | 'cavalo' | 'peao'
/** Uma peça no tabuleiro: a casa (`linha * lado + coluna`, a fileira 0 é a de cima), a cor e o tipo. */
export interface PecaDoXadrez {
  casa: number
  cor: CorDaPeca
  tipo: TipoDaPeca
}
/** Uma marca no chão do tabuleiro: a casa e o tipo de peça branca que ela pede. */
export interface MarcaDoXadrez {
  casa: number
  tipo: TipoDaPeca
}
/** `mate` = dar xeque-mate no rei preto; `marcas` = levar as brancas às casas marcadas. */
export type ObjetivoDoXadrez = 'mate' | 'marcas'
export type AcabamentoDoXadrez = 'nogueira' | 'pedra'
/** Como a partida está, com as brancas na vez. `escapou` = daqui não há mais solução (só o Recomeçar). */
export type EstadoDoXadrez = 'jogando' | 'resolvido' | 'escapou' | 'afogado' | 'perdeu'

/**
 * XADREZ COM REGRAS: um problema de xadrez num tabuleiro de 4 a 8 casas de lado,
 * montado pelo mestre (ou partindo de uma posição pronta, `pronta`). As peças
 * andam pela regra do xadrez; no mate as pretas respondem sozinhas, nas marcas
 * elas são sentinelas paradas. Mora no `futuro`.
 */
export interface XadrezDoPuzzle {
  tipo: 'xadrez'
  lado: number
  objetivo: ObjetivoDoXadrez
  pecas: PecaDoXadrez[]
  marcas: MarcaDoXadrez[]
  acabamento: AcabamentoDoXadrez
  /** A posição pronta de onde o mestre partiu; ausente = montada à mão. */
  pronta?: string
  /** Castiga a cada tantos lances (o lance que resolve não castiga). Ausente = só no fim. */
  castigoACada?: number
  /** As regras que ligam e desligam (30/11). Ausente = nenhuma: o puzzle salvo antes relê igual. */
  regras?: RegrasDoXadrez
  /** O mate mais longo que a busca confere: 3 (ausente), 4 ou 5 lances. */
  mateAte?: number
  /** O selo da conferência longa do editor (30/11): só vale com a chave desta posição. Ausente = a conferência de sempre. */
  selo?: SeloDoXadrez
}

/** Um lance do selo: o das brancas e a resposta das pretas como o host a dá (ausente no lance do mate). */
export interface LanceDoSelo {
  de: number
  para: number
  promove?: TipoDaPeca
  resposta?: { de: number; para: number; promove?: TipoDaPeca }
}

/**
 * O SELO DA CONFERÊNCIA LONGA (30/11): a posição cheia com mate em 4 ou 5 que a
 * busca de sempre não fecha no teto dela foi conferida pelo editor, num
 * worker, sem teto curto. O host aceita o selo só com a chave igual (a forma da
 * posição, as regras, o mate pedido e a versão da busca e dos tetos) e não
 * busca de novo; a linha guarda a resposta das pretas que o host dá, então o
 * Ver resolvido não precisa de busca.
 */
export interface SeloDoXadrez {
  chave: string
  minimo: number
  linha: LanceDoSelo[]
}

/**
 * As regras do xadrez que o mestre liga e desliga (30/11). Cada uma ausente =
 * desligada, como era antes: o peão anda uma casa e vira dama, sem roque, e as
 * sentinelas das marcas ficam paradas.
 */
export interface RegrasDoXadrez {
  /** O peão da segunda fileira pode andar duas casas (a partir de 5 x 5). */
  passoDuplo?: true
  /** O peão captura en passant o que passou ao lado dele no passo duplo (precisa do passo duplo). */
  enPassant?: true
  /** O roque pequeno e o grande: o rei na última fileira e a torre no canto, sem terem andado. */
  roque?: true
  /** `escolha` = o peão que chega ao fim vira dama, torre, bispo ou cavalo; ausente = sempre dama. */
  promocao?: 'escolha'
  /** Nas marcas: depois de cada lance branco, uma sentinela anda pela regra dela. */
  sentinelasAndam?: true
}

/** No tabuleiro: a forma da posição quando a partida começou, as peças de agora e os lances do jogador. */
export interface XadrezNoProgresso {
  posicao: string
  pecas: PecaDoXadrez[]
  lances: number
  /** Os direitos de roque de agora (1 e 2 = brancas para o lado h e o lado a; 4 e 8 = pretas). Ausente = nenhum. */
  direitos?: number
  /** A casa do en passant para o próximo lance. Ausente = nenhuma. */
  enPassant?: number
  /** O último lance: de onde, para onde e quem (e a peça da promoção); no mate (e com as sentinelas andando), a resposta das pretas e as peças antes dela. Ausente = ninguém ainda, ou depois do Recomeçar. */
  ultima?: { de: number; para: number; por: QuemMexe; promove?: TipoDaPeca; resposta?: { de: number; para: number; promove?: TipoDaPeca }; antes?: PecaDoXadrez[] }
}

/**
 * O tabuleiro como o jogador o vê (lista branca do recorte): o tamanho, o
 * objetivo, as peças e as marcas de agora, os lances, o mínimo da posição, como
 * a partida está e o último lance. A solução nunca vai.
 */
export interface XadrezNaVista {
  lado: number
  objetivo: ObjetivoDoXadrez
  acabamento: AcabamentoDoXadrez
  pecas: PecaDoXadrez[]
  marcas: MarcaDoXadrez[]
  lances: number
  minimo: number | null
  estado: EstadoDoXadrez
  ultima: { de: number; para: number; por: string; promove?: TipoDaPeca; resposta: { de: number; para: number; promove?: TipoDaPeca } | null; antes: PecaDoXadrez[] | null } | null
  /** As regras ligadas (30/11); ausente = nenhuma. A tela calcula os lances com elas. */
  regras?: RegrasDoXadrez
  /** Os direitos de roque de agora; ausente = nenhum. */
  direitos?: number
  /** A casa do en passant de agora; ausente = nenhuma. */
  enPassant?: number
}
