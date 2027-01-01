export type DrawingTool =
  | 'select'
  | 'wall'
  | 'door'
  | 'light'
  | 'region'
  | 'room'
  | 'roomCircle'
  | 'roomPolygon'
  | 'roomFree'
  | 'stair'
  | 'token'
  | 'prop'
  | 'brush'
  | 'line'
  | 'circle'
  | 'ellipse'
  | 'rect'
  | 'polygon'
  | 'curve'
  | 'text'
  | 'measure'
  | 'eraser'
  | 'floor'
  /**
   * Caminho: a trilha de terra/pedra/tábua traçada ponto a ponto, com a cor
   * DAQUELE caminho escolhida no painel ANTES do primeiro ponto. Não é chão
   * (`floor`, cuja cor é do mapa inteiro) nem forma de desenho (`cluster:drawing`,
   * que fala de linha e polígono): é uma COISA própria, e é por isso que dois
   * caminhos convivem no mesmo mapa com duas cores diferentes.
   */
  | 'path'
  | 'concealZone'
  /**
   * Pincel de revelar: arrastar sobre uma zona oculta revela aos jogadores só
   * o pedaço pintado; com Alt (ou no modo "Esconder") esconde de volta
   * (`lib/concealBrush.ts`).
   */
  | 'revealBrush'
  /**
   * Penhasco: o mestre risca por cima da costa e ali nasce a parede de pedra
   * do relevo; Alt (ou o modo "Apagar" no painel) apaga um trecho
   * (`lib/penhasco.ts`).
   */
  | 'penhasco'
  /**
   * Barranco: a parede de terra dos mapas que não são de continente (vila,
   * cidade, campo). Risco com lado alto, Área alta (platô) e Rampa
   * (`lib/barranco.ts`). Segura o andar da ficha, não a visão.
   */
  | 'barranco'
  /**
   * Relevo: o chão com altura, de -5 a +20 (`pixi/relevoNoEditor.ts`): montanha, penhasco, pincel que sobe e desce, escada, rampa,
   * ponte e o material do chão. No botão Desnível ele ficou no lugar do Barranco, que continua como o modo Barranco de terra.
   */
  | 'relevo'
  /**
   * Abismo (terceira cara do Desnível, 16/11/2026): o mestre contorna à mão a
   * boca de um buraco fundo (`lib/abismo.ts`). Segura o andar da ficha do
   * jogador, não a visão; o fundo pode brilhar em brasa ou verde.
   */
  | 'abismo'
  /**
   * Texturas: o mestre pinta uma textura da biblioteca (areia, floresta...)
   * por cima do que quiser, com pincel, balde e borracha (`lib/texturas.ts`).
   * Não é o Chão: não cria piso, só pinta por cima das regiões e desenhos.
   */
  | 'texturas'
  /**
   * Neblina: o mestre pinta uma bruma lenta por cima do mapa, acima da noite
   * e da névoa dos jogadores, com pincel e borracha; o painel também liga a
   * neblina no mapa inteiro (`lib/neblina.ts`). Não é a névoa de guerra.
   */
  | 'neblina'
  // ÁGUA (pedido de 12/11/2026, `lib/agua/`): rio, lago e mar animados.
  | 'agua'
  // TRILHOS (28/12/2026, `pixi/trilhosNoEditor.ts`): linhas de trem traçadas com o mouse. Mora no botão Objeto.
  | 'trilhos'
  // BAIRRO (P30, `pixi/bairroNoEditor.ts`): contorna um lugar e as casas nascem de frente para as ruas. Mora no botão Sala.
  | 'bairro'
  // CONSTRUTOR DE CIDADE (31/12/2026, `components/construtor/`): bairro, rua, casa e verde numa barra só. É o botão Cidade.
  | 'construtor'
  // CAVERNA (`pixi/cavernaNoEditor.ts`): a rocha abre na hora sob o mouse, em qualquer curva. Mora no botão Sala, depois do Bairro.
  | 'caverna'
  // POÇAS DE LÍQUIDO (14/12/2026, `pixi/pocaNoEditor.ts`): o clique põe, o arrasto abre o raio; ferramenta própria, fora da água.
  | 'poca'
  // GÁS PINTADO (15/12/2026, `pixi/gasNoEditor.ts`): o pincel pinta casas de gás; Alt ou o modo Apagar tira. Mora no botão Perigo, com a Poça.
  | 'gas'
  /**
   * Carimbos: o mestre solta objetos da biblioteca (pinheiro, palmeira,
   * pedras, poça...) — o clique solta um, arrastar espalha vários, a
   * borracha tira (`lib/carimbos.ts`). Depois de posto, o carimbo entra na
   * seleção comum (`SelectionKind` 'carimbo', Fase 2 de 15/11/2026): o
   * Selecionar o acha, move, gira e apaga como um objeto.
   */
  | 'carimbos'
  | 'pin'
  /**
   * Objetos: a mobília desenhada (Barril, Caixa, Baú, Cama, Mesa, Cadeira).
   * O móvel escolhido na setinha (`mobiliaTipo`, no mapStore) nasce onde o
   * mestre clica (`stores/mobiliaNoPonto.ts`).
   */
  | 'mobilia'
  /**
   * Construção (12/11/2026): torre, moinho, poço, estátua... — as 19 construções de
   * `lib/mobilia/construcoes.ts`, que saíram do Objeto e têm regras próprias. Põe o
   * mesmo `Prop` com `mobilia` do Objeto; a escolha (`construcaoTipo`, no mapStore) é
   * separada da do Objeto.
   */
  | 'construcao'
  /**
   * PINCEL DE ZONA (Cidade viva, B4, 19/12/2026): o mestre escolhe uma zona da campanha no painel (cidade e zona) e
   * clica ou arrasta sobre as salas; cada sala tocada com gente passa a apontar para a zona (`AreaDeGente.zona`).
   * Uma pincelada inteira é um passo do Ctrl+Z (`pixi/canvas/ponteiro/pincelDaZona.ts`, `stores/ferramentaDaZona.ts`).
   */
  | 'zona'
  /**
   * PINCEL DE CONJUNTO (22/12/2026, item 18): o mestre escolhe no painel um conjunto de objetos que salvou; o clique põe
   * um e o arrasto põe vários (`pixi/canvas/ponteiro/pincelDoConjunto.ts`, `stores/ferramentaDoConjunto.ts`).
   */
  | 'conjunto'

/**
 * O que o clique da ferramenta "Porta" abre na parede:
 *  - 'porta' — o objeto porta de sempre (`DoorKind`, folha/portão, que fecha
 *    e tranca);
 *  - 'vao' — o VÃO ABERTO: o trecho da parede simplesmente deixa de existir
 *    (`lib/mapFactory.addOpeningOnWall`), e por ali se passa sempre.
 *
 * Preferência de FERRAMENTA, não campo de schema: não é persistida em
 * map.json e por isso mora aqui, em `types/tools.ts`, e não em `types/map.ts`
 * — mesma classe de `eraseMode` ('objeto' | 'parte') no `mapStore`.
 */
export type DoorMode = 'porta' | 'vao'

/**
 * O que o traçado ponto a ponto da ferramenta "Sala livre" cria:
 *  - 'sala' — a sala de sempre (região fechada com parede em todo lado);
 *  - 'parede' — só as paredes do traçado, sem sala; a linha pode ficar aberta.
 *
 * Preferência de FERRAMENTA, fora do map.json — mesma classe de `DoorMode`.
 */
export type RoomFreeKind = 'sala' | 'parede'

/**
 * 'carimbo': um objeto da ferramenta Carimbos (`MapData.carimbos`), editável desde a Fase 2 (15/11/2026).
 * Fase 4 (15/11/2026, `lib/terrenoNaSelecao.ts`): 'pin' (`MapData.pins`), 'zone' (zona oculta,
 * `MapData.concealZones`), 'agua' (água ou lava, `MapData.aguas`) e 'barranco' (um risco do Barranco,
 * `MapData.barranco.riscos`). O pino e a zona abertos no painel continuam em `selectedPinId` e
 * `selectedConcealZoneId`; estes entram pelo laço, pelo Shift+clique e pelo clique no Terreno.
 * 'trilho' (28/12/2026): uma linha de trem (`MapData.trilhos`).
 * 01/01/2027 (`lib/noChaoDaSelecao.ts`): 'poca' (`MapData.pocas`), 'plataforma' (o elevador, `MapData.plataformas`) e 'gente' (a da rua, `MapData.gente`).
 */
export type SelectionKind = 'token' | 'wall' | 'light' | 'region' | 'stair' | 'prop' | 'drawing' | 'floor' | 'carimbo' | 'pin' | 'zone' | 'agua' | 'barranco' | 'abismo' | 'trilho' | 'poca' | 'plataforma' | 'gente'

export interface Selection {
  kind: SelectionKind
  id: string
}
