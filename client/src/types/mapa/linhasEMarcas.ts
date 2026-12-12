/** A linha, o marcador, a marca no lugar e a moldura do mapa (saíram do `types/map.ts`, Fase 3). */

import type { NaCamada } from './camadas'
import type { NoPiso } from './pisos'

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
