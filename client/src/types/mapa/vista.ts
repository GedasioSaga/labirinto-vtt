/**
 * A VISTA DO JOGADOR (ideias 3, 4 e 5 da imersão; protótipo `docs/design/imersao/vista/`): o retrato do prédio, o
 * lado de fora e o olhar para baixo. A regra é `regras/vistaDoPredio.ts`; a leitura tolerante do arquivo é
 * `lib/doMapFile/vistaDoArquivo.ts`. Nada disto sai no recorte do jogador: ele recebe só a vista pronta
 * (`net/protocoloDaVista.ts`), já cortada pelo mestre.
 */
import type { Periodo } from './ambiente'
import type { AlturaDoPiso } from './pisos'
import type { RegionPoint } from './salas'

/** As imagens prontas do retrato, desenhadas por código (`lib/vista/arteDaVista.ts`). */
export type IdDoRetrato = 'farol' | 'mina' | 'observatorio'

/** Onde a imagem fica no quadro: o centro (0 a 1) e o tamanho (1 = a imagem inteira cabe no quadro). */
export interface AjusteDaImagem {
  cx: number
  cy: number
  k: number
}

/** A linha de baixo de um andar na imagem (0 = topo, 1 = pé), pelo nome do andar. */
export interface DivisaDoAndar {
  rotulo: string
  fim: number
}

/**
 * RETRATO DO PRÉDIO (ideia 3): a imagem do prédio com as divisas dos andares. Mora na cena de um andar; vale o
 * retrato mais recente (`em`) entre os andares do mesmo prédio (`retratoDoPredio`). `nomes: 'semNumero'` vale para
 * todos os jogadores: renumerar só para quem não achou o secreto seria uma pista.
 */
export interface RetratoDoPredio {
  /** Uma imagem pronta, ou a do mestre (`data:image/...`). */
  imagem: IdDoRetrato | string
  ajuste?: AjusteDaImagem
  /** De cima para baixo. Andar sem divisa divide o que sobra por igual. */
  divisas: DivisaDoAndar[]
  /** Ausente = "Iguais aos seus". */
  nomes?: 'semNumero'
  /** Ausente = o jogador tem o retrato. */
  desligado?: true
  /** Quando o mestre mexeu por último (ms): entre dois andares do mesmo prédio, vale o mais novo. */
  em: number
}

/** As três paisagens de 16/12/2026 (hoje "Vistas do alto" no painel), desenhadas por código, na ordem dele: a lista única. */
export const PAISAGENS = ['ceuAlto', 'telhados', 'mar'] as const
export type IdDaPaisagem = (typeof PAISAGENS)[number]

/**
 * OS FUNDOS DA CENA (26/12/2026): o que fica atrás do mapa, com ou sem prédio, visto de cima e em ladrilho que repete
 * sem emenda (`lib/vista/fundos/`; o nome, a cor de fábrica e a altura de cada um em `regras/fundoDaCena.ts`). A ordem
 * é a do painel. Mapa com um deles pede o formato 13 (`lib/doMapFile/formato13.ts`).
 */
export const FUNDOS_DA_CENA = [
  'marAberto', 'campo', 'mata', 'cidade', 'trilhos', 'tunel', 'tunelCongelado', 'nuvens', 'rio', 'marDeTempestade', 'fundoDoMar', 'deserto', 'neve', 'ponteSobreOAbismo', 'estrelas',
] as const
export type IdDoFundo = (typeof FUNDOS_DA_CENA)[number]
/** A que distância fica o fundo. `rente` = encostado no mapa e andando junto dele; só nos fundos de 26/12/2026. */
export type AlturaDoFundo = AlturaDoPiso | 'rente'

/** O FUNDO DA CENA (nasceu "Lado de fora", ideia 4): o que se vê atrás do mapa e o quanto ele fica longe. */
export interface LadoDeFora {
  paisagem: IdDaPaisagem | IdDoFundo | string
  altura: AlturaDoFundo
  /** A cor principal do fundo (`#rrggbb`): a água, a grama, os telhados. Ausente = a de fábrica. */
  cor?: string
  /** A hora só do fundo. Ausente = a da cena (nas três vistas do alto, a da pintura). */
  hora?: Periodo
  /** "Ajuste fino": o que o mestre mudou do padrão da altura. Ausente = o da altura. */
  fino?: AjusteFinoDeFora
  /**
   * FUNDO NO LUGAR DO ESCURO: na tela dos jogadores, o que eles não veem nem lembram mostra o fundo em vez do preto.
   * Ausente = ligado nos 15 fundos e desligado nas três vistas do alto, como elas sempre foram (`fundoNoLugarDoEscuro`).
   */
  noEscuro?: boolean
  /** O FUNDO SE MEXE (27/12/2026): a força das ondas, das nuvens, do vento e das estrelas, de 10 a 100. Ausente = parado, como sempre foi. */
  vida?: number
  desligado?: true
  /**
   * AREIA NO MAR (28/12/2026): a areia pintada no mar do fundo (Mar aberto e Mar de tempestade), só no térreo, nos mesmos
   * anéis de `Agua.bancos`. Nunca vai à jogadora assim: ela recebe `MapData.areiaDoFundo`, cortada ao que conhece.
   */
  areia?: number[][]
}

/** O ajuste fino do lado de fora: tamanho (%), desfoque (px), escuro (%), quanto anda com o mapa (%) e a beirada. */
export interface AjusteFinoDeFora {
  tamanho?: number
  desfoque?: number
  escuro?: number
  mexe?: number
  beirada?: boolean
}

export type TipoDaAbertura = 'sacada' | 'buraco'
export type FundoDaAbertura = 'nada' | 'brasa' | 'verde' | 'andar'

/**
 * OLHAR PARA BAIXO (ideia 5): uma abertura no chão desta cena (sacada ou buraco) que dá para o andar de baixo,
 * que é outra cena. `pontos` em px deste mapa; `prumo` leva um ponto daqui ao andar de baixo (px de lá = px
 * daqui + prumo). Ver de cima não conta como visitar.
 */
export interface AberturaParaBaixo {
  id: string
  tipo: TipoDaAbertura
  pontos: RegionPoint[]
  fundo: FundoDaAbertura
  /** "Imagem parada" nunca mostra quem está lá; "Ao vivo" mostra quem anda. */
  mostrar: 'parada' | 'aoVivo'
  /** "Só na beira" ou "De qualquer lugar que enxergue". */
  deOnde: 'beira' | 'qualquer'
  altura: AlturaDoPiso
  /** A cena do andar de baixo (`sceneId`); ausente = só o fundo. */
  cenaDeBaixo?: string
  prumo?: RegionPoint
}

/** Um pedaço da imagem do jogador: um andar aceso (de `y0` a `y1` da imagem do mestre) ou fumaça sem medida. */
export interface PedacoDoRetrato {
  tipo: 'aceso' | 'fumaca'
  /** O nome que ele lê ('' com "Sem número"); fumaça não tem nome. */
  nome: string
  /** O nome de verdade do andar aceso, só para o mestre ligar o pedaço ao andar; fumaça: ''. Nunca viaja. */
  rotulo: string
  y0: number
  y1: number
  /** Onde o pedaço cai na imagem dele (0 a 1). */
  d0: number
  d1: number
  /** O quanto o pedaço cresce na imagem dele (1 = igual). */
  zoom: number
  aqui: boolean
}

/** O que o mestre monta para uma jogadora: a imagem do prédio e os pedaços que ela conhece (com a faixa de cada um). */
export interface PedidoDoRetrato {
  imagem: string
  ajuste?: AjusteDaImagem
  pedacos: readonly PedacoDoRetrato[]
}
