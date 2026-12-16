/**
 * A VISTA DO JOGADOR (ideias 3, 4 e 5 da imersão; protótipo `docs/design/imersao/vista/`): o retrato do prédio, o
 * lado de fora e o olhar para baixo. A regra é `regras/vistaDoPredio.ts`; a leitura tolerante do arquivo é
 * `lib/doMapFile/vistaDoArquivo.ts`. Nada disto sai no recorte do jogador: ele recebe só a vista pronta
 * (`net/protocoloDaVista.ts`), já cortada pelo mestre.
 */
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

/** As paisagens prontas do lado de fora, desenhadas por código. */
export type IdDaPaisagem = 'ceuAlto' | 'telhados' | 'mar'

/** LADO DE FORA (ideia 4): a paisagem em volta do andar, vista de cima, e o quanto ela fica longe. */
export interface LadoDeFora {
  paisagem: IdDaPaisagem | string
  altura: AlturaDoPiso
  /** "Ajuste fino": o que o mestre mudou do padrão da altura. Ausente = o da altura. */
  fino?: AjusteFinoDeFora
  desligado?: true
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
