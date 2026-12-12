import type { TransicaoEscolhida } from '../transicoes/catalogo'
import type { MinigameDoPino } from '../minigames/tipos'
import type { ProgressoDoPuzzle } from '../puzzles/tipos'
import type { DocumentoNoMapa, PapelNoChao } from '../documentos/tipos'
import type { SelectionKind } from './tools'
import type { CamadaDoJogador, CamadaId, ModeloDeCamadas, NaCamada, PlayerSecret } from './mapa/camadas'
import type { Wall } from './mapa/paredes'
import type { Light } from './mapa/luzes'
import type { RegionPoint } from './mapa/salas'
import type { AlturaDeUmPiso, EscolhaDoTema, NoPiso, TemaDeUmPiso } from './mapa/pisos'
import type { Pin } from './mapa/pinos'
import type { AreaTrigger, ConcealZone, Conveyor, Hazard, Region } from './mapa/regioesEAreas'
import type { Token } from './mapa/fichas'
import type { Prop } from './mapa/objetos'

export { LAYER_IDS } from './mapa/camadas'
export type { LayerId, CamadaPadraoId, CamadaLivreId, CamadaId, CamadaDef, ModeloDeCamadas, CamadaDoJogador, NaCamada, PlayerSecret } from './mapa/camadas'
export type { WallThicknessPreset, WallThickness, FeitioDaParede, MaterialDaParede, AcabamentoDaParede, Wall } from './mapa/paredes'
export type { DoorKind, DoorState, DoorSide } from './mapa/portas'
export type { RegraDeEstado, EfeitoDeEstado, EfeitoNaPorta, EfeitoNaZona, EfeitoNaLuz } from './mapa/estadoDoMundo'
export type { Light } from './mapa/luzes'
export type { RegionPoint, RoomMeta } from './mapa/salas'
export type { NoPiso, AlturaDoPiso, AlturaDeUmPiso, IdDoTema, EscolhaDoTema, TemaDeUmPiso } from './mapa/pisos'
export type { PinKind, PinDestination, PinExitLabel, ExitPassage, PinExit, PinPassage, PinPass, PinBlockReason, CabineNaParada, PinIcon, PinLockForm, PinLock, PinLockPublic, PinColecao, FonteNoPreludio, Pin, LojaItem, PinCard } from './mapa/pinos'
export type { PinItem, DadosDoItem, RequisitosNaVaga, EfeitoDoItem, PecasDoEfeito, ValorDasPecas, LuzDoItem, CarriedItem } from './mapa/itens'
export type { ConcealZone, HazardKind, Hazard, AreaTriggerKind, AreaTrigger, ConveyorDirection, Conveyor, Region, RegionSplitDirection, RegionSplit } from './mapa/regioesEAreas'
export type { TokenHealth, TokenCondition, PrazoDeCondicao, CondicaoPropria, OrigemDaCondicao, RegraDaCondicao, TokenWatch, TokenVehicle, WatchAlert, TokenPatrol, ModoDaPatrulha, PontoDaPatrulha, PassoDaPatrulha, TipoDePassoDaPatrulha, Token, TokenAboard, TokenCompanion, RotinaDoNpc, PostoDaRotina, TokenContract } from './mapa/fichas'
export type { TipoDeArmadilha, ArmadilhaDoObjeto, ItemNoConteudo, AberturaDoObjeto, ConteudoDoObjeto, Prop, TipoMobilia, VistaMobilia, FormaDoTapete, FormaDosPratos, FogoDoMovel, FormaDaPilha, FormaGravadaDaPilha, FormaDoChafariz, AguaDoChafariz, FormaGravadaDoChafariz, VentoDoMovel, FormaDoMoinho, FormaGravadaDoVento, FormaDaPonte, FormaGravadaDaPonte, FormaDaCova, FormaGravadaDaCova, FormaGravadaDaMontanha, FormaGravadaDaPintura, ImagemDaPintura } from './mapa/objetos'

/**
 * Todas as coordenadas e distâncias (x, y, x1/y1/x2/y2, radius) estão em pixels
 * do mundo. `grid` define o tamanho de uma célula em pixels — é a unidade que
 * a UI usa para "1 quadrado", não uma unidade separada.
 */

export interface DrawingPoint {
  x: number
  y: number
}

/**
 * Ponta do traço (line cap) para os kinds com traço visível (não-preenchível
 * por área). `undefined` === 'round' — é o que `drawDrawings.ts` já hardcoda
 * hoje para freehand/line/curve — então não precisa de linha de migração,
 * mesmo padrão de wallKind/locked/hidden (Wall, acima). Bug B2 do usuário:
 * ele quer poder trocar para ponta reta ('butt') numa `line`.
 */
export type DrawingCap = 'round' | 'butt' | 'square'

/**
 * Textura do traço livre (pincel) — N1 do usuário ("caneta, lápis e afins",
 * ROADMAP.md Fase 4). `undefined` === 'pen' (traço sólido de hoje,
 * `drawDrawings.ts`/`drawDraft.ts` já tratam a ausência assim) — sem linha de
 * migração, mesmo padrão de wallKind/cap/locked/hidden (acima). Geometria de
 * cada textura em `lib/brushTexture.ts`.
 */
export type FreehandTexture = 'pen' | 'pencil' | 'marker'

/**
 * Estilo do traço (contínuo/tracejado/pontilhado) dos kinds com traço
 * visível — o que separa "isto é parede" de "isto é passagem secreta, limite
 * ou caminho sugerido". `undefined` === 'solid', que é exatamente o traço
 * inteiriço que `drawDrawings.ts`/`drawDraft.ts` desenham hoje: mapa salvo
 * antes desta mudança abre igual, sem linha de migração — mesmo padrão de
 * `cap`/`texture`/`wallKind` acima. Os mesmos três valores de
 * `GridSettings['lineStyle']`, de propósito: é o vocabulário que o usuário já
 * lê no painel da Grade ("Sólida | Tracejada | Pontilhada").
 * A geometria de cada estilo vive em `lib/dashPattern.ts`.
 */
export type DrawingDash = 'solid' | 'dashed' | 'dotted'

/**
 * Índices (em `points`, ordem crescente) dos PONTOS-CHAVE de um traço do
 * Pincel ou de um polígono — onde ficam as alças de edição
 * (`lib/pontosChave.ts`). Ausente até a primeira edição: as alças saem do
 * Douglas-Peucker dos pontos. Depois de editado, os índices ficam guardados
 * para as alças não pularem de lugar. Campo novo e opcional: mapa salvo antes
 * abre igual, sem linha de migração; índice que não bate com os pontos é
 * ignorado na leitura.
 */
export type PontosChave = number[]

/** 'bloqueia' = o jogador não vê nem passa; 'janela' = vê através, mas não passa. */
export type PassagemDaParede = 'bloqueia' | 'janela'

/**
 * PAREDES AO REDOR (pedido de 08/10/2026): paredes que um desenho do botão
 * Desenho (Pincel, balde, Linha, Curva, Círculo, Elipse, Retângulo, Polígono)
 * cria no próprio contorno e mantém PRESAS a si — mover, editar ou apagar o
 * desenho leva as paredes junto (`lib/paredesPresas.ts`). Desligar
 * (`ativo: false`) guarda as outras escolhas para quando religar.
 */
export interface ParedesDoDesenho {
  ativo: boolean
  /** O jogador não vê a parede, mas não passa por ela; o mestre a vê tracejada. */
  invisivel: boolean
  /** Hex `#rrggbb`; `undefined` = a cor padrão de parede (`WALL_COLOR`). */
  cor?: string
  passagem: PassagemDaParede
}

/**
 * Campo comum às variantes de `Drawing`. Texto e Caminho não ganham paredes
 * (`aceitaParedesAoRedor`, `lib/paredesDoDesenho.ts`): o campo neles é
 * ignorado e sai na leitura do arquivo. `undefined` = nunca ligadas, sem
 * linha de migração.
 */
export interface ComParedesAoRedor {
  paredes?: ParedesDoDesenho
}

/**
 * "Travado" do desenho (caça de 12/11/2026, E2, decisão 12): como o do objeto,
 * segura o desenho contra arrasto, alça e borracha; o clique ainda o seleciona,
 * que é como se chega ao interruptor para destravar. `undefined` === false,
 * sem linha de migração (mesmo padrão de `Prop.locked`).
 */
export interface ComTrava {
  locked?: boolean
}

// `& PlayerSecret` distribui sobre a união: cada variante ganha `secret?`.
export type Drawing = PlayerSecret & NoPiso & NaCamada & ComParedesAoRedor & ComTrava & (
  | { id: string; kind: 'freehand'; points: DrawingPoint[]; color: string; width: number; cap?: DrawingCap; texture?: FreehandTexture; dash?: DrawingDash; pontosChave?: PontosChave }
  | { id: string; kind: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; width: number; cap?: DrawingCap; dash?: DrawingDash }
  | { id: string; kind: 'circle'; cx: number; cy: number; radius: number; color: string; width: number; filled: boolean; fillAlpha: number }
  | { id: string; kind: 'curve'; points: DrawingPoint[]; color: string; width: number; cap?: DrawingCap; dash?: DrawingDash }
  | { id: string; kind: 'text'; x: number; y: number; text: string; color: string; fontSize: number; fontFamily?: string }
  // NOVOS. `width` continua = espessura de traço; `w`/`h` = geometria.
  | { id: string; kind: 'rect'; x: number; y: number; w: number; h: number; color: string; width: number; filled: boolean; fillAlpha: number }
  | { id: string; kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; color: string; width: number; filled: boolean; fillAlpha: number }
  | { id: string; kind: 'polygon'; points: DrawingPoint[]; color: string; width: number; filled: boolean; fillAlpha: number; pontosChave?: PontosChave }
  /**
   * CAMINHO (ferramenta "Caminho", `types/tools.ts`): trilha traçada ponto a
   * ponto, com a cor DAQUELE caminho. Traço aberto como `freehand`/`curve` —
   * `points` em ordem, `width` em px de MUNDO (a largura em células que o
   * painel mostra é convertida com `map.grid` na hora de criar, para o caminho
   * não mudar de grossura quando a grade do mapa muda) e `color` próprio, que
   * é o que faz um caminho de terra e um de pedra conviverem sem um repintar o
   * outro.
   *
   * Kind NOVO, nunca escrito por versão anterior: mapa salvo antes desta
   * feature abre igual e não precisa de linha de migração em `lib/mapFile.ts`
   * — mesma regra dos campos opcionais `cap`/`dash`/`texture` acima.
   */
  | { id: string; kind: 'path'; points: DrawingPoint[]; color: string; width: number }
)

export type StairDirection = 'up' | 'down'
/** 'l' ("Em L") e 'double' ("Em U") são a escadaria de dois lances: `segments`
 *  é a linha do meio do caminho, com a volta no patamar (`lib/stairs.ts`,
 *  `planoDaEscadaDobrada`). 'spiral' (escada em espiral) usa o PRIMEIRO
 *  lance como diâmetro de um círculo — a boca continua em `x1, y1`, agora na
 *  borda — e se desenha como círculo com raios finos (`lib/stairs.ts`,
 *  `computeSpiralPlan`). Valor novo, nunca escrito por versão anterior: mapa
 *  salvo antes abre igual, sem migração. */
export type StairShape = 'straight' | 'l' | 'double' | 'spiral'

export interface StairSegment {
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface Stair extends PlayerSecret, NoPiso, NaCamada {
  id: string
  shape: StairShape
  direction: StairDirection
  segments: StairSegment[]
  /** Largura do lance em px de mundo. Default na criação = map.grid. */
  stepWidth: number
  /**
   * CURVA da escada reta, em px de mundo: a flecha do arco, a distância do
   * meio da corda (x1, y1)→(x2, y2) até o meio do arco. O sinal diz o lado: o
   * positivo vai para a perpendicular (−dy, dx) da corda — com o y da tela
   * para baixo, a ESQUERDA de quem anda de (x1, y1) para (x2, y2). As pontas
   * não saem do lugar; os degraus viram radiais. Ausente ou 0 = reta, como
   * sempre foi — sem migração. Só vale na forma 'straight' de um lance, e o
   * desenho a limita (`lib/stairCurve.ts`, `stairCurveOf`) para os degraus não
   * se cruzarem: o valor guardado é a intenção, o desenhado é o limitado.
   */
  curva?: number
  /**
   * PISOS NA MESMA CENA — o outro piso a que esta escada leva. Ela liga
   * `piso` (o dela) a este, aparece nos dois e é por ela que a ficha troca de
   * piso no mesmo ponto (`lib/pisos.ts`). `undefined` = escada de enfeite,
   * como sempre foi.
   */
  levaAoPiso?: number
  /**
   * Só da escada que leva a outro piso: a TRANSIÇÃO ESPECIAL que o jogador vê
   * ao trocar de piso por ela. Ausente = sem animação — sem migração.
   */
  transicao?: TransicaoEscolhida
  /** Rotação em graus, sentido horário. `undefined` === 0 (aparência
   *  idêntica à de hoje) — sem linha de migração, mesmo padrão de wallKind
   *  (Wall, acima). */
  rotation?: number
  /** Escada não pode ser movida/editada. `undefined` === false
   *  (comportamento idêntico ao de hoje) — sem linha de migração. */
  locked?: boolean
  /** Não renderiza NO EDITOR — organização de cena para o próprio mestre.
   *  NÃO significa "invisível para o jogador": este app não tem segunda
   *  tela/modo jogador, então essa promessa não existe. `undefined` === false
   *  (visível, comportamento idêntico ao de hoje) — sem linha de migração. */
  hidden?: boolean
  /**
   * ESCADA COM MATERIAL (pedido de 16/11/2026: "a opção da escada ter textura
   * que nem a parede"): cada degrau pintado com a matéria do material
   * (`lib/materialDaEscada.ts`, `pixi/drawStairs.ts`). Ausente = "Só linhas",
   * a escada de sempre — mapa salvo antes abre igual, sem migração. Valor que
   * esta versão não conhece cai fora ao abrir (`limparMaterialDaEscada`).
   */
  material?: MaterialDaEscada
  /** Só vale com `material: 'madeira'`: o tom da madeira, os mesmos da mobília. Ausente = carvalho. */
  tom?: TomDaMadeiraDaEscada
  /**
   * Só vale com `material: 'metal'`. Campo próprio (e não um "variante" único)
   * para trocar para pedra e voltar trazer o metal de antes. Ausente = nova.
   */
  estadoDoMetal?: EstadoDoMetalDaEscada
  /** Só vale com `material: 'pedra'`, pelo mesmo motivo. Ausente = cascalho. */
  feitioDaPedra?: FeitioDaPedraDaEscada
}

/** Os materiais da escada, na ordem do pedido do mestre. */
export type MaterialDaEscada = 'madeira' | 'metal' | 'pedra' | 'ceramica' | 'tijolo'
/** Os tons da madeira da escada: os ids das madeiras da mobília (`texturas/meioTermo/materiais.ts`). */
export type TomDaMadeiraDaEscada = 'carvalho' | 'nogueira' | 'pinho' | 'cerejeira' | 'velha'
export type EstadoDoMetalDaEscada = 'nova' | 'enferrujada'
export type FeitioDaPedraDaEscada = 'cascalho' | 'pedregulhos'

/**
 * Chão construído por peças geométricas (etapa 1 do plano "chão por peças").
 * Todas as coordenadas em px de mundo. `rect`/`ellipse`/`polygon` giram em
 * torno do próprio centro; `corridor` é um caminho em que cada ponto tem a
 * sua largura, interpolada ao longo do segmento.
 */
export type FloorShape =
  | { kind: 'rect'; cx: number; cy: number; w: number; h: number }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { kind: 'polygon'; cx: number; cy: number; radius: number; sides: number }
  /**
   * `suave` (CHÃO E CAMINHO, 12/11/2026): o traço passa por uma curva suave
   * (Catmull-Rom) pelos pontos, em vez das retas entre eles
   * (`pontosDoCorredor`, `lib/floorSdf.ts`). Ausente = retas, como todo mapa
   * de antes; o app antigo abre a peça nova em retas.
   */
  | { kind: 'corridor'; points: { x: number; y: number; width: number }[]; suave?: true }
  /**
   * Blocos presos à grade (pincel de blocos e balde). Cada célula é um quadrado
   * de `cell` px alinhado à origem do mundo, e o que fica guardado é COLUNA e
   * LINHA, não px: assim a peça não sai da grade por arredondamento, nem quando
   * é movida. A borda externa da união das células é o contorno do chão — é ela
   * que vira parede (`lib/visibility.ts`) e limite de movimento
   * (`lib/moveValidation.ts`), sem nenhuma costura entre células vizinhas.
   */
  | { kind: 'blocos'; cell: number; cells: { col: number; row: number }[] }
  /** Polígono livre: vértices em px de mundo, gira em torno do centro do retângulo que o envolve. */
  | { kind: 'poly'; points: { x: number; y: number }[] }

/** Borda irregular determinística: mesma `seed` reabre idêntica. */
export interface FloorNoise {
  /** Desvio máximo da borda, em px de mundo. */
  amplitude: number
  /** Comprimento de onda do "dente", em px de mundo. */
  scale: number
  seed: number
}

export interface FloorModifiers {
  /** Raio de arredondamento dos cantos, em px de mundo. */
  rounding?: number
  noise?: FloorNoise
  /**
   * Engordar (positivo) ou emagrecer (negativo) a peça inteira, em px de
   * mundo — desloca a borda na direção da normal. `undefined` === 0.
   */
  grow?: number
}

/**
 * Uma peça do chão. A ordem em `MapData.floor` importa: cada peça se aplica
 * sobre o resultado das anteriores — 'add' soma chão, 'subtract' abre buraco.
 */
export interface FloorPiece extends NoPiso, NaCamada {
  id: string
  shape: FloorShape
  op: 'add' | 'subtract'
  /** Graus, sentido horário, em torno do centro. `undefined` === 0. */
  rotation?: number
  /**
   * Cor só desta peça — é o que faz um caminho ter cor diferente do chão em
   * volta. `undefined` === usa `MapData.floorStyle.fillColor`, a cor do chão do
   * mapa inteiro, que é como todo mapa salvo antes deste campo abre.
   */
  fillColor?: string
  modifiers: FloorModifiers
  locked?: boolean
  /** Escondida: some da tela do mestre E da do jogador (`lib/fogFilter.ts`). */
  hidden?: boolean
  /**
   * CAMADAS DO PINCEL (pedido de 03/10/2026) — nome que o mestre deu à peça
   * ("Água", "Camada 2"). Só do mestre: o recorte do jogador tira o campo.
   * `undefined` === nome automático (`lib/camadasDoChao.ts`), que é como todo
   * mapa salvo antes deste campo abre — a folha de pincel de hoje vira
   * "Camada 1".
   */
  nome?: string
  /**
   * TERRENO (pedido CHÃO E CAMINHO de 12/11/2026, `lib/terrenoDoChao.ts`): o
   * id da textura da biblioteca que a peça mostra (calçamento, terra,
   * cascalho, areia, tábuas, grama). Com material, a peça sai da cor lisa e é
   * desenhada ACIMA das Texturas; ausente = Liso, a cor de sempre, embaixo
   * delas (todo mapa de antes). O app antigo abre a peça nova lisa.
   */
  material?: string
  /** Borda irregular SÓ DE APARÊNCIA do terreno, 0 a 1 (pedras soltas, beira ondulada). Ausente = 0. Não muda o limite. */
  borda?: number
  /**
   * "Conta como Chão" desligado: a peça é só pintura, não limita a visão nem
   * o passo do jogador ("Fora do Chão", `chaoQueLimita`). Ausente = limita,
   * como toda peça de antes.
   */
  soPintura?: true
}

/** ÁGUA (`lib/agua/`): o rio é um traço; o lago e o mar, áreas fechadas. */
export type TipoDeAgua = 'rio' | 'lago' | 'mar'

/** As cores prontas da Água (`CORES_DA_AGUA` em `lib/agua/dados.ts`). */
export type CorProntaDaAgua = 'rio' | 'mar' | 'verde' | 'turquesa' | 'pantano' | 'esgoto' | 'barrenta'

/**
 * SÓ NO RECORTE DO JOGADOR (`lib/agua/recorte.ts`), nunca no arquivo: a água
 * cortada ao que ele conhece. Os `pontos` da água vão vazios; a forma de
 * verdade nunca sai.
 */
export interface RecorteDaAgua {
  /** Lado da célula do corte (px de mundo). */
  celula: number
  /** Lago e mar: as células conhecidas com água ("col,lin"). */
  celulas?: string[]
  /** Lago e mar: os trechos da margem que ele conhece (x, y, x, y...), com a água à esquerda de quem anda neles. */
  margens?: number[][]
  /** Rio: os trechos do traço perto do que ele conhece (x, y, x, y...) e a distância, ao longo do rio, do primeiro ponto. */
  trechos?: { s0: number; pontos: number[] }[]
}

/**
 * Um traço do pincel "Tirar areia / Pôr areia" do mar (MAR MAIS FÁCIL,
 * 13/11/2026). Os traços valem na ordem da lista: o último que passa por um
 * trecho do contorno manda.
 */
export interface TracoDeAreia {
  modo: 'tirar' | 'por'
  /** Raio do pincel (px de mundo). */
  raio: number
  /** O traço (px de mundo). */
  pontos: RegionPoint[]
}

/**
 * ÁGUA (pedido de 12/11/2026, protótipo `docs/design/agua/`): um rio, um lago
 * ou um mar da ferramenta Água. A forma são os pontos de controle; a curva
 * suave sai deles (`lib/agua/forma.ts`). Campo novo e opcional: o app antigo
 * (0.5.61) ignora a lista e, se salvar, a perde.
 */
export interface Agua extends PlayerSecret, NoPiso {
  id: string
  tipo: TipoDeAgua
  /** Pontos de controle (px de mundo). Rio: o traço, no sentido da correnteza; lago e mar: o contorno. */
  pontos: RegionPoint[]
  /** Base da cor (#rrggbb): o meio da profundidade; o raso e o fundo saem dela. */
  cor: string
  /** A cor pronta escolhida; ausente = cor livre. */
  corPronta?: CorProntaDaAgua
  /** Só rio: largura em casas (0,5 a 6). Ausente = 2. */
  largura?: number
  /** "Barra a passagem": a ficha do jogador não entra (a visão passa). Ausente = desligada; a lava nasce ligada. */
  barra?: true
  /** LAVA (pedido de 15/11/2026): o líquido do rio, lago ou mar. Ausente = água. */
  liquido?: 'lava'
  /** Correnteza do rio, 0 a 100. Ausente = 45. */
  velocidade?: number
  /** Tamanho das ondas, 0 a 100. Ausente = 50. */
  ondas?: number
  /** Espuma, 0 a 100. Ausente = 60. */
  espuma?: number
  /** Nome que o mestre deu ("Rio Grande"). Só do mestre: o recorte do jogador tira. */
  nome?: string
  /** Lago e mar: os traços do pincel de areia (13/11/2026). Ausente = a areia automática. Teto: 200 traços, 2000 pontos cada. */
  areia?: TracoDeAreia[]
  /** Lago e mar: o contorno liga os pontos por linhas retas (retângulo, ponto a ponto). Ausente = curva suave. */
  reto?: true
  /**
   * NÍVEL (pedido de 08/12/2026, `docs/design/agua-niveis/PLANO.md`): na Alta a
   * água cobre a ponte e os degraus, e com "Barra a passagem" o jogador não
   * passa por cima deles (`lib/agua/regra.ts`). Ausente = Baixa. A 0.6.30
   * ignora o campo (mostra Baixa) e o perde se gravar.
   */
  nivel?: 'alta'
  /** Só rio: a margem do canal. Ausente = Natural. */
  beira?: 'pedra'
  /** Só lago: a água parada (não ondula). Ausente = correndo. */
  parada?: true
  /**
   * Só rio: o ANEL (pedido de 08/12/2026, "fazer um círculo com água"). O traço
   * fecha em volta: o último ponto repete o primeiro, para o app que não
   * conhece o campo (e a regra, o recorte e o campo de hoje) ver o anel
   * inteiro; com ele, a correnteza dá a volta sem nascente nem foz.
   */
  anel?: true
  /** SÓ NO RECORTE DO JOGADOR: a água cortada ao que ele conhece. */
  recorte?: RecorteDaAgua
}

export interface FloorStyle {
  fillColor: string
  /** `null` = sem contorno. */
  strokeColor: string | null
  strokeWidth: number
  /**
   * Precisão do contorno: distância entre amostras do campo, em px de mundo.
   * `undefined` === 2. Menor = detalhe de 1 px sobrevive, cálculo mais lento.
   */
  sampleStep?: number
  /**
   * 'raster' = render fiel de minimapa: chão, contorno, linhas e portas
   * rasterizados por software com antisserrilhado por cobertura
   * (lib/minimapRaster.ts). `undefined` === 'vector' (renderers do Pixi).
   */
  renderMode?: 'vector' | 'raster'
  /** Opacidade do contorno no render fiel. `undefined` === 1. */
  strokeAlpha?: number
  /** Opacidade das linhas no render fiel. `undefined` === 1. */
  lineAlpha?: number
}

/**
 * Traço de mapa estilo minimapa (contorno de prédio, divisória), contínuo ou
 * pontilhado. Só visual — não bloqueia movimento nem luz (isso é `Wall`).
 * Vértices em px de mundo; vértice em (x + 0.5, y + 0.5) cai no centro do pixel.
 */
export interface MapLine extends NoPiso, NaCamada {
  id: string
  points: { x: number; y: number }[]
  closed: boolean
  dotted: boolean
  color: string
  /** Espessura em px de mundo. */
  width: number
  /** Pontilhado: distância entre centros de pontos, em px ao longo do caminho. `undefined` === 2. */
  dotPeriod?: number
  /** Pontilhado: comprimento de cada ponto, em px. `undefined` === 1. */
  dotLength?: number
  /**
   * Pontilhado com ponto em caixa ALINHADA À TELA (largura × altura), igual em
   * linha horizontal e vertical — é o que os mapas de referência fazem (Mapa3:
   * ~1,85 × 1,42 px). Com os dois definidos, `dotLength` e `width` são ignorados.
   */
  dotWidth?: number
  dotHeight?: number
}

/** Marcador sólido girado (porta de minimapa). Só visual. */
export interface MapMarker extends NoPiso, NaCamada {
  id: string
  cx: number
  cy: number
  w: number
  h: number
  /** Graus, sentido horário. */
  rotation: number
  color: string
  /** 'ellipse' = poço/decoração redonda com eixos `w` × `h`. `undefined` === 'rect'. */
  shape?: 'rect' | 'ellipse'
}

/** Para onde a seta de giz aponta: 8 rumos (`l` = leste, `o` = oeste). */
export type MarcaRumo = 'n' | 'ne' | 'l' | 'se' | 's' | 'so' | 'o' | 'no'

/**
 * BILHETE NO LUGAR — marca que um JOGADOR deixou num ponto da cena: um
 * bilhete curto ou uma seta de giz. Fica no mapa (vai no map.json) e aparece
 * para quem já viu aquele ponto (`lib/fogFilter.ts`, mesma regra do
 * marcador). `autor` e `em` são só do mestre: o recorte do jogador leva a
 * marca sem eles (`marcaParaJogador` em `lib/marcas.ts`).
 */
export interface MarcaNoLugar {
  id: string
  tipo: 'bilhete' | 'seta'
  /** Ponto em px de mundo. */
  x: number
  y: number
  /*
   * Os quatro abaixo não têm default no arquivo: `lerMarcasDoArquivo`
   * (`lib/marcas.ts`) confere a marca campo a campo, sem linha de migração em
   * `mapFile.ts` — o campo que não é da forma certa volta ausente.
   */
  /** Só no bilhete: o recado, já limpo e dentro do teto (`MARCA_TEXTO_MAX`). `undefined` === seta. */
  texto?: string
  /** Só na seta. `undefined` === bilhete. */
  rumo?: MarcaRumo
  /** Nome, na sala, de quem deixou. Nunca vai ao jogador. `undefined` === autor desconhecido (marca gravada à mão). */
  autor?: string
  /** Quando foi deixada (ms, relógio do mestre). Nunca vai ao jogador. `undefined` === hora desconhecida. */
  em?: number
}

/** Moldura com título lateral em volta do retângulo `x, y, w, h` do mundo (ver lib/mapFrame.ts). */
export interface MapFrame {
  title: string
  /** Fonte do título ajustada à referência (pixi/frameTitle.ts). `undefined` = fonte padrão escalada. */
  titleFont?: { family: string; size: number; weight: 'normal' | 'bold' }
  x: number
  y: number
  w: number
  h: number
}

export interface FogState {
  mode: 'per-token' | 'none'
  revealed: string[]
}

export interface MapBackground {
  type: 'image' | 'color'
  src: string
}

/** 'triangle' (F3, dívida "grid-triangular"): matemática em pixi/triGrid.ts.
 *  Render/snap/medição ainda não ligados no PixiCanvas — ver contrato do
 *  agente C6. Nenhum consumidor existente faz switch exaustivo sobre este
 *  tipo (confirmado por rg antes de acrescentar 'triangle'), então a adição
 *  não quebra nenhum arquivo fora desta fase. */
export type GridShape = 'square' | 'hex' | 'triangle'

/** Os três interruptores "Grudar … na grade" (o `SnapTargets` de `pixi/grid.ts`, dito aqui para o tipo do mapa não importar do canvas). */
export interface EncaixeNaGrade {
  token: boolean
  wall: boolean
  prop: boolean
}

/** Valores default = cópia literal do que drawGrid.ts:4 / drawHexGrid.ts:4
 *  hardcodam hoje, para que mapa antigo abra visualmente idêntico. */
export interface GridSettings {
  color: string
  opacity: number
  lineWidth: number
  lineStyle: 'solid' | 'dashed' | 'dotted'
}

export interface MapScale {
  unitsPerCell: number // 5 (ft) ou 1.5 (m)
  unit: string // texto livre, sem enum
  precision: number // casas decimais no rótulo
}

/** 'hex' só é válido com gridShape 'hex'; os outros 4, com 'square'.
 *  'euclidean' vale nos dois. setGridShape reseta o modo. */
export type MeasurementMode =
  | 'chessboard' // D&D 5e: max(dx,dy)
  | 'alternating' // 3.5e 5-10-5
  | 'euclidean'
  | 'manhattan'
  | 'hex'

/**
 * Regras de movimento da CENA para as fichas dos jogadores (o mestre anda sem
 * limite). Tudo opcional: mapa salvo antes deste campo abre com movimento
 * livre, igual a sempre. Leitura segura (arquivo cru, snapshot) em
 * `lib/movementRules.ts`. Atravessa para o jogador: é regra da mesa, não
 * segredo — a tela dele precisa dela para parar a ficha no alcance.
 */
export interface MovementRules {
  /** Passo máximo por movimento, em QUADRADOS da régua da cena. `undefined` === livre,
   *  sem linha de migração: `readMovementRules` lê o objeto `movement` inteiro. */
  maxStepCells?: number
  /** `true`: uma ficha não pode parar em cima de outra ('Lugar ocupado').
   *  `undefined` === desligado, sem linha de migração (mesma leitura acima). */
  tokensOccupy?: boolean
}

/**
 * DIA/TARDE/NOITE: o período da sessão (`Adventure.periodo`) e o de uma cena
 * (`MapData.periodoFixo`). Quem diz o período de uma cena é `lib/periodo.ts`
 * (`periodoDaCena`). O 'manha' do relógio antigo é lido como 'dia' e nunca é
 * gravado (`lerPeriodo`).
 */
export type Periodo = 'dia' | 'tarde' | 'noite'

/** Tinta de ambiente de um período numa cena: `cor` em `#rrggbb`, `forca` de 0 a 1. Campo ausente = o padrão. */
export interface AmbienteDoPeriodo {
  cor?: string
  forca?: number
}

/**
 * DESAFIO (minigame fora do pino, pedido de 15/11/2026): onde ele fica. Num
 * PONTO do mapa (o selo de latão fica ali), num OBJETO (o selo vai com ele, e
 * o alcance é o contorno do objeto, como o do pino posto em cima dele) ou em
 * lugar NENHUM (não aparece no mapa: só começa quando o mestre convida).
 */
export type LugarDoDesafio = { tipo: 'ponto'; x: number; y: number } | { tipo: 'objeto'; propId: string } | { tipo: 'nenhum' }

export type TipoDoLugarDoDesafio = LugarDoDesafio['tipo']

/** Um dos outros pontos do puzzle de cooperação (`Desafio.outrosLugares`): o lugar e, num ponto, o piso dele. */
export interface OutroLugarDoDesafio {
  lugar: LugarDoDesafio
  piso?: number
}

/** A ficha de quem chama para o desafio (`Desafio.quem`). */
export interface QuemChamaODesafio {
  nome: string
  tokenId?: string
  acervoId?: string
}

/**
 * DESAFIO: um minigame com lugar próprio, independente dos pinos (a página
 * Jogos do livro do mestre). No mapa é um selo de latão em losango. Nada
 * daqui vai ao jogador como está: o recorte (`lib/fogFilter.ts`) manda só o
 * selo, como o pino de minigame de antes (`lib/desafios.ts` → `pinoDoDesafio`).
 */
export interface Desafio extends NoPiso {
  id: string
  /**
   * O nome do mestre ("Pesca no cais"): lista, ficha e rótulo do selo. Nunca vai ao jogador.
   * Sem `nomeProprio`, é o NOME AUTOMÁTICO (`nomeAutomatico` em `lib/desafios.ts`), refeito a
   * cada mudança do jogo, da cena ou de quem chama; continua gravado por extenso, e o app de antes lê igual.
   */
  nome: string
  /**
   * O mestre escreveu o nome (editor de desafio aprovado em 21/11/2026): ele fica, troque o jogo
   * ou quem chama. Ausente = o nome segue o jogo. Campo novo e opcional; a versão do arquivo não muda.
   */
  nomeProprio?: true
  /**
   * QUEM CHAMA, escolhido de uma ficha (editor de 21/11/2026, decisão 6): o boneco desta cena
   * (`tokenId`) ou a ficha do acervo (`acervoId`), com o nome dela. Ausente = vale o `minigame.npc`,
   * como "só um nome" (o mapa de antes). O `npc` continua gravado igual, e o app de antes abre o mapa.
   * Nunca vai ao jogador: ele recebe só o nome, pelo `npc` do convite e do cartão.
   */
  quem?: QuemChamaODesafio
  lugar: LugarDoDesafio
  /** O jogo e os campos dele (quem desafia, fala, música, dificuldade...), como o pino gravava. */
  minigame: MinigameDoPino
  /**
   * Da dança e do puzzle: a parede-porta deste mapa que abre quando todos
   * passam (dança) ou quando o puzzle é resolvido. Nunca vai ao jogador.
   */
  portaLigada?: string
  /**
   * Só no puzzle de COOPERAÇÃO EM DOIS LUGARES (28/11/2026): os outros pontos
   * do mapa ligados a este mesmo puzzle, em ordem (o ponto 2 e o ponto 3); o
   * ponto 1 é o `lugar`. Cada um ganha um selo próprio (`pinosDosDesafios`, id
   * `idDoSeloDoPonto` em `lib/desafios.ts`) e só obedece a quem o alcança.
   * Moram aqui, e não no puzzle, porque são do mapa (a cópia que volta do
   * modelo não os apaga). Ausente = nenhum marcado. Nunca vai ao jogador.
   */
  outrosLugares?: OutroLugarDoDesafio[]
  /**
   * O TAMANHO DO SELO no mapa (pedido de 21/11/2026: "aumentar e diminuir de
   * tamanho"), em vezes o padrão, na faixa do tamanho do pino (`Pin.escala`):
   * o selo é o pino derivado. Ausente = o de antes, e o mapa velho abre igual
   * (`tamanhoDoSelo` em `lib/desafios.ts`).
   */
  tamanho?: number
  /**
   * O GIRO DO SELO no mapa, em graus (pedido de 21/11/2026: "e até o ângulo"),
   * na faixa (−180°, 180°]. Ausente = 0: o mapa velho abre igual. O pino
   * derivado o leva em `Pin.anguloDoSelo`.
   */
  angulo?: number
  /**
   * Só com `minigame.jogo === 'puzzle'`: o que os jogadores já puseram, de
   * todos (plano dos puzzles, §1.2). Fica FORA da configuração para que editar
   * a cópia ou o Ctrl+Z do mestre não o apaguem: o patch do desafio não o toca
   * (`lib/desafios.ts`), e quem o grava é o caminho do jogador
   * (`mapaComProgressoDoPuzzle`), em todo passo do desfazer. Ausente = ninguém
   * mexeu. Nunca vai ao jogador como está: ele recebe a `VistaDoPuzzle`.
   */
  progressoDoPuzzle?: ProgressoDoPuzzle
  /**
   * Veio de um pino ▷ (migração de `lib/mapFile.ts`): o pino inteiro de antes,
   * menos o desafio, que mora em `minigame`. Guarda o que o pino tinha e o
   * desafio não tem (descrição, imagem, só de perto, marco, oculto, segredo,
   * camada...), para nada se perder e o jogador ver o mesmo cartão. O id do
   * desafio é o do pino: "Quem vê" e o que o jogador lembra seguem valendo.
   */
  eraPino?: Pin
}

export interface MapData {
  id: string
  name: string
  width: number
  height: number
  grid: number
  /**
   * DESAFIOS (minigames com lugar próprio, `Desafio`). `undefined` === `[]`:
   * mapa sem minigame abre igual. Pino ▷ de mapa antigo vira desafio ao abrir
   * (`lib/mapFile.ts`). NUNCA sai no recorte do jogador (`lib/fogFilter.ts`).
   */
  desafios?: Desafio[]
  /**
   * DOCUMENTOS NO CHÃO (plano dos puzzles, §1.5): os papéis postos neste mapa,
   * cada um apontando para um documento da biblioteca do app pelo `docId`.
   * `undefined` === `[]`: mapa de antes abre igual, sem linha de migração
   * (`lib/mapFile.ts`). NUNCA sai no recorte do jogador como está: ele recebe
   * `papeisNoChao` (`lib/fogFilter.ts`, `documentos/recorte.ts`).
   */
  documentos?: DocumentoNoMapa[]
  /**
   * Campo de FIO, só no recorte do jogador: os papéis no chão que ele vê agora,
   * com o título e o papel e mais nada (`documentos/recorte.ts`). Nunca no mapa
   * do mestre; `deserializeMap` o descarta se um arquivo trouxer.
   */
  papeisNoChao?: PapelNoChao[]
  /**
   * ARMADILHAS > Jumpscare (Configurações do mapa, 15/11/2026): `true` = o
   * mestre desligou o susto da cobra neste mapa (o jogador vê a imagem parada,
   * com o som). Ausente = ligado, o padrão. Só do mestre; o host manda ao
   * jogador só no desfecho de uma armadilha.
   */
  semJumpscare?: true
  /** Deslocamento da linha "0,0" da grade em relação à origem da imagem de
   *  fundo, em px de mundo (F3, "alinhar grade à imagem" — lib/gridAlign.ts).
   *  `undefined` === {x:0, y:0} (aparência idêntica à de hoje) — sem linha de
   *  migração, mesmo padrão de wallKind/locked/hidden acima. */
  gridOffset?: { x: number; y: number }
  /**
   * GRADE LEMBRA A ESCOLHA (17/11/2026): os interruptores "Grudar Token /
   * Parede / Objeto na grade" como o mestre deixou NESTE mapa, restaurados ao
   * abrir (`stores/mapStore.ts` → `setSnapTarget`, `loadMap`). Ausente = o
   * mestre nunca mexeu neles aqui: mapa antigo abre igual e os interruptores
   * ficam como estavam no editor. Só do mestre: nunca vai ao jogador
   * (`lib/fogFilter.ts`).
   */
  encaixeNaGrade?: EncaixeNaGrade
  /**
   * GRUPOS SALVOS (18/11/2026): os grupos do Ctrl+G deste mapa — o id de cada
   * um e os itens (tipo + id) que andam juntos (`lib/gruposSalvos.ts`).
   * Ausente = nenhum grupo: mapa antigo abre igual. Só do mestre: nunca vai
   * ao jogador (`lib/fogFilter.ts`).
   */
  grupos?: readonly { readonly id: string; readonly members: readonly { readonly kind: SelectionKind; readonly id: string }[] }[]
  gridShape: GridShape
  showGrid: boolean
  gridSettings: GridSettings
  background: MapBackground
  walls: Wall[]
  lights: Light[]
  regions: Region[]
  tokens: Token[]
  props: Prop[]
  stairs: Stair[]
  drawings: Drawing[]
  /** Chão por peças. Vazio em mapa antigo — migração em `lib/mapFile.ts`. */
  floor: FloorPiece[]
  floorStyle: FloorStyle
  lines: MapLine[]
  markers: MapMarker[]
  /** A5 — zonas ocultas do mestre. Vazio em mapa antigo — migração em `lib/mapFile.ts`. */
  concealZones: ConcealZone[]
  /** Pontos de interesse ("!" e "?"). Vazio em mapa antigo — migração em `lib/mapFile.ts`. */
  pins: Pin[]
  /**
   * BILHETE NO LUGAR — marcas deixadas pelos jogadores. `undefined` === `[]`
   * (mapa de antes do campo), sem linha de migração: mesma regra de `gridOffset`.
   */
  marcas?: MarcaNoLugar[]
  frame: MapFrame | null
  fog: FogState
  /** Camadas que o MESTRE vê desligadas (o olho "Mestre vê"). Vazio = tudo
   *  visível. O dado é o de sempre; o sentido para o jogador mora em
   *  `ocultasDoJogador` (ausente = igual a esta lista). Fatia 6: alargado
   *  para `CamadaId[]` (uma fonte só para as 13 e as livres); os ids novos
   *  só aparecem em mapa v2 (`lib/camadas/estado.ts`). `LayerId[]` continua
   *  atribuível. */
  hiddenLayers: CamadaId[]
  /** Onda 4, Frente D (camadas) — "travar camada inteira": item na camada
   *  listada aqui continua VISÍVEL (independente de hiddenLayers) mas não
   *  pode ser selecionado nem movido. Mesma forma de hiddenLayers, por
   *  pedido explícito do CONTRATO da frente — ver lib/layers.ts
   *  (isLayerLocked/canInteractInLayer). Vazio = nada travado. Fatia 6:
   *  `CamadaId[]`, como `hiddenLayers`. */
  lockedLayers: CamadaId[]
  /** Camadas que os JOGADORES veem desligadas. Ausente = igual a
   *  `hiddenLayers` (a "oculta" de antes some para todos). Campo novo e
   *  opcional: mapa de antes abre sem ele (`lib/mapFile.ts`). */
  ocultasDoJogador?: CamadaId[]
  /** Opacidade de cada camada, de 0 a 1, a mesma para mestre e jogadores. Ausente = 1. */
  opacidadeDasCamadas?: Partial<Record<CamadaId, number>>
  /** Ausente = mapa de antes das 13 camadas: Chão segue o olho e o cadeado de
   *  Salas, e Desenhos segue os de Anotações (`lib/camadas/consulta.ts`). */
  versaoDasCamadas?: 2
  /** Cópia EM MEMÓRIA do modelo da aventura, para o Ctrl+Z. `serializeMap`
   *  tira; o recorte do jogador nunca leva. */
  modeloCamadas?: ModeloDeCamadas
  /** SÓ no recorte do jogador (`lib/fogFilter.ts`): as camadas que ele vê, na
   *  ordem da lista, com a opacidade quando não é 1 — nunca o nome. Ausente =
   *  a ordem padrão, tudo a 100% (mapa antigo, ou nada difere do padrão). */
  camadasDoJogador?: CamadaDoJogador[]
  scale: MapScale
  measurementMode: MeasurementMode
  /** "Visão nesta cena", em quadrados: o jogador enxerga isto vezes o fator
   *  dele (lib/sceneVision.ts). `undefined` = sem valor, o raio em px de cada
   *  jogador de sempre — sem linha de migração, mesmo padrão de gridOffset. É
   *  do mestre: não sai no recorte do jogador (lib/fogFilter.ts). */
  visionCells?: number
  /** CENA ESCURA — o jogador só vê a casa em volta da ficha e o que uma Luz
   *  ilumina na linha de visão dele, mesmo além do raio (`lib/darkness.ts`).
   *  É do mestre: não sai no recorte do jogador (`lib/fogFilter.ts`).
   *  `undefined` === false (cena clara, como sempre) — sem linha de migração. */
  dark?: boolean
  /** "FORA DO CHÃO" — opção da CENA (`lib/offFloor.ts`). `'free'` (livre): para
   *  limite de visão e de movimento a cena vale como se não tivesse nenhuma
   *  peça de Chão; as peças continuam sendo pintura. `'blocked'` e AUSENTE
   *  (mapa de antes, sem linha de migração): a borda do Chão barra a visão e o
   *  passo do jogador, como sempre. Atravessa no recorte do jogador
   *  (`lib/fogFilter.ts`): a tela dele confere o próprio passo com ela. */
  offFloor?: 'free' | 'blocked'
  /** "Rostos só de perto: N casas" — opção da CENA. Ficha que não é do
   *  jogador, além de N casas (no modo de medição do mapa) de todas as fichas
   *  dele, sai do recorte como "Vulto": sem nome, foto, cor nem marca
   *  (`lib/tokenVulto.ts`, `lib/fogFilter.ts`). Inteiro de 1 a 99;
   *  `undefined` = desligada (a cena de sempre) — sem linha de migração. */
  faceRangeCells?: number
  /** "TAMANHO DA FICHA AO ENTRAR" — opção da CENA (pedido de 12/11/2026,
   *  `lib/tamanhoAoEntrar.ts`): toda ficha que chega a esta cena (passagem,
   *  escada, "Reunir grupo", "Levar para…", "+ Token") entra com este lado, em
   *  casas — o número digitado no campo, fração também (0,25 a 6). Depois o mestre
   *  muda à mão, como sempre. `undefined` = "Não mudar": a ficha entra com o
   *  tamanho que tinha (toda cena de antes) — sem linha de migração. */
  tamanhoDaFichaAoEntrar?: number
  ownerId: string | null
  scenarioLink: string | null
  /** Passo máximo e ocupação das fichas dos jogadores. `undefined` = livre. */
  movement?: MovementRules
  /**
   * ZONAS DE PERIGO (fogo, fumaça, vapor, água). `undefined` === nenhuma —
   * sem linha de migração: mapa salvo antes do campo abre igual, e a última
   * zona apagada tira o campo em vez de gravar `[]`. Leitura segura do disco
   * em `lib/hazards.ts` → `readHazards`. NUNCA sai no recorte do jogador.
   */
  hazards?: Hazard[]
  /**
   * PERIGO QUE SE ALASTRA (`lib/perigo.ts`): fogo ou água presos a Salas, que o
   * mestre faz avançar pelas portas abertas. `undefined` = sem perigo — mapa
   * salvo antes deste campo abre igual. O jogador recebe só as salas tomadas
   * que ele vê agora, um item por tipo, sem o id do mestre (`lib/fogFilter.ts`).
   */
  perigos?: Perigo[]
  /**
   * GATILHOS DE ÁREA (armadilha, alarme). `undefined` === nenhum — sem linha
   * de migração, mesmo padrão de `hazards`: o último gatilho apagado tira o
   * campo. Leitura segura do disco em `lib/areaTriggers.ts` →
   * `readAreaTriggers`. NUNCA sai no recorte do jogador.
   */
  gatilhos?: AreaTrigger[]
  /**
   * MAPA-MUNDI: nesta cena o grupo anda como UMA ficha só, a caravana, que o
   * mestre move (`lib/caravan.ts`). Só `true` vale; ausente = cena comum, sem
   * linha de migração (mesmo padrão de `movement`/`hazards`). Desde o "Tipo de
   * mapa" é a chave "Grupo anda junto (caravana)" DENTRO do Continente: caravana
   * só existe em cena Continente (`lib/marcadorDeContinente.ts` → `isContinente`).
   */
  worldMap?: true
  /**
   * TIPO DE MAPA "Continente": a ficha de cada jogador é desenhada como o pino
   * do mapa (`pixi/drawMarcadorDeContinente.ts`), no mestre e no jogador; NPC
   * continua ficha. Movimento, névoa e visão continuam os de sempre. Só `true`
   * vale; ausente = "Normal", sem linha de migração (mesmo padrão de `worldMap`).
   * Atravessa no recorte do jogador: é o que diz à tela dele para desenhar pino.
   */
  continente?: true
  /**
   * RELEVO do mapa (`lib/relevo.ts`): luz de cima à esquerda sobre a terra,
   * sombra da terra no mar e sombra nas fronteiras entre regiões. Ausente = o
   * padrão do tipo de mapa (ligado no Continente, desligado no Normal), sem
   * linha de migração; `true`/`false` só quando o mestre escolheu diferente do
   * padrão. Atravessa no recorte do jogador: a tela dele gera o próprio relevo
   * a partir das regiões que recebeu.
   */
  relevo?: boolean
  /**
   * NOMES DOS LUGARES (`lib/nomesDosLugares.ts`): o nome de cada região numa
   * pílula colorida com haste, de tamanho fixo na tela, que aparece em
   * cascata. Ausente = o padrão do tipo de mapa (ligado no Continente,
   * desligado no Normal), sem linha de migração — o mesmo molde de `relevo`.
   * Atravessa no recorte do jogador: a tela dele monta as pílulas das regiões
   * que recebeu (nome escondido chega vazio e não vira pílula).
   */
  nomesDosLugares?: boolean
  /**
   * NUVENS (`lib/nuvens.ts`): nuvens finas passando devagar sobre o mapa, com
   * a sombra no chão. Ausente = o padrão do tipo de mapa (ligado no
   * Continente, desligado no Normal), sem linha de migração — o mesmo molde
   * de `relevo`. Atravessa no recorte do jogador: a tela dele monta as mesmas
   * nuvens a partir do tamanho do mapa e do relógio.
   */
  nuvens?: boolean
  /**
   * NEBLINA DO MAPA INTEIRO (`lib/neblina.ts`): a bruma por cima do mapa todo,
   * acima da noite e da névoa do jogador (cobre, nunca revela). Ausente = sem
   * neblina, sem linha de migração. Desligada guarda a intensidade escolhida.
   * Atravessa inteira no recorte do jogador: não tem forma, então não entrega
   * nada do que ele não conhece.
   */
  neblina?: NeblinaDoMapa
  /**
   * NEBLINA PINTADA (`lib/neblina.ts`): as pinceladas do pincel de Neblina,
   * na ordem em que o mestre as fez (a de depois cobre a de antes). Ausente =
   * nenhuma. Sai no recorte do jogador só o que encosta no que ele conhece
   * (`neblinaParaJogador`), como as texturas: o desenho da neblina sobre o
   * que ele não explorou entregaria a forma do lugar.
   */
  neblinaPintada?: PinceladaDeNeblina[]
  /**
   * PARTÍCULAS DA CENA (`lib/particulasDaCena.ts`): fumaça preta e brasas
   * subindo, para o mestre e para os jogadores. Ausente = nenhuma, sem linha de
   * migração. Atravessa inteira no recorte do jogador: é só a quantidade, e as
   * partículas nascem dos fogos que ele já recebe.
   */
  particulas?: ParticulasDaCena
  /**
   * SÓ NO RECORTE DO JOGADOR (`lib/fogFilter.ts`), nunca no arquivo: `true` = a
   * cena inteira não tem nenhum fogo, e as partículas nascem espalhadas pela
   * vista. O jogador só recebe os fogos que enxerga, então não sabe sozinho se
   * "nenhum fogo aqui" é a cena sem fogo ou o fogo fora da vista: quem diz é o
   * host. Ausente = as partículas só nascem dos fogos recebidos.
   */
  particulasSemFogo?: true
  /**
   * AMBIENTE (`lib/ambiente.ts`, pedido de 12/11/2026): o vento da cena e a
   * chave do mapa inteiro de chuva, brasas, neve, folhas e cinzas e fumaça. A
   * neblina continua nos campos dela (`neblina`, `neblinaPintada`): mapa de
   * antes abre igual. Ausente = nenhum efeito, sem linha de migração (a não ser
   * `particulas`, que a leitura traz para cá). Atravessa inteiro no recorte do
   * jogador: o mapa inteiro não tem forma.
   */
  ambiente?: AmbienteDoMapa
  /**
   * AMBIENTE PINTADO (`lib/ambiente.ts`): as pinceladas do pincel do Ambiente
   * de cada efeito (menos a neblina, que segue em `neblinaPintada`), na ordem
   * em que o mestre as fez. Sai no recorte do jogador só o que encosta no que
   * ele conhece (`ambienteParaJogador`), como a neblina pintada.
   */
  ambientePintado?: PinceladaDeAmbiente[]
  /**
   * ÁGUA (pedido de 12/11/2026, `lib/agua/`): rios, lagos e mares animados da
   * ferramenta Água, desenhados acima das Texturas e do terreno. Ausente =
   * nenhuma, sem linha de migração. No recorte do jogador sai só o que ele
   * conhece, já cortado (`Agua.recorte`).
   */
  aguas?: Agua[]
  /**
   * GUARDA DO FORMATO (08/12/2026, `lib/versaoDoFormato.ts`): gravado só
   * quando o mapa usa um campo que a 0.6.30 perderia ao gravar (o nível da
   * água, a alavanca ligada a uma água...). Ao abrir um número maior que o
   * conhecido, o app avisa "gravado por uma versão mais nova", sem bloquear.
   * Ausente = formato de antes.
   */
  versaoDoFormato?: number
  /**
   * SÓ NO RECORTE DO JOGADOR (`lib/fogFilter.ts`), nunca no arquivo: as salas
   * do recorte em que chuva, neve, folhas e cinzas não caem (a casa de teto
   * aberta para ele, o cômodo que ele já viu). Sala que ele não recebeu nunca
   * entra: o seco dela desenharia a forma. Ausente = nenhuma.
   */
  ambienteSeco?: string[]
  /**
   * SÓ NO RECORTE DO JOGADOR (`lib/fogFilter.ts`), nunca no arquivo: as faixas
   * cobertas pelo chão do piso de cima (`cobertasDoPisoDeCima`), só nas casas
   * que ele conhece: a forma do andar de cima que ele não viu não sai. Só o que
   * cai (chuva, neve, folhas, cinzas) para nelas. Ausente = nenhuma.
   */
  ambienteCoberto?: RegionPoint[][]
  /**
   * CLICAR PARA ANDAR (`lib/cliqueParaAndar.ts`): a chave do mestre nesta cena.
   * Ausente = LIGADA (mapa de antes abre e salva igual, sem linha de migração);
   * só `false` desliga, e aí o host recusa todo trecho de caminhada
   * (`caminhada_desligada`) — clique no chão e "Andar até aqui". O arrasto
   * continua. Atravessa no recorte do jogador: a tela dele avisa sem mandar nada.
   */
  cliqueParaAndar?: boolean
  /**
   * TERRENO ALTO (`lib/terrenoAlto.ts`): a "Altura" de cada piso que o mestre
   * mudou do padrão (média). Só 'baixa' e 'alta' são gravadas, uma por piso;
   * ausente = todo piso na média, inclusive em mapa de antes do campo, sem
   * linha de migração. Leitura segura em `alturasDosPisosDoArquivo`. NUNCA sai
   * no recorte do jogador (entregaria a lista de pisos da cena): ele recebe só
   * a altura do piso dele, em `snapshot.alto`.
   */
  alturaDosPisos?: AlturaDeUmPiso[]
  /**
   * O CÉU das nuvens (`lib/nuvens.ts`, `ceuDoMapa`), em px de mundo. Só existe
   * no RECORTE do jogador, e só com as nuvens ligadas: o host o calcula SÓ do
   * chão que o recorte manda (acabamento do relevo, 10/10/2026). Tirado do chão
   * inteiro, a caixa entregaria até onde vai o chão da zona oculta, da sala
   * secreta e da névoa. Quando o chão dele cresce, a nuvem segue de onde
   * estava (`pixi/drawNuvens.ts`), sem pular. O arquivo do mapa não o lê nem
   * grava (o mestre sempre calcula o dele).
   */
  ceuDasNuvens?: { x: number; y: number; largura: number; altura: number }
  /**
   * PENHASCO (`lib/penhasco.ts`): os riscos do pincel de penhasco, na ordem em
   * que o mestre os fez (riscar soma, apagar tira só do que veio antes). A
   * parede de pedra não é guardada: o relevo a tira da costa (a união da terra)
   * debaixo dos riscos, então ela acompanha a terra se o mestre a redesenhar.
   * Ausente = sem penhasco, sem linha de migração (o último apagado tira o
   * campo). Leitura segura do disco em `lerPenhascos`. Sai no recorte do
   * jogador só o pedaço junto do que ele conhece (`penhascosParaJogador`).
   */
  penhascos?: TracoDePenhasco[]
  /**
   * BARRANCO (`lib/barranco.ts`): a parede de terra que dá parte alta e parte
   * baixa nos mapas que não são de continente (vila, cidade, campo). Riscos
   * com lado alto, quadrados altos (área de 1 a 3 degraus) e rampas (vãos).
   * Segura o ANDAR da ficha, não a visão. Ausente = sem barranco, sem linha de
   * migração (o último apagado tira o campo). Leitura segura em `lerBarranco`.
   * Sai no recorte do jogador só o que encosta no que ele conhece
   * (`barrancoParaJogador`).
   */
  barranco?: BarrancoDoMapa
  /**
   * ABISMO (`lib/abismo.ts`, cara Abismo do Desnível, 16/11/2026): os buracos
   * fundos que o mestre contornou. Seguram o andar da ficha do jogador, não a
   * visão. Ausente = sem abismo (o último apagado tira o campo). Leitura segura
   * em `lerAbismos`. Sai no recorte do jogador só o que encosta no que ele
   * conhece (`abismosParaJogador`).
   */
  abismos?: Abismo[]
  /**
   * ABISMO POR PINCEL (`lib/abismoPintado.ts`, 17/11/2026): os quadrados
   * cavados. `undefined` === nenhum: o mapa de antes abre igual, e o último
   * quadrado tapado tira o campo. NUNCA sai no recorte do jogador: ele recebe
   * os buracos já prontos em `abismos` (`abismosParaJogador`).
   */
  abismoPintado?: AbismoPintado
  /**
   * TEXTURAS (`lib/texturas.ts`): o que o mestre pintou com a ferramenta
   * Texturas, na ordem em que pintou (pincelada, balde e borracha; a de depois
   * cobre a de antes). A textura não é guardada como imagem: cada tela a pinta
   * de novo destes passos, então o balde acompanha a forma se o mestre a
   * redesenhar. Ausente = sem textura, sem linha de migração (a última apagada
   * tira o campo). Leitura segura em `lerTexturas`. Sai no recorte do jogador
   * só o que encosta no que ele conhece (`texturasParaJogador`).
   */
  texturas?: PinceladaDeTextura[]
  /**
   * TEXTURAS IMPORTADAS desta cena: a imagem que o mestre escolheu, já
   * reduzida a um ladrilho pequeno (`lib/texturaImportada.ts`). Mora no mapa
   * para viajar com ele à mesa. Ausente = nenhuma. No recorte do jogador vão
   * só as que alguma pincelada que ele recebe usa.
   */
  texturasImportadas?: TexturaImportada[]
  /**
   * CARIMBOS (`lib/carimbos.ts`): os objetos que o mestre soltou com a
   * ferramenta Carimbos (pinheiro, palmeira, pedras, poça...), cada um parado
   * onde foi posto. Ao contrário da textura, aqui o objeto É o dado: um ponto,
   * o tamanho e o giro, e cada tela o desenha da biblioteca. Ausente = nenhum,
   * sem linha de migração (o último apagado tira o campo). Leitura segura em
   * `lerCarimbos`. Sai no recorte do jogador só o que está no que ele conhece
   * (`carimbosParaJogador`).
   */
  carimbos?: Carimbo[]
  /**
   * CARIMBOS IMPORTADOS desta cena: a imagem que o mestre escolheu, já
   * reduzida (`lib/carimboImportado.ts`). Mora no mapa para viajar com ele à
   * mesa. Ausente = nenhum. No recorte do jogador vão só os que algum carimbo
   * que ele recebe usa, sem o nome do mestre.
   */
  carimbosImportados?: CarimboImportado[]
  /**
   * TEXTO DE CHEGADA DA CENA: o que quem chega lê uma vez, num cartão
   * (`lib/arrivalText.ts`). Ausente = sem texto, sem linha de migração (mesmo
   * padrão de `worldMap`). NUNCA sai no recorte do jogador: viaja só no
   * `scene.changed` de quem chega.
   */
  textoChegada?: string
  /**
   * DIA/TARDE/NOITE: cena ao ar livre, que segue o período da sessão (à
   * noite a visão dos jogadores cai — `raioNoPeriodo` em `lib/periodo.ts`).
   * Só `true` vale; ausente = cena interior, que ignora a troca, sem linha de
   * migração. NUNCA sai dentro do mapa do jogador: ele recebe só o período da
   * cena dele e a tinta, à parte (`snapshot.luz`).
   */
  externa?: true
  /**
   * DIA/TARDE/NOITE: a cena fica sempre neste período, qualquer que seja o da
   * sessão (vence `externa`). Ausente = segue a regra de `periodoDaCena`, sem
   * linha de migração; valor torto do arquivo sai (`lerPeriodo`).
   */
  periodoFixo?: Periodo
  /**
   * DIA/TARDE/NOITE: a tinta de ambiente desta cena à tarde e à noite (em
   * certas cenas a noite apaga quase tudo, noutras quase nada). Cada campo
   * ausente usa o padrão (`AMBIENTE_PADRAO`); o dia nunca tem tinta. Quem lê é
   * `ambienteDoPeriodo` (`lib/periodo.ts`). Ausente = o padrão, sem linha de
   * migração; parte torta do arquivo sai (`lerAmbientePorPeriodo`).
   */
  ambientePorPeriodo?: { tarde?: AmbienteDoPeriodo; noite?: AmbienteDoPeriodo }
  /**
   * TEMA DO AMBIENTE do mapa (`lib/temasDoAmbiente.ts`, pedido de 17/11/2026):
   * a cor da luz do lugar (Escuro, Tocha, Frio, Noite), que SUBSTITUI a tinta
   * da tarde e da noite. Só cor: a visão dos jogadores não muda. Ausente =
   * Normal (o período manda, como antes), sem linha de migração. NUNCA sai no
   * recorte do jogador: ele recebe a tinta pronta em `snapshot.luz`.
   */
  tema?: EscolhaDoTema
  /**
   * TEMA DO AMBIENTE por piso: vence o do mapa naquele piso (Normal = sem
   * tema nele, mesmo com tema no mapa). Uma entrada por piso; ausente = todo
   * piso no tema do mapa. Leitura segura em `temasDosPisosDoArquivo`. NUNCA
   * sai no recorte do jogador (entregaria a lista de pisos da cena).
   */
  temasDosPisos?: TemaDeUmPiso[]
  /**
   * DIA/TARDE/NOITE: o raio de visão nesta cena à tarde e à noite, em casas.
   * Ausente = a regra de hoje (noite = metade da visão). Parte torta do
   * arquivo sai (`lerVisaoPorPeriodo`).
   */
  visaoPorPeriodo?: { tarde?: number; noite?: number }
  /**
   * VISTA DOS MÓVEIS desta cena (Meio-Termo, retoque Q): `'tres-quartos'` vira
   * os móveis desenhados para a vista 3/4. Ausente = "de cima com volume", o
   * padrão, sem linha de migração. Só `'tres-quartos'` é gravado e lido
   * (`lib/mapFile.ts`, `definirVistaDosMoveis` em `lib/mapFactory.ts`). O
   * jogador a recebe só com algum móvel no recorte (`lib/fogFilter.ts`). O
   * desenho é da MT11.
   */
  vistaDosMoveis?: 'tres-quartos'
  /**
   * MANCHAS DO CHÃO desta cena (Meio-Termo, pedido de 27/10/2026): `true`
   * clareia e escurece as texturas do chão em manchas largas
   * (`texturas/meioTermo/chaoNoMundo.ts`). Ausente = desligadas, inclusive em
   * mapa de antes do campo, sem linha de migração; só `true` é gravado e lido
   * (`lib/mapFile.ts`, `definirManchasDoChao` em `lib/mapFactory.ts`).
   * Atravessa no recorte do jogador: a tela dele pinta o mesmo chão.
   */
  manchasDoChao?: true
  /**
   * ESTILO DO MAPA (integração do Desenhado, 29/10/2026): como esta cena é
   * desenhada, igual para o mestre e para os jogadores (`lib/estiloDoMapa.ts`).
   * Ausente = Atual (o Meio-Termo), inclusive em mapa de antes do campo, sem
   * linha de migração; só os dois valores abaixo são gravados e lidos
   * (`lib/mapFile.ts`, `definirEstiloVisual` em `lib/mapFactory.ts`). Mapa novo
   * nasce sem o campo. Atravessa no recorte do jogador: o recorte copia `...map`.
   */
  estiloVisual?: 'simples' | 'desenhado'
  /**
   * MAPA POR ANDARES: esta cena é um andar de um prédio. Cenas com o mesmo
   * `predio` são andares do mesmo prédio, e o jogador ganha uma aba por andar
   * onde já esteve (`lib/buildingFloors.ts`). Ausente = cena comum, sem linha
   * de migração. NUNCA sai dentro do mapa do jogador: o rótulo viaja à parte.
   */
  andar?: SceneFloor
  /**
   * NÍVEL DE ALERTA da cena, que o mestre sobe conforme o grupo faz barulho
   * (`lib/faccoes.ts`). `undefined` === 'calmo' — sem linha de migração, e
   * voltar a calmo tira o campo. NUNCA sai no recorte do jogador.
   */
  alerta?: NivelAlerta
  /**
   * ESTEIRAS (movimento imposto). `undefined` === nenhuma — mesmo padrão de
   * `hazards`: mapa de antes abre igual, a última removida tira o campo.
   * Leitura segura em `lib/conveyors.ts` → `readConveyors`. NUNCA sai no
   * recorte do jogador.
   */
  conveyors?: Conveyor[]
}

/** O que um risco do pincel de penhasco faz: `riscar` põe penhasco na costa debaixo dele, `apagar` tira. */
export type ModoDoPenhasco = 'riscar' | 'apagar'

/** Quanto a parede de um risco de penhasco desce para o mar (`AJUSTE_DO_PENHASCO.fator` em `lib/relevo.ts`). */
export type AlturaDoPenhasco = 'baixo' | 'medio' | 'alto'

/**
 * Um risco do pincel de penhasco (`lib/penhasco.ts`). `piso` (`NoPiso`): o
 * piso em que foi riscado; ausente = térreo, mapa de antes abre igual.
 */
export interface TracoDePenhasco extends NoPiso {
  id: string
  modo: ModoDoPenhasco
  /** Raio do pincel, em px de mundo. */
  raio: number
  /** O caminho do pincel, em px de mundo. Um ponto só é um toque (um disco). */
  pontos: RegionPoint[]
  /**
   * A altura da parede deste risco. Ausente = Médio, a parede de antes da
   * altura existir: o mapa antigo abre igual, sem linha de migração, e o risco
   * Médio nem escreve o campo. Só o risco que põe penhasco tem altura (a
   * borracha tira de todas).
   */
  altura?: AlturaDoPenhasco
}

/** Espessura da parede de um barranco: 10, 16 ou 24 px num quadrado de 32 (`lib/barranco.ts`). */
export type AlturaDoBarranco = 'baixo' | 'medio' | 'alto'

/**
 * O material da face de um barranco (17/11/2026; os tons de cada um em
 * `texturas/meioTermo/barrancoPorChao.ts`). No risco e no quadrado alto,
 * ausente = Automático: o material sai do chão pintado no lado alto
 * (`lib/materialDoBarranco.ts`).
 */
export type MaterialDoBarranco = 'terra' | 'pedra' | 'areia' | 'neve' | 'grama'

/**
 * Um risco de barranco: a beira de cima, cortada livre (não segue a grade).
 * `lado` é para onde a parede cai (o lado BAIXO): 1 ou -1 em relação ao
 * sentido do risco. Altura ausente = Médio. Material ausente = Automático: o
 * mapa de antes abre igual.
 */
export interface RiscoDeBarranco extends NoPiso {
  id: string
  pontos: RegionPoint[]
  lado: 1 | -1
  altura?: AlturaDoBarranco
  material?: MaterialDoBarranco
}

/**
 * Um quadrado alto da área (platô). `alturas[k - 1]` é a espessura da parede
 * do degrau `k`; o nível do quadrado é `alturas.length` (1 a 3). Material
 * ausente = Automático.
 */
export interface QuadradoAlto extends NoPiso {
  x: number
  y: number
  alturas: AlturaDoBarranco[]
  material?: MaterialDoBarranco
}

/** Uma rampa: o vão de terra no barranco mais perto deste ponto (px de mundo). */
export interface RampaDeBarranco extends NoPiso {
  id: string
  x: number
  y: number
}

/** O brilho no fundo de um abismo (`lib/abismo.ts`): brasa vermelha ou verde. Ausente = sem brilho. */
export type BrilhoDoAbismo = 'brasa' | 'verde'

/**
 * Um abismo (`MapData.abismos`): a boca do buraco, um contorno fechado em px
 * de mundo. `piso` (`NoPiso`): ausente = térreo. `ilhas` (17/11/2026, o abismo
 * por pincel): chão de pé dentro do buraco, cada uma um contorno fechado
 * dentro da boca; o abismo contornado à mão não tem.
 */
export interface Abismo extends NoPiso {
  id: string
  pontos: RegionPoint[]
  brilho?: BrilhoDoAbismo
  ilhas?: RegionPoint[][]
}

/** Um quadrado cavado do abismo por pincel. `brilho`: o do buraco dele (ausente = sem brilho). `piso` (`NoPiso`): ausente = térreo. */
export interface QuadradoDoAbismo extends NoPiso {
  x: number
  y: number
  brilho?: BrilhoDoAbismo
}

/** O abismo pintado do mapa (`MapData.abismoPintado`, `lib/abismoPintado.ts`). */
export interface AbismoPintado {
  /** Lado do quadrado, em px de mundo (a grade de quando o primeiro traço nasceu). */
  quadrado: number
  /** Onde fica o canto do quadrado (0, 0), em px de mundo. */
  origem: RegionPoint
  quadrados: QuadradoDoAbismo[]
}

/** O barranco do mapa (`MapData.barranco`). */
export interface BarrancoDoMapa {
  /** Lado do quadrado da área alta, em px de mundo (a grade de quando a área nasceu). */
  quadrado: number
  /** Onde fica o canto do quadrado (0, 0), em px de mundo. */
  origem: RegionPoint
  riscos: RiscoDeBarranco[]
  quadrados: QuadradoAlto[]
  rampas: RampaDeBarranco[]
}

/**
 * Um passo da ferramenta Texturas (`lib/texturas.ts`), na ordem do mapa:
 * - `pincel`: pinta a `textura` debaixo do caminho;
 * - `borracha`: tira a textura (qualquer uma) debaixo do caminho;
 * - `balde`: enche a parte À VISTA de uma região ou de um desenho pintado (a
 *   forma menos o que está desenhado por cima dela), lida na hora de pintar;
 * - `sala`: a sala `regiao` nasceu aqui, depois dos passos de antes — tira a
 *   textura deles de dentro dela (o chão da sala fica por cima); o que vem
 *   depois cobre a sala de novo (`salasPorCimaDasTexturas`, pedido de 12/10/2026);
 * - `esvaziar`: o Alt + clique do Balde — tira a textura (qualquer uma) da
 *   forma inteira do `alvo`, com força cheia (pedido de 12/11/2026).
 * `forca` (0 a 1) é o quanto o passo cobre o que veio antes: 1 cobre tudo.
 * `piso` (`NoPiso`): o piso em que o passo foi feito; ausente = térreo, mapa
 * de antes abre igual. Cada piso pinta só os passos dele (`mapaDoPiso`).
 * Passo de tipo desconhecido (de uma versão mais nova do app) sai na leitura
 * (`lib/texturas.ts`, `lerTexturas`), e o resto da lista fica.
 */
export type PinceladaDeTextura = NoPiso & (
  | { id: string; tipo: 'pincel'; textura: string; forca: number; raio: number; pontos: RegionPoint[] }
  | { id: string; tipo: 'borracha'; forca: number; raio: number; pontos: RegionPoint[] }
  | { id: string; tipo: 'balde'; textura: string; forca: number; alvo: AlvoDoBalde }
  | { id: string; tipo: 'sala'; regiao: string }
  | { id: string; tipo: 'esvaziar'; alvo: AlvoDoBalde }
)

/**
 * A neblina do mapa inteiro (`lib/neblina.ts`): a chave, a intensidade (0 a
 * 100, a opacidade) e a densidade (0 a 100, quanto da área a bruma cobre:
 * tufos esparsos embaixo, quase sem buraco em cima). Densidade ausente = 50, o
 * visual de antes dela existir.
 */
export interface NeblinaDoMapa {
  ligada: boolean
  intensidade: number
  densidade?: number
}

/** Quanto de um efeito de partícula a cena mostra (`lib/particulasDaCena.ts`). */
export type QuantidadeDeParticulas = 'pouca' | 'media' | 'muita'

/**
 * As partículas da cena (`lib/particulasDaCena.ts`): cada efeito na sua
 * quantidade; efeito ausente = desligado.
 */
export interface ParticulasDaCena {
  fumaca?: QuantidadeDeParticulas
  brasas?: QuantidadeDeParticulas
}

/**
 * Um passo do pincel de Neblina (`lib/neblina.ts`): o `pincel` deixa a
 * neblina na `forca` (0 a 1) e na `densidade` (0 a 1; ausente = 0,5, o visual
 * de antes dela) debaixo do caminho, por cima do que havia ali; a `borracha`
 * tira `forca` dela (e não tem densidade). `piso` (`NoPiso`): o piso em que o
 * passo foi feito; ausente = térreo.
 */
export type PinceladaDeNeblina = NoPiso & { id: string; tipo: 'pincel' | 'borracha'; forca: number; raio: number; pontos: RegionPoint[]; densidade?: number }

/**
 * Os efeitos de partícula da ferramenta Ambiente (`lib/ambiente.ts`). A
 * neblina é o sexto efeito do painel, mas mora nos campos dela.
 */
export type EfeitoDoAmbiente = 'chuva' | 'brasas' | 'neve' | 'folhas' | 'fumaca'

/** A chave do mapa inteiro de um efeito: ligada e a intensidade (0 a 100). */
export interface EfeitoNoMapa {
  ligada: boolean
  intensidade: number
}

/** O que cai no efeito "Folhas e cinzas". Ausente = folhas. */
export type TipoDeFolhas = 'folhas' | 'cinzas' | 'duas'

/** As 8 direções do vento, para onde ele sopra (N = para cima na tela). */
export type DirecaoDoVento = 'NO' | 'N' | 'NE' | 'O' | 'L' | 'SO' | 'S' | 'SE'

/** O vento da cena: um só para todos os efeitos. `forca` de 0 (calmo) a 100 (ventania). */
export interface VentoDaCena {
  direcao: DirecaoDoVento
  forca: number
}

/** Relâmpago na chuva forte. Ausente = raro (decisão do mestre de 12/11/2026). */
export type FrequenciaDoRelampago = 'nao' | 'raro' | 'frequente'

/**
 * O ambiente da cena (`lib/ambiente.ts`). Efeito ausente = desligado; as
 * opções ausentes valem o padrão aprovado (relâmpago raro, som da chuva
 * ligado, chão que molha e junta neve).
 */
export interface AmbienteDoMapa {
  vento?: VentoDaCena
  chuva?: EfeitoNoMapa
  brasas?: EfeitoNoMapa
  neve?: EfeitoNoMapa
  folhas?: EfeitoNoMapa & { tipo?: TipoDeFolhas }
  fumaca?: EfeitoNoMapa
  relampago?: FrequenciaDoRelampago
  /** `false` = sem o som da chuva. */
  somDaChuva?: boolean
  /** `false` = o chão não molha nem junta neve. */
  chaoMolha?: boolean
}

/** Um passo do pincel do Ambiente: o passo da neblina com o efeito dele. */
export type PinceladaDeAmbiente = PinceladaDeNeblina & { efeito: EfeitoDoAmbiente }

/**
 * A forma que o balde enche: uma região (pelo id) ou um desenho pintado (pelo
 * id), relidos a cada pintura; ou uma ÁREA FECHADA POR PAREDES (pedido de
 * 12/11/2026: "dar para colocar textura em lugar só com apertar sendo o limite
 * as paredes"), guardada pelos `pontos` do contorno no momento do clique —
 * mexer nas paredes depois não muda a textura. Alvo de tipo desconhecido (de
 * uma versão mais nova) tira o passo na leitura.
 */
export type AlvoDoBalde = AlvoDoBaldePorId | { tipo: 'area'; pontos: RegionPoint[] }

/** O alvo de balde que aponta para uma forma do mapa pelo id. */
export interface AlvoDoBaldePorId {
  tipo: 'regiao' | 'desenho'
  id: string
}

/** Uma textura que o mestre trouxe de uma imagem dele (`lib/texturaImportada.ts`). */
export interface TexturaImportada {
  /** `importada:<uuid>`: o dois-pontos não cabe num id do pacote nem da biblioteca. */
  id: string
  nome: string
  /** O ladrilho já reduzido, embutido (`data:image/webp;base64,...`). */
  imagem: string
}

/**
 * Um objeto da ferramenta Carimbos (`lib/carimbos.ts`), parado onde foi posto.
 * `x`/`y`: a BASE do objeto (onde ele toca o chão), em px de mundo.
 * `tamanho`: o lado natural dele no mundo, em px, já com a escolha do mestre
 * e a variação do spray — guardado pronto, para o objeto não mudar de tamanho
 * se o mapa crescer. `giro`: graus de 0 a 359; a tela escolhe o desenho que
 * gira com a luz parada (de cima à esquerda), não a imagem inteira.
 * `piso` (`NoPiso`): ausente = térreo, mapa de antes abre igual.
 */
export interface Carimbo extends NoPiso, NaCamada {
  id: string
  /** Id da biblioteca/pacote (`a-z0-9-`) ou de um importado (`importado:...`). */
  tipo: string
  x: number
  y: number
  tamanho: number
  giro: number
  /**
   * CARIMBO EDITÁVEL (Fase 2, 15/11/2026): o cadeado do item, como o de
   * `Lockable`. Só existe ligado (`true`); ausente = destravado, e o mapa de
   * antes salva igual.
   */
  locked?: true
  /**
   * "Barra a passagem" (Fase 2): a ficha do jogador não atravessa a pegada do
   * carimbo (`lib/carimbosQueBarram.ts`). Só existe ligado; ausente = não
   * barra, então o mapa de antes joga igual.
   */
  barra?: true
  /** "Tapa a visão" (Fase 2): a pegada do carimbo segura o olhar como parede. Só existe ligado. */
  tapaVisao?: true
  /**
   * GIRO LIVRE do importado (alças de 16/11/2026): a imagem gira de verdade
   * pelo `giro`. Só existe ligado, e só no importado: a bolinha de girar e os
   * botões de giro da ficha o ligam. Ausente = o jeito de antes, a imagem só
   * inclina uns graus com o giro sorteado (`radianosDoImportado`), então o
   * mapa de antes abre com a mesma cara.
   */
  giroLivre?: true
}

/** Um carimbo que o mestre trouxe de uma imagem dele (`lib/carimboImportado.ts`). */
export interface CarimboImportado {
  /** `importado:<id>`: o dois-pontos não cabe num id do pacote nem da biblioteca. */
  id: string
  nome: string
  /** A imagem já reduzida, com o fundo transparente preservado (`data:image/webp;base64,...`). */
  imagem: string
}

export type TipoDePerigo = 'fogo' | 'agua'

/**
 * Um perigo que se alastra sala a sala. `salas`: ids das Salas (`Region`)
 * tomadas agora. `cinzas`: só no fogo, as Salas que já queimaram — não queimam
 * de novo. O id é do mestre e nunca sai para o jogador.
 */
export interface Perigo {
  id: string
  tipo: TipoDePerigo
  salas: string[]
  /** `undefined` === nenhuma sala em cinza (água, ou fogo que ainda não avançou): sem linha de migração — quem confere o campo é `perigosFromFile`. */
  cinzas?: string[]
}

/** MAPA POR ANDARES: de que prédio a cena é andar, e o rótulo curto que o jogador lê na aba. */
export interface SceneFloor {
  /** Nome do prédio, do mestre: junta as cenas. Nunca vai ao jogador. */
  predio: string
  /** Rótulo da aba (1F, 2F, B1): até 4 letras e dígitos maiúsculos (`cleanFloorLabel`). */
  rotulo: string
}

/** Calmo → atento → caçada: o quanto a cena já sabe que o grupo está lá. */
export type NivelAlerta = 'calmo' | 'atento' | 'cacada'
