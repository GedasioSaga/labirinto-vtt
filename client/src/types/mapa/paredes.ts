/** A parede e as escolhas dela: espessura, feitio, material e acabamento (saíram do `types/map.ts`, Fase 3). */

import type { NaCamada } from './camadas'
import type { NoPiso } from './pisos'
import type { DoorState } from './portas'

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
  | 'ferro-remendado'
  | 'parede-de-janelas'
  | 'casco-vinho'
  | 'parede-de-canos'
  | 'sebe'
  | 'rocha-enrugada-cinza'
  | 'rocha-enrugada-parda'
  | 'rocha-enrugada-vulcanica'
  | 'rocha-enrugada-gelo'
  | 'rocha-enrugada-arenito'
  | 'rocha-enrugada-cristal'
  | 'pedra-da-caverna-cinza'
  | 'pedra-da-caverna-parda'
  | 'pedra-da-caverna-vulcanica'
  | 'pedra-da-caverna-gelo'
  | 'pedra-da-caverna-arenito'
  | 'pedra-da-caverna-cristal'
  | 'rocha-escorada'
  | 'ferro-com-friso'
  | 'ferro-com-canos'
  | 'vitral-de-engrenagem'
  | 'ferro-com-vitral-ambar'
  | 'parapeito-de-latao'
  | 'pedra-branca-com-faixa'
  // O vulcão (30/12/2026).
  | 'basalto-em-colunas-com-brasa'
  | 'obsidiana-com-brasa'
  // O dieselpunk (31/12/2026).
  | 'concreto-rebitado'
  | 'aco-rebitado'
  | 'tijolo-com-fuligem'
  | 'vidro-aramado'
  | 'fachada-deco'
  // A Marinha (31/12/2026).
  | 'azul-marinho-com-rodape'
  | 'casco-rebitado'
  // O frostpunk (31/12/2026), cada uma com a faixa na cor do mestre.
  | 'ferro-com-gelo'
  | 'madeira-com-neve'
  | 'tijolo-congelado'
  | 'vidro-embacado'
  | 'muralha-de-gelo'
  | 'pedra-com-ameias-brancas'

/** Preferência da PRÓXIMA parede na ferramenta: o traço de hoje ou a textura do material escolhido. Não vai para o mapa. */
export type AcabamentoDaParede = 'linhas' | 'textura'

/**
 * A MARCA DA PLANTA na parede (Cidade viva, parte 5, `docs/planos/cidade-viva/PARTE-5-PLANTA.md` §5): a parede de
 * dentro que a planta da casa pôs. `casa` é o id da Sala; `assinatura` é o resumo do que a planta pôs (as pontas, a
 * porta e as travas, nunca o `door.open` nem o estilo), feito por `regras/interior/planta/paredes.ts`. "Tirar a
 * planta" tira só a parede com a casa certa e a assinatura que confere: a que o dono mudou fica.
 */
export interface MarcaDaPlantaNaParede {
  casa: string
  assinatura: string
  /**
   * A peça é da parede de FORA, que a planta partiu para abrir a porta da oficina ou o portão do quintal
   * (`regras/interior/planta/portasDeFora.ts`, 24/12/2026): segue a casa pelo vínculo da sala, não pelo da planta, e
   * "Tirar a planta" a junta de novo com a parede do mestre. Ausente = parede de dentro.
   */
  deFora?: true
}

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
   * A IMAGEM JÁ A DESENHA (22/12/2026, item 27): a parede que veio de um mapa pronto. Nasce com `hidden`, mas não é
   * segredo: o jogador a conhece como parede comum e só não a pinta (`lib/importarMapa/paredesDaImagem.ts`).
   */
  naImagem?: true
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
   * JANELA POR DISTÂNCIA (22/12/2026, item 24): só quem está a até tantas casas da janela vê por ela, 0,5 a 30,
   * passo 0,5. Ausente = de qualquer distância, como antes. Só em janela sem porta (`lib/luzViva.ts`,
   * `janelaDePertoDoArquivo`). Grava o formato 8.
   */
  janelaDePerto?: number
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
  /**
   * A PLANTA DA CASA (`MarcaDaPlantaNaParede`): a parede que a planta pôs dentro da casa. Não usa `regionId` de
   * propósito: vinculada, arrastar a divisória moveria a casa inteira. Só do mestre: o recorte da jogadora tira o
   * campo (`lib/nevoa/pecasParaJogador.ts`, `wallForPlayer`), e a parede copiada sozinha o perde
   * (`lib/entityClone.ts`); a que vem com a casa inteira passa a ser da casa nova (`stores/mapa/copias.ts`). Ausente = parede comum, inclusive em mapa de antes; torta sai na leitura
   * (`lib/doMapFile/marcasDaPlanta.ts`).
   */
  planta?: MarcaDaPlantaNaParede
  /** Altura para a sombra, em casas (22/12/2026, item 3), 0 a 8, passo 0,05. Ausente = a da espessura; 0 = sem sombra. Grava o formato 8. */
  alturaDaSombra?: number
  /**
   * PAREDE CURVA (`PedacoDeCurva`): este segmento é um pedaço reto de uma parede curva. A visão, o passo, a sombra e a névoa leem o segmento
   * como o de qualquer parede; quem junta os pedaços numa parede só, para o mestre, é `regras/paredeCurva`. Só do mestre: o recorte da
   * jogadora tira o campo. Ausente = parede reta. Grava o formato 64.
   */
  curva?: PedacoDeCurva
}

/**
 * O lugar de um pedaço na parede curva. A forma não fica guardada: ela sai dos próprios pedaços (as pontas, e as alças marcadas), então
 * mover, girar e esticar a parede não deixam número velho para trás.
 */
export interface PedacoDeCurva {
  /** A parede curva de que ele faz parte. */
  id: string
  /** A ordem dele, da 1ª ponta à 2ª. */
  n: number
  /** O fim deste pedaço é uma alça. */
  alca?: true
  /** A alça que a porta cobre: quanto ela fica ao longo e para fora da porta, em larguras dela. Só na porta com `alca`. */
  naPorta?: readonly [number, number]
  /** A parede é um arco de círculo (Shift). */
  arco?: true
}
