import type { TransicaoEscolhida } from '../transicoes/catalogo'
import type { CenarioDoPino } from '../cenario/catalogo'
import type { FalaDoPino, FalaParaJogador, QuandoDoCenario } from './cenarioEFalas'
import type { MinigameDoPino, MinigameVisivel } from '../minigames/tipos'
import type { ProgressoDoPuzzle } from '../puzzles/tipos'
import type { DocumentoNoMapa, PapelNoChao } from '../documentos/tipos'
import type { AuraDaFicha } from '../lib/auras'
import type { SelectionKind } from './tools'
import type { GatilhoDaCondicao, PenteDaVaga, RegraDaVaga, TipoDoItem } from '../lib/itens/modelo'
import type { PecaDaCondicao, PrazoDaCondicao, SaidaDaCondicao, TipoDaCondicao } from '../lib/condicoes/modelo'
import type { DesenhoNovoDeCondicao } from '../lib/condicoesProprias'
import type { Fechadura } from '../lib/fechaduras/tipos'
/**
 * Todas as coordenadas e distâncias (x, y, x1/y1/x2/y2, radius) estão em pixels
 * do mundo. `grid` define o tamanho de uma célula em pixels — é a unidade que
 * a UI usa para "1 quadrado", não uma unidade separada.
 */

// ─────────────────────────────────────────────────────────────
// CAMADAS — 9 camadas. 'grid' NÃO entra: MapData.showGrid já é o
// toggle da grade (map.ts:110 no schema anterior) e duplicá-lo criaria duas
// fontes de verdade. Camada é DERIVADA do tipo da entidade; só Prop tem
// override (ver Prop.layer).
// ─────────────────────────────────────────────────────────────
export type LayerId =
  | 'paredes'
  | 'portas'
  | 'salas'
  | 'escadas'
  | 'objetos'
  | 'decoracao'
  | 'iluminacao'
  | 'tokens'
  | 'anotacoes'

export const LAYER_IDS: readonly LayerId[] = [
  'paredes', 'portas', 'salas', 'escadas',
  'objetos', 'decoracao', 'iluminacao', 'tokens', 'anotacoes',
] as const

// ─────────────────────────────────────────────────────────────
// CAMADAS DA FASE 3 (`docs/planos/camadas-fase3-2026-10-22.md`). As 9 de
// `LayerId` continuam iguais (e `hiddenLayers`/`lockedLayers` também); as 13
// camadas padrão somam Chão, Terreno, Desenhos e Telhados, e o mestre pode
// criar camadas livres. A camada de cada item sai de `lib/camadas/padrao.ts`
// (padrão do tipo) e do campo opcional `camada` (escolha do mestre); quem
// pergunta "vê? travada? opacidade?" é `lib/camadas/consulta.ts`.
// ─────────────────────────────────────────────────────────────
export type CamadaPadraoId = LayerId | 'chao' | 'terreno' | 'desenhos' | 'telhados'

/** Camada criada pelo mestre: `livre_` + id aleatório, NUNCA derivado do nome (renomear não muda o id). */
export type CamadaLivreId = `livre_${string}`

export type CamadaId = CamadaPadraoId | CamadaLivreId

/** Uma linha da lista de camadas. `nome` ausente = o rótulo padrão (`lib/camadas/padrao.ts`). */
export interface CamadaDef {
  id: CamadaId
  nome?: string
}

/** A lista de camadas da aventura, de BAIXO para CIMA. Ausente = as 13 padrão na ordem de hoje. */
export interface ModeloDeCamadas {
  ordem: CamadaDef[]
}

/** Uma camada como a tela do jogador a recebe: só o id e a opacidade (ausente = 1). */
export interface CamadaDoJogador {
  id: CamadaId
  alfa?: number
}

/**
 * A camada escolhida para o item. Ausente = a camada padrão do tipo
 * (`camadaPadraoDe`, `lib/camadas/padrao.ts`), sem linha de migração: mapa
 * salvo antes abre igual. Camada livre que não existe mais cai na padrão.
 */
export interface NaCamada {
  camada?: CamadaId
}

/**
 * Os 3 degraus nomeados de sempre. Cada um vale uma espessura em px de TELA
 * (`WALL_SCREEN_PX`, `pixi/drawWalls.ts`): traço de planta, que NÃO muda de
 * grossura com o zoom — é o visual de minimapa.
 */
export type WallThicknessPreset = 'thin' | 'medium' | 'thick'

/**
 * Espessura da parede: um dos 3 degraus OU um número CONTÍNUO em px de MUNDO
 * (17/09/2026, pedido literal do usuário: "isso era para ser uma muralha de
 * castelo mas nao consigo engrossar a linha o quanto eu quiser" — os degraus
 * davam no máximo um risco de 3 px de tela).
 *
 * Por que o número é px de MUNDO e não px de tela: muralha é massa construída,
 * tem largura NO MAPA — numa célula de 64 px, 32 px é meia célula em qualquer
 * zoom, como já vale para `Region.strokeWidth` (mesma unidade, mesmo app). Os
 * degraus continuam em px de tela justamente porque são o contrário: fio de
 * planta, espessura de leitura. A faixa do contínuo é
 * `WALL_WIDTH_WORLD_MIN`..`WALL_WIDTH_WORLD_MAX` (`pixi/drawWalls.ts`).
 *
 * Só controla `pixi/drawWalls.ts`, nunca `blocksLight`/`blocksMove`/collision —
 * o eixo inteiro continua sendo desenho, como antes.
 */
export type WallThickness = WallThicknessPreset | number

/** As duas escolhas do painel para a parede no Desenhado (`Wall.feitio`: só `'linha'` é gravado). */
export type FeitioDaParede = 'pedra' | 'linha'

/**
 * O MATERIAL da parede com textura (pedido de 07/11/2026: "parede de castelo,
 * de madeira, de ferro e afins"). O catálogo, com nome, descrição e a receita de
 * cada um, mora em `texturas/paredes/catalogo.ts`; a imagem é a folha de peças do
 * material, feita no estúdio (`texturas/paredes/imagens/<material>.png`). Desde
 * 10/11/2026 a parede é montada em peças, vista de cima (`pixi/paredeEmPecas.ts`).
 */
export type MaterialDaParede =
  | 'castelo'
  | 'madeira'
  | 'ferro'
  | 'tijolo'
  | 'pedra-rustica'
  | 'bambu'
  | 'palha'
  | 'pedra-musgo'
  | 'concreto'
  | 'sacos-de-areia'
  | 'madeira-gasta'
  | 'troncos'
  | 'marmore-preto'
  | 'rocha-de-caverna'
  | 'azulejo-de-hospital'
  | 'tijolo-com-chapas'
  | 'tabuas-remendadas'
  | 'pedra-de-fortaleza'
  | 'ossuario'
  | 'muralha-com-ameias'
  | 'rocha-com-veios'
  | 'tijolo-com-limo'
  | 'parede-caiada'
  | 'taipa'
  | 'pedra-nevada'
  | 'obsidiana'
  | 'chapa-de-latao'
  | 'blocos-de-arenito'
  | 'adobe'

/** Preferência da PRÓXIMA parede na ferramenta: o traço de hoje ou a textura do material escolhido. Não vai para o mapa. */
export type AcabamentoDaParede = 'linhas' | 'textura'

export interface Wall extends NoPiso, NaCamada {
  id: string
  x1: number
  y1: number
  x2: number
  y2: number
  blocksLight: boolean
  blocksMove: boolean
  door: DoorState | null
  /**
   * Classificação PURAMENTE VISUAL — controla só espessura/cor em
   * drawWalls.ts. Não afeta blocksLight/blocksMove nem collision.ts.
   * `undefined` === 'exterior' (aparência idêntica à de hoje), por isso
   * não precisa de linha de migração — mesmo padrão de regionId (abaixo).
   * Nome `wallKind` e não `kind` de propósito: `kind` já é discriminante
   * de união em Drawing/DoorState e grep ficaria inútil.
   */
  wallKind?: 'interior' | 'exterior'
  /**
   * Vínculo opcional com uma Região (ex.: a ferramenta Sala cria as 4 paredes
   * do contorno já vinculadas). Ambos `undefined` numa parede solta —
   * compatível com mapa salvo antigo, sem migração.
   *
   * Convenção: esta parede traça a aresta de `region.points[regionEdgeIndex]`
   * até `region.points[(regionEdgeIndex + 1) % region.points.length]`.
   *
   * Invariante: para um dado `regionId`, o conjunto de `regionEdgeIndex` em
   * uso é um SUBCONJUNTO de `0..n-1` — nunca presumido completo. Uma parede
   * vinculada continua apagável individualmente, deixando um "buraco" (aresta
   * sem parede) nesse conjunto. Uma aresta pode ter VÁRIAS paredes: pedaços
   * colineares cobrindo trechos dela (a porta parte a parede e os pedaços
   * mantêm o vínculo, `addDoorOnWall`). Mover vértice ou redimensionar
   * reposiciona cada pedaço pela posição relativa na aresta (`lib/roomLink.ts`);
   * então a parede traça um TRECHO da aresta, não necessariamente ela inteira.
   */
  regionId?: string
  regionEdgeIndex?: number
  /**
   * Espessura visual — Fase 6, pedido literal do usuário: "se eu quero
   * poligono finos ou medios ou gordos" (aplicado aqui a Parede pelo mesmo
   * vocabulário P/M/G). EIXO SEPARADO de `wallKind`: `wallKind` é
   * classificação SEMÂNTICA (estrutural/divisória) já persistida em mapa
   * salvo; `thickness` é preferência de ESTILO por cima, ortogonal — dá pra
   * ter "externa fina" (rua/construção artesanal) sem contradição. Só
   * controla `pixi/drawWalls.ts`, nunca `blocksLight`/`blocksMove`/collision.
   * `undefined` === 'medium' (aparência idêntica à de antes desta fase) —
   * sem linha de migração, mesmo padrão de wallKind/locked/hidden (acima).
   *
   * 17/09/2026: passou a aceitar também NÚMERO (px de mundo, ver
   * `WallThickness` no topo do arquivo) para a muralha de castelo. Mapa salvo
   * antes disso guarda string ou nada, e as duas formas continuam valendo —
   * `lib/mapFile.ts` copia a parede inteira sem lista de campos permitidos
   * (`walls: entityList(parsed.walls).map(...)`), então nenhuma linha de
   * migração é necessária nem para o mapa antigo (fica `undefined` === 'medium')
   * nem para o novo. Valor corrompido (NaN, negativo, absurdo) não quebra o
   * render: `pixi/drawWalls.ts` limita à faixa e cai no default.
   */
  thickness?: WallThickness
  /**
   * Ponta/canto reto ou arredondado — Fase 6, pedido literal: "essas paredes
   * tem a ponta redonda, quero a opcao de colocar reta ou redondo". Um único
   * eixo cobre ponta de parede SOLTA (vira `cap` do stroke) e canto de Sala
   * FECHADA (vira `join`) — são a mesma escolha visual em dois contextos, ver
   * `pixi/drawWalls.ts`. `undefined` === 'round' (comportamento hardcoded de
   * antes desta fase) — sem linha de migração, mesmo padrão de wallKind
   * (acima).
   */
  lineStyle?: 'round' | 'straight'
  /** Parede não pode ser movida/editada. `undefined` === false (comportamento
   *  idêntico ao de hoje) — sem linha de migração, mesmo padrão de wallKind
   *  (acima). */
  locked?: boolean
  /**
   * PAREDE INVISÍVEL: o jogador não a recebe (`lib/fogFilter.ts` a tira do
   * recorte), mas ela continua barrando a visão (`lib/visibility.ts`) e o passo
   * (`lib/collision.ts`), como qualquer parede. No editor o mestre a vê
   * tracejada e fraca (`pixi/drawWalls.ts`), para conseguir achá-la. Coberto
   * por `lib/paredeInvisivel.test.ts`. `undefined` === false (parede comum) —
   * sem linha de migração.
   */
  hidden?: boolean
  /**
   * JANELA — deixa a VISÃO passar e continua barrando o PASSO (`blocksMove`
   * vale como sempre). Desenhada como traço duplo fino (`pixi/drawWalls.ts`).
   * Só vale em parede SEM porta: porta tem as regras dela. Numa construção com
   * teto, quem está junto da janela recebe só o interior que o olhar alcança
   * (`lib/fogFilter.ts`). `undefined` === parede comum, sem linha de migração
   * (`lib/mapFile.ts` copia a parede inteira).
   */
  janela?: boolean
  /**
   * GRADE DE PRISÃO (Meio-Termo, retoque Q): a janela (`janela`) desenhada como
   * grade de barras. Só DESENHO: quem deixa ver e barra o passo é a `janela`,
   * e a grade só vale nela, numa parede sem porta. Só `true` é gravado e lido
   * (`lib/mapFile.ts`); ausente = a janela de traço duplo de sempre, sem linha
   * de migração. O jogador a recebe só na parede que ele já recebe e que é
   * janela (`lib/fogFilter.ts`). O desenho é da MT10.
   */
  grade?: true
  /**
   * FEITIO DA PAREDE no estilo Desenhado (pedido de 29/10/2026: "As paredes
   * façam ter opção de ter essas diferentes e que são linhas"): `'linha'` = a
   * linha fina de hoje, na cor da parede (`drawWalls`), fora da cadeia de pedra
   * (`pixi/paredesDesenhadas.ts`); ausente = a pedra do Desenhado, inclusive em
   * mapa de antes do campo, sem linha de migração. Só `'linha'` é gravado e lido
   * (`lib/mapFile.ts`); a escolha mora no painel da parede e vale também para
   * os pedaços da mesma parede partida por porta (`definirFeitioDaParede`,
   * `lib/mapFactory.ts`). No Atual e no Simples a parede já é linha e o campo
   * não muda nada. Só DESENHO: a visão, a névoa e o bloqueio não o leem.
   * Atravessa no recorte do jogador (`lib/fogFilter.ts` copia a parede).
   */
  feitio?: 'linha'
  /**
   * PAREDE COM TEXTURA (pedido de 07/11/2026): a imagem do material repetida ao
   * longo da parede, em qualquer estilo (`pixi/paredesComMaterial.ts`), no lugar
   * da linha e da pedra do Desenhado. Ausente = só linhas, o desenho de hoje,
   * inclusive em mapa de antes do campo, sem linha de migração; valor fora do
   * catálogo sai na leitura (`lib/mapFile.ts`). Vale numa parede sem porta, que não
   * seja janela nem invisível (essas têm desenho próprio); a escolha leva junto os
   * pedaços da parede partida por porta (`definirMaterialDaParede`). Só DESENHO:
   * a visão, a névoa e o bloqueio não o leem. Atravessa no recorte do jogador
   * (`lib/fogFilter.ts` copia a parede).
   */
  material?: MaterialDaParede
  /**
   * Cor da linha (`#rrggbb`), escolhida no painel da parede. `undefined` = a
   * cor padrão (`WALL_COLOR`, `pixi/drawWalls.ts`), sem linha de migração.
   */
  color?: string
  /**
   * PAREDE PRESA A UM DESENHO ("Paredes ao redor", `Drawing.paredes`): o id do
   * desenho dono. A parede é DERIVADA do desenho — nasce, anda, muda e some
   * com ele (`lib/paredesPresas.ts`, aplicado pela store a cada mudança do
   * mapa) — e o clique nela pega o desenho. "Soltar" tira o campo, e ela vira
   * parede comum. `undefined` = parede comum, sem linha de migração; vínculo
   * com desenho que não existe sai na leitura (`lib/mapFile.ts`).
   */
  desenhoId?: string
}

/**
 * 3 tipos estruturais. Cada um muda render + comprimento do vão; a GRADE
 * ('gate') também deixa a visão passar fechada ou trancada — são barras, não
 * tábuas (`lib/visibility.ts`). O passo ela barra como qualquer porta fechada.
 */
export type DoorKind = 'normal' | 'double' | 'gate'

export interface DoorState {
  open: boolean
  locked: boolean
  /** OBRIGATÓRIO. Porta de mapa antigo migra para 'normal' (mesma
   *  aparência de hoje). Ver mapFile.ts. */
  kind: DoorKind
  /**
   * PORTA SECRETA — parece parede até o mestre revelar. Para o jogador ela sai
   * como parede comum, sem porta e sem este campo (`lib/fogFilter.ts`): sem
   * halo, sem toque, e a visão e o movimento não passam nem com ela aberta
   * (`lib/collision.ts`). O mestre a vê tracejada (`pixi/drawDoors.ts`);
   * "Revelar passagem" tira o campo desta porta e o oculto da sala ligada
   * (`mapFactory.revealSecretPassage`). `undefined` === porta comum, sem linha
   * de migração; do disco só `true` volta (`lib/mapFile.ts`).
   */
  secret?: boolean
  /**
   * ESTADO DO MUNDO — a porta obedece a um estado da aventura ("Maré"). Trocar
   * o valor grava o efeito em `open`/`locked` (`lib/estadoDoMundo.ts`); o resto
   * do app lê só esses dois. NUNCA sai no recorte do jogador (`lib/fogFilter.ts`).
   * Ausente = porta de sempre, sem migração.
   */
  porEstado?: RegraDeEstado<EfeitoNaPorta>
  /** CHAVE ABRE PORTA: nome do item da mochila que destranca e abre esta
   *  porta sem pedir ao mestre (`lib/doorKey.ts`). Só do mestre: o jogador
   *  nunca o recebe (`lib/fogFilter.ts`). `undefined` = só o mestre abre. */
  abreCom?: string
  /**
   * PORTA DE UM LADO — só o jogador com a ficha DESTE lado da parede abre a
   * porta; do outro lado o host recusa com `wrong_side` ("Não abre deste
   * lado"). Fechar vale dos dois lados: a regra é para abrir. O lado é
   * relativo ao sentido da parede, `lib/doorReach.ts:sideOfWall`. Regra do
   * mestre: nunca chega ao jogador (`lib/fogFilter.ts`), e o editor mostra uma
   * seta no lado que abre (`pixi/drawDoors.ts`). `undefined` === abre dos dois
   * lados (mapa salvo antes), sem linha de migração; do disco só
   * 'left'/'right' voltam (`lib/mapFile.ts`).
   */
  opensFrom?: DoorSide
  /**
   * PORTA QUE O JOGADOR NÃO ESPIA — o mestre desligou "Jogador pode espiar"
   * (`components/WallDoorControls.tsx`): a ficha encostada não espia por esta
   * porta. Quem recusa é o host (`net/hostSession.ts`, motivo `no_peek`), e
   * marcar no meio de uma espiada fecha o cone na hora. O recorte leva só o
   * `true`, e só na porta que o jogador já recebe, para a tela dele esconder o
   * "Espiar pela porta" (`lib/fogFilter.ts`); porta secreta sai como parede,
   * sem o campo. `undefined` === dá para espiar, como toda porta antes da
   * opção existir, sem linha de migração; do disco só `true` volta
   * (`lib/mapFile.ts`).
   */
  semEspiar?: boolean
  /**
   * FERROLHO DO JOGADOR — só existe no RECORTE, nunca no mapa do mestre nem no
   * disco: um jogador correu o ferrolho desta porta, e quem recebe está do
   * MESMO lado (o ferrolho mora na sessão do host, `net/hostSession.ts`). É o
   * que faz a tela dele oferecer "Tirar o ferrolho". Do outro lado a porta
   * chega como sempre, sem este campo (`lib/fogFilter.ts`). `undefined` ===
   * sem ferrolho deste lado; nunca vem do disco, então sem linha de migração.
   */
  ferrolhoDoMeuLado?: true
  /**
   * PORTA ANIMADA NO MAPA — id da animação de abrir/fechar
   * (`portas/animacoesDePorta.ts`: embutidas "girar" e "deslizar", e as do
   * pacote baixado). Só visual, então vai também ao jogador
   * (`lib/fogFilter.ts`). `undefined` === "Sem animação", a porta troca de
   * estado na hora como sempre, sem linha de migração; id que o app não
   * conhece também desenha sem animação. Do disco só volta id na forma
   * `ID_DE_ANIMACAO_DE_PORTA` (`lib/mapFile.ts`).
   */
  animacao?: string
  /**
   * COR DA PORTA (fatia 22): `#rrggbb` minúsculo, escolhido na Aparência da
   * ficha. Vale nos três estados: aberta (contorno), fechada e trancada
   * (cheia); a trancada com cor própria ganha cadeado e contorno vermelho, já
   * que a cor deixou de dizer "trancada" (`pixi/drawDoors.ts`). Ausente = o
   * laranja de sempre (trancada vermelha), sem linha de migração; do disco só
   * hex válido volta (`lib/mapFile.ts`). VAI ao jogador (`lib/fogFilter.ts`):
   * é aparência, não conta nada do outro lado; a secreta sai como parede, sem o campo.
   */
  cor?: string
  /**
   * FECHADURA (docs/design/fechaduras/PLANO.md): o minigame que abre esta porta
   * TRANCADA (lock pick, mecanismo, senha, cofre, selo rúnico, arrombar). Só
   * vale trancada. O jogador a recebe só enquanto trancada e sem o segredo
   * (`lib/fogFilter.ts`, `fechaduraParaOJogador`), e ganha "Tentar abrir". O
   * host confere e abre (`net/fechaduraNoHost.ts`). Ausente = porta de sempre,
   * só o mestre (ou a chave) abre, sem linha de migração; do disco só volta
   * fechadura bem formada (`lib/mapFile.ts`).
   */
  fechadura?: Fechadura
}

/**
 * Lado de uma parede para quem anda de (x1,y1) até (x2,y2) na tela (y cresce
 * para baixo): 'right' é a mão direita de quem anda, 'left' a esquerda.
 */
export type DoorSide = 'left' | 'right'

/**
 * ESTADO DO MUNDO — "depende de": o efeito deste elemento para cada valor de um
 * estado da aventura (`Adventure.estados`). Valor sem entrada = o elemento não
 * muda. Lista, e não objeto: o valor é texto do mestre, e `efeitos["constructor"]`
 * num objeto leria o protótipo.
 */
export interface RegraDeEstado<E extends string> {
  estadoId: string
  efeitos: EfeitoDeEstado<E>[]
}

export interface EfeitoDeEstado<E extends string> {
  valor: string
  efeito: E
}

export type EfeitoNaPorta = 'aberta' | 'fechada' | 'trancada'
export type EfeitoNaZona = 'oculta' | 'revelada'
export type EfeitoNaLuz = 'acesa' | 'apagada'

export interface Light extends NoPiso, NaCamada {
  id: string
  x: number
  y: number
  radius: number
  color: string
  intensity: number
  /** Luz não pode ser movida/editada. `undefined` === false (comportamento
   *  idêntico ao de hoje) — sem linha de migração. */
  locked?: boolean
  /** Não renderiza NO EDITOR — organização de cena para o próprio mestre.
   *  NÃO significa "invisível para o jogador": este app não tem segunda
   *  tela/modo jogador, então essa promessa não existe. `undefined` === false
   *  (visível, comportamento idêntico ao de hoje) — sem linha de migração. */
  hidden?: boolean
  /** Tocha presa na ficha: id da ficha que carrega esta luz. Prender põe a
   *  luz no centro da ficha; quando a ficha anda (mestre no editor ou jogador
   *  na tela dele), a luz anda o MESMO deslocamento. `undefined` === solta
   *  (comportamento de antes) — sem linha de migração. Para o jogador, só
   *  chega se ele vê a ficha (`lib/fogFilter.ts`). */
  attachedTokenId?: string
  /** "Vista de longe" (lampião, janela acesa, farol): com linha de visão livre
   *  até ela, o jogador recebe a luz mesmo FORA do raio — só como ponto aceso,
   *  com raio 0 e sem a ficha que a carrega (`lib/fogFilter.ts`), nunca o que
   *  ela ilumina. `undefined` === false (comportamento de antes), sem migração. */
  vistaDeLonge?: boolean
  /**
   * ESTADO DO MUNDO — luz apagada ("energia desligada", apagão): o mestre vê
   * só o marcador vazado, sem halo, e o jogador não recebe a luz. `undefined`
   * === acesa (comportamento de antes) — sem linha de migração.
   */
  apagada?: boolean
  /**
   * ESTADO DO MUNDO — `apagada` obedece a um estado da aventura. Trocar o
   * valor grava o efeito em `apagada`. NUNCA sai no recorte do jogador
   * (`lib/fogFilter.ts`, lista do que vai). Ausente = luz de sempre.
   */
  porEstado?: RegraDeEstado<EfeitoNaLuz>
  /**
   * LUZ QUE ACENDE SOZINHA (Luz L3): os períodos em que a luz está acesa
   * (lampião e tocha: tarde e noite). Ausente = sempre acesa (a luz de antes,
   * sem linha de migração); `[]` = nunca; `apagada` e `porEstado` vencem; cena
   * interior ignora a troca (`luzAcesaNoPeriodo` em `lib/periodo.ts`). NUNCA
   * sai no recorte do jogador: ele só recebe a luz acesa no período da cena
   * dele (`lib/fogFilter.ts`). Valor torto do arquivo sai (`lerAcesaEm`).
   */
  acesaEm?: Periodo[]
  /**
   * "Crepita como fogo" (item que ilumina, 18/11/2026): o claro desta luz
   * treme como o do fogo no mapa de luz (`pixi/mapaDeLuz.ts`), parado com
   * "menos movimento". Hoje só a luz que nasce do item (`lib/luzDoItem.ts`)
   * o tem; vai ao jogador (`lightForPlayer`). Ausente = luz parada, sem migração.
   */
  crepita?: true
}

export interface RegionPoint {
  x: number
  y: number
}

export interface RoomMeta {
  /** 'rect' = 4 vértices ortogonais (ferramenta Sala). 'polygon' = Sala
   *  Circular / Polígono Regular. Resize por canto e largura/altura
   *  numérica só valem para 'rect'. */
  shape: 'rect' | 'polygon'
  /** Rótulo editável. Distinto de `tag`, que é genérico e hoje não tem UI. */
  name: string
  /** Deslocamento do rótulo, em px de mundo, relativo a `roomLabelAnchor`
   *  (`pixi/drawRoomNames.ts`). `undefined` = centro da sala, sem migração.
   *  Vai junto para o jogador: `PlayerView` desenha com o mesmo renderer. */
  labelOffset?: { x: number; y: number }
  /**
   * Quanto a sala já foi girada, em graus, na faixa (−180, 180] — positivo é
   * sentido horário na tela, como `Token.rotation`. É SÓ a leitura: o giro de
   * verdade está gravado nos pontos (`lib/mapFactory.ts` → `rotateRegion`), e
   * parede, névoa e colisão nem olham este número. Serve ao campo "Rotação"
   * do painel e à alça de girar, que usa o ângulo para saber onde é o "em
   * cima" da sala. `undefined` === 0 (sala nunca girada) — sem linha de
   * migração: mapa salvo antes do campo abre igual. `lib/mapFile.ts` descarta
   * valor que não é número finito.
   */
  rotation?: number
  /** A5 — o jogador recebe a Sala com `name = ''` (`lib/fogFilter.ts`).
   *  `undefined` === false (jogadores veem o nome), sem migração. */
  nameHiddenFromPlayers?: boolean
  /** ESTILO DO TÍTULO — `false` tira a plaquinha clara de trás do nome.
   *  `undefined` === com plaquinha (o visual de sempre), sem migração. */
  labelPlate?: boolean
  /** Multiplicador da fonte do título (`ROOM_LABEL_SCALE_MIN`..`MAX` em
   *  `lib/roomLabelStyle.ts`). `undefined` === 1. */
  labelScale?: number
  /** Cor do texto do título, `#rrggbb`. `undefined` === o grafite de sempre. */
  labelColor?: string
  /** `true` escreve o título de baixo para cima, girado 90°.
   *  `undefined` === horizontal. `lib/mapFile.ts` descarta valor inválido
   *  dos quatro campos. */
  labelVertical?: boolean
  /** TETO DE CONSTRUÇÃO — "Teto fechado para jogadores". Com o teto ligado o
   *  jogador recebe só o POLÍGONO da Sala (a silhueta do prédio, pintada
   *  chapada por `player/PlayerView.tsx`) e NADA do interior: prop, desenho,
   *  escada, pino, luz, token alheio e o chão de dentro ficam fora do pacote,
   *  com o mesmo rigor da sala secreta (`lib/fogFilter.ts`). O teto ABRE
   *  sozinho para o jogador que tem um token dentro do polígono e fecha
   *  quando ele sai — inclusive apagando o que ele já tinha visto. O mestre vê
   *  tudo, sempre. Distinto de `Region.secret` ("Oculto para jogadores"), que
   *  apaga a Sala inteira do jogador; os dois convivem.
   *
   *  `undefined` === false (sem teto, comportamento idêntico ao de hoje) —
   *  sem linha de migração: a Sala de todo mapa já salvo continua aberta. */
  roof?: boolean
  /** MODELO DO TELHADO (`lib/telhado/paletas.ts`): telha colonial ou tábuas de
   *  madeira, desenhado por `texturas/telhado.ts`. Só vale com `roof` ligado.
   *  `undefined` === 'telhas' (o padrão da casa), sem migração; o setter grava
   *  só 'madeira' e `lib/mapFile.ts` descarta valor desconhecido. */
  modeloDoTeto?: import('../lib/telhado/paletas').ModeloDoTeto
  /** COR DO TELHADO, `#rrggbb`: uma das 6 do modelo ou cor livre.
   *  `undefined` === a primeira cor do modelo (telha barro `#8a5a46`), sem
   *  migração; `lib/mapFile.ts` descarta cor inválida. */
  corDoTeto?: string
  /** CAMADA DO TELHADO (`lib/camadas`): ausente = Telhados, como o resto do mapa de antes. */
  camadaDoTelhado?: CamadaId
  /** CHAMINÉ (Meio-Termo, retoque Q): o telhado da Sala ganha chaminé. Só
   *  DESENHO e só com `roof` ligado. Só `true` é gravado e lido (`lib/mapFile.ts`,
   *  `definirChamine` em `lib/mapFactory.ts`); ausente = sem chaminé, sem
   *  migração. Atravessa ao jogador junto do modelo e da cor: só com o teto
   *  fechado (`lib/fogFilter.ts`). O desenho é da MT10. */
  chamine?: true
  /**
   * CÔMODO LEMBRADO — "Cômodo: aparece só depois de visto". O jogador NÃO
   * recebe a Sala (nem silhueta, nem nome, nem pino, desenho ou escada de
   * dentro) até vê-la: com a ficha estritamente dentro, ou olhando para dentro
   * dela (pela porta aberta). A partir daí ela é LEMBRADA por ele — a Sala
   * inteira, não só o pedaço que a linha de visão alcançou: a névoa levanta no
   * cômodo todo (desenhado mais apagado, como todo explorado) e os pinos de lá
   * continuam tocáveis depois que ele sai. Ficha, luz e objeto continuam
   * exigindo visão ATUAL: lembrar do quarto não é espiar quem está nele agora.
   * Quem decide e lembra é `lib/fogFilter.ts` + `net/hostSession.ts`.
   *
   * O teto de prédio (`roof`) VENCE: Sala com os dois se comporta como teto
   * (`lib/roomOps.ts` → `roomIsComodo`), e o painel nunca deixa os dois
   * ligados (`lib/mapFactory.ts`). O prédio de teto por fora e os cômodos
   * lembrados por dentro convivem.
   *
   * `undefined` === false (a Sala de hoje) — sem linha de migração: mapa
   * salvo antes do campo abre igual.
   */
  comodo?: boolean
  /**
   * TEXTO DA SALA — "Ao entrar, o jogador lê". Na PRIMEIRA vez que a ficha de
   * um jogador entra na Sala, só ele recebe o cartão (`room.text`,
   * `net/hostSession.ts`); depois, tocar no rótulo reabre. Só atravessa no
   * recorte (`lib/fogFilter.ts`) de quem está ou já esteve dentro — nunca no de
   * quem está fora. Sala secreta, sob teto fechado ou em zona oculta não dispara.
   * `undefined` === sem texto, sem migração.
   */
  textoAoEntrar?: string
  /**
   * "Nota do mestre": lembrete só dele sobre o cômodo. NUNCA sai no recorte do
   * jogador (`lib/fogFilter.ts`). `undefined` === sem nota, sem migração.
   */
  notaDoMestre?: string
  /** SALA ESCURA — dentro do polígono o jogador só vê a casa em volta da
   *  ficha e o que uma Luz ilumina (`lib/darkness.ts`, aplicado em
   *  `lib/fogFilter.ts`). Regra do mestre: não sai no recorte do jogador.
   *  `undefined` === false (sala clara, como sempre) — sem linha de migração;
   *  só `true` escurece, valor torto vindo do disco não. */
  dark?: boolean
  /**
   * FACÇÃO — quem manda nesta sala ou distrito (`lib/faccoes.ts`). Sala sem
   * facção dentro de outra (`Region.parentId`) herda a da sala de fora. Pinta
   * o filtro "Quem manda aqui" do editor. NUNCA sai no recorte do jogador
   * (`lib/fogFilter.ts`). `undefined` === ninguém manda, sem migração.
   */
  faccao?: string
  /**
   * "Raio de visão aqui", em px de mundo: enquanto a ficha de um jogador está
   * dentro desta Sala, ele vence o raio do jogador — maior num mirante, menor
   * num caracol. Vale a Sala mais de dentro que tiver o campo; Sala secreta ou
   * oculta não conta. O número não sai para o jogador (`lib/fogFilter.ts`).
   * `undefined` (ou valor que não é número positivo) === raio do jogador.
   */
  raioDeVisao?: number
  /**
   * VER ATRAVÉS DAS PAREDES DA SALA — "De dentro, vê lá fora". Ficha de
   * jogador ESTRITAMENTE dentro da Sala (em cima do muro é fora) enxerga
   * através das paredes ligadas à borda dela (`Wall.regionId`), portas
   * fechadas inclusive: a parede some só do raycast DESSA ficha. O passo não
   * muda — a parede segue barrando o movimento —, o raio é o de sempre e as
   * outras paredes continuam segurando o olhar. Regra do mestre: não sai no
   * recorte do jogador (`lib/fogFilter.ts`). `undefined` === false, sem
   * migração; só `true` volta do disco (`lib/mapFile.ts`).
   */
  dentroVeFora?: boolean
  /**
   * VER ATRAVÉS DAS PAREDES DA SALA — "De fora, vê aqui dentro". Ficha de
   * jogador FORA da Sala enxerga para dentro através das paredes dela, nas
   * mesmas regras de `dentroVeFora`. O teto (`roof`) VENCE: Sala com teto
   * fechado continua sem mostrar nada do interior a quem está fora, ligado
   * ou não. `undefined` === false, sem migração.
   */
  foraVeDentro?: boolean
}

/**
 * A5 — "Oculto para jogadores": o item nunca sai no recorte do jogador
 * (`lib/fogFilter.ts`), mas continua no editor (desenhado esmaecido) e
 * continua valendo para movimento e colisão no mestre. Distinto de `hidden`,
 * que é "Oculto no editor". `undefined` === false, sem migração.
 */
export interface PlayerSecret {
  secret?: boolean
}

/**
 * PISOS NA MESMA CENA — o piso em que a entidade está (inteiro). `undefined`
 * === 0, o térreo: mapa salvo antes deste campo abre com um piso só, idêntico,
 * sem linha de migração. O jogador recebe só o piso da ficha dele
 * (`lib/pisos.ts`, `lib/fogFilter.ts`); valor torto do arquivo sai na leitura
 * (`pisosDoArquivo`). Plano em `docs/planos/pisos-na-mesma-cena.md`.
 */
export interface NoPiso {
  piso?: number
}

/**
 * TERRENO ALTO (muralha, pedido de 14/11/2026): o quanto um piso fica acima do
 * de baixo. Quem está nele vê o piso de baixo borrado e escurecido; mais alto,
 * mais borrado e mais escuro (`lib/terrenoAlto.ts`). `'media'` é o padrão.
 */
export type AlturaDoPiso = 'baixa' | 'media' | 'alta'

/** A altura de um piso que o mestre mudou do padrão (`MapData.alturaDosPisos`). */
export interface AlturaDeUmPiso {
  piso: number
  altura: Exclude<AlturaDoPiso, 'media'>
}

/** TEMA DO AMBIENTE (`lib/temasDoAmbiente.ts`): os cinco temas prontos. */
export type IdDoTema = 'normal' | 'escuro' | 'tocha' | 'frio' | 'noite'

/** O que o mestre escolhe para um mapa ou um piso: o tema, a força e, se quiser, a cor livre. */
export interface EscolhaDoTema {
  id: IdDoTema
  /** Ausente = a força do tema. */
  forca?: number
  /** A cor livre, `#rrggbb`; ausente ou torta = a cor do tema. */
  cor?: string
}

/** O tema de um piso que vence o do mapa (`MapData.temasDosPisos`). */
export interface TemaDeUmPiso {
  piso: number
  tema: EscolhaDoTema
}

/**
 * "!" (aqui tem algo), "?" (investigue aqui), o pino de VIAGEM (a passagem
 * que leva de uma cena da aventura para outra), a ALAVANCA (abre ou fecha a
 * porta ligada em `Pin.portaLigada`) e o MINIGAME (o desafio de dança gravado
 * em `Pin.minigame`; se todos passarem, abre a mesma `Pin.portaLigada`). Os
 * três últimos são aditivos — pino gravado antes deles continua sendo "!" ou "?".
 */
export type PinKind = 'exclamacao' | 'interrogacao' | 'viagem' | 'alavanca' | 'minigame'

/**
 * Para onde um pino de viagem leva: a cena de destino e o pino PAR dela, que é
 * o ponto de chegada. A ligação é gravada nos DOIS pinos (mão dupla), então o
 * par sempre leva de volta.
 */
export interface PinDestination {
  sceneId: string
  pinId: string
}

/**
 * Uma saída como o JOGADOR a enxerga: o id que o pedido leva de volta e o
 * rótulo que o mestre escreveu. Nunca o destino — o nome ou o id da cena
 * diria ao jogador que a outra cena existe antes de o mestre deixar passar.
 */
export interface PinExitLabel {
  id: string
  rotulo: string
  /**
   * SÓ NO RECORTE DO JOGADOR: o par desta saída é a chegada oculta (mão
   * única) — o cartão marca "Só ida". Quem monta é o host (`lib/fogFilter.ts`);
   * o mestre nunca grava. Ausente = a saída de sempre, com volta.
   * Ausência documentada, sem linha de migração: `escolhas` inteiro (e o
   * `soIda` de cada saída junto) já volta ausente do disco (`lib/mapFile.ts`).
   */
  soIda?: true
  /**
   * MODO POR SAÍDA: como o jogador passa por ESTA saída. Ausente = o modo do
   * pino (`Pin.passagem`), que é o da principal — mapa gravado antes disto
   * abre igual, sem linha de migração (`readPinExits` confere a forma). No
   * mapa do mestre só a saída EXTRA o grava; no recorte do jogador
   * (`lib/fogFilter.ts`) ele vai só quando difere do modo do pino.
   */
  passagem?: ExitPassage
}

/**
 * Os modos que uma saída pode ter por conta própria. O passe fica de fora: o
 * item e as fichas que abrem a catraca são do pino inteiro (`Pin.passe`).
 */
export type ExitPassage = Extract<PinPassage, 'pede' | 'livre' | 'trancada'>

/**
 * ENCRUZILHADA (G8): uma saída EXTRA do pino de viagem. A saída principal
 * continua em `Pin.destino` (e o rótulo dela em `Pin.rotulo`), para mapa
 * gravado antes das encruzilhadas abrir igual; as outras moram aqui, cada uma
 * ligada em mão dupla ao próprio pino par.
 */
export interface PinExit extends PinExitLabel {
  destino: PinDestination
}

/**
 * Como o pino de viagem deixa o jogador passar. Numa mesa de 4 a 7 jogadores
 * espalhados por várias cenas, aprovar cada passagem vira gargalo do mestre:
 * - `pede`: o jogador pede e o mestre decide ("Deixar ir"). É o de sempre;
 * - `livre`: o jogador passa sozinho, e o mestre só lê que ele chegou;
 * - `trancada`: ninguém passa sozinho; o jogador pode pedir ao mestre, que
 *   libera ou não (a menos que o pino seja `mudo`: aí nada chega);
 * - `passe`: crachá, catraca — a ficha com o passe (`Pin.passe`) passa
 *   sozinha, e a sem passe gera o pedido "sem passe" ao mestre. Deixar uma
 *   passar não muda o modo: a catraca continua fechada para as outras.
 * Cada pino do par tem o seu: a porta pode ser livre para ir e trancada para
 * voltar.
 */
export type PinPassage = 'pede' | 'livre' | 'trancada' | 'passe'

/**
 * O que abre um pino no modo `passe`: um ITEM na mochila da ficha (pelo nome,
 * sem ligar para maiúscula e acento — "Crachá") e/ou a MARCA do mestre, as
 * fichas que ele deixou passar por id. Os dois ausentes = ninguém tem passe.
 * NUNCA sai no recorte do jogador (`lib/fogFilter.ts`): diria o que abre a
 * catraca e quem já pode passar.
 */
export interface PinPass {
  /** Nome do item que abre. `undefined` === o passe não pede item. */
  item?: string
  /** Ids das fichas marcadas. `undefined` === nenhuma marcada — sem linha de
   *  migração: quem lê do disco é `readPinPass` (`lib/pinPass.ts`), que
   *  confere `item` e `fichas` juntos. */
  fichas?: string[]
}

/**
 * POR QUE a passagem trancada não deixa passar. A AUSÊNCIA é "Está trancada"
 * (a chave, o de sempre); os outros dizem ao jogador que não é questão de
 * achar a chave. Lista curta de propósito: texto livre do mestre seria mais
 * um lugar para escapar o que ele não quer contar.
 */
export type PinBlockReason = 'desabou' | 'alagada' | 'em-chamas' | 'sem-energia'

/**
 * CABINE DE TRANSPORTE, como a PARADA a diz ao jogador: a cabine está `aqui`;
 * está aqui mas `ocupada` (alguém embarcou e espera o mestre); não está e
 * esta parada já a `chamada`; ou está `longe` — nunca qual cabine é, em que
 * parada ela está nem quem está dentro. A cabine mora na aventura (`lib/cabine.ts`).
 */
export type CabineNaParada = 'aqui' | 'ocupada' | 'longe' | 'chamada'

/**
 * Símbolo desenhado DENTRO da cabeça do pino, no lugar do glifo. Os seis que o
 * usuário pediu: o mestre crava "aqui tem um baú" e "aqui tem uma armadilha" e
 * enxerga a diferença no mapa, sem abrir os dois para lembrar qual é qual.
 *
 * O campo é OPCIONAL no `Pin` de propósito: a AUSÊNCIA é o padrão, e ausente
 * desenha exatamente o pino de hoje ("!" ou "?"). Mapa salvo antes deste campo
 * abre com a cara que tinha — mesma regra de `locked` e de `FloorPiece.fillColor`.
 */
export type PinIcon = 'bau' | 'armadilha' | 'chave' | 'perigo' | 'escada' | 'agua' | 'item'

/**
 * ITEM PEGÁVEL: o pino (ou o objeto no chão, `Prop.item`) é uma coisa que o
 * jogador pode pegar ("Chave do Escudo"). `nome` é o que vai para a mochila;
 * `livre` = "Pega direto", sem pedir ao mestre. Ausente (e `livre` ausente) é
 * o de sempre — pino que só se lê, e "pede ao mestre" —, sem migração: mapa
 * salvo antes do campo abre igual.
 *
 * ITEM NO MAPA (entrega 5): os dados do acervo (`DadosDoItem`) vão junto —
 * imagem por referência de mídia, descrição, categoria, preço, quantidade —, e
 * pegar os leva inteiros para a mochila. O pino "!" com só o nome, de antes,
 * continua valendo: os dados são todos opcionais (`readPinItem`).
 */
export interface PinItem extends DadosDoItem {
  nome: string
  livre?: true
}

/**
 * ACERVO DE ITENS (entrega 4 dos sistemas de RPG): o que um item do acervo do
 * app (`lib/acervoDeItens.ts`) leva consigo quando vai para uma mochila. Tudo
 * opcional: o item pego de um pino ("!") continua só com id e nome, e a
 * mochila gravada antes abre igual (`readCarriedItems`). É o molde que o item
 * no mapa (entrega 5: pino ou imagem de item) deve reusar.
 */
export interface DadosDoItem {
  /** O item do acervo de onde veio (`ItemDoCatalogo.id`): dar de novo o mesmo, empilhável, soma. */
  itemId?: string
  /**
   * Referência de mídia (`midia:<id>`, `lib/midia.ts`), que o jogador busca por
   * URL da sala. Nunca a imagem embutida: a mochila vai em todo snapshot.
   */
  imagem?: string
  descricao?: string
  /** Arma, Armadura, Consumível… — a lista editável do acervo. */
  categoria?: string
  /** Preço em berries (loja), inteiro de 0 para cima. */
  preco?: number
  /** Quantos estão nesta vaga; ausente = 1. Passa de 1 só no empilhável. */
  quantidade?: number
  /** O item empilha: o mesmo `itemId` dado de novo soma em `quantidade` em vez de abrir outra vaga. */
  empilhavel?: true
  /**
   * ITEM QUE ILUMINA (pedido de 18/11/2026: "na criação do item dê para
   * colocar se o item ilumina ou não, qual cor e quanto"): no chão ele clareia
   * em volta; na mochila, só aceso (`CarriedItem.acesa`), e a luz anda com a
   * ficha. A luz não é gravada no mapa: nasce na leitura (`lib/luzDoItem.ts`).
   * Ausente = não ilumina, sem migração.
   */
  luz?: LuzDoItem
  /**
   * MUNIÇÃO (pedido de 16/11/2026): as munições que a arma de fogo do Acervo
   * aceita, copiadas ao ser dada — id do item de Munição e o nome. A vaga
   * leva a lista porque o app do jogador não vê o Acervo do mestre: assim ele
   * vê "Balas de prata" na mira mesmo com 0. Ausente = a vaga não declara (a
   * batalha cai no Acervo de agora, `lib/batalha/municoesDoAcervo.ts`). Desde
   * 18/11/2026 a lista anda por toda porta do item (chão, baú, loja, mochila).
   */
  municoes?: { itemId: string; nome: string }[]
  /**
   * EFEITO DO ITEM (Fase 7 de docs/design/habilidades/SISTEMA.md §5.1): as
   * MESMAS peças da técnica (`mecanica`, lidas por `lerMecanica`), quanto
   * gasta e onde vale. Vai com a cópia dada, como a luz e as munições, e fica
   * no mapa do mestre: o recorte do jogador tira o campo e deixa só a frase
   * (`efeitoResumo`, decisão C8). Ausente = item sem efeito, sem migração.
   */
  efeito?: EfeitoDoItem
  /** A frase do efeito ("Cura 100 de HP. Gasta 1."), até 200 letras numa linha: o que o jogador lê na vaga. */
  efeitoResumo?: string
  /**
   * REQUISITOS (fase A de docs/design/habilidades/REQUISITOS.md §3.2): o bloco do item do Acervo,
   * copiado como o `efeito` ("Atualizar as cópias"); o host lê da cópia dele. Opaco aqui; quem lê é
   * `lerRequisitos` (lib/batalha/requisitos/ler.ts). Ausente = sem requisito, sem migração.
   */
  requisitos?: RequisitosNaVaga
  /**
   * SISTEMA DE ITENS REFEITO (docs/design/itens-rework/PLANO.md §1.3): o tipo do item do Acervo,
   * copiado como o nome e a foto (cópia de exibição, só derivada do Acervo). Ausente = vaga de antes
   * da conversão (o leitor não inventa; quem preenche é `lib/itens/conversao/`).
   */
  tipo?: TipoDoItem
  /**
   * A REGRA do item em instantâneo (A1 do plano): os blocos, sem a imagem, para o Worker do Lobby,
   * que roda a batalha do treino sem o Acervo. Só o app do mestre escreve. Ausente = sem instantâneo.
   */
  regra?: RegraDaVaga
  /**
   * O texto que o mestre editou só nesta vaga (A4 do plano): o nome ou a descrição de antes, quando
   * diferiam do Acervo. Mostrado embaixo do item. Só o mestre escreve. Ausente = nenhum.
   */
  notaDaVaga?: string
}

/** O bloco de requisitos guardado no item e na vaga: JSON puro (a vaga viaja como JSON da nuvem, como as peças do efeito). */
export type RequisitosNaVaga = { [chave: string]: ValorDasPecas }

/**
 * O que o item faz (SISTEMA.md §5.1). `mecanica` fica opaca aqui (como a do
 * cartão da ficha, `MecanicaGuardada`): quem usa relê pelas peças. `gasta`:
 * 'um' tira 1 da pilha a cada uso (poção), 'nada' não acaba (amuleto).
 * `type` (não `interface`): viaja como JSON da nuvem, como a luz.
 */
export type EfeitoDoItem = {
  mecanica: PecasDoEfeito
  gasta: 'um' | 'nada'
  onde: 'sempre' | 'soNaBatalha' | 'soFora'
}

/** As peças guardadas do efeito: JSON puro (a vaga viaja como JSON da nuvem, `lib/nuvem/json.ts`). */
export type PecasDoEfeito = { [chave: string]: ValorDasPecas }
export type ValorDasPecas = null | boolean | number | string | ValorDasPecas[] | { [chave: string]: ValorDasPecas }

/**
 * A luz que o item dá: o tom, o alcance em casas da grade, a força (0 a 1) e
 * se treme como fogo. `type` (não `interface`): a mochila viaja como JSON da
 * nuvem (`lib/nuvem/json.ts`), e só o alias aceita a assinatura de índice.
 */
export type LuzDoItem = {
  /** `#rrggbb`. A luz entra multiplicando o mapa: tom forte escurece o chão (`lib/luzDoFogo.ts`). */
  cor: string
  /** Do meio do item (ou da ficha que o leva) até onde a luz chega, em casas. */
  alcanceEmCasas: number
  /** Quanto do claro entra no centro, de 0,1 a 1. */
  forca: number
  /** "Crepita como fogo": o claro treme. Ausente = parado. */
  crepita?: true
}

/**
 * Um item na mochila da ficha. `id` é o id do pino de onde ele saiu (ou um id
 * novo, quando o mestre deu do acervo) — único no mapa, e a ficha que viaja
 * entre cenas leva a mochila junto. A mochila é o INVENTÁRIO do personagem:
 * a ficha de personagem lê a do token ligado a ela (`Token.characterId`).
 */
export interface CarriedItem extends DadosDoItem {
  id: string
  nome: string
  /**
   * ITEM QUE ILUMINA: a vaga está acesa (o "Acender" da mochila, do mestre ou
   * do dono). Só vale com `luz`; a luz anda com a ficha. Largar no chão, dar ou
   * trocar o item não leva o aceso. Ausente = apagada, sem migração.
   */
  acesa?: true
  /**
   * SISTEMA DE ITENS REFEITO (PLANO §1.3): a arma, o arremesso ou o equipamento está em uso. O limite
   * é o "Armas por batalha" da ficha (uma pilha de granadas conta 1, decisão 5). Ausente = guardado.
   */
  equipado?: true
  /**
   * Rodada 3 (28/11/2026): a ARMA PADRÃO, a que a técnica com "Dano da Arma" usa quando há mais de uma
   * equipada (o toque "Arma padrão" no cartão da arma equipada). Só vale na vaga equipada; uma por mochila;
   * guardar tira. Ausente = nenhuma marcada: vale a primeira equipada.
   */
  armaPadrao?: true
  /** O pente carregado (só De fogo e Híbrida): que bala e quantas. As do pente não contam na vaga da munição. Ausente = vazio. */
  pente?: PenteDaVaga
}

/**
 * FECHADURA COM SEGREDO — como o jogador entra com a combinação no cartão:
 * `teclado` (digita, aceita letras) ou `volantes` (gira uma rodinha de 0 a 9
 * por casa).
 */
export type PinLockForm = 'teclado' | 'volantes'

/**
 * A fechadura como o MESTRE a grava. Mora só no mapa do mestre: o recorte do
 * jogador (`lib/fogFilter.ts`) nunca a copia, e quem confere a tentativa é o
 * host (`net/hostSession.ts`). Ver `lib/pinLock.ts`.
 */
export interface PinLock {
  /** A combinação. Conferida sem espaço, traço, ponto, barra nem caixa (`normalizeLockAnswer`). */
  resposta: string
  forma: PinLockForm
  /** Um jogador acertou. Ausente = fechada, sem linha de migração; do disco só `true` volta (`readPinLock`). */
  aberta?: true
  /** Id da parede-porta DESTA cena que acertar destranca junto (não abre: só destranca). Ausente = nenhuma, sem linha de migração. */
  abrePorta?: string
}

/**
 * O que o JOGADOR sabe da fechadura fechada: a forma e, SÓ nos volantes,
 * quantas casas ela tem — o que qualquer um vê olhando um cadeado de volantes.
 * O teclado não mostra o tamanho da senha, então ele nem viaja. Nunca a
 * resposta nem a porta ligada. Montado por `lib/fogFilter.ts`; o mestre nunca grava.
 */
export type PinLockPublic = { forma: 'teclado' } | { forma: 'volantes'; casas: number }

/**
 * COLEÇÃO DE PISTAS — o pino é a peça `parte` de `total` da coleção `nome`
 * ("Letreiro", peça 5 de 12). Mora só no mapa do mestre: o recorte do jogador
 * (`lib/fogFilter.ts`) nunca a copia. Quem lê o cartão ganha a peça, e o host
 * (`net/hostSession.ts`) manda ao jogador só o nome, o total e as peças que
 * ELE tem; `inteira` só vai com todas juntas. Ver `lib/colecao.ts`.
 */
export interface PinColecao {
  nome: string
  /** Número desta peça, de 1 a `total`. */
  parte: number
  total: number
  /**
   * A frase ou o item inteiro, lido por quem juntar todas. Ausente = só a
   * contagem, sem linha de migração: quem confere a forma do disco é
   * `readPinColecao` (`lib/colecao.ts`), chamada por `lib/mapFile.ts`.
   */
  inteira?: string
}

/**
 * DE ONDE VEM O TEXTO de uma coisa do mapa ligada ao Prelúdio (P3 do estudo
 * de 15/11): o verbete e a seção. O texto mora no Prelúdio e é editado só lá;
 * a coisa do mapa aponta. Hoje só o pino (`Pin.fonte`); objeto, sala e desafio
 * ganham o mesmo campo, uma fatia cada.
 *
 * Só do mestre: NUNCA sai no recorte do jogador (`pinForPlayer` é lista do que
 * vai, e este campo não está nela). O texto que o jogador lê continua sendo o
 * `description` do pino, que a janela do mapa mantém em dia com a seção já
 * passada pelo limpador do pacote do jogador (`lib/preparo/pinoLigado.ts`):
 * sem bloco de segredo, sem link da mesa; seção que virou segredo vira "Texto
 * indisponível.". O `description` é também a CÓPIA DE RESERVA: com o Prelúdio
 * fechado (outro PC, chave desligada) ou o verbete apagado, o jogador lê o que
 * estava. Ausente = o pino de sempre, com texto próprio — sem migração. O
 * disco só aceita a forma certa (`readFonteNoPreludio`, `lib/mapFile.ts`).
 */
export interface FonteNoPreludio {
  /** O verbete (`preparo/verbetes/<id>.json`). */
  verbeteId: string
  /** A forma do verbete onde a seção mora (Dia/Noite). */
  formaId: string
  secaoId: string
  /** Cópia do nome do verbete e do título da seção: o mestre reconhece a ligação com o Prelúdio fechado. */
  verbete: string
  secao: string
}

/**
 * Ponto de interesse cravado pelo mestre. O jogador toca o pino no mapa e lê o
 * cartão: imagem em cima, descrição embaixo.
 *
 * `image` guarda a imagem EM DATA URL (`data:image/...;base64,...`), nunca um
 * caminho do disco — é a única forma de o cartão chegar ao jogador sem abrir o
 * computador do mestre (o recorte de `lib/fogFilter.ts` recusa qualquer valor
 * que não comece em `data:image/`). `null` = cartão sem foto: o jogador vê o
 * cartão compacto, só com a cabeça do pino, o texto e os botões
 * (`player/PlayerPinCard.tsx`).
 */
export interface Pin extends PlayerSecret, NoPiso, NaCamada {
  id: string
  x: number
  y: number
  /**
   * Só no pino de minigame DERIVADO do desafio (`lib/desafios.ts`): o giro do
   * selo em graus (`Desafio.angulo`). Ausente = 0. Vai ao jogador (é forma, como `escala`).
   */
  anguloDoSelo?: number
  kind: PinKind
  /**
   * Símbolo dentro da cabeça. `undefined` === sem símbolo: o pino desenha o
   * glifo de `kind`, que é a cara de todo pino já gravado. Sem migração.
   */
  icon?: PinIcon
  /** O que o jogador lê no cartão. Vazio = o mestre ainda não escreveu nada. No pino ligado ao Prelúdio (`fonte`), a cópia em dia da seção. */
  description: string
  /** PINO LIGADO AO PRELÚDIO (P3): o verbete e a seção de onde vem o texto. Ver `FonteNoPreludio`. */
  fonte?: FonteNoPreludio
  /**
   * "!" CENÁRIO (P4): quando o texto abre para o jogador (`lib/cenarioDoPino.ts`).
   * Ausente = "Ao tocar", o "!" de sempre — sem migração. Só do mestre: NUNCA
   * sai no recorte (a névoa aplica a regra e manda só o resultado).
   */
  quando?: QuandoDoCenario
  /** Só com `quando: 'chegar'`: a quantas casas abre. Ausente = `CHEGAR_CASAS_PADRAO`. Só do mestre. */
  chegarCasas?: number
  /**
   * SÓ NO RECORTE DO JOGADOR: "!" Ao chegar ainda não lido, com o texto
   * chegando agora — a tela dele abre a revelação sozinha, uma vez. O mestre
   * nunca grava este campo.
   */
  abreAoChegar?: true
  /**
   * "?" FALAS E PISTAS (P5): as entradas, cada uma oculta até o mestre dizer
   * (`lib/falasDoPino.ts`). Ausente = o "?" de sempre: o `description` é uma
   * entrada livre, sem migração. Só do mestre: NUNCA sai no recorte.
   */
  falas?: FalaDoPino[]
  /**
   * SÓ NO RECORTE DO JOGADOR: as entradas do "?" ditas a ELE ou livres, em
   * ordem. Nunca a contagem das ocultas. O mestre nunca grava este campo.
   */
  falasVisiveis?: FalaParaJogador[]
  /**
   * NOME DO LOCAL ("Base da Marinha"): o que distingue sete "?" iguais no
   * editor — desenhado ao lado do pino e na lista "Pinos" — e o título que o
   * jogador lê no painel da revelação. Chega ao jogador SÓ junto com a
   * descrição (`lib/fogFilter.ts`): pino longe, sem texto, vai sem nome.
   * Ausente = sem nome, o pino de sempre — sem migração. O disco só aceita
   * texto não vazio, aparado e com até `PIN_NOME_MAX_LENGTH` letras
   * (`lib/mapFile.ts`). A antiga "Nota do mestre" do pino saiu em 09/10/2026
   * (decisão do usuário): o disco a descarta ao abrir.
   */
  nome?: string
  image: string | null
  /** Pino não pode ser movido/editado. `undefined` === false — sem migração. */
  locked?: boolean
  /** Não renderiza NO EDITOR (organização de cena do mestre). `undefined` === false. */
  hidden?: boolean
  /**
   * Só do pino de viagem: a cena e o pino par para onde ele leva. Ausente ou
   * `null` = pino ainda não ligado; mapa salvo antes deste campo abre igual (a
   * migração de `lib/mapFile.ts` confere a forma). NUNCA sai no recorte do
   * jogador (`lib/fogFilter.ts`): revelaria que a outra cena existe.
   */
  destino?: PinDestination | null
  /**
   * Só do pino de viagem: a TRANSIÇÃO ESPECIAL (animação 3D, `transicoes/`)
   * que o jogador vê ao atravessar. Ausente = sem animação, como sempre — sem
   * migração. O disco só aceita id do catálogo e duração dentro do teto.
   */
  transicao?: TransicaoEscolhida
  /**
   * Só do pino "!" com imagem: a ANIMAÇÃO DO CENÁRIO (`cenario/`), a imagem
   * animada que o jogador vê ao abrir o cartão. Ausente = o cartão de sempre —
   * sem migração. O disco só aceita a forma do catálogo (`parseCenario`).
   */
  cenario?: CenarioDoPino
  /**
   * Só do pino de viagem: se o jogador pede, passa livre ou encontra trancado.
   * `undefined` === 'pede' — todo pino gravado antes deste campo continua
   * pedindo ao mestre, sem migração. Ao contrário de `destino`, SAI no recorte
   * do jogador: o cartão dele precisa saber se oferece "Passar", "Pedir para
   * passar" ou "Está trancada", e o modo não diz nada da outra cena.
   */
  passagem?: PinPassage
  /**
   * Só do pino de viagem TRANCADO: o mestre desligou "Aceita tentativas". Mudo,
   * o jogador lê "Está trancada" sem botão e nenhum pedido chega ao mestre.
   * Ausente = aceita: o jogador pode "Pedir ao mestre" e o mestre responde
   * "Liberar uma vez", "Passar para pede" ou "Não". Sai no recorte do jogador
   * só no pino trancado (o cartão precisa saber se oferece o botão). O disco
   * só aceita `true` (`lib/mapFile.ts`).
   */
  mudo?: true
  /**
   * Só do pino de viagem trancado: o motivo ("Desabou", "Alagada"...).
   * Ausente = "Está trancada", o de sempre — sem migração. Fica gravado se o
   * mestre reabrir o pino (volta junto quando ele tranca de novo), mas só SAI
   * no recorte do jogador enquanto a passagem é `trancada` (`lib/fogFilter.ts`).
   */
  motivo?: PinBlockReason
  /**
   * Só do pino de viagem no modo `passe`: o item e as fichas que passam sem
   * pedir. Ausente = ninguém tem passe (todo pedido vai ao mestre como "sem
   * passe"). Sem migração: mapa salvo antes do campo abre igual. Ao contrário
   * de `passagem`, NUNCA sai no recorte do jogador.
   */
  passe?: PinPass
  /**
   * BARRA DO JOGADOR — só existe no RECORTE, nunca no mapa do mestre nem no
   * disco: um jogador desta cena barrou a passagem deste lado (a barra mora na
   * sessão do host, `net/hostSession.ts`). Chega a quem joga nesta cena e vê o
   * pino, para o cartão dizer "barrada" e oferecer "Tirar a barra"; quem está
   * na cena do outro lado não recebe nada (`lib/fogFilter.ts`). `undefined` ===
   * sem barra; nunca vem do disco, então sem linha de migração.
   */
  barradaDaqui?: true
  /**
   * Só do pino de viagem com VÁRIAS saídas: como o mestre chama a saída
   * principal (a de `destino`) — "Porta da cripta". Ausente = sem nome; o
   * jogador lê "Saída 1". Não sai no recorte do jogador: vai dentro de `escolhas`.
   */
  rotulo?: string
  /**
   * Só do pino de viagem: as saídas além da principal. Ausente ou vazio = o
   * pino de uma saída de sempre. NUNCA sai no recorte do jogador (leva destino).
   */
  saidas?: PinExit[]
  /**
   * Só do pino de viagem: é a CHEGADA OCULTA de uma ligação de MÃO ÚNICA
   * (alçapão, teleporte, porta que fecha atrás). O mestre marca "Mão única"
   * no pino de ORIGEM e é o par, aqui, que ganha a marca. A ligação continua
   * gravada nos dois lados (a mão dupla segue sabendo quem é o par), mas o
   * jogador nunca recebe este pino (`lib/fogFilter.ts`), o host recusa pedido
   * de viagem por ele (`net/hostSession.ts`) e o painel diz "Só chegada".
   * Ausente = o par de sempre, visível e de mão dupla — sem migração. O disco
   * só aceita `true` (`lib/mapFile.ts`).
   */
  soChegada?: true
  /**
   * Só do pino de viagem: o pino é a PASSAGEM de uma escada — o "Leva a…" da
   * escada `escadaId` desta cena (`lib/stairTravel.ts`). Não se desenha nem
   * entra em lista: o mestre vê a escada, o jogador toca a escada. Mora na
   * boca dela e anda junto quando a escada é arrastada. Ao jogador SÓ vai
   * junto com a escada (`lib/fogFilter.ts`): escada escondida, pino escondido.
   * Ausente = o pino de sempre, sem migração.
   */
  escadaId?: string
  /**
   * PINO PRESO A UMA FICHA (navio, carroça, elevador): o id da ficha DESTA
   * cena que o pino acompanha. Quando a ficha anda, o pino anda o mesmo tanto
   * (`lib/pinAttach.ts`, chamado de `setTokenPosition` e `moveAreaSelection`),
   * e a viagem por ele segue valendo, do lugar novo. Ausente = pino parado, o
   * de sempre — sem migração. Ficha que saiu da cena deixa o pino onde está.
   *
   * NUNCA sai no recorte do jogador (`lib/fogFilter.ts`), e o pino preso só
   * sai quando a ficha dele também sai: preso, o pino conta onde a ficha está,
   * então segue a visão da ficha, não a memória do explorado.
   */
  presoA?: string
  /**
   * MARCO ("todos veem"): o pino chega ao jogador mesmo na névoa, sem ele ter
   * visto ou explorado o lugar — o Templo que a cidade inteira conhece. Só o
   * pino atravessa: o que está em volta continua preto. Não fura nada que o
   * mestre esconde (oculto, zona oculta, sala secreta, teto, "Só estes").
   * Ausente = o pino de sempre, que só aparece à vista ou explorado. O disco
   * só aceita `true` (`lib/mapFile.ts`); o campo não vai ao jogador.
   */
  marco?: true
  /**
   * LER SÓ DE PERTO: a quantas casas uma ficha do jogador precisa estar (e
   * enxergando o pino) para o texto e a imagem entrarem no pacote. Longe, o
   * jogador recebe o pino com `longe` e sem descrição — nem o "Revelar planta"
   * entrega o que está escrito (`lib/fogFilter.ts`). Inteiro de
   * `PIN_LER_DE_PERTO_MIN` a `PIN_LER_DE_PERTO_MAX`; ausente = lê de onde vir o
   * pino, como sempre. O campo não vai ao jogador.
   */
  lerDePerto?: number
  /**
   * SÓ O CÍRCULO, SEM HASTE: o pino aparece só com a cabeça (o círculo com o
   * glifo ou o ícone), sem a haste escura embaixo. É só forma: a ponta continua
   * em `x`/`y` e a cabeça fica exatamente onde estava — ligar e desligar não
   * move nada, e névoa, "ler de perto" e viagem medem do mesmo ponto. O toque
   * acompanha o desenho (só a cabeça, `lib/pins.ts`). Ausente = o pino de
   * sempre, com haste, sem migração. O disco só aceita `true`
   * (`lib/mapFile.ts`). VAI ao jogador (`lib/fogFilter.ts`): o mapa dele usa o
   * mesmo desenho e o mesmo toque, e a marca não conta nada da cena.
   */
  semHaste?: true
  /**
   * COR DO PINO (fatia 14): pinta a cabeça (`#rrggbb`, minúsculo). O glifo, o
   * símbolo e o contorno trocam sozinhos para tinta clara ou escura pelo
   * contraste (`pixi/drawPins.ts`). Ausente = o latão de sempre, sem migração.
   * O disco só aceita hex válido (`lib/mapFile.ts`). VAI ao jogador
   * (`lib/fogFilter.ts`): é forma, não conta nada da cena.
   */
  cor?: string
  /**
   * TAMANHO DO PINO (fatia 14): multiplica o desenho e o toque, de 0,5 a 3
   * (`PIN_ESCALA_MIN`/`PIN_ESCALA_MAX`, `lib/pins.ts`). A ponta continua em
   * `x`/`y`. Ausente = 1, o tamanho de sempre; o disco grava só valor na faixa
   * e diferente de 1. VAI ao jogador, como a cor.
   */
  escala?: number
  /**
   * SÓ NO RECORTE DO JOGADOR: o pino é "só de perto" e a ficha dele está
   * longe, então a descrição e a imagem ficaram no host. O cartão diz "Chegue
   * mais perto para ler". O mestre nunca grava este campo.
   */
  longe?: true
  /**
   * SÓ NO RECORTE DO JOGADOR: o pino chegou SÓ por ser marco — não está à
   * vista nem explorado. Ver o Templo de longe não é estar lá: a passagem não
   * vale daqui (o host recusa em `validTravel`) e o cartão não oferece o
   * botão. O mestre nunca grava este campo.
   */
  soMarco?: true
  /**
   * Só do pino de viagem: "Dá vista (N casas)" — grade, fresta, boca do poço.
   * Com a ficha encostada, o jogador espia o outro lado da saída PRINCIPAL por
   * alguns segundos, até N casas em volta do pino par, sem guardar na memória
   * (`lib/espiar.ts`). Ausente = não dá vista, que é todo pino gravado antes
   * deste campo. SAI no recorte do jogador: o cartão precisa oferecer "Espiar",
   * e o número de casas não diz nada da outra cena.
   */
  daVista?: number
  /**
   * SÓ NO RECORTE DO JOGADOR, e só quando o pino tem mais de uma saída: o id e
   * o rótulo de cada uma, na ordem (a principal primeiro). O mestre nunca grava
   * este campo; `lib/fogFilter.ts` o monta a partir de `rotulo` e `saidas`.
   */
  escolhas?: PinExitLabel[]
  /**
   * ITEM PEGÁVEL (pino "!"/"?", nunca o de viagem): o que o jogador pega com
   * "Pegar". Pego, o pino sai do mapa e o item vai à mochila da ficha dele.
   * Ausente = pino que só se lê. Sai no recorte do jogador (o cartão precisa
   * do nome e de saber se pede ao mestre), sempre numa cópia limpa.
   */
  item?: PinItem
  /**
   * SÓ NO RECORTE DO JOGADOR, e só no pino de viagem que é parada de uma
   * cabine (elevador, cesto): se a cabine está nele. O mestre nunca grava este
   * campo (a cabine mora na aventura); o host o monta a cada envio
   * (`comCabineParaJogador`, `lib/fogFilter.ts`) e `lib/mapFile.ts` o apaga
   * de um arquivo que o traga.
   */
  cabine?: CabineNaParada
  /**
   * ESTADO DO MUNDO — a `passagem` do pino obedece a um estado da aventura.
   * Trocar o valor grava o efeito em `passagem`. NUNCA sai no recorte do
   * jogador (`pinForPlayer` é lista do que vai). Ausente = pino de sempre.
   */
  porEstado?: RegraDeEstado<PinPassage>
  /**
   * CHAVE ABRE PORTA, no pino de viagem TRANCADO: o nome do item da mochila
   * que deixa quem o carrega passar sem pedir ao mestre (`lib/doorKey.ts`).
   * Só do mestre: NUNCA sai no recorte do jogador (`lib/fogFilter.ts`).
   * Ausente = trancado para todos, como sempre. Só vale com `passagem: 'trancada'`.
   */
  abreCom?: string
  /**
   * SÓ NO RECORTE DO JOGADOR: o nome da chave que ELE carrega numa ficha
   * encostada neste pino trancado — o cartão oferece "Usar <chave>". O mestre
   * nunca grava este campo; `lib/fogFilter.ts` o monta, e só para quem tem.
   */
  chave?: string
  /**
   * Só da ALAVANCA ou do MINIGAME: o id da parede-porta DESTE mapa que ela
   * abre ou fecha (a alavanca) ou que abre quando todos passam no desafio (o
   * minigame) — pode ser de outra sala (`lib/lever.ts`). Ausente = pino solto,
   * que não move nada; porta apagada depois vale o mesmo. NUNCA sai no recorte
   * do jogador (`lib/fogFilter.ts`): a porta pode estar atrás da névoa, e o id
   * dela diria que ela existe. Sem migração: mapa antigo não tem nenhum dos dois.
   */
  portaLigada?: string
  /**
   * Só da ALAVANCA (pedido de 08/12/2026): o id da ÁGUA deste mapa cujo nível
   * ela troca (Baixa ↔ Alta). Uma alavanca liga a uma porta OU a uma água:
   * escolher uma limpa a outra (`lib/lever.ts`). NUNCA sai no recorte do
   * jogador, como `portaLigada`. A 0.6.30 ignora: a alavanca fica solta.
   */
  aguaLigada?: string
  /**
   * Só do MINIGAME: o desafio inteiro do jogo escolhido — a dança (NPC, fala,
   * música, nota mínima, prêmio e consequência) ou a pesca (NPC, fala, lago,
   * como começa, lances, prêmio e consequência) ou o tiro (NPC, fala, barraca,
   * como começa, tentativas, dificuldade, meta, prêmio e consequência). Lido campo a campo do disco
   * (`lib/mapFile.ts`); pino de minigame sem ele recebe `MINIGAME_PADRAO` (a
   * dança). NUNCA sai no recorte do jogador (`lib/fogFilter.ts`): o prêmio e
   * a consequência são do mestre, e o convite leva aos chamados só o que eles
   * precisam. Sem migração: mapa antigo não tem.
   */
  minigame?: MinigameDoPino
  /**
   * SÓ NO RECORTE DO JOGADOR, e só no pino de minigame: o jogo e como ele
   * começa (`{ jogo, entrada }`), para o cartão saber se oferece "Pescar" ou
   * avisa que o mestre chama. `lib/fogFilter.ts` o monta a partir de
   * `minigame`; o mestre nunca o grava e `lib/mapFile.ts` o apaga de um
   * arquivo que o traga.
   */
  minigameVisivel?: MinigameVisivel
  /**
   * FECHADURA COM SEGREDO, de qualquer tipo de pino. Fechada, o cartão do
   * jogador pede a combinação e o pino de viagem não deixa passar. NUNCA sai no
   * recorte do jogador. Ausente = sem fechadura, sem migração.
   */
  segredo?: PinLock
  /**
   * SÓ NO RECORTE DO JOGADOR, e só com a fechadura fechada: forma e, nos volantes, casas.
   * `lib/fogFilter.ts` o monta a partir de `segredo`; o mestre nunca o grava.
   * Chamava `fechadura` até 01/12/2026: renomeado para não se confundir com
   * `DoorState.fechadura`, o minigame da porta (docs/design/fechaduras/PLANO.md, G3b).
   */
  segredoPublico?: PinLockPublic
  /**
   * SÓ NO RECORTE DO JOGADOR, e só no pino de UMA saída: o par dela é a
   * chegada oculta (`soChegada`), então não há volta por aqui. O cartão mostra
   * "Só ida" e a pergunta avisa antes de o jogador cair. É um booleano e nada
   * mais: o destino continua fora do recorte. Quem monta é o host, que enxerga
   * a outra cena (`oneWayExitsOf` em `lib/pinTravel.ts`); o mestre nunca grava.
   * Numa encruzilhada o aviso vai por saída, em `escolhas[].soIda`.
   */
  semVolta?: true
  /**
   * COLEÇÃO DE PISTAS, de qualquer tipo de pino: esta é uma peça. NUNCA sai no
   * recorte do jogador. Ausente = pino avulso, sem migração.
   */
  colecao?: PinColecao
  /**
   * LOJA COM PREÇOS (pino "!"/"?", nunca o de viagem nem a alavanca): as
   * mercadorias da banca, na ordem do mestre. O jogador vê a lista no cartão e
   * toca "Quero", que vira pedido ao mestre (`net/hostSession.ts`). Sai no
   * recorte só como `lib/loja.ts` a monta (lista do que vai). Ausente = sem
   * loja, sem migração.
   */
  loja?: LojaItem[]
  /**
   * CABINE CONTÍNUA (paternoster). No pino "!"/"?": o id do PRÓXIMO pino desta
   * cena; no pino de viagem: o id do PAR em outra cena. A cada "Avançar
   * esteiras" (e a cada "Próximo apito"), a ficha parada na casa deste pino é
   * levada até lá (`lib/cabins.ts`). Ausente = pino sem cabine, sem migração;
   * o disco só aceita texto não vazio (`readCabin`). NUNCA sai no recorte do
   * jogador (`lib/fogFilter.ts` copia o pino por lista do que vai): diria onde
   * fica a próxima parada antes de ele chegar lá. Não confundir com `cabine`,
   * a CABINE DE TRANSPORTE chamada pelo jogador, que mora na aventura.
   */
  cabineContinua?: string
}

/**
 * Uma mercadoria da banca. `preco` tem três formas (`lib/loja.ts`, que converte
 * o texto livre antigo na leitura): '' segue o Acervo (a digitada sai grátis),
 * só dígitos = preço próprio em berries, outro texto = preço antigo que o mestre
 * confere ("uma vela"). `estoque`: quantas restam; ausente = sem conta
 * (não acaba), 0 = acabou. "Vender" tira um (`lib/loja.ts`).
 */
export interface LojaItem {
  id: string
  nome: string
  preco: string
  /**
   * Ausente = sem conta, sem linha de migração: a loja inteira é lida item a
   * item por `lerLojaDoArquivo` (`lib/loja.ts`), que deixa o estoque torto ausente.
   */
  estoque?: number
  /**
   * UMA PORTA PARA CRIAR ITEM (Fase 5 da melhoria geral): a coisa do Acervo
   * que a mercadoria vende, copiada quando o mestre a escolheu. Vendida, chega
   * inteira na mochila (foto, pilha, `itemId`) pela regra do "Dar a…", e o
   * `preco` em número dela sai da bolsa de quem comprou. Ausente = mercadoria
   * digitada, como antes: só o nome, e o preço em texto não cobra nada.
   */
  acervo?: DadosDoItem & { itemId: string }
}

/**
 * "MOSTRAR AGORA A…": o cartão de um ponto de interesse que o mestre abre
 * direto na tela de um jogador. É só o conteúdo do cartão — sem posição (o
 * pino pode estar onde o jogador nunca viu), sem destino e sem regra do
 * mestre. Quem monta é `pinCardForPlayer` (`lib/fogFilter.ts`); só "!" e "?"
 * viram cartão mostrado — viagem e alavanca nunca.
 */
export interface PinCard {
  id: string
  kind: Extract<PinKind, 'exclamacao' | 'interrogacao'>
  icon?: PinIcon
  description: string
  image: string | null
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

/**
 * Vida no token — a barra fina SOB ele no mapa ("ninguém sabe quanto falta
 * para o monstro cair sem o mestre narrar").
 *
 * Desde a fatia 10 (decisão D) a barra do MESTRE lê a ficha do sistema ligada
 * ao token (`lib/vidaDaFicha.ts`), e este formato só viaja ao JOGADOR: o
 * recorte (`lib/fogFilter.ts`) põe aqui a PROPORÇÃO, em centésimos. A vida que
 * o mestre digitava no token antes da fatia 9 fica no arquivo sem uso (4.4).
 */
export interface TokenHealth {
  /** Agora, de 0 a `max` (no jogador, centésimos). */
  current: number
  /** Cheia, 1 ou mais (no jogador, 100). */
  max: number
  /**
   * Na vida antiga do token: a escolha "Jogadores veem a barra", hoje sem uso.
   * No que chega ao jogador, sempre `true`. Quem vê é a regra da decisão 4.3
   * (`barraVistaPeloJogador`).
   */
  shownToPlayers: boolean
}

/**
 * Condição de mesa marcada NA FICHA pelo mestre. Lista curta e fechada de
 * propósito — é o que se marca no meio da luta com um clique, não um campo
 * livre. Rótulos, pastilhas e a ordem moram em `lib/tokenConditions.ts`.
 *
 * `lento` (Fase 3, 15/11/2026): anda metade do passo da cena
 * (`passoMaximoDaFicha` em `lib/movementRules.ts`). App de antes dele lê o
 * mapa e só não mostra a pastilha (`isTokenCondition`).
 */
export type TokenCondition = 'envenenado' | 'caido' | 'dormindo' | 'atordoado' | 'invisivel' | 'lento'

/**
 * PRAZO DE UMA CONDIÇÃO NA FICHA (Fase 3, 15/11/2026): quantos turnos a
 * pastilha de mesmo nome ainda dura e, se for o caso, quanta vida ela tira por
 * turno ("Envenenado 3 turnos, 4 de vida por turno"). Casa com a pastilha (de
 * fábrica ou criada) pelo NOME, sem acento nem caixa. Quem conta os turnos e
 * a regra inteira: `lib/prazoDaCondicao.ts`.
 */
export interface PrazoDeCondicao {
  /** O nome da condição como a pessoa lê ("Envenenado"). */
  nome: string
  /** Turnos que faltam, inteiro de 1 em diante. Chegou a 0, a condição sai da ficha. */
  turnos: number
  /** Vida tirada a cada turno, inteiro de 1 em diante; ausente = não tira vida. */
  porVez?: number
}

/**
 * CONDIÇÃO CRIADA PELO MESTRE (pedido de 09/11/2026): nome, cor e desenho
 * escolhidos por ele, além das cinco de fábrica. Leitura, biblioteca de
 * desenhos e tetos moram em `lib/condicoesProprias.ts`.
 */
export interface CondicaoPropria {
  id: string
  /** O nome que o mestre deu ("Queimando"). */
  nome: string
  /** Cor da pastilha, `#rrggbb` minúsculo. */
  cor: string
  /** Id de um desenho da biblioteca (`SimboloDeCondicao`); desconhecido não vira marca. Com `texto`, é o desenho de reserva. */
  simbolo: string
  /**
   * SÍMBOLO DIGITADO pelo mestre no lugar do desenho: 1 ou 2 caracteres (letra,
   * número ou emoji), contados por grafema. Ausente = vale o desenho. O app de
   * antes deste campo o ignora e mostra o desenho de reserva.
   */
  texto?: string
  /**
   * SISTEMA DE ITENS REFEITO (PLANO §1.5, decisão 10; E4a): o que a condição
   * faz sozinha. Ausente = `'narra'` (sem regra: o mestre narra), como toda
   * condição criada antes deste campo. Catálogo inteiro em `lib/condicoes/catalogo.ts`.
   */
  regra?: RegraDaCondicao
  /** O número da regra: vida tirada no começo de cada vez (`vida`) ou % da cura cortada (`cura`). Ausente = 0. */
  n?: number
  /**
   * O GATILHO (pedido de 26/11): "depois de X turnos" dá as peças em quem está com ela
   * (`lib/condicoes/gatilho.ts`). Ausente = sem gatilho, como toda condição de antes.
   */
  gatilho?: GatilhoDaCondicao
  /*
   * REWORK DAS CONDIÇÕES (docs/design/condicoes-rework/PLANO.md §2, E1): a condição se monta com peças.
   * Todos opcionais e aditivos: a condição de antes continua válida, e a leitura monta as peças dela da
   * `regra`, do `n` e do `gatilho` (`lib/condicoes/montadaDaAntiga.ts`), sem gravar. Com `pecas`, valem
   * as peças, e `regra`, `n` e `gatilho` ficam só para o app de antes. Modelo em `lib/condicoes/modelo.ts`;
   * leitura em `lib/condicoesProprias.ts` (`lerCondicaoPropria`). Qualquer um deles faz o `condicoes.json`
   * sair na versão 2 (`temCampoDoRework`), que o app de antes recusa ler e gravar.
   */
  /** Negativa ou positiva; ausente = negativa. */
  tipo?: TipoDaCondicao
  /** Um dos 10 desenhos novos (`DesenhoNovoDeCondicao`); o `simbolo` guarda o de reserva, que o app de antes desenha. Ausente = vale o `simbolo`. */
  desenho?: DesenhoNovoDeCondicao
  /** As peças (até 10). Lista vazia = a condição só narra. Ausente = montadas da `regra` de antes na leitura. */
  pecas?: readonly PecaDaCondicao[]
  /** Prazo, pilhas e saída; ausente = 3 turnos e "o prazo recomeça" (`PRAZO_PADRAO`). */
  prazo?: PrazoDaCondicao
  /** Os jeitos de sair antes do prazo (até 4); ausente = nenhum. */
  saidas?: readonly SaidaDaCondicao[]
  /** A leitura achou campo torto e o deixou de fora: a frase para o mestre conferir. O editor a apaga ao salvar. */
  confira?: string
  /**
   * CONDIÇÕES PERSONALIZÁVEIS (docs/design/condicoes-personalizaveis/PLANO.md §3 e D8): quem a criou, quando veio
   * de um jogador ("Guardar no catálogo" de um pedido aprovado). Ausente = do Mestre (a aba "Condições do Mestre").
   * Lida em `lerCondicaoPropria` (lib/condicoesProprias.ts); torta some (a condição fica do Mestre).
   */
  origem?: OrigemDaCondicao
}

/** De que jogador e de que ficha a condição veio (`CondicaoPropria.origem`). */
export interface OrigemDaCondicao {
  /** O nome do jogador, como a mesa o vê. */
  jogador: string
  /** A ficha (`Personagem.id`) em que ele a criou. */
  personagemId: string
}

/**
 * O que uma condição do catálogo faz sozinha (PLANO §1.5, decisão 10):
 * `vida` tira N de vida no começo de cada vez de quem está com ela; `cura`
 * corta N% de toda cura que a pessoa recebe; `narra` não faz nada sozinha.
 */
export type RegraDaCondicao = 'vida' | 'cura' | 'narra'

/**
 * OLHOS DO GUARDA — o campo de visão de uma ficha de NPC. É do MESTRE: nunca
 * atravessa para o jogador (`lib/fogFilter.ts`). Regras de leitura, do cone e
 * da marca de alerta em `lib/npcWatch.ts`.
 */
export interface TokenWatch {
  /** Para onde o guarda olha, em graus no sentido horário da tela, 0 = leste (mesma convenção de `rotation`). */
  direcao: number
  /** Abertura do olhar em graus, de 15 a 360 (360 = vê em volta). */
  abertura: number
  /** Até onde ele enxerga, em quadrados da grade. */
  alcance: number
}

/**
 * VEÍCULO COM LUGARES (cesto, bote, vagonete): a ficha leva até `lugares`
 * outras fichas da mesma cena. Quem está a bordo anda junto com ela e
 * atravessa o pino junto (`lib/vehicle.ts`).
 */
export interface TokenVehicle {
  /** Quantas fichas cabem, de 1 a `VEHICLE_SEATS_MAX`. */
  lugares: number
  /** Ids das fichas a bordo, na ordem em que embarcaram. Ausente = vazio,
   *  sem linha de migração: quem lê do disco é `readTokenVehicle`. */
  passageiros?: string[]
}

/**
 * Marca de alerta do guarda que o JOGADOR recebe: "?" desconfia (viu alguém
 * na borda do olhar), "!" viu. Montada pelo recorte, nunca gravada no mapa.
 */
export type WatchAlert = '?' | '!'

/**
 * ROTA DE PATRULHA — os pontos por onde um NPC ronda. É do MESTRE: nunca
 * atravessa para o jogador (`lib/fogFilter.ts`), que só vê a ficha andar
 * quando ela está na visão dele. Regras em `lib/npcPatrol.ts`.
 */
export interface TokenPatrol {
  /** Os pontos da rota, em px do mapa, na ordem em que o NPC anda. Do último volta ao primeiro. */
  pontos: PontoDaPatrulha[]
  /** Índice do ponto onde o NPC está (o último alcançado). "Avançar patrulha" vai ao seguinte. */
  atual: number
  /**
   * Patrulha automática ("Patrulhar sozinha"): casas por segundo. Ausente = o
   * padrão (`VELOCIDADE_PADRAO` em `lib/npcPatrol.ts`); mapa antigo não tem.
   */
  velocidade?: number
  /** Patrulha automática: circuito (1-2-3-1, o padrão) ou vai-e-volta (1-2-3-2-1). */
  modo?: ModoDaPatrulha
}

/** Ordem da ronda automática: do último volta ao primeiro, ou volta pelo mesmo caminho. */
export type ModoDaPatrulha = 'circuito' | 'vai-e-volta'

/**
 * Um ponto da rota. `passos` é a MACRO do ponto: o que a ficha faz, em ordem,
 * ao chegar nele na patrulha automática, antes de seguir. Ausente (mapa antigo)
 * = [Esperar 2 s]; lista vazia = segue direto. Regras em `lib/npcPatrol.ts`.
 */
export interface PontoDaPatrulha extends RegionPoint {
  passos?: PassoDaPatrulha[]
}

/**
 * Um passo da macro do ponto da patrulha.
 * - `esperar`: fica parada `segundos`;
 * - `olhar`: vira para `graus` (0 = para cima, horário: a convenção de `rotation`), e o cone da vigia junto;
 * - `velocidade`: `casas` por segundo só no trecho até o próximo ponto;
 * - `falar`: a ficha diz `texto` (campo `fala` da ficha) até voltar a andar;
 * - `sumir` / `aparecer`: oculta ou mostra a ficha (`hidden`); sumida, segue a ronda invisível;
 * - `esperarMestre`: para até o mestre tocar "Seguir" no painel.
 */
export type PassoDaPatrulha =
  | { tipo: 'esperar'; segundos: number }
  | { tipo: 'olhar'; graus: number }
  | { tipo: 'velocidade'; casas: number }
  | { tipo: 'falar'; texto: string }
  | { tipo: 'sumir' }
  | { tipo: 'aparecer' }
  | { tipo: 'esperarMestre' }

export type TipoDePassoDaPatrulha = PassoDaPatrulha['tipo']

/**
 * Ficha no mapa. Sai para o jogador por LISTA BRANCA (`tokenForPlayer` em
 * `lib/fogFilter.ts`): campo novo aqui fica com o mestre até entrar lá.
 */
export interface Token extends PlayerSecret, NoPiso, NaCamada {
  id: string
  characterId: string | null
  name: string
  x: number
  y: number
  size: number
  /** No mapa do mestre: a vida antiga digitada no token, guardada SEM USO desde
   *  a fatia 10 (decisão 4.4: a barra lê a ficha do sistema, `lib/vidaDaFicha.ts`;
   *  fica no arquivo para dar para voltar atrás, e nunca vai ao jogador). No
   *  recorte do jogador: a proporção da barra que ele pode ver. Sem migração.
   *  Quem lê do jogador passa por `readTokenHealth` (`lib/tokenHealth.ts`). */
  health?: TokenHealth | null
  /** Caminho absoluto da imagem importada (mesmo pipeline de Prop.src).
   *  null = círculo genérico, render idêntico ao de drawTokens.ts:10-18.
   *  NÃO viaja para o jogador: é caminho do disco do mestre (lib/fogFilter.ts). */
  image: string | null
  /** Cópia pequena e AUTO-CONTIDA da foto (`data:image/...;base64,...`) — a
   *  única forma que atravessa o recorte do jogador, e por onde a foto que o
   *  JOGADOR escolhe na tela dele chega ao mapa. `undefined` === null (token
   *  sem cópia embutida, aparência idêntica à de antes deste campo) — mesmo
   *  padrão de `rotation`/`locked`/`hidden`. Regra de uso e teto em
   *  `lib/tokenPhoto.ts`. */
  imageData?: string | null
  /** Rotação em graus, sentido horário. `undefined` === 0 (aparência
   *  idêntica à de hoje) — sem linha de migração, mesmo padrão de wallKind
   *  (Wall, acima). EXCEÇÃO na tela do jogador: o campo PRESENTE (0
   *  inclusive, "para cima") é a FRENTE da ficha e desenha o bico; ausente =
   *  ficha sem frente (`player/facingMarker.ts`). Nunca trocar 0 por ausente. */
  rotation?: number
  /** Cor do disco da ficha, em `#rrggbb` — é o que separa aliado de inimigo
   *  no meio da luta. `undefined`/`null` === a cor de fábrica
   *  (`TOKEN_COLOR_DEFAULT`, o mesmo azul de sempre), então mapa salvo antes
   *  deste campo abre idêntico e não há linha de migração — mesmo padrão de
   *  `rotation`/`locked`/`hidden`. Valor fora de `#rrggbb` também cai no
   *  default (`lib/tokenColor.ts`), porque mapa do disco chega cru.
   *  ATRAVESSA para o jogador: não é caminho de disco do mestre, é aparência
   *  da peça, e a mesa inteira precisa enxergar a mesma separação. */
  color?: string | null
  /** "Nome para os jogadores" — o que a mesa lê embaixo da ficha no lugar de
   *  `name`, que é o nome de TRABALHO do mestre ("Capataz traidor").
   *  `undefined` = "O mesmo" (mapa salvo antes deste campo abre idêntico, sem
   *  linha de migração); texto = "Outro" (pode ser `''` enquanto o mestre não
   *  digitou: a ficha sai sem rótulo, nunca com o nome de trabalho); `null` =
   *  "Nenhum" (sem rótulo). O DONO da ficha sempre recebe `name`. NÃO viaja
   *  para jogador nenhum: o recorte troca o nome e apaga este campo
   *  (`lib/tokenPublicName.ts`, `lib/fogFilter.ts`). */
  publicName?: string | null
  /**
   * Condições marcadas pelo mestre (envenenado, caído...), desenhadas como
   * pastilhas em cima da ficha no editor e na tela de quem joga.
   * Ausente é nenhuma condição — sem linha de migração, mesmo padrão de
   * `color`/`rotation`: mapa salvo antes deste campo abre idêntico, e
   * desmarcar a última apaga o campo em vez de gravar `[]`.
   *
   * O mapa do disco chega CRU (`lib/mapFile.ts`), então quem lê passa por
   * `tokenConditionsOf`, que joga fora o que não é da lista. ATRAVESSA para o
   * jogador junto com a ficha — e só quando a ficha atravessa
   * (`lib/fogFilter.ts`), com os ids da lista e nada mais.
   */
  conditions?: TokenCondition[]
  /**
   * Condições CRIADAS pelo mestre marcadas nesta ficha. Cada uma vai inteira
   * (nome, cor, desenho), e não só o id: o mapa abre em outro computador com a
   * marca no lugar e a tela de quem joga a desenha sem a lista do mestre.
   * Ausente é nenhuma; quem lê passa por `condicoesPropriasOf`. ATRAVESSA para
   * o jogador junto com a ficha, já limpa (`lib/fogFilter.ts`).
   */
  condicoesProprias?: CondicaoPropria[]
  /**
   * PRAZO das condições desta ficha (Fase 3): turnos que faltam e vida por
   * turno, uma entrada por nome. Ausente é nenhum prazo (a pastilha fica até o
   * mestre tirar, como antes), sem linha de migração. O mapa do disco chega
   * CRU: quem lê passa por `prazosDaFicha` (`lib/prazoDaCondicao.ts`). NÃO
   * atravessa para o jogador (`lib/fogFilter.ts` monta a ficha campo a campo).
   */
  prazosDasCondicoes?: PrazoDeCondicao[]
  /**
   * OLHOS DO GUARDA: a ficha é um NPC que vigia (`lib/npcWatch.ts`). Ausente
   * ou `null` = ficha comum, sem linha de migração. O mapa do disco chega
   * CRU: quem lê passa por `readTokenWatch`. NÃO atravessa para o jogador.
   */
  vigia?: TokenWatch | null
  /**
   * Só no RECORTE do jogador: a marca do guarda que ele enxerga
   * (`tokenForPlayer` em `lib/fogFilter.ts`). O que estiver gravado aqui no mapa do mestre é
   * jogado fora pelo recorte.
   */
  alerta?: WatchAlert
  /**
   * ROTA DE PATRULHA do NPC (`lib/npcPatrol.ts`). Ausente = ficha sem rota,
   * sem linha de migração. O mapa do disco chega CRU: quem lê passa por
   * `readTokenPatrol`. NÃO atravessa para o jogador.
   */
  patrulha?: TokenPatrol
  /**
   * O que a ficha está dizendo agora (passo `falar` da patrulha, `lib/patrulhaAndando.ts`).
   * Some quando ela volta a andar. Vai ao jogador só junto com a ficha, isto é,
   * só quando ele a enxerga (`tokenForPlayer`). Ausente = calada.
   */
  fala?: string
  /** Token não pode ser movido/editado. `undefined` === false (comportamento
   *  idêntico ao de hoje) — sem linha de migração. */
  locked?: boolean
  /**
   * CONGELAR FICHA: o mestre segura a ficha contra o JOGADOR. O servidor da
   * sala recusa todo pedido de jogador que a moveria — o passo, a escada, a
   * passagem pelo pino, e de carona (a bordo ou levada) — e o mestre continua
   * movendo à vontade. Diferente de `locked`, trava do editor que segura o
   * mestre também. `undefined` === false, sem linha de migração; o
   * "Descongelar todos" apaga o campo, o interruptor da ficha grava `false`
   * (como o Travado). Quem lê do disco passa por `estaCongelada` (`lib/congelar.ts`).
   * Atravessa só para o DONO da ficha (`lib/fogFilter.ts`), onde vira o floco
   * e o aviso "Congelado pelo mestre".
   */
  congelado?: boolean
  /** Não renderiza NO EDITOR — organização de cena para o próprio mestre.
   *  NÃO significa "invisível para o jogador": este app não tem segunda
   *  tela/modo jogador, então essa promessa não existe. `undefined` === false
   *  (visível, comportamento idêntico ao de hoje) — sem linha de migração. */
  hidden?: boolean
  /** Ficha de personagem do mestre (NPC): não vira botão de "Atribuir" de um
   *  clique no card de quem espera personagem (continua na lista). Metadado
   *  do mestre: NÃO atravessa para o jogador (`lib/fogFilter.ts`).
   *  `undefined` === false — sem linha de migração. */
  npc?: boolean
  /** MOCHILA: itens que a ficha carrega (ITEM PEGÁVEL). Gravada com a cena,
   *  viaja com a ficha. `undefined` === vazia, sem migração. O jogador só
   *  recebe a mochila da PRÓPRIA ficha (`lib/fogFilter.ts`). */
  mochila?: CarriedItem[]
  /** BOLSA: moedas que a ficha carrega (MOEDAS E TROCA, `lib/troca.ts`).
   *  Inteiro positivo; `undefined` === zero, sem migração. Viaja com a ficha,
   *  e o jogador só recebe a bolsa da PRÓPRIA ficha (`lib/fogFilter.ts`). */
  moedas?: number
  /** AJUDANTE CONTRATADO — o acordo como o jogador que SEGURA a ficha
   *  emprestada o lê. Campo de FIO, nunca do arquivo: o acordo mora na sessão
   *  do host junto da posse (`net/hostSession.ts`), o recorte põe este campo só
   *  na ficha emprestada que vai a quem a segura (`lib/fogFilter.ts`) e
   *  `deserializeMap` o descarta se um arquivo trouxer. */
  contrato?: TokenContract
  /** NPC EMPRESTADO — a ficha de NPC do mestre (`npc`) que o jogador segura
   *  sem acordo (dada pelo "Atribuir"): anda e dá visão, mas nome e foto são
   *  do mestre. Campo de FIO, nunca do arquivo: o recorte põe `true` só na
   *  ficha que vai a quem a segura (`lib/fogFilter.ts`), apaga o que vier do
   *  mapa do mestre, e `deserializeMap` o descarta se um arquivo trouxer. */
  emprestada?: boolean
  /** ROTINA DO NPC: onde a ficha fica em cada valor de um ESTADO DO MUNDO
   *  ("Apito: Aurora, Meio, Brasa"). Trocar o estado leva a ficha ao posto,
   *  inclusive para outra cena (`lib/rotinaDoNpc.ts`). Do mestre: NÃO atravessa
   *  para jogador nenhum, nem para quem segura a ficha (`lib/fogFilter.ts`).
   *  `undefined` = sem rotina — mapa salvo antes deste campo abre igual. */
  rotina?: RotinaDoNpc
  /**
   * LEVAR FICHA JUNTO: id da ficha que LEVA esta (o ferido carregado, o NPC
   * escoltado). Ela anda junto no arrasto e atravessa o pino de viagem junto.
   * Ausente/`null` = ficha solta, sem linha de migração. Quem leva não pode
   * ser levado (sem cadeia). O mapa do disco chega CRU: quem lê passa por
   * `lib/carry.ts`. NÃO atravessa para o jogador (`lib/fogFilter.ts`).
   */
  levadoPor?: string | null
  /** "Ficha de jogador": quem entra na sala sem personagem pode pedir esta
   *  ficha enquanto ela não tiver dono. `undefined` === false (ficha de NPC,
   *  fora da lista) — sem linha de migração. Marca opt-in de propósito: a
   *  lista vai a quem ainda não tem visão nenhuma, então só o que o mestre
   *  oferece entra nela (`claimableTokensForPlayer`, `lib/fogFilter.ts`).
   *  NÃO viaja no mapa do jogador: é metadado do mestre. */
  playerCharacter?: boolean
  /** MARCA DE COMPANHEIRO: a ficha é de OUTRO jogador da mesa. Só o recorte do
   *  jogador escreve este campo (`lib/fogFilter.ts`), e só em ficha que ele já
   *  recebe; o mapa do mestre nunca o guarda (o recorte apaga o que vier dele).
   *  Ausente = NPC ou a própria ficha. */
  companion?: TokenCompanion
  /**
   * VEÍCULO: a ficha é um cesto/bote/vagonete com lugares. Ausente = ficha
   * comum, sem linha de migração. O mapa do disco passa por `readTokenVehicle`
   * (`lib/mapFile.ts`). NÃO atravessa para o jogador: a lista de passageiros
   * entregaria ficha que a névoa ou o mestre escondem (`lib/fogFilter.ts`).
   */
  veiculo?: TokenVehicle
  /**
   * VEÍCULO, na tela do jogador: a PRÓPRIA ficha dele está a bordo, e se é a
   * motorista (a primeira a bordo, que leva o veículo e todos). Campo de FIO,
   * nunca do arquivo: só o recorte do jogador o escreve, só na ficha do dono
   * (`lib/fogFilter.ts`), sem a lista de quem mais vai a bordo; `deserializeMap`
   * o descarta se um arquivo trouxer. Ausente = a pé.
   */
  aBordo?: TokenAboard
  /**
   * VEÍCULO, na tela do jogador: esta ficha que ele vê é um veículo em que dá
   * para subir (o botão "Subir" quando a ficha dele encosta). Campo de FIO,
   * como `aBordo`: nem lugares nem passageiros vão junto. Ausente = ficha comum.
   */
  embarcavel?: boolean
  /**
   * MAPA DE CONTINENTE, na tela do jogador: esta ficha que ele vê é de jogador
   * e vira o pino, nesta cor (`#rrggbb`: a "Cor" da ficha ou, sem ela, a cor do
   * dono — `lib/marcadorDeContinente.ts`). Campo de FIO, como `aBordo`: só o
   * recorte o escreve, só em ficha que já atravessa; `deserializeMap` o descarta
   * se um arquivo trouxer. Ausente = ficha de sempre (NPC, ou cena "Normal").
   */
  pino?: string
  /**
   * AURA DA FICHA (`lib/auras.ts`): o efeito em volta do disco. O mestre
   * escolhe (botão direito, "Aura ›") e ela começa ligada; o jogador só liga e
   * desliga a da própria ficha. Ausente = sem aura, sem linha de migração. O
   * mapa do disco chega CRU: quem lê passa por `lerAura`. ATRAVESSA para o
   * jogador junto com a ficha que ele vê (`lib/fogFilter.ts`): é aparência.
   */
  aura?: AuraDaFicha
  /**
   * Transformações (M4b): a `aura` desta ficha vem da forma ligada, não do token (`tokensComAsAurasDasFormas`). Só na tela:
   * o desenho do mestre e o recorte do jogador a escrevem; o arquivo nunca grava (`fichaComAuraDoArquivo` a descarta).
   * Com ela, o menu "Aura" do jogador some (`auraQueOJogadorLiga`). Ausente = a aura gravada, a de antes.
   */
  auraDaForma?: true
  /**
   * MUDAR FICHA (`lib/mudarFicha.ts`): o id do cartão de transformação da
   * ficha de personagem ligada cuja imagem o token mostra FORA da batalha (na
   * batalha, a forma ligada dela vence). Ausente, desligado ou id que a ficha
   * ligada não tem mais (cartão apagado, outra ficha ligada) = a forma Ativa
   * na ficha, se ela tem imagem, senão a base (`imagemDaFormaNoToken`).
   * NÃO atravessa para o jogador: ele recebe a imagem pronta em `fotoDaForma`.
   */
  formaVisivel?: string
  /**
   * MUDAR FICHA, na tela do jogador: a imagem que a ficha ligada dá ao token,
   * a da forma ou o retrato (`formasVisiveisDoMapa`; referência de mídia ou a
   * embutida, `lib/midia.ts`). Campo de FIO, como
   * `pino`: só o recorte o escreve, com a imagem que o host achou na ficha de
   * personagem (`formasParaJogador`); `deserializeMap` o descarta se um
   * arquivo trouxer. Ausente = a foto de sempre.
   */
  fotoDaForma?: string
}

/** A ficha do jogador a bordo de um veículo, como a tela dele a lê. */
export interface TokenAboard {
  /** `true` = é a motorista: o passo dela leva o veículo e todos a bordo. */
  motorista: boolean
}

/** Quem joga com a ficha: nome do jogador e a cor de sinal dele (`#rrggbb`, `lib/signals.ts`). */
export interface TokenCompanion {
  name: string
  color: string
}

/** A rotina de uma ficha (`Token.rotina`): um posto por valor do estado, no máximo. */
export interface RotinaDoNpc {
  /** O estado do mundo que manda nesta rotina (`Adventure.estados`). */
  estadoId: string
  /** Valor sem posto = a ficha fica onde está quando o estado vira para ele. */
  postos: PostoDaRotina[]
}

/** Onde a ficha vai quando o estado vira para `valor`: cena da aventura e ponto em px de mundo. */
export interface PostoDaRotina {
  valor: string
  sceneId: string
  x: number
  y: number
  /**
   * ROTINA POR PERÍODO: o posto só vale neste período da cena onde o NPC está
   * (`periodoDaCena`); ausente = em todos (o posto de antes do campo). Só do
   * mestre: a rotina inteira fica fora do recorte do jogador.
   */
  periodo?: Periodo
  /**
   * ETAPAS DO POSTO (Caminhos F4): o que a ficha faz ao chegar, com os passos
   * da patrulha (esperar, falar, olhar...), lidos por `readPasso`. Ausente =
   * esperar 2 s e seguir (o posto de antes do campo). Também só do mestre.
   */
  passos?: PassoDaPatrulha[]
}

/** O acordo do ajudante contratado (`Token.contrato`). */
export interface TokenContract {
  /** O que o ajudante faz, como o mestre escreveu ("levar o recado"). `''` = sem tarefa escrita. */
  tarefa: string
  /** Fim do acordo, em ms desde 1970 no relógio do MESTRE. `null` = até o mestre retomar. */
  ate: number | null
  /** `true` = o jogador vê pelos olhos do ajudante; `false` = a ficha anda, mas não enxerga por ele. */
  visao: boolean
}

/** A armadilha de um baú, caixa ou barril (pedido de 15/11/2026): surpresa total, só dispara ao abrir. */
export type TipoDeArmadilha = 'cobra' | 'aranha'

/**
 * A ARMADILHA gravada no objeto, já com os números (o padrão do tipo só
 * preenche; o mestre ajusta). `efeito` é o NOME da pastilha (`lib/condicaoPorNome.ts`):
 * a cobra põe "Envenenado" (perde `porVez` de vida por turno), a aranha "Lento".
 */
export interface ArmadilhaDoObjeto {
  tipo: TipoDeArmadilha
  /** Vida tirada na picada, no ato. */
  dano: number
  efeito: string
  /** Turnos do efeito (o prazo da pastilha, `Token.prazosDasCondicoes`). */
  turnos: number
  /** Vida tirada a cada turno do efeito; 0 = só conta os turnos (Lento). */
  porVez: number
}

/** Um item do Acervo dentro do objeto: a cópia do que vai para a mochila (`itemParaDar`, com o `itemId`) e quantos. */
export interface ItemNoConteudo {
  item: PinItem
  quantidade: number
}

/** Quem abriu (ou quebrou) o objeto, e quando. Ausente = fechado. */
export interface AberturaDoObjeto {
  /** O nome de quem abriu, para a ficha e a página Jogos do mestre. */
  por: string
  /** Quando, em ms desde 1970 no relógio do mestre. */
  em: number
  /**
   * A caixa e o barril quebrados viram destroços (`mobilia: 'caixaQuebrada'` e `'barrilQuebrado'`; antes de
   * 16/11/2026, os dois viravam `'destrocosDeMadeira'`): o tipo de antes, para o "Fechar e repor".
   */
  quebradoDe?: 'caixa' | 'barril'
  /**
   * O tamanho do objeto inteiro (px de mundo), só com `quebradoDe`: os destroços são maiores, no mesmo centro
   * (`lib/conteudoDoObjeto.ts`), e o "Fechar e repor" devolve este. Ausente = os destroços têm o tamanho do
   * objeto (os de antes de 16/11/2026), sem linha de migração.
   */
  pegadaDeAntes?: { width: number; height: number }
}

/**
 * CONTEÚDO de baú, caixa e barril (Fase C do pedido de 15/11/2026): itens do
 * Acervo, moedas e a armadilha. Ausente = vazio (o objeto se abre do mesmo
 * jeito, sem nada dentro); sem linha de migração. NUNCA vai ao jogador: o
 * recorte (`lib/fogFilter.ts`) leva só `abrivel`. Regras em `lib/conteudoDoObjeto.ts`.
 */
export interface ConteudoDoObjeto {
  itens: ItemNoConteudo[]
  moedas: number
  armadilha: ArmadilhaDoObjeto | null
  aberto?: AberturaDoObjeto
  /**
   * MINIGAME PARA O JOGADOR (pedido de 16/11/2026): o mestre liga por objeto.
   * Ausente = o objeto de antes do interruptor: com algo dentro, ligado; vazio,
   * desligado (`minigameLigado` em `lib/conteudoDoObjeto.ts`), sem migração.
   */
  minigame?: boolean
  /**
   * DOCUMENTOS (plano dos puzzles, §1.7): os `Documento.id` da biblioteca que
   * o objeto entrega ao ser aberto. Ausente = nenhum, sem linha de migração.
   * Lido por `lerConteudoDoArquivo` (`lib/conteudoDoObjeto.ts`), posto pela
   * ficha do objeto e entregue por `net/objetoNoHost.ts` (ligação L1). Só do
   * mestre, como o resto do conteúdo: o recorte do jogador nunca o leva.
   */
  documentos?: string[]
}

export interface Prop extends PlayerSecret, NoPiso, NaCamada {
  id: string
  src: string
  x: number
  y: number
  width: number
  height: number
  linkedMapPath: string | null
  /** CONTEÚDO do baú, da caixa e do barril (`ConteudoDoObjeto`). Só do mestre: nunca sai no recorte. */
  conteudo?: ConteudoDoObjeto
  /**
   * Campo de FIO, só no recorte do jogador: o objeto se abre com um minigame
   * (`'fechado'`, só com o minigame ligado pelo mestre) ou já foi aberto ou
   * quebrado (`'aberto'`). Desligado e fechado: ausente. Nada do que há
   * dentro. `deserializeMap` o descarta se um arquivo trouxer.
   */
  abrivel?: 'fechado' | 'aberto'
  /**
   * Campo de FIO, só no recorte do jogador (01/12): a estátua de uma galeria NO
   * MAPA ainda não resolvida (`puzzles/estatuas/estatuasQueAndam.ts`); a tela
   * dele mostra "Empurrar" (e "Puxar", com `'puxar'`) com a ficha encostada.
   * Nada da galeria além disso. A leitura do disco o descarta.
   */
  empurravel?: 'empurrar' | 'puxar'
  /** ÚNICO override de camada do schema. 'objetos' vs 'decoracao' é a
   *  única distinção que o tipo da entidade não deriva sozinho.
   *  undefined = 'objetos'. */
  layer?: 'objetos' | 'decoracao'
  /** Rotação em graus, sentido horário. `undefined` === 0 (aparência
   *  idêntica à de hoje) — sem linha de migração, mesmo padrão de wallKind
   *  (Wall, acima). */
  rotation?: number
  /** Prop não pode ser movido/editado. `undefined` === false (comportamento
   *  idêntico ao de hoje) — sem linha de migração. */
  locked?: boolean
  /** Não renderiza NO EDITOR — organização de cena para o próprio mestre.
   *  NÃO significa "invisível para o jogador": este app não tem segunda
   *  tela/modo jogador, então essa promessa não existe. `undefined` === false
   *  (visível, comportamento idêntico ao de hoje) — sem linha de migração. */
  hidden?: boolean
  /** MOBÍLIA DESENHADA: o objeto é um móvel do catálogo (`lib/mobilia.ts`),
   *  sem imagem (`src: ''`), desenhado como silhueta chapada com o glifo do
   *  tipo por cima, no editor e na tela do jogador. `undefined` = objeto
   *  comum de imagem (comportamento de sempre) — sem linha de migração; tipo
   *  fora do catálogo vindo do disco some na leitura (`deserializeMap`).
   *  Vai ao jogador junto do móvel que ele enxerga: o tipo É o desenho. */
  mobilia?: TipoMobilia
  /** "Preencher" do móvel: `false` = só o contorno fino e o glifo, fundo
   *  transparente. Ausente (ou `true`) = preenchido, a silhueta chapada de
   *  sempre; só o `false` é gravado, o `true` some na leitura e na edição.
   *  Vale só com `mobilia`; vai ao jogador junto do tipo. */
  mobiliaPreenchido?: boolean
  /** Cor do preenchimento do móvel, sempre `#rrggbb` minúsculo (`lib/mobilia.ts`
   *  normaliza e recusa o resto na leitura e na travessia). Ausente = o preto
   *  translúcido de sempre; presente = chapado na cor, opaco. Só com `mobilia`. */
  mobiliaCor?: string
  /** Cor do contorno e do glifo do móvel, `#rrggbb` como `mobiliaCor`. Ausente =
   *  o fio claro translúcido de sempre; presente = a cor, opaca, mesma espessura. */
  mobiliaCorDaLinha?: string
  /** "Vista" do móvel: `'lado'` desenha o perfil (a cadeira em L, o baú com a
   *  tampa em arco, a frente do armário de cozinha e a do aparador, as pedras
   *  da fogueira) na pegada de lado. Ausente = de frente, o desenho de sempre
   *  — sem linha de migração; só o `'lado'` é gravado. Vale só nos tipos com
   *  vista (`TIPOS_COM_VISTA` em `lib/mobilia.ts`): em outro tipo some na leitura
   *  e na travessia, e o desenho ignora. Vai ao jogador junto do tipo. */
  mobiliaVista?: VistaMobilia
  /** CERCA CURVA (pedido de 13/10/2026): a volta do arco da cerca, em GRAUS com
   *  sinal — positivo arqueia para baixo (+y) na cerca deitada sem giro e
   *  para a esquerda (−x) na cerca em pé —, até meia volta (±180). Em graus, e não em px
   *  de flecha como `Stair.curva`: esticada pelos cantos do objeto, a cerca
   *  mantém a volta e a flecha cresce com a corda. Ausente = reta, o desenho
   *  de sempre — sem linha de migração. Vale só na cerca (`lib/mobilia.ts`
   *  recusa o resto na leitura e na travessia); vai ao jogador junto do tipo. */
  mobiliaCurva?: number
  /** MURO DE FOGO (pedido de 15/11/2026): a linha traçada pelo mestre (à mão
   *  ou ponto a ponto), em frações 0..1 da caixa do objeto, sem girar; mover,
   *  esticar e girar com as alças de sempre levam o traço junto. Aberto (não
   *  fecha), 2 pontos ou mais. Vale só em `mobilia === 'muroDeFogo'`; ausente
   *  = reta pelo meio da caixa, no lado comprido. */
  tracado?: RegionPoint[]
  /** TAPETE (pedido de 15/10/2026): a "Forma" do tapete. Só `'redondo'` é
   *  gravado; ausente = retangular — sem linha de migração. Vale só no tapete
   *  (`lib/mobilia.ts` recusa o resto na leitura e na travessia); vai ao
   *  jogador junto do tipo. Os PRATOS (mesa posta, 28/10/2026) usam o mesmo
   *  campo para a forma deles: só `'vazio'` e `'pilha'` são gravados; ausente =
   *  prato cheio. A LAREIRA e a FORNALHA (29/10/2026) guardam aqui o fogo:
   *  só `'apagado'` é gravado; ausente = aceso. Os TRONCOS e o FENO
   *  (29/10/2026) guardam a forma: só `'lenha'` (troncos) e `'monte'` (feno);
   *  ausente = a pilha de toras e os fardos. O CHAFARIZ (02/11/2026) guarda a
   *  forma e a água juntas: `'quadrado'`, `'desligada'` ou
   *  `'quadrado-desligada'`; ausente = redondo com a água ligada. Os objetos de
   *  VENTO (02/11/2026: cata-vento de fazenda, moinho, cata-vento de brinquedo)
   *  guardam `'parado'`; ausente = as pás girando. O moinho guarda também a
   *  forma Torre (03/11/2026): `'torre'` ou `'torre-parado'`; ausente = o
   *  Clássico. A PONTE (03/11/2026) guarda `'pedra'` ou `'corda'`; ausente =
   *  a ponte de madeira. A COVA (07/11/2026) guarda a versão do Atual:
   *  `'antiga'` ou `'pedras'`; ausente = a fresca. */
  mobiliaForma?: Extract<FormaDoTapete, 'redondo'> | Exclude<FormaDosPratos, 'cheio'> | Exclude<FogoDoMovel, 'aceso'> | FormaGravadaDaPilha | FormaGravadaDoChafariz | FormaGravadaDoVento | FormaGravadaDaPonte | FormaGravadaDaCova | FormaGravadaDaMontanha | FormaGravadaDaPintura
  /** VERSÃO DENTRO DO OBJETO (I0-a do plano de arte por tema, 28/11/2026,
   *  `docs/design/arte-temas/PLANO.md`): o id de uma das versões do tipo na
   *  tabela `lib/mobilia/versoes.ts` (nicho funerário `'aberto'`, pirâmide em
   *  degraus `'alagada'`...). Só a versão que difere da 1ª é gravada; ausente =
   *  a 1ª, o desenho de sempre, então mapa antigo abre igual, sem linha de
   *  migração. Versão que o tipo não conhece some na leitura e na travessia
   *  (`lib/mobilia.ts`). Separada de `mobiliaForma` e da `variante` da imagem
   *  (o fogo, a pilha, a lápide): as duas coisas convivem no mesmo objeto. */
  mobiliaVersao?: string
  /** A IMAGEM DO MESTRE na pintura de parede (28/11/2026, `lib/mobilia/pintura.ts`): a referência de mídia
   *  `midia:<id>` (o mesmo caminho dos retratos das fichas) e o enquadramento (o ponto do meio e a aproximação).
   *  Só na pintura; fica guardada quando o mestre volta para uma pintura de fábrica e só viaja ao jogador na
   *  versão "Imagem sua" (`mobiliaParaJogador`). */
  mobiliaImagem?: ImagemDaPintura
  /** CAMA EM TRÊS CORES (pedido de 15/10/2026): cor do travesseiro, `#rrggbb`
   *  minúsculo como `mobiliaCor`. Ausente = o travesseiro pinta com a cama,
   *  o desenho de sempre — sem linha de migração. Vale só nas camas (`catre`
   *  e, desde 11/11/2026, `camaDeCasal`; `ehCama` em `lib/mobilia.ts`): em
   *  outro tipo some na leitura e na travessia. Vai ao jogador junto do tipo.
   *  Com textura, o desenho lê o material de tecido mais perto da cor. */
  mobiliaCorDoTravesseiro?: string
  /** Cor do cobertor da cama, da dobra ao pé (a madeira fica à vista nos
   *  lados e no pé), `#rrggbb` com as mesmas regras de `mobiliaCorDoTravesseiro`.
   *  Ausente = o desenho de sempre. */
  mobiliaCorDoCobertor?: string
  /** DESENHO DO MÓVEL (Meio-Termo, retoque Q): `'linhas'` = a versão antiga, de
   *  linhas, mesmo com o Meio-Termo ligado (o catálogo a oferece na MT12).
   *  Ausente = o desenho do estilo da casa, sem linha de migração. Só `'linhas'`
   *  num tipo do catálogo é lido e atravessa (`lib/mobilia.ts`); vai ao jogador
   *  junto do tipo. */
  mobiliaDesenho?: 'linhas'
  /** VISTA 3/4 DESTE MÓVEL (pedido de 15/11/2026: ligar 3/4 num objeto mudava
   *  todos). `true` = este móvel em 3/4, `false` = este móvel de cima, mesmo
   *  com o mapa em 3/4. Ausente = segue `MapData.vistaDosMoveis`, então mapa
   *  antigo abre igual, sem linha de migração. Só existe quando difere do mapa;
   *  ligar ou desligar o mapa inteiro apaga as escolhas por objeto. A vista
   *  efetiva sai de uma função só (`lib/mobilia/vistaTresQuartos.ts`); vai ao
   *  jogador junto do tipo. */
  mobiliaTresQuartos?: boolean
  /** "Rótulo para jogadores": nome curto escrito na silhueta que o jogador vê
   *  ("Guarda-roupa"). Ausente = só a silhueta, como antes deste campo — sem
   *  linha de migração. ATRAVESSA para o jogador só junto com o objeto, aparado
   *  e no teto de `lib/propPlayerLook.ts`. */
  playerLabel?: string
  /** "Mostrar imagem ao jogador": cópia pequena e AUTO-CONTIDA da imagem do
   *  objeto (`data:image/...;base64,...`), a mesma regra e o mesmo teto da foto
   *  da ficha (`lib/tokenPhoto.ts`). `src` é caminho do disco do mestre e nunca
   *  sai; esta cópia é a única imagem do objeto que atravessa o recorte.
   *  Ausente = interruptor desligado (só a silhueta). */
  playerImage?: string
  /** ITEM NO CHÃO (entrega 5): o objeto é um item que o jogador pega — a
   *  IMAGEM do item deitada no mapa, que o mestre arrasta e redimensiona como
   *  qualquer objeto. `src` fica vazio: a imagem é `item.imagem`, referência de
   *  mídia que o mestre lê do disco e o jogador pela URL da sala (nunca
   *  embutida no snapshot). Vai ao jogador só numa cópia limpa
   *  (`itemParaJogador`, `lib/itemNoMapa.ts`), junto do objeto que ele enxerga.
   *  Ausente = objeto comum — sem linha de migração (`readPinItem` no disco). */
  item?: PinItem
  /** ESTRELA DO ITEM (17/11/2026, `lib/itemNoMapa.ts`): o item no chão aparece
   *  como uma estrelinha dourada brilhando (`pixi/estrelasDosItens.ts`) em vez
   *  da imagem. Fica no OBJETO, nunca no `item`: o `item` inteiro vai à mochila
   *  ao pegar, e a marca não é do item. Só vale junto de `item`. O jogador
   *  recebe só a marca e "Algo brilha aqui" (`itemDoBrilho`): nome, imagem e
   *  descrição chegam só quando ele pega. Ausente = a imagem, como antes. */
  marcaDoItem?: 'estrela'
  /** BARRA A PASSAGEM (12/11/2026, `lib/obstaculosDeObjeto.ts`): a ficha do
   *  JOGADOR não atravessa este objeto (o mestre atravessa sempre). Só é
   *  gravado quando difere do padrão do tipo (`ehMovelQueBarra`: o moinho barra,
   *  a mesa e a imagem solta não): ausente = o padrão do tipo, e voltar ao
   *  padrão apaga o campo. Mapa de antes abre e salva igual. Vai ao jogador
   *  junto do objeto que ele enxerga: a tela dele planeja o caminho com ele. */
  barraPassagem?: boolean
  /** TAPA A VISÃO (construções, 12/11/2026, `lib/obstaculosDeObjeto.ts`): a
   *  construção segura o olhar do jogador como parede (a forma da colisão), e
   *  aparece para ele como o telhado da casa (viu um pedaço, sai inteira e fica
   *  lembrada). Só construção tem a chave (`lib/mobilia/construcoes.ts`). Só é
   *  gravado quando difere do padrão do tipo (liga na torre de pedra, moinho,
   *  mausoléu e blocos de inscrições): ausente = o padrão. Mapa de antes abre
   *  e salva igual; a 0.5.61 ignora o campo. Vai ao jogador junto da construção
   *  que ele recebe: a luz da tela dele é contada com ele. */
  tapaVisao?: boolean
  /** METÁLICO (L7g, 04/12/2026, `lib/metalDoMapa.ts`): o objeto é de metal para o
   *  "Há metal ali?" do Passo de Tração (a grade de ferro, o portão). Só o `true` é
   *  gravado; ausente = não é metal, e mapa de antes abre e salva igual. Fica só com o
   *  mestre: a conta é do host, e o recorte do jogador não leva o campo. */
  metalico?: true
}

/** Móveis do catálogo da mobília desenhada (`lib/mobilia.ts`). */
export type TipoMobilia = import('../lib/mobilia/tipos').TipoMobilia

/** Vista de um móvel com vista (`lib/mobilia.ts`): de frente (o padrão) ou de lado. */
export type VistaMobilia = 'frente' | 'lado'

/** "Forma" do tapete (`lib/mobilia.ts`): retangular (o padrão) ou redondo. Só o redondo é gravado. */
export type FormaDoTapete = 'retangular' | 'redondo'

/** "Forma" dos pratos, a mesa posta (`lib/mobilia.ts`): prato cheio (o padrão), vazio ou a pilha. Só vazio e pilha são gravados. */
export type FormaDosPratos = 'cheio' | 'vazio' | 'pilha'

/** "Fogo" da lareira e da fornalha (`lib/mobilia/fogoDeCasa.ts`): aceso (o padrão) ou apagado. Só o apagado é gravado. */
export type FogoDoMovel = import('../lib/mobilia/fogoDeCasa').FogoDoMovel

/** "Forma" dos troncos e do feno (`lib/mobilia/pilhas.ts`): a pilha de toras ou a lenha; os fardos ou o monte. */
export type FormaDaPilha = import('../lib/mobilia/pilhas').FormaDaPilha
/** A forma dos troncos e do feno que o mapa grava: só a segunda de cada um. */
export type FormaGravadaDaPilha = import('../lib/mobilia/pilhas').FormaGravadaDaPilha
/** O chafariz (`lib/mobilia/chafariz.ts`): a forma (Redondo | Quadrado), a água (Ligada | Desligada) e o que o mapa grava. */
export type FormaDoChafariz = import('../lib/mobilia/chafariz').FormaDoChafariz
export type AguaDoChafariz = import('../lib/mobilia/chafariz').AguaDoChafariz
export type FormaGravadaDoChafariz = import('../lib/mobilia/chafariz').FormaGravadaDoChafariz
/** Os objetos de vento (`lib/mobilia/cataVento.ts`): as pás Girando ou Paradas. */
export type VentoDoMovel = import('../lib/mobilia/cataVento').VentoDoMovel
/** O moinho (`lib/mobilia/cataVento.ts`): Clássico ou Torre; com o vento, no mesmo campo. */
export type FormaDoMoinho = import('../lib/mobilia/cataVento').FormaDoMoinho
export type FormaGravadaDoVento = import('../lib/mobilia/cataVento').FormaGravadaDoVento
/** A ponte (`lib/mobilia/ponte.ts`): Madeira, Pedra ou Corda; o mapa grava só a pedra e a corda. */
export type FormaDaPonte = import('../lib/mobilia/ponte').FormaDaPonte
export type FormaGravadaDaPonte = import('../lib/mobilia/ponte').FormaGravadaDaPonte
/** A cova (`lib/mobilia/cova.ts`): Fresca, Antiga ou Com pedras; o mapa grava só a antiga e a com pedras. */
export type FormaDaCova = import('../lib/mobilia/cova').FormaDaCova
export type FormaGravadaDaCova = import('../lib/mobilia/cova').FormaGravadaDaCova
/** A montanha (`lib/mobilia/montanha.ts`): sem neve ou com neve; o mapa grava só a com neve. */
export type FormaGravadaDaMontanha = import('../lib/mobilia/montanha').FormaGravadaDaMontanha
/** A pintura (`lib/mobilia/pintura.ts`): a moldura e o tamanho que não são os de partida, e a imagem do mestre. */
export type FormaGravadaDaPintura = import('../lib/mobilia/pintura').FormaGravadaDaPintura
export type ImagemDaPintura = import('../lib/mobilia/pintura').ImagemDaPintura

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
