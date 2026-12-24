/** A região (sala), a zona de esconder e as áreas com efeito: perigo, gatilho e esteira (saíram do `types/map.ts`, Fase 3). */

import type { NaCamada, PlayerSecret } from './camadas'
import type { Epoca, PadraoDaZona } from './epoca'
import type { EfeitoNaZona, RegraDeEstado } from './estadoDoMundo'
import type { NoPiso } from './pisos'
import type { RegionPoint, RoomMeta } from './salas'
import type { Prop, SomDoObjeto } from './objetos'

/**
 * O SOM DA SALA (ideia 7): o mesmo som de um objeto (fonte, volume, alcance, de vez em quando, trecho, desligado), mais
 * o que é da porta. Cada efeito é uma chave com valor: `abafa` (quanto cada porta fechada abafa) e `vaza` (sala secreta
 * deixa sair o som, abafado como por parede).
 */
export interface SomDaSala extends SomDoObjeto {
  /** Quanto cada porta fechada no caminho tira, de 0,1 a 1 (1 = a porta cala). Ausente = o padrão (0,6). */
  abafa?: number
  /** O que a jogadora lê embaixo da tela ("Marteladas"). Ausente = "Um som". Nunca o nome da sala nem de quem fez. */
  texto?: string
  /** Sala secreta: o som sai pela parede, baixo e abafado, com o texto `vaza.texto`. Ausente = calado de todo. */
  vaza?: { volume: number; texto?: string }
}

/**
 * A5 — área desenhada pelo mestre que o jogador não vê: tudo que tem ponto
 * amostrado dentro dela fica fora do recorte e o jogador pinta preto por cima.
 * Não bloqueia a visão (a zona esconde conteúdo, não é parede).
 */
export interface ConcealZone extends NoPiso {
  id: string
  points: RegionPoint[]
  name: string
  /** `true` = revelada: deixa de esconder, mas continua no mapa do mestre. */
  revealed: boolean
  /**
   * PINCEL DE REVELAR — pedaços da zona que o mestre pintou para os jogadores
   * verem, sem revelar a zona inteira. Cada entrada é a célula `"col,row"` de
   * `REVEAL_BRUSH_CELL` px de mundo (`lib/concealBrush.ts`) cujo centro está
   * dentro da zona. Ausente = nada pintado (a zona de sempre) —
   * sem linha de migração: quem lê é `unveiledCellsOf`, que trata ausência e
   * lixo vindo do disco como "nada revelado". Nunca sai para o jogador: o recorte
   * (`lib/fogFilter.ts`) manda só o preto que sobra e o pedaço à vista.
   */
  unveiledCells?: string[]
  /**
   * ESTADO DO MUNDO — `revealed` obedece a um estado da aventura ("a galeria
   * alagada só esconde na maré alta"). A zona inteira não sai para o jogador;
   * ele recebe só o preto que sobra. Ausente = zona de sempre.
   */
  porEstado?: RegraDeEstado<EfeitoNaZona>
}

/**
 * ZONA DE PERIGO — o que toma a sala numa catástrofe. Lista curta e fechada:
 * é o que o mestre marca no meio da cena, não campo livre. Rótulos, cores e a
 * regra de cada um moram em `lib/hazards.ts`.
 */
export type HazardKind = 'fogo' | 'fumaca' | 'vapor' | 'agua'

/**
 * Zona de perigo pintada pelo mestre: um conjunto de SALAS (`Region` com
 * `room`) tomadas pelo mesmo perigo. Avança um passo pelas portas ABERTAS
 * (`lib/hazards.ts` → `advanceHazard`): cada sala do outro lado de uma porta
 * aberta entra na zona.
 *
 * O jogador NUNCA recebe este objeto: o recorte (`lib/fogFilter.ts`) manda só
 * o tipo e o polígono de cada sala tomada que ele enxerga agora
 * (`PlayerMapView.hazards`), e nunca o id da zona nem o das salas.
 */
export interface Hazard {
  id: string
  kind: HazardKind
  /** Ids das salas tomadas, sem repetição, na ordem em que entraram. */
  roomIds: string[]
  /** A cor da zona (`#rrggbb`), que vai junto quando ela avança. Ausente = a cor do perigo. */
  cor?: string
}

/**
 * GATILHO DE ÁREA — o que a área marcada faz quando a ficha de um jogador
 * entra nela. Lista curta e fechada; rótulos e cores em `lib/areaTriggers.ts`.
 */
export type AreaTriggerKind = 'armadilha' | 'alarme'

/**
 * Área (Região ou Sala) marcada pelo mestre como gatilho. Quando a ficha de um
 * jogador ENTRA no polígono da região, o mestre recebe o aviso com o nome do
 * jogador e o da área.
 *
 * O jogador NUNCA recebe este objeto: o recorte (`lib/fogFilter.ts`) manda só
 * o tipo e o polígono do gatilho que o mestre REVELOU e cuja área o jogador já
 * conhece (`PlayerMapView.gatilhos`) — nunca o id do gatilho nem o da região.
 */
export interface AreaTrigger {
  id: string
  kind: AreaTriggerKind
  /** A região (Sala ou Área) cujo polígono é o gatilho. Uma região tem no máximo um. */
  regionId: string
  /** `true` = o mestre mostrou aos jogadores. Nasce `false`. */
  revealed: boolean
}

/** Para onde a esteira empurra. Norte é para cima na tela (y menor). */
export type ConveyorDirection = 'norte' | 'sul' | 'leste' | 'oeste'

/**
 * MOVIMENTO IMPOSTO — esteira (ou corrente) numa SALA (`Region` com `room`):
 * a cada "Avançar esteiras" do mestre, a ficha que está na sala anda
 * `stepCells` casas na `direction`, parando na parede (`lib/conveyors.ts` →
 * `advanceConveyors`). Uma sala tem no máximo uma esteira.
 *
 * O jogador NUNCA recebe este objeto (`lib/fogFilter.ts` tira o campo do
 * recorte): ele vê só a própria ficha onde a esteira a largou.
 */
export interface Conveyor {
  id: string
  roomId: string
  direction: ConveyorDirection
  /** Casas por Avançar, inteiro de 1 a `MAX_CONVEYOR_STEP`. */
  stepCells: number
}

export interface Region extends PlayerSecret, NoPiso, NaCamada {
  id: string
  points: RegionPoint[]
  tag: string
  fillColor: string
  fillPattern: 'solid' | 'hatch'
  data: Record<string, unknown>
  /** Presença marca "isto é uma Sala". Ausente = região comum.
   *  SEM retroatividade: sala desenhada antes desta mudança carrega como
   *  região comum e não ganha nome/resize — comportamento aceito. */
  room?: RoomMeta
  /** Sub-sala: id da Sala de fora (quarto dentro da casa). Mover, apagar e
   *  duplicar a de fora leva as de dentro junto; sala de fora secreta/oculta
   *  esconde as de dentro do jogador (`lib/roomNesting.ts`, `lib/fogFilter.ts`).
   *  `undefined` ou id que não existe mais no mapa = sala de topo, sem migração. */
  parentId?: string
  /** Pedido N2 do usuário ("tirar o fundo" de Região/Sala). Diferente de
   *  `Drawing`, que já tem `filled` por kind, `Region` sempre preenchia sem
   *  guarda nenhuma (`drawRegions.ts` chamava `g.fill(...)` incondicional) —
   *  por isso este campo é novo, ao contrário do de `Drawing`. `undefined`
   *  === true (preenche, aparência idêntica à de hoje) — sem linha de
   *  migração, mesmo padrão de wallKind/locked/hidden. */
  filled?: boolean
  /**
   * "É água" (pedido de 28/10/2026): lago, rio ou mar feito de região. Fora do
   * continente, a região marcada fica fora da terra do relevo (`regioesDaTerra`,
   * `lib/relevo.ts`): sem luz, friso nem sombra de morro, e sem penhasco na
   * beira. Só `true` vale; ausente = terra, como todo mapa salvo antes do campo.
   * No continente não muda nada.
   */
  agua?: boolean
  /**
   * SOM PELA PORTA (ideia 7, `regras/somPelaPorta.ts`): o som da sala. Enche a sala e sai pelas portas: cada porta
   * fechada no caminho abafa, parede corta. Só do mestre: o recorte do jogador nunca leva o campo; ele recebe só o que a
   * ficha dele ouviria (`net/somPelaPortaNoHost.ts`). Ausente = sala calada.
   */
  som?: SomDaSala
  /**
   * Espessura do contorno em px de mundo — Fase 6, pedido literal do usuário:
   * "as propriedades das paredes/sala ... se eu quero poligono finos ou
   * medios ou gordos ... vou usar os poligonos para criar ruas ou
   * construcoes mais artesanais" (ver `pixi/drawRegions.ts`, agente G2).
   * `undefined` === 2 (o que o render já hardcodava antes deste campo
   * existir) — sem linha de migração, mesmo padrão de wallKind/locked/hidden.
   */
  strokeWidth?: number
  /**
   * Junção do vértice do contorno — 'round' arredonda o canto, 'miter'
   * mantém anguloso. `undefined` === 'miter' (default do próprio Pixi
   * quando `join` não é passado no `stroke()`) — sem linha de migração.
   * Não existe `strokeCap`: o contorno de uma Região é sempre um path
   * FECHADO (`g.closePath()`), então `cap` nunca teria efeito visual —
   * confirmado lendo o código-fonte do Pixi instalado (ver
   * `pixi/drawRegions.ts`, agente G2). "Arredondado/reto" num contorno
   * fechado é sempre join, nunca cap.
   */
  strokeJoin?: 'round' | 'miter'
  /** Região não pode ser movida/editada. `undefined` === false (comportamento
   *  idêntico ao de hoje) — sem linha de migração. */
  locked?: boolean
  /** Não renderiza NO EDITOR — organização de cena para o próprio mestre.
   *  NÃO significa "invisível para o jogador": este app não tem segunda
   *  tela/modo jogador, então essa promessa não existe. `undefined` === false
   *  (visível, comportamento idêntico ao de hoje) — sem linha de migração. */
  hidden?: boolean
  /** SALA EM DUAS CORES: o lado de lá da reta com a segunda cor (`lib/regionSplit.ts`). `undefined` = uma cor só. */
  split?: RegionSplit
  /**
   * A PLANTA DA CASA (`PlantaDaCasa`): o que a casa é, para a População e a rotina saberem onde fica o quarto e a
   * cozinha. Só a planta grava. Só do mestre: o recorte da jogadora tira o campo (`lib/nevoa/pecasParaJogador.ts`,
   * `regionForPlayer`). A casa copiada leva a planta, com as peças dela (`stores/mapa/copias.ts`; na cena inteira, `lib/entityClone.ts`).
   * Ausente = sala sem planta, inclusive em mapa de antes; torta sai na leitura (`lib/doMapFile/marcasDaPlanta.ts`).
   */
  planta?: PlantaDaCasa
  /**
   * TERRENO DIFÍCIL (22/12/2026, item 30): casas de custo por casa andada, 1,5 a 5, passo 0,5. Só vale com
   * `movement.terreno` na cena. Ausente = custo 1. Vai ao jogador nas áreas que ele já recebe. Grava o formato 8.
   */
  custoDeAndar?: number
  /**
   * O ESTADO DA SALA (22/12/2026, item 19): abandonada, saqueada ou queimada, com o que é preciso para voltar.
   * Ausente = arrumada. Só do mestre: `regionForPlayer` tira, senão as peças tiradas vazariam. Copiar e duplicar tiram
   * (`lib/entityClone.ts`); recortar e colar leva, porque é a mesma sala (`stores/mapa/copias.ts`). Lido em
   * `lib/doMapFile/estadoDoInterior.ts`. Grava o formato 8.
   */
  estadoDoInterior?: EstadoDoInterior
}

export type NomeDoEstado = 'abandonada' | 'saqueada' | 'queimada'

/** O estado aplicado a uma sala (22/12/2026, item 19) e a memória para voltar ao arrumado. */
export interface EstadoDoInterior {
  estado: NomeDoEstado
  /** O quanto do estado, em %, 10 a 100. */
  forca: number
  /** A semente da vez ("Outro jeito"), inteiro de 1 para cima. */
  vez: number
  /** `false` = sem sujeira no chão. Ausente = com. */
  sujeira?: false
  /** `false` = nenhuma peça some. Ausente = podem sumir. */
  sumir?: false
  /** As peças mudadas, como eram antes. Até 200. */
  mexidas: Prop[]
  /** As peças tiradas do mapa, inteiras. Até 200. */
  tiradas: Prop[]
  /** O que o estado pôs (objetos e carimbos), para tirar na volta. Até 300. */
  postas: { kind: 'prop' | 'carimbo'; id: string }[]
}

/**
 * Um cômodo da planta: a `ancora` é a casa de menor índice dele na grade da casa (0 a `MAX_CASAS_DE_LADO`²,
 * `regras/interior/gradeDaSala.ts`), o id estável enquanto as paredes não mudam; o `uso` diz o que ele é
 * (`quarto`, `cozinha`, `banheiro`, `salaDeEstar`, `corredor`, `hall`, `patio`...).
 */
export interface ComodoDaPlanta {
  ancora: number
  uso: string
}

/**
 * A planta da casa na Sala (Cidade viva, parte 5, `docs/planos/cidade-viva/PARTE-5-PLANTA.md` §5): o tipo de casa, a
 * estratégia, a vez da escolha e os cômodos (teto de 40). O gancho da V4.
 */
export interface PlantaDaCasa {
  tipo: string
  estrategia: string
  vez: number
  comodos: ComodoDaPlanta[]
  /**
   * O que a ficha reaberta precisa para achar esta planta e trocar só os móveis (24/12/2026): a época e a riqueza da
   * escolha, a semente da planta e a vez dos móveis. Ausentes = planta posta antes disso.
   */
  epoca?: Epoca
  padrao?: PadraoDaZona
  semente?: number
  vezDosMoveis?: number
}

/** Direção da reta que divide a sala: em pé (|), deitada (—) ou diagonal (/). */
export type RegionSplitDirection = 'vertical' | 'horizontal' | 'diagonal'

export interface RegionSplit {
  /** A segunda cor, `#rrggbb`. */
  color: string
  direction: RegionSplitDirection
  /** Onde a reta corta, de 0 (começo da sala) a 1 (fim). */
  at: number
}
