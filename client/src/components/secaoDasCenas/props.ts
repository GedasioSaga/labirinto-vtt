import type { CorteJogador } from '../../lib/corteDaTorre'
import type { ActiveAlarmView } from '../SceneAlarmControls'
import type { ScenePeople } from '../../lib/party'
import type { EsperaPorCena } from '../../lib/cenaQueEspera'
import type { SceneDeletionInfo, SceneListItem } from '../../stores/adventureStore'
import type { MapData } from '../../types/map'
import type { Conserto } from '../../lib/revisorAventura'
import type { PlanPlayer } from './PainelDaPlanta'
import type { AbaloEnvio } from './textos'

export interface ScenesSectionProps {
  scenes: SceneListItem[]
  /** Um clique troca a cena aberta. */
  onSelect: (sceneId: string) => void
  onCreate: (name: string) => void
  /** "+ Mapa do mundo": cria e abre num clique. Ausente = sem o botão. */
  onCriarMundo?: () => void
  /** Renomear devolve os dois nomes: o do mestre e o NOME PARA OS JOGADORES (vazio = sem). */
  onRename: (sceneId: string, name: string, publicName: string) => void
  /**
   * VISÃO GERAL DAS CENAS: o mapa de cada cena, pelo id da lista (`sceneMaps`).
   * Com duas cenas ou mais, a seção ganha o botão "Visão geral", que abre as
   * miniaturas. Ausente = sem o botão.
   */
  maps?: ReadonlyMap<string, MapData>
  /** O piso em edição na cena aberta: a miniatura dela na Visão geral mostra esse andar. Ausente = térreo. */
  pisoAberto?: number
  /**
   * Quem está em cada cena e quantos pedidos esperam lá (`peopleByScene`).
   * Ausente ou vazio = sala fechada ou mapa solto: a linha fica só com o nome.
   */
  people?: ReadonlyMap<string, ScenePeople>
  /**
   * RECADO POR CENA: manda `text` a quem está em `sceneId`. Devolve quantos
   * jogadores receberam, ou `null` se não deu (sala fechou no meio). Ausente =
   * sala fechada: a linha fica sem o botão "Recado". `playerIds` vem quando o
   * mestre escolheu quem recebe entre os presentes (só esses); ausente = todos.
   */
  onNote?: (sceneId: string, text: string, playerIds?: readonly string[]) => number | null
  // MENU "…" DA CENA. Ausentes os quatro (mapa solto) = a linha fica sem o
  // "…". Um só ausente = o item dele aparece esmaecido.
  /** "Duplicar": a cópia entra logo abaixo, na mesma pasta, sem as fichas dos jogadores. */
  onDuplicate?: (sceneId: string) => void
  /** "Subir" (`-1`) e "Descer" (`1`): a cena troca de lugar com a irmã de cima ou de baixo, na mesma pasta. */
  onShift?: (sceneId: string, delta: -1 | 1) => void
  /** "Definir como cena inicial": a aventura passa a abrir nesta cena pelo Carregar Mapa. */
  onSetStart?: (sceneId: string) => void
  /** Chamado só depois da confirmação, e nunca com jogador na cena. */
  onDelete?: (sceneId: string) => void
  /** O que a confirmação de "Apagar cena…" mostra: pinos que ficam soltos, cenas de dentro que sobem e quem ainda está lá. */
  deletionInfo?: (sceneId: string) => SceneDeletionInfo
  /**
   * ABALO POR DISTÂNCIA: um envio só, com a origem, o texto de cada faixa e as
   * cenas vizinhas da origem (`cenasVizinhas`, pela árvore desta lista).
   * Ausente = sala fechada: a linha fica sem o botão "Abalo".
   */
  onQuake?: AbaloEnvio
  /**
   * CENAS EM PASTAS: põe `sceneId` dentro de `parentId` (`null` = primeiro
   * nível). `false` = não deu. Ausente = mapa solto: sem arrastar e sem
   * "Mover para…".
   */
  onMove?: (sceneId: string, parentId: string | null) => boolean
  /** A aventura aberta: as pastas recolhidas são lembradas por aventura, neste computador. */
  adventureId?: string | null
  /**
   * ALARME PARA VÁRIAS CENAS: soa `text` em todas as `sceneIds` de uma vez.
   * Devolve quantos receberam agora, ou `null` se não deu. Ausente = sala
   * fechada: a seção fica sem o "Alarme…".
   */
  onAlarm?: (sceneIds: string[], text: string) => number | null
  /** Encerra o alarme soando. */
  onEndAlarm?: () => void
  /** O alarme soando; `null`/ausente = nenhum. */
  alarm?: ActiveAlarmView | null
  /** CONFIGURAR CENA: abre a janela da cena (visão dos jogadores). Ausente = a linha fica sem a engrenagem. */
  onConfigure?: (sceneId: string) => void
  /** PAUSA POR CENA: ids das cenas pausadas agora. Ausente = nenhuma. */
  paused?: ReadonlySet<string>
  /**
   * Pausa (`true`) ou solta a cena. Ausente = sala fechada: a linha fica sem o
   * botão "Pausar" (sem sala, não há grupo esperando).
   */
  onTogglePause?: (sceneId: string, paused: boolean) => void
  /**
   * Desde quando (ms, relógio do mestre) cada cena espera o mestre: gente lá
   * e o editor noutra cena (`lib/cenaQueEspera.ts`). A linha mostra 'há N
   * min' a partir de 1 min. Ausente ou vazio = nenhuma linha mostra espera.
   */
  waitingSince?: EsperaPorCena
  /**
   * "Planta conhecida por todos" da cena. Ausente = a linha fica sem o botão
   * de planta (a revelação para jogadores mora no mesmo painel).
   */
  onTogglePlanKnown?: (sceneId: string, known: boolean) => void
  /** Jogadores da sala, na ordem do painel Grupo: as caixas do "Revelar planta para…". */
  players?: readonly PlanPlayer[]
  /**
   * "Revelar planta para…": a planta de `sceneId` para estes jogadores, mesmo
   * fora dela. Devolve quantos ganharam, ou `null` se não deu. Ausente = sala
   * fechada: o painel fica só com a "Planta conhecida por todos".
   */
  onRevealPlanFor?: (sceneId: string, playerIds: string[]) => number | null
  /**
   * CORTE DA TORRE: leva o editor à cena `sceneId` com o ponto no centro (o
   * "Ir lá" do Grupo). Com ele e a "Visão geral" possível, a seção ganha o
   * botão "Corte da torre". Ausente = sem o botão.
   */
  onGoToPoint?: (sceneId: string, x: number, y: number) => void
  /** Jogadores da sala, para o corte pintar os pontos deles. Ausente = sala fechada: só fichas sem dono. */
  towerPlayers?: readonly CorteJogador[]
  /**
   * REVISOR DA AVENTURA: aplica um conserto na cena `sceneId` (`false` = nada
   * mudou). Com ele, `maps` e `onGoToPoint`, a seção ganha "Revisar aventura"
   * — também no mapa solto, que tem os mesmos pinos e fichas. Ausente = sem o botão.
   */
  onFix?: (sceneId: string, conserto: Conserto) => boolean
  /**
   * Nasce aberta? Vale só enquanto o mestre nunca abriu nem fechou a seção à
   * mão (a escolha dele fica lembrada). O App passa a mesma regra de "Chão do
   * mapa" e "Camadas" (`mapSectionsOpenByDefault` no PropertiesPanel): aberta
   * só com Selecionar e nada selecionado. Ausente = aberta.
   */
  defaultOpen?: boolean
  /** Aberta ou recolhida, na montagem e a cada troca (a coluna da direita reparte a altura por isso). */
  onOpenChange?: (open: boolean) => void
  /** HOJE NA SESSÃO: ids das cenas fixadas no topo, na ordem (`adventure.fixadas`). */
  pinned?: readonly string[]
  /**
   * Fixa ou tira a cena do topo. `cheia` = já há cinco e nada mudou. Ausente =
   * mapa solto: sem o "Fixar no topo" do menu e sem o bloco "Hoje na sessão".
   */
  onTogglePin?: (sceneId: string) => 'fixou' | 'tirou' | 'cheia' | 'nada'
}
