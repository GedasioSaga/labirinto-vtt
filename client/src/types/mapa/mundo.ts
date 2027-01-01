/**
 * O MUNDO DE UMA CENA "Mapa do mundo" (31/12/2026): o que se grava. A receita (semente, escolhas, gestos) refaz sozinha a
 * costa, os rios, os reinos e os lugares (`regras/mundo`); aqui fica só o que o mestre escolheu, desenhou e contou.
 * As medidas são em `u`, a unidade do papel: a folha tem 2052 por 1440, e na cena 1 u é 1 px.
 */
export type TamanhoDoMundo = 'continente' | 'mundi'
export type BordaDoMundo = 'nenhuma' | 'leste' | 'oeste' | 'norte' | 'sul'
export type EstiloDoMundo = 'ilustrado' | 'pergaminho' | 'tematico' | 'satelite' | 'atlas' | 'politico'
export type IdDoBioma = 'mar' | 'gelo' | 'tundra' | 'taiga' | 'mata' | 'pradaria' | 'savana' | 'deserto' | 'selva' | 'pantano' | 'magica' | 'cinzas'
export type TipoDeLugar = 'capital' | 'cidade' | 'porto' | 'fortaleza' | 'vila' | 'mina' | 'torre' | 'templo' | 'ruina' | 'misterio'
export type TemaDoReino = 'neve' | 'mata' | 'agua' | 'areia' | 'fogo' | 'tempestade' | 'pedra' | 'ar' | 'magia' | 'luz' | 'flor' | 'lama'
export type ModoDeViagem = 'pe' | 'cavalo' | 'carroca' | 'navio' | 'dirigivel'
export type PecaDaFolha = 'titulo' | 'legenda' | 'rosa' | 'escala'
export type SotaqueDosNomes = 'misturado' | 'solar' | 'norte' | 'doce' | 'duro' | 'areia' | 'leste'
/** O que aparece na folha, cada coisa com a sua chave. */
export type LigaDoMundo =
  | 'titulo' | 'legenda' | 'rosa' | 'escala' | 'moldura' | 'nomes' | 'brasoes' | 'fronteiras' | 'estradas' | 'rotas'
  | 'serras' | 'matas' | 'navios' | 'monstros' | 'ondas' | 'brilho' | 'grade' | 'papel' | 'rocas'

export interface EscolhasDoMundo {
  tamanho: TamanhoDoMundo
  mar: number
  reinos: number
  continentes: number
  recorte: number
  ilhas: number
  montanhas: number
  borda: BordaDoMundo
  marInterior: boolean
  calor: number
  umidade: number
  rios: number
  lagos: number
  vulcoes: number
  crateras: number
  redemoinho: boolean
  furacao: boolean
  canion: boolean
  grandeDeserto: boolean
  florestaMagica: boolean
  cidades: number
  vilas: number
  misterios: number
  estradas: boolean
  rotas: boolean
  sotaque: SotaqueDosNomes
  /** A largura da folha em quilômetros. */
  largura: number
}

/** Um traço da mão do mestre. `pts` é x, y, x, y... em `u`. */
export type QualSolto = 'navio' | 'monstro'
/** O navio e o monstro do mar que o mestre pegou (formato 92 do arquivo). `escala` 1 é o tamanho de fábrica. */
export interface SoltoDoMar { id: string; qual: QualSolto; x: number; y: number; escala: number }

export type GestoDoMundo =
  | { tipo: 'terra' | 'mar' | 'aplainar'; pts: number[]; raio: number }
  | { tipo: 'clima'; pts: number[]; raio: number; bioma: IdDoBioma }
  | { tipo: 'fronteira'; reino: number; pts: number[]; raio: number }
  | { tipo: 'serra'; id: string; pts: number[]; largura: number; altura: number }
  | { tipo: 'rio'; pts: number[] }
  | { tipo: 'lago'; x: number; y: number; raio: number; a: number }
  | { tipo: 'ilha'; x: number; y: number; raio: number }
  | { tipo: 'vulcao'; id: string; x: number; y: number; raio: number }
  | { tipo: 'lugar'; id: string; qual: TipoDeLugar; x: number; y: number }
  | { tipo: 'mover'; id: string; x: number; y: number }
  | { tipo: 'tirar'; id: string }
  | { tipo: 'unir'; a: number; b: number }
  | { tipo: 'separar'; x: number; y: number }
  /** A estrada entre dois lugares: por onde ela passa no caminho de `a` para `b`, ou `fora`. Uma por par (formato 87 do arquivo). */
  | { tipo: 'estrada'; a: string; b: string; pts: number[]; fora?: boolean }
  /**
   * A ilha ou o lago do sorteio, com o contorno que tinha: `k` é uma célula dele no mundo sem desenho, e `raio`, o tamanho que tinha lá. `copia`
   * deixa o de antes no lugar; `fora` o tira do mapa (formato 92 do arquivo).
   */
  | { tipo: 'pedaco'; qual: 'ilha' | 'lago'; k: number; x: number; y: number; raio: number; escala: number; copia?: true; fora?: true }
  /** A floresta do sorteio: `id` é o da região no mundo sem desenho, e o nome vai com ela (formato 92 do arquivo). */
  | { tipo: 'mata'; id: string; x: number; y: number; raio: number; escala: number; bioma: IdDoBioma; copia?: true; fora?: true }

/** O que o grupo conhece, na ordem em que o mestre abriu e fechou. */
export type ConhecidoDoMundo =
  | { tipo: 'andou' | 'abriu' | 'fechou'; pts: number[]; raio: number }
  | { tipo: 'reino'; id: number }
  | { tipo: 'tudo' }
  | { tipo: 'nada' }

export interface PontoDoMundo {
  x: number
  y: number
}

/** O desenho de quem leva o grupo. `frente`: para onde a imagem olha sem giro; `rumo`: para onde ele ia. Em graus, como o giro da ficha. */
export interface VeiculoNoMapa { arte: string; frente: number; rumo: number; /** A ficha redonda: a imagem dela não gira. */ disco?: true; voa?: true }
/** Quem vai a bordo, como aparece ao lado do veículo. Nunca vai para o arquivo. */
export interface PassageiroNoMapa { inicial: string; cor: string }
export interface VeiculoNaTela extends VeiculoNoMapa { aBordo?: readonly PassageiroNoMapa[] }
export interface TransporteDoGrupo extends VeiculoNoMapa { ficha: string; modo: ModoDeViagem; /** A ficha estava oculta aos jogadores. */ escondido?: true }

export interface MundoDaCena {
  semente: number
  escolhas: EscolhasDoMundo
  estilo: EstiloDoMundo
  /**
   * O sorteio dos enfeites na folha da jogadora. Nasce à parte e nunca sai da semente: a semente do mundo refaz o mundo
   * inteiro, e por isso ela não vai a ninguém.
   */
  pele: number
  ligas?: Partial<Record<LigaDoMundo, boolean>>
  gestos?: GestoDoMundo[]
  /** Os navios e os monstros do mar, desde que o mestre mexeu no primeiro. Ausente = os do sorteio. Vazia = nenhum. */
  soltos?: SoltoDoMar[]
  /** Nome trocado pelo mestre, pelo id da coisa: `titulo`, `subtitulo`, `reino-3`, o id do lugar, do rio, da serra. */
  nomes?: Record<string, string>
  reinos?: Record<string, { cor?: string; tema?: TemaDoReino }>
  pecas?: Partial<Record<PecaDaFolha, PontoDoMundo>>
  /** Segredo por lugar. Sem linha, só o lugar misterioso é segredo. */
  segredos?: Record<string, boolean>
  notas?: Record<string, string>
  /** A imagem do mestre no lugar do brasão: WebP pequena, em data URL. */
  brasoes?: Record<string, string>
  conhecido?: ConhecidoDoMundo[]
  grupo?: PontoDoMundo
  /** Tempo de viagem já andado neste mundo, em minutos. O calendário anda pela diferença. */
  minutos?: number
  /** Quanto se abre dos dois lados do caminho, em `u`. Ausente = `FAIXA_DE_FABRICA`. */
  faixa?: number
  /** Quilômetros por dia de cada modo. Ausente = os de `MODOS`. */
  ritmo?: Partial<Record<ModoDeViagem, number>>
  /** Quem leva o grupo desde o último passo da viagem. Ausente = a bandeira. */
  transporte?: TransporteDoGrupo
  /** Quilômetros por dia de um veículo da campanha, pelo id da ficha. Ausente = o da peça dele. */
  ritmoDosVeiculos?: Record<string, number>
  /** O grupo aparece sempre como bandeira. Ausente = como o veículo que o leva. */
  semVeiculo?: true
  /** O pino de viagem de cada lugar: é ele que sabe qual é a cena do lugar. */
  pinos?: Record<string, string>
  /** A semente que o mestre guardou para a cidade de um lugar, no lugar da que sai do mundo. */
  sementesDasCidades?: Record<string, number>
  /** "O grupo pode consultar este mapa": quem está em outra cena também o abre. Ausente = não. */
  consulta?: true
  /** Uma jogadora já recebeu esta folha estando nela. Marca-se fora do Ctrl+Z (`stores/mundo/marcarVisitado.ts`). */
  visitado?: true
}
