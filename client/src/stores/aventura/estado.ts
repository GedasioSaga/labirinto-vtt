/**
 * O TIPO da store da aventura (`useAdventureStore`, `stores/adventureStore.ts`):
 * `AdventureState` e as formas que ele guarda (a cena de fundo, a câmera
 * pedida, a linha da lista de Cenas, o "Desfazer" de apagar cena). Só tipos:
 * quem importa daqui não puxa a store.
 */
import type { MapData, Periodo, Pin, PinDestination, PinPassage } from '../../types/map'
import type { SeatHold } from '../../lib/gatherParty'
import type { ChaoDoPassageiro } from '../../lib/travessiaDaFicha'
import type { Bounds, Camera, PassoDaCamera, Point } from '../../pixi/world'
import type { OffFloor } from '../../lib/offFloor'
import type { CenaDaRotina, MovimentoDaRotina } from '../../lib/rotinaDoNpc'
import type { Adventure } from '../../lib/adventure'
import type { CorpoNaTela } from '../../regras/corpoNaTela'
import type { AlquimiaDoGrupo } from '../../regras/alquimia/grupo'
import type { NevoaDoGrupo } from '../../regras/nevoaDoGrupo'
import type { PercebemDoMundo } from '../../regras/mundoQueMuda'
import type { JeitoSalvo } from '../../types/mapa/diaDaFicha'
import type { ArranjoSalvo } from '../../regras/interior/meusArranjos'
import type { AcoesDaAtmosferaDoGrupo } from './fatiaDaAtmosfera'
import type { AcoesDoMundoNaAventura } from './fatiaDoMundo'
import type { AgendaDaCampanha } from '../../lib/agendaDaCampanha'
import type { Personagem } from '../../lib/personagem'
import type { PastaAberta, RpgDaPasta } from '../../lib/pastasDeMapas'
import type { Equipe } from '../../lib/batalha/equipes'
import type { PastaDeFichas } from '../../lib/pastasDeFichas'
import type { LugarDaFicha } from '../../lib/fichasNoAcervo'
import type { AmarraDeEstado, ResumoDaTroca } from '../../lib/estadoDoMundo'
import type { ChamadaAceita } from '../../lib/cabine'
import type { OpenedMapFile } from '../../lib/mapFileIO'
import type { StoredToken } from '../../lib/storedTokens'
import type { EstadoDaPopulacao } from './estadoDaPopulacao'
import type { EstadoDoMapaDeDentro } from './estadoDoMapaDeDentro'
import type { EstadoDoDentroDoTrem } from './estadoDoDentroDoTrem'
import type { DaLeitura } from './daLeitura'
import type { AcoesDaBarra } from './fatiaDaBarra'
import type { AcoesDosBaralhos } from './fatiaDosBaralhos'

/**
 * Cena de fundo: o mapa, o desfazer e a câmera dela, ou o motivo de não ter
 * aberto. `camera: null` = cena ainda não vista nesta sessão: ao entrar, ela
 * é enquadrada. A câmera só vive em memória, nunca vai ao disco.
 */
export type SceneSlot =
  | { status: 'ok'; map: MapData; past: MapData[]; future: MapData[]; camera: Camera | null }
  | { status: 'indisponivel'; reason: string }
  | SceneLoadingSlot

/**
 * Cena que ainda está vindo do disco (abrir aventura mostra a cena pedida
 * antes de ler as outras). Não abre nem recebe ligação nova; a mudança que
 * `updateBackgroundScene` pedir nela espera em `pending`, na ordem, e é
 * aplicada quando o mapa chega — a volta de um pino desligado nesse
 * meio-tempo não se perde.
 */
export interface SceneLoadingSlot {
  status: 'carregando'
  pending: ((map: MapData) => MapData)[]
}

/**
 * O que o canvas deve fazer com a câmera depois de uma troca de cena: voltar
 * a `camera`, ou enquadrar o conteúdo quando `null`. Um objeto novo por troca
 * — o canvas reage à identidade, como ao contador do reset de zoom.
 */
/** O que `carryToken` levou: o bastante para o aviso "Zumbi foi para Térreo" e o "Ir lá" dele. */
export interface CarriedToken {
  tokenName: string
  sceneId: string
  sceneName: string
  /** Onde a ficha assentou na cena de destino. */
  x: number
  y: number
  /** PISOS NA MESMA CENA: o piso onde ela chegou (o do pino). Ausente = o térreo. O "Ir lá" vai a ele. */
  piso?: number
}

export interface CameraRequest {
  camera: Camera | null
  /**
   * Chegada por um pino de viagem: o ponto do mundo que fica no centro da
   * tela, com o zoom de `camera` (ou o de agora, na cena nunca vista). Ausente
   * na troca comum pela lista de Cenas.
   */
  focus?: Point
  /**
   * Com `focus`: a caixa (px de mundo) do objeto que o "Ir até lá" da lista
   * Objetos do mapa procura. O canvas só AFASTA se ela não couber na área que
   * os painéis deixam livre (`revealScale`); cabendo, o zoom fica o de agora.
   */
  fit?: Bounds
  /** A vista anda de lado (px de tela), no zoom de agora: um painel cobriu parte do mapa, e o que estava no meio continua no meio do que sobrou. */
  passo?: PassoDaCamera
}

/** Uma linha da lista "Cenas". */
export interface SceneListItem {
  id: string
  name: string
  /** `null` quando a cena não abriu (arquivo sumido): não há mapa para contar. */
  tokenCount: number | null
  available: boolean
  /** A cena ainda está vindo do disco: indisponível só por enquanto. Ausente = não está carregando. */
  loading?: boolean
  active: boolean
  /** Mapa solto não tem nome de cena para trocar: o nome dele é o do arquivo. */
  renamable: boolean
  /** CENAS EM PASTAS: a cena de fora desta. Ausente = primeiro nível (e sempre, no mapa solto). */
  parentId?: string
  /** NOME PARA OS JOGADORES; ausente = a cena não tem (ou é o mapa solto). */
  publicName?: string
  /** `true` = "Planta conhecida por todos" ligada nesta cena. Ausente = desligada (e mapa solto). */
  planKnownByAll?: boolean
  /** `true` = a CENA INICIAL, onde a aventura abre pelo Carregar Mapa. Ausente = outra cena (e mapa solto). */
  start?: boolean
}

/** A população da campanha (Cidade viva V4, B2) mora em `estadoDaPopulacao.ts`, preenchida pela `fatiaDaPopulacao.ts`. */
export interface AdventureState extends EstadoDaPopulacao, EstadoDoMapaDeDentro, EstadoDoDentroDoTrem, AcoesDosBaralhos, AcoesDaBarra, AcoesDaAtmosferaDoGrupo, AcoesDoMundoNaAventura {
  adventure: Adventure | null
  /** Pasta da aventura. `null` enquanto ela ainda não foi gravada nenhuma vez. */
  dir: string | null
  /** Arquivo do mapa solto que virou a primeira cena; resolve `dir` no primeiro `flush`. */
  rootPath: string | null
  /** Id do mapa da primeira cena; resolve `dir` quando o mapa solto nunca foi salvo. */
  rootMapId: string | null
  activeSceneId: string | null
  /** De onde se veio na última troca: é para lá que o Voltar leva. */
  previousSceneId: string | null
  /** Cenas FORA de edição. A aberta está no `useMapStore`. */
  cache: Record<string, SceneSlot>
  /** Cenas cujo conteúdo em memória ainda não foi gravado. */
  dirty: Record<string, true>
  /** A lista de cenas (nome, cena nova) mudou desde a última gravação. */
  structureDirty: boolean
  /** Último pedido de câmera da troca de cena; `null` até a primeira troca. */
  cameraRequest: CameraRequest | null
  /**
   * PASTA DE MAPAS do mapa aberto (`lib/pastasDeMapas.ts`), com a cópia ÚNICA
   * do sistema e dos personagens dela; `null` = fora das pastas. Quem lê e
   * grava personagem passa por `personagensAtivos`/`sistemaAtivo` e pelas
   * ações abaixo, que escolhem entre a pasta e a aventura (`herdaDaPasta`).
   */
  pasta: PastaAberta | null
  /** A cópia da pasta mudou desde a última gravação (`gravarPasta`). */
  pastaSuja: boolean
  /** Como a LEITURA deixou cada parte: o que ainda é igual vai no próximo Salvar, mas não pede para salvar (`daLeitura.ts`). */
  daLeitura: DaLeitura

  /** Esquece qualquer aventura anterior, sem pôr mapa no editor. */
  reset: () => void
  /**
   * "Novo mapa": põe `map` no editor já como aventura de uma cena (ele mesmo),
   * sem arquivo ainda — o primeiro Salvar grava na pasta do id dele. Como
   * `open`, esquece a aventura anterior e marca o mapa como salvo. `dir`: essa
   * pasta (`mapDirFor`), ou `null` quando não deu para saber (o Salvar a acha).
   */
  abrirMapaNovo: (map: MapData, dir: string | null) => void
  /**
   * Assume o que `openMapFileFirst` leu e põe a cena pedida no editor NA HORA.
   * As cenas `pendente` entram como "carregando" e são lidas em segundo plano;
   * cada uma passa a abrir assim que chega (em lotes curtos), sem esperar a
   * mais lenta. A promessa resolve quando todas chegaram (ou não abriram) e nunca rejeita.
   * Abrir outro mapa antes disso descarta o que ainda chegar desta.
   * `pasta`: a pasta do arquivo aberto (`pastaAbertaDoArquivo`); `null` = fora das pastas.
   * Mapa solto (sem `adventure.json`): entra como aventura de uma cena, ele
   * mesmo no mesmo arquivo, sem pedir Salvar — nada muda no disco até o mestre salvar.
   */
  open: (opened: OpenedMapFile, pasta?: PastaAberta | null) => Promise<void>
  /**
   * CENA INICIAL: a cena em que a aventura abre pelo Carregar Mapa. Pede
   * Salvar como o renomear. `false` = mapa solto, cena que não existe, ou ela
   * já era a inicial.
   */
  definirCenaInicial: (sceneId: string) => boolean
  /**
   * HOJE NA SESSÃO: fixa a cena no topo da lista Cenas (no fim das fixadas)
   * ou tira. Pede Salvar como o renomear: as fixadas vão no `adventure.json`.
   * `cheia` = já há cinco e nada mudou; `nada` = mapa solto ou cena que não existe.
   */
  alternarFixada: (sceneId: string) => 'fixou' | 'tirou' | 'cheia' | 'nada'
  /**
   * "Configurar só neste mapa" (`true`) e "Usar o da pasta" (`false`): troca
   * o que o editor usa, sem mexer em nenhuma lista — os personagens do mapa
   * ficam na aventura e os da pasta na pasta. Quem grava o modo no índice é
   * `stores/rpgDaPasta.ts`. `false` = fora das pastas.
   */
  definirProprio: (proprio: boolean) => boolean
  /**
   * A mesma mudança que a configuração da pasta acabou de gravar no disco,
   * aplicada à cópia aberta (quando é dessa pasta): a mudança não salva da
   * mesa continua pendente, e a nova entra junto. `false` = outra pasta.
   */
  mudarRpgDaPasta: (pastaId: string, mudar: (rpg: RpgDaPasta) => RpgDaPasta) => boolean
  /** O nome e o modo da pasta mudaram (ou o mapa saiu dela, `null`) no Carregar Mapa. */
  acertarPasta: (lugar: { pastaId: string; nome: string; proprio: boolean } | null) => void
  /** Grava a cópia da pasta, se mudou. Lança com a razão; o que mudou durante a gravação continua pendente. */
  gravarPasta: () => Promise<void>
  /**
   * RECUPERAR (`stores/recoveryAutosave.ts`): o RPG da pasta volta como estava
   * na cópia de recuperação, pendente de gravação. `false` = outra pasta (ou
   * nenhuma), ou pasta publicada no Lobby — nela quem manda é a nuvem, e repor
   * a cópia podia desfazer a mudança mais nova de um jogador.
   */
  reporRpgDaPasta: (pastaId: string, rpg: RpgDaPasta) => boolean
  /**
   * RECUPERAR: a cena de fundo `sceneId` volta como estava na cópia de
   * recuperação, pendente de gravação. A que não abriu do disco é trocada pela
   * da cópia; a que não está na lista (cópia de antes de a lista ir junto)
   * entra no fim dela, com o nome do mapa. `false` = não há aventura aberta,
   * ou é a cena aberta (essa volta pelo editor).
   */
  receberCenaRecuperada: (sceneId: string, map: MapData) => boolean
  /** Cria a cena, já aberta. `loosePath` é o arquivo do mapa solto, quando a aventura nasce agora. */
  createScene: (name: string, loosePath: string | null) => string
  /**
   * O mapa no editor que ainda não é aventura vira uma SÓ com ele: a primeira
   * cena é o próprio mapa, no mesmo arquivo, sem cena nova (o `createScene` faz
   * o mesmo nascimento e ainda cria uma). Sem pergunta: todo mapa é aventura, e
   * isto só cobre o mapa que entrou no editor sem `open`/`abrirMapaNovo`.
   * `false` = já era aventura, nada muda.
   */
  virarAventura: (loosePath: string | null) => boolean
  /**
   * "+ Cena nova…" do "Leva a…": cria a cena `name` (na pasta da cena aberta),
   * o pino de chegada no centro dela, e liga a saída `exitId` do pino `pinId`
   * a ele — como `linkPinToNewArrival`, `null` = uma saída nova. NÃO troca a
   * cena aberta. `loosePath` como em `createScene`. `null` quando o pino não é
   * um pino de viagem que leva (sumiu, é de outro tipo, é chegada oculta).
   */
  createSceneForPin: (
    pinId: string,
    name: string,
    loosePath: string | null,
    exitId?: string | null,
  ) => { sceneId: string; arrivalId: string } | null
  renameScene: (sceneId: string, name: string) => void
  /** Nome para os jogadores da cena, limpo (`withPublicSceneName`); vazio apaga. */
  setScenePublicName: (sceneId: string, publicName: string) => void
  /**
   * "Duplicar" do menu da cena: a cópia entra LOGO ABAIXO da original, na
   * mesma pasta (herda o `parentId`, e só ela: as cenas de dentro não são
   * copiadas), com ids novos, sem as fichas cujo id está em `playerTokenIds` e
   * com os pinos de viagem soltos (`cloneSceneMap`). Não troca a cena aberta.
   * Devolve o id da cópia, ou `null` quando não há o que copiar (mapa solto,
   * cena que não abriu).
   */
  duplicateScene: (sceneId: string, playerTokenIds?: ReadonlySet<string>) => string | null
  /**
   * "Apagar cena…": tira a cena da aventura e desliga, em todas as outras (no
   * desfazer delas também), os pinos que levavam para lá. As cenas de dentro
   * dela sobem um nível e ficam no lugar dela (`removeSceneKeepingInside`).
   * Recusa (`false`) a última cena e a cena onde está alguma ficha de
   * `playerTokenIds`. Cena aberta: outra abre antes. O arquivo dela fica no
   * disco; só sai da lista.
   */
  deleteScene: (sceneId: string, playerTokenIds?: ReadonlySet<string>) => boolean
  /**
   * CENA APAGADA (caça de 12/11/2026, E3, decisão 13): o que o "Desfazer" do
   * aviso precisa para trazê-la de volta. Vale até o próximo Salvar (que zera)
   * e só na mesma aventura. `null` = nada a desfazer.
   */
  cenaApagada: CenaApagada | null
  /**
   * O "Desfazer" do aviso "X foi apagada.": a cena volta à lista no lugar de
   * antes, com o mapa dela, e os pinos de viagem das outras cenas voltam a
   * levar a ela. `false` (com aviso) quando já não dá: salvou, trocou de
   * aventura ou a lista de cenas mudou depois.
   */
  desfazerApagarCena: () => boolean
  /**
   * "Subir" (`-1`) e "Descer" (`1`) do menu da cena: ela troca de lugar com a
   * irmã de cima ou de baixo (mesma cena de fora), na ordem que a lista mostra.
   * A pasta anda com o que tem dentro. `false` na ponta. Não confundir com
   * `moveScene`, que muda a PASTA da cena.
   */
  shiftScene: (sceneId: string, delta: -1 | 1) => boolean
  /**
   * CENAS EM PASTAS: põe `sceneId` dentro de `parentId` (`null` = primeiro
   * nível), com o que estava dentro dela. Muda só a lista de cenas — pede
   * Salvar como o renomear, fora do desfazer da cena aberta. `false` quando não
   * dá (dentro dela mesma ou de uma cena que está dentro dela, cena que não
   * existe) ou quando ela já estava lá.
   */
  moveScene: (sceneId: string, parentId: string | null) => boolean
  /** Liga/desliga "Planta conhecida por todos" na cena. Grava com a aventura, como o nome. */
  setScenePlanKnown: (sceneId: string, known: boolean) => void
  /**
   * AGENDA DA CAMPANHA: troca a agenda da aventura inteira (hora da mesa e
   * eventos). Pede Salvar como o renomear, fora do desfazer da cena aberta.
   * `false` no mapa solto: sem aventura não há onde guardar a agenda.
   */
  setAgenda: (agenda: AgendaDaCampanha) => boolean
  /**
   * DIA/TARDE/NOITE (decisão D6): troca o período da sessão. Com aventura,
   * grava em `adventure.periodo` e pede Salvar como a agenda, fora do desfazer
   * da cena aberta; Dia tira o campo (ausente = dia). Mapa que ainda não era
   * aventura vira uma antes (`virarAventura`). O mesmo período de novo não muda nada.
   */
  setPeriodo: (periodo: Periodo) => void
  /**
   * O CORPO NA TELA (`regras/corpoNaTela.ts`): troca os 3 efeitos da tela de quem joga. Grava em
   * `adventure.corpoNaTela` e pede Salvar como o período, fora do desfazer da cena aberta. Mapa que ainda
   * não era aventura vira uma antes (`virarAventura`).
   */
  setCorpoNaTela: (corpo: CorpoNaTela) => void
  /**
   * NÉVOA DO GRUPO (`regras/nevoaDoGrupo.ts`, 22/12/2026): quem faltou recebe o que o grupo abriu. Grava em
   * `adventure.nevoaDoGrupo` e pede Salvar como o corpo na tela; `undefined` tira o campo. O mesmo valor não muda nada.
   */
  setNevoaDoGrupo: (nevoa: NevoaDoGrupo | undefined) => void
  /**
   * "MEUS JEITOS" (rotina de NPC, R2.4): guarda um jeito (o id novo entra no fim; o mesmo id troca o de antes) ou apaga.
   * Grava em `adventure.jeitos` e pede Salvar, como o corpo na tela; o mapa sem aventura vira uma. Fora do desfazer
   * da cena: apagar pede o segundo clique na tela (`components/vida/BotaoQuePergunta.tsx`).
   */
  guardarMeuJeito: (jeito: JeitoSalvo) => void
  apagarMeuJeito: (id: string) => void
  /**
   * "MEUS ARRANJOS" (interiores prontos, `regras/interior/meusArranjos.ts`): a receita de uma sala guardada com nome,
   * na `posicao` (ausente: no fim; o Desfazer do Apagar devolve ao lugar). `false` = recusou: já há um com a mesma
   * receita, nome vazio ou o teto. Grava em `adventure.arranjos` e pede Salvar, como os jeitos; o mapa sem aventura
   * vira uma. Fora do desfazer da cena: o Apagar tem o Desfazer dele na tela.
   */
  guardarMeuArranjo: (arranjo: ArranjoSalvo, posicao?: number) => boolean
  renomearMeuArranjo: (id: string, nome: string) => boolean
  apagarMeuArranjo: (id: string) => void
  /**
   * SISTEMA DE RPG da aventura (um só, para todas as cenas); `null` tira. Pede
   * Salvar como a agenda, fora do desfazer da cena aberta. `false` no mapa
   * solto: sem `adventure.json` não há onde guardar — a aventura nasce na
   * segunda cena, e é o mesmo limite da agenda e do estado do mundo.
   */
  setSistemaDeRpg: (sistemaId: string | null) => boolean
  /**
   * Grava o PERSONAGEM (a ficha inteira): troca o de mesmo id, ou entra no fim
   * da lista. Pede Salvar, fora do desfazer. `false` no mapa solto, ou quando
   * a pasta publicada no Lobby recusa a mudança (o aviso com o motivo já saiu).
   */
  salvarPersonagem: (personagem: Personagem) => boolean
  /**
   * AJUSTE RÁPIDO do mestre (−/+ do HP, a transformação que liga): `ajustar`
   * recebe o personagem de AGORA — o jogador pode ter mexido nele um instante
   * antes — e devolve o novo. Devolveu o mesmo = nada muda, nem pede Salvar.
   * `false` sem aventura, sem esse personagem ou com a gravação recusada (a
   * pasta publicada que o Lobby não aceitaria; o aviso já saiu).
   */
  ajustarPersonagem: (personagemId: string, ajustar: (atual: Personagem) => Personagem) => boolean
  /**
   * O AJUSTE de várias fichas numa gravação só (itens refeitos, E3: o "Dar a…" a várias fichas, e o
   * Desfazer dele): `ajustar` recebe cada ficha de `personagemIds` como está AGORA. Grava tudo ou nada.
   * `false` sem aventura, sem nenhuma dessas fichas ou com a gravação recusada (o aviso já saiu).
   */
  ajustarPersonagens: (personagemIds: readonly string[], ajustar: (atual: Personagem) => Personagem) => boolean
  /** "Importar personagens": entram no fim da lista, na ordem. `false` no mapa solto. */
  adicionarPersonagens: (personagens: readonly Personagem[]) => boolean
  /**
   * RETRATO COMO MÍDIA: troca cada imagem embutida de `trocas` pela referência
   * de mídia gravada (`stores/midiaDosPersonagens.ts`). Só as cópias IGUAIS
   * que ainda estão na ficha: o que mudou enquanto gravava fica. Personagem sem
   * troca continua o MESMO objeto (a sessão não reenvia a ficha à toa).
   */
  trocarImagensDosPersonagens: (trocas: ReadonlyMap<string, string>) => boolean
  /**
   * Tira o personagem da aventura. O token que apontava para ele fica com o
   * `characterId` órfão, que o painel lê como "sem personagem" — desligar em
   * toda cena (e no desfazer de cada uma) para um apagar raro não compensa.
   * `false` quando ele não existe ou no mapa solto.
   */
  apagarPersonagem: (personagemId: string) => boolean
  /**
   * BATALHA F1: grava a lista de EQUIPES inteira (criar, renomear, cor, apagar)
   * no mesmo dono dos personagens — a pasta ou a aventura (decisão Q5). Lista
   * vazia tira a chave. Pede Salvar (ou marca a pasta), fora do desfazer.
   * `false` quando não há onde guardar (mapa solto fora de pasta que herda).
   */
  salvarEquipes: (equipes: readonly Equipe[]) => boolean
  /**
   * PASTAS DO MESTRE no painel Personagens: grava a lista inteira (criar,
   * renomear, mover ficha, apagar pasta) no mesmo dono dos personagens, como
   * as equipes. Fora do desfazer do mapa. `false` sem onde guardar.
   */
  salvarPastasDeFichas: (pastas: readonly PastaDeFichas[]) => boolean
  /**
   * NPCs NO ACERVO: grava o mapa inteiro ficha → pasta do acervo no mesmo dono
   * dos personagens (mover, a migração, a ficha que nasce de uma peça). Fora
   * do desfazer do mapa. `false` sem onde guardar.
   */
  salvarFichasNoAcervo: (lugares: Readonly<Record<string, LugarDaFicha>>) => boolean
  /**
   * Põe o personagem na equipe `equipeId` (sai da que estava), ou em nenhuma
   * (`null`). Mesma equipe de antes = nada muda. `false` sem onde guardar ou
   * com equipe que não existe.
   */
  trocarEquipe: (personagemId: string, equipeId: string | null) => boolean
  /**
   * Troca a cena aberta. `false` quando não há o que trocar (mesma cena, cena
   * indisponível). `focus` centraliza a câmera nesse ponto da cena que entra.
   */
  switchScene: (sceneId: string, focus?: Point) => boolean
  /**
   * "Ir lá": o editor mostra `point` da cena `sceneId` no centro da tela. Se a
   * cena já está aberta (ou é o mapa solto, `null`), só a câmera anda — a
   * troca de cena recusaria "mesma cena" e o clique não faria nada. `fit` (só
   * na cena aberta) é a caixa do objeto procurado: afasta se ela não couber.
   */
  goToPoint: (sceneId: string | null, point: Point, fit?: Bounds) => boolean
  /**
   * LISTA "PINOS": abre a cena `sceneId` (`null` = mapa solto) com a câmera no
   * pino `pinId`, o editor no piso dele e ele selecionado no painel. `false`
   * quando o pino não existe mais ali ou a cena não abre — aí nada muda.
   */
  goToPin: (sceneId: string | null, pinId: string) => boolean
  /**
   * PISOS NA MESMA CENA — "Ir lá" até uma FICHA: o `goToPoint` de sempre e o
   * editor no `piso` dela. Só a câmera deixava o editor no piso de antes (ou
   * no térreo, que `loadMap` põe ao trocar de cena), com a ficha invisível
   * no centro da tela. `false` (e o piso intacto) quando o `goToPoint` não foi.
   */
  goToPointNoPiso: (sceneId: string | null, point: Point, piso: number) => boolean
  /** Muda uma cena de FUNDO sem passar pelo desfazer da cena aberta. */
  updateBackgroundScene: (sceneId: string, updater: (map: MapData) => MapData) => void
  /**
   * A mudança do MESTRE numa cena de fundo que pede volta (o tamanho do mapa, trazer para dentro): como o de cima, mais um
   * passo no desfazer DAQUELA cena. O Ctrl+Z vale quando o mestre a abrir.
   */
  passoNaCenaDeFundo: (sceneId: string, updater: (map: MapData) => MapData) => void
  /**
   * "FORA DO CHÃO" EM LOTE (caça de 12/11/2026, E19, decisão 23): põe `valor`
   * em toda cena da aventura que tem Chão (`cenaTemChao`) e abriu. A aberta
   * muda pelo histórico dela (um Ctrl+Z desfaz), as de fundo pelo
   * `updateBackgroundScene` — a mesma troca que a janela da cena faz uma a
   * uma. Avisa "Fora do Chão: Livre em N cenas." e devolve N. Mapa solto: 0,
   * nada muda.
   */
  usarForaDoChaoEmTodas: (valor: OffFloor) => number
  /**
   * TAMANHO DA FICHA AO ENTRAR (`lib/tamanhoAoEntrar.ts`), da janela
   * "Configurar cena": grava o padrão da cena `sceneId` (`undefined` = "Não
   * mudar"). A aberta pela ação da store (1 Ctrl+Z); a de fundo pelo
   * `updateBackgroundScene`, como as outras opções da janela.
   */
  definirTamanhoAoEntrar: (sceneId: string, tamanho: number | undefined) => void
  /**
   * "Aplicar às fichas desta cena (N)": toda ficha da cena `sceneId` no padrão
   * dela, num passo só do Ctrl+Z — na aberta, o passo de sempre; na de fundo,
   * o passo fica guardado no desfazer dela e vale quando o mestre a abrir.
   * Devolve quantas mudaram (0 = nada mudou, nenhum passo).
   */
  aplicarTamanhoAsFichasDaCena: (sceneId: string) => number
  /**
   * Mudança de um JOGADOR numa cena de FUNDO. Além do mapa, `transform` entra
   * em todo passo do desfazer guardado dela: quando o mestre abrir a cena, o
   * Ctrl+Z não pode devolver a ficha (ou a porta) do jogador ao estado de
   * antes. Mesmo contrato de `useMapStore.applyPlayerChange` para `transform`.
   */
  applyPlayerChangeToBackgroundScene: (sceneId: string, transform: (map: MapData) => MapData) => void
  /**
   * Liga o pino de viagem `pinId` (da cena aberta) a um pino de chegada NOVO,
   * que nasce no centro de `sceneId`. A volta é gravada pelo guardião da mão
   * dupla (ver `syncTravelLinks`). Devolve o id da chegada, ou `null` se não
   * deu para ligar.
   */
  /**
   * `exitId` diz QUAL saída liga (ENCRUZILHADA): ausente = a principal, a de
   * sempre; `null` = uma saída NOVA ("+ Outra saída").
   */
  linkPinToNewArrival: (pinId: string, sceneId: string, exitId?: string | null) => string | null
  /**
   * ESCADA QUE LEVA A OUTRO ANDAR: a escada `stairId` (da cena aberta) passa a
   * levar a `sceneId`. Nasce lá a escada PAR (mesmo desenho, sentido
   * contrário), com o pino invisível dela; aqui a escada ganha o seu (ou
   * religa o que já tinha), com o modo `passagem`. A volta é gravada pelo
   * guardião da mão dupla, como no pino de viagem. Devolve o id da escada par,
   * ou `null` se não deu (mesma cena, cena fora do ar, escada que sumiu).
   */
  linkStairToFloor: (stairId: string, sceneId: string, passagem: PinPassage) => string | null
  /**
   * "Criar andar de cima" (escada que sobe) ou "de baixo" (que desce): uma cena
   * nova ao lado da aberta, "<prédio> – andar de cima", com a grade da aberta
   * (`withGridOf`), o contorno do prédio da escada (`lib/stairTravel.ts`,
   * `withBuildingContour`; só com `trazerParedes`, ausente = sim) e a escada
   * par no MESMO ponto, já ligada com `passagem`. O mestre fica onde está.
   * Devolve o id da cena nova, ou `null` fora de aventura / escada que sumiu.
   */
  createFloorFromStair: (stairId: string, passagem: PinPassage, trazerParedes?: boolean) => string | null
  /** "Nenhum outro andar": tira o pino da escada; o guardião desliga o par. Entra no desfazer. */
  unlinkStair: (stairId: string) => void
  /** Modo de passagem da escada `stairId` — do pino dela, com desfazer. Escada sem ligação: nada. */
  setStairPassage: (stairId: string, passagem: PinPassage) => void
  /** Liga a saída `exitId` do pino `pinId` ao pino de viagem `partnerId`, que já existe em `sceneId`. */
  linkPinToExisting: (pinId: string, sceneId: string, partnerId: string, exitId?: string | null) => boolean
  /** Desliga a saída `exitId` (ausente = a principal) e, pelo guardião, o par dela. Entra no desfazer da cena aberta. */
  unlinkPin: (pinId: string, exitId?: string) => void
  /** Dá nome à saída `exitId` do pino `pinId`. Entra no desfazer da cena aberta. */
  renamePinExit: (pinId: string, exitId: string, rotulo: string) => void
  /**
   * MÃO ÚNICA da saída `exitId` do pino `pinId` (da cena aberta): marcar põe
   * a marca de chegada oculta no PAR, na cena de fundo; desmarcar tira. Fora
   * do desfazer da cena aberta, como toda mudança de cena de fundo. `false`
   * quando não deu: saída sem par, ou par que é encruzilhada (esconder o par
   * esconderia as outras saídas dele junto).
   */
  setPinOneWay: (pinId: string, exitId: string, on: boolean) => boolean
  /**
   * TRANCAR OS DOIS LADOS do pino `pinId` (da cena aberta): `true` tranca ele
   * e o par de CADA saída ligada (numa encruzilhada, todos), levando o motivo
   * deste lado junto; `false` devolve todos a "Pede ao mestre". Este pino entra
   * no desfazer da cena aberta; os pares, nas cenas de fundo, ficam fora dele,
   * como a mão única. `false` quando não há outro lado (pino sem destino, que
   * não é de viagem, ou que não existe) — aí nada muda.
   */
  setPassageBothSides: (pinId: string, trancar: boolean) => boolean
  /**
   * Leva a visão do mestre pela saída `exitId` (ausente = a principal): abre
   * a cena de destino com o par no centro da tela e aberto no painel. `false`
   * quando a saída não leva a lugar nenhum.
   */
  travelThroughPin: (pinId: string, exitId?: string) => boolean
  /**
   * O jogador atravessou: tira o token `tokenId` da cena `fromSceneId` e o
   * põe em (`x`, `y`) da cena `toSceneId`. FORA DO DESFAZER nas duas pontas —
   * ver `transferToken` abaixo. `false` quando não deu (cena fora do ar,
   * token que já não está lá, mesma cena). PISOS NA MESMA CENA: `piso` é o
   * piso da cena de destino onde ele chega; ausente = o térreo — o piso da
   * cena de partida não vale na outra cena. VEÍCULO no "Reunir o grupo aqui":
   * `hold` são as casas que a reunião já deu e o pino dela — quem vem a bordo
   * não senta em nenhuma (`SeatHold`). TAMANHO AO ENTRAR: a ficha chega com
   * o padrão da cena de destino, quando ela tem (`lib/tamanhoAoEntrar.ts`);
   * `tamanho` força o lado da ficha da frente (o Desfazer de um envio
   * devolvendo o que ela tinha).
   */
  transferToken: (tokenId: string, fromSceneId: string, toSceneId: string, x: number, y: number, piso?: number, hold?: SeatHold, tamanho?: number) => boolean
  /**
   * "Levar para…" da ficha SEM DONO (NPC, monstro): leva o token `tokenId` da
   * cena aberta para `toSceneId`, na ponta do pino de viagem `pinId` (`null` =
   * centro livre da cena). A mesma ficha, com id, nome, cor e foto, pela
   * travessia de `transferToken` — fora do desfazer. `null` quando não deu
   * (mapa solto, cena fora do ar, pino ou ficha que sumiu, mesma cena).
   * `chaoDe`: o mapa como a dona de quem vai a bordo o tem na tela (`casasDeQuemVaiABordo`).
   */
  carryToken: (tokenId: string, toSceneId: string, pinId: string | null, chaoDe?: ChaoDoPassageiro) => CarriedToken | null
  /**
   * ESTADO DO MUNDO: cria "Maré" com os valores de `valores` ("alta, baixa"),
   * o primeiro como atual. Devolve o id, ou `null` no mapa solto, sem nome ou
   * sem valor. Muda só a aventura (pede Salvar).
   */
  criarEstadoDoMundo: (nome: string, valores: string) => string | null
  /** MISTURA LIVRE: guarda o caderno do grupo, este mesmo objeto (a sessão o compara por referência), e pede Salvar. */
  setAlquimiaDoGrupo: (alquimia: AlquimiaDoGrupo) => void
  /**
   * O MUNDO QUE MUDA: o que os jogadores percebem (a luz avisa? até quantas casas ouvem portas?). Grava em
   * `adventure.percebemDoMundo` e pede Salvar, fora do Ctrl+Z; o padrão tira a chave. Sem aventura, nada muda.
   */
  setPercebemDoMundo: (percebem: PercebemDoMundo) => void
  /**
   * ESTADO DO MUNDO: põe `estadoId` em `valor` e grava o efeito em cada porta,
   * pino e zona amarrados, na cena aberta e em todas as de fundo que abriram.
   * Mudança de MESA: fora do Ctrl+Z do mestre nas duas pontas. Devolve quantos
   * elementos mudaram e em quantas cenas; `null` quando o estado não existe ou
   * o valor não é dele (nada muda).
   * ROTINA DO NPC: é também o APITO (Caminhos F4) — nenhuma ficha sai do lugar
   * aqui: quem tem posto em `valor` (`planejarRotina`) é avisado a quem assina
   * `subscribeToApito` (a rotina andando, que liga a caminhada de cada uma).
   * `fichas` do resumo conta as que vão ao posto. `fixas`: fichas que um
   * jogador segura; ficam onde estão.
   */
  trocarEstadoDoMundo: (estadoId: string, valor: string, fixas?: ReadonlySet<string>) => ResumoDaTroca | null
  /**
   * "PULAR PARA O POSTO" (o teleporte que o apito fazia): cada ficha com posto
   * no valor ATUAL de `estadoId` cai nele de uma vez, dentro da cena ou para
   * outra (`transferToken`), fora do Ctrl+Z. Devolve os movimentos feitos
   * (vazio: ninguém pulou). `fixas`: fichas que um jogador segura; ficam.
   */
  pularParaOPosto: (estadoId: string, fixas?: ReadonlySet<string>) => MovimentoDaRotina[]
  /**
   * ROTINA ANDANDO: a cena aberta e as de fundo que abriram, onde a rotina
   * procura a ficha e os postos. Sem aventura aberta: nenhuma.
   */
  cenasDaRotina: () => CenaDaRotina[]
  /**
   * ROTINA ANDANDO: aplica um tique da rotina com a mecânica do apito —
   * mudança de mesa dentro da cena, `transferToken` para outra —, fora do
   * Ctrl+Z do mestre.
   */
  moverFichasDaRotina: (movimentos: readonly MovimentoDaRotina[]) => void
  /**
   * ESTADO DO MUNDO: "Depende do estado" de um elemento da cena ABERTA (o
   * painel de propriedades só mostra ela). Grava a regra e já põe o elemento
   * no efeito do valor atual do estado, pelo `useMapStore.amarrarAoEstado`
   * (com histórico). Estado que não existe na aventura: só grava a regra.
   */
  amarrarAoEstado: (amarra: AmarraDeEstado) => void
  /**
   * CABINE DE TRANSPORTE: cria a cabine `nome` com o pino de viagem `pinId` da
   * cena ABERTA como primeira parada, e a cabine nele. Devolve o id, ou `null`
   * no mapa solto, sem nome ou com pino que não é de viagem. Muda só a
   * aventura (pede Salvar), fora do Ctrl+Z da cena.
   */
  criarCabine: (nome: string, pinId: string) => string | null
  /**
   * CABINE DE TRANSPORTE: o pino `pinId` da cena aberta passa a ser parada de
   * `cabineId` (`null` = de nenhuma). `false` quando nada muda.
   */
  definirParadaDeCabine: (pinId: string, cabineId: string | null) => boolean
  /**
   * CABINE DE TRANSPORTE: a cabine passa a estar em `parada` (uma das dela):
   * "Trazer a cabine para cá" do mestre e a viagem de quem passou (`applyCabine`
   * da ponte). `false` quando não dá ou ela já está lá.
   */
  moverCabine: (cabineId: string, parada: PinDestination) => boolean
  /**
   * CABINE DE TRANSPORTE: a chamada que o host aceitou entra no fim da fila
   * (`chamadaDeCabine` da ponte). `false` quando não entra: a parada já está
   * na fila, a cabine já está lá, a cabine ou a parada não existem.
   */
  chamarCabine: (chamada: ChamadaAceita) => boolean
  /**
   * CABINE DE TRANSPORTE: "Atender a próxima chamada" — a cabine vai à parada
   * da primeira chamada da fila, que sai dela. `false` com a fila vazia.
   */
  atenderChamada: (cabineId: string) => boolean
  /** CABINE DE TRANSPORTE: "Limpar a fila". `false` quando não havia chamada. */
  limparFilaDaCabine: (cabineId: string) => boolean
  /**
   * CONGELAR FICHA — o "Congelar todos" do Grupo: liga (`true`) ou desliga
   * `congelado` nas fichas `ids`, na cena aberta e em toda cena de fundo que
   * abriu. Mudança de MESA, no molde da troca do estado do mundo: fora do
   * Ctrl+Z (desfazer um traço não descongela ninguém) e a cena de fundo fica
   * pendente de Salvar. Mapa solto: só a cena aberta.
   */
  congelarFichas: (ids: ReadonlySet<string>, congelado: boolean) => void
  /** "Descongelar todos": nenhuma ficha congelada em cena carregada nenhuma, de quem quer que seja. Mudança de mesa, como acima. */
  descongelarTodas: () => void
  /** Há cena de fundo ou lista de cenas esperando gravação? (A cena aberta é o `useSessionStore` que diz.) */
  hasPendingScenes: () => boolean
  /**
   * Grava a aventura inteira e devolve o caminho da cena aberta. `stored`:
   * fichas que o mestre guardou ("Guardar ficha") — fora do mapa do editor,
   * mas o arquivo as leva, cada uma na cena de onde saiu (`storedTokensOfScene`).
   */
  flush: (stored?: readonly StoredToken[]) => Promise<string>
}

/** O que o "Desfazer" de "Apagar cena…" guarda (`AdventureState.cenaApagada`). */
export interface CenaApagada {
  adventureId: string
  sceneId: string
  /** A aventura logo antes de apagar: lista, cena inicial e fixadas. */
  antes: Adventure
  /** A lista logo depois: o desfazer só devolve a de antes se ela ainda for esta. */
  cenasDepois: Adventure['scenes']
  /** As cabines logo depois (sem as paradas da apagada): o desfazer só devolve as de antes se ainda forem estas. */
  cabinesDepois: Adventure['cabines']
  /** O mapa da apagada no cache (o arquivo dela continua no disco). */
  slot: SceneSlot | undefined
  /** Ela tinha mudança por gravar. */
  suja: boolean
  /** Pinos das outras cenas que levavam a ela, como eram antes de soltos. */
  pinosSoltos: { sceneId: string; pinos: Pin[] }[]
}
