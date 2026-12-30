/**
 * Os TIPOS do motor de pintura dos móveis (`../motor.ts`): o material, as opções e a peça, a textura, a sombra e a
 * cena. Saíram de `motor.ts` na Fase 3 da arrumação (11/12/2026); `motor.ts` os reexporta, e quem os usa continua
 * importando de lá.
 */
import type { Rgb } from '../../../ruido'
import type { Forma } from '../formas'

export type ClasseDaPeca = 'madeira' | 'metal' | 'tecido' | 'palha' | 'pedra' | 'corda' | 'casca' | 'folha' | 'liso'

/** O material como o pintor o lê: a classe escolhe a textura, `rgb` é o tom em luz neutra. */
export interface MaterialDaPeca {
  readonly classe: ClasseDaPeca
  readonly rgb: Rgb
  /** Só no tecido: trama de linho ou lã fofa. */
  readonly fio?: 'linho' | 'la'
  /** Só na pedra: granito pintado, arenito em camadas ou ardósia em lâminas. */
  readonly pedra?: 'granito' | 'arenito' | 'ardosia'
  /** Só na casca da lenha: a bétula é branca com riscos; as outras têm fendas ao longo da tora. */
  readonly casca?: 'betula' | 'fendida'
}

/** Sombra que a peça faz nas peças de baixo (o travesseiro no lençol, a cinta na tampa). */
export interface Projecao {
  readonly dist: number
  readonly forca: number
  readonly suave?: number
}

/** Tampa afundada: a borda de cima à esquerda faz sombra dentro da peça. */
export interface Recesso {
  readonly k: number
  readonly forca: number
}

/** Tampa em arco (o baú): a normal inclina pela distância ao centro `c`, em `r` px. */
export interface CurvaY {
  readonly c: number
  readonly r: number
  readonly forca: number
}

/** Coordenadas do veio em volta de um centro (as aduelas do barril vistas de cima). */
export interface Polar {
  readonly cx: number
  readonly cy: number
  readonly r: number
}

/**
 * Coordenadas do veio ao longo de um ARCO de centro (cx, cy) e raio `r` (a
 * vara, a corda e o arame da cerca curva): u anda pelo arco a partir do ângulo
 * `a0`, v atravessa (a distância ao raio). Assim o veio e a torção acompanham a
 * curva em vez de cortá-la reto.
 */
export interface Arco {
  readonly cx: number
  readonly cy: number
  readonly r: number
  readonly a0: number
}

export interface OpcoesDaPeca {
  readonly dx?: number
  readonly dy?: number
  readonly bisel?: number
  /** Direção do veio, em radianos. */
  readonly eixo?: number
  /** Largura da tábua em px; 0 = peça inteiriça, sem fresta. */
  readonly tabua?: number
  readonly semente?: number
  readonly contorno?: number
  readonly luz?: number
  readonly tom?: number
  readonly alfa?: number
  readonly suave?: number
  readonly ruga?: number
  readonly polar?: Polar
  /** Veio pelo arco (vence `eixo`). */
  readonly arco?: Arco
  readonly recesso?: Recesso
  readonly curvaY?: CurvaY
  readonly projeta?: Projecao
  readonly metal?: number
  /**
   * Textura própria da peça no lugar da do material (o topo cortado do mourão,
   * a lenha queimada, o leito de brasa, o desenho do tapete). Os dados dela
   * (centro, calor, medidas) vão fechados na função.
   */
  readonly textura?: Textura
}

/**
 * Soma a variação do material no ponto. `escala` = pixels da imagem por px do
 * protótipo (a trama miúda some abaixo de um certo tamanho). `s` = [r, g, b,
 * luz, emissão, alfa]: a emissão (0..1) é a parte da cor que não pega luz nem
 * sombra (a brasa acesa).
 */
export type Textura = (u: number, v: number, x: number, y: number, p: Peca, s: Float32Array, escala: number) => void

export interface Peca {
  readonly forma: Forma
  readonly mat: MaterialDaPeca
  readonly dx: number
  readonly dy: number
  readonly bisel: number
  readonly eixo: number
  readonly tabua: number
  readonly semente: number
  readonly contorno: number
  readonly luz: number
  readonly alfa: number
  readonly suave: number
  readonly ruga: number
  readonly polar: Polar | undefined
  readonly arco: Arco | undefined
  readonly recesso: Recesso | undefined
  readonly curvaY: CurvaY | undefined
  /**
   * A mesma curva de `curvaY`, ao longo de x: só a peça girada um quarto de
   * volta na vista 3/4 (`tresQuartos.ts`, a tampa em arco do baú deitada de
   * lado) a tem. Ausente = o caminho de sempre, byte a byte.
   */
  readonly curvaX?: CurvaY
  readonly projeta: Projecao | undefined
  readonly metal: number
  readonly tex: Textura | null
  readonly base: Rgb
  readonly su: number
  readonly sv: number
  /** De cima ela não pinta nada (`soNaTresQuartos`): quem mede o que a vista de cima mostra num ponto passa por ela. */
  readonly soNaTresQuartos?: true
  /** Desenho colado na fachada na 3/4: não diz de que material ela é (`materialDaFrente` em `tresQuartos.ts`). */
  readonly decalque?: true
}

/** Sombra no chão: a forma arrastada do pé até a altura `z` (px). */
export interface Sombra {
  readonly forma: Forma
  readonly z: number
  readonly suave?: number
  readonly forca?: number
  /** Tampo solto no ar (mesa, assento): a sombra não é arrastada desde o pé. */
  readonly solta?: boolean
}

export interface Cena {
  readonly partes: Peca[]
  readonly sombras: Sombra[]
  /**
   * O escuro em que o pixel escuro demais é levantado (o piso de luz).
   * Ausente = o escuro quente da nogueira (`COR_DO_PISO`). A sebe (classe
   * folha) usa `PISO_DA_FOLHA`: com a nogueira, o contorno dela saía marrom.
   */
  corDoPiso?: Rgb
  /**
   * As formas da cena dizem a distância até a beira de verdade (nunca mais que o dobro dela): a pintura pula os pontos longe de cada peça em
   * vez de perguntar a todos. Ausente = pergunta a todos.
   */
  distanciaCerta?: true
  /**
   * Só a SOMBRA QUE AS PEÇAS PROJETAM (29/11/2026, a peça que mexe): nada é pintado, e a imagem sai preta com o alfa
   * do quanto as peças escureceriam o que está embaixo delas (`projetar`), só onde há uma das peças de `sobre` (a
   * parte parada e as peças de antes, em repouso): na imagem inteira, a sombra escurece as peças de baixo e não o
   * chão. A tela a põe entre a parte parada e a peça que gira, e a sombra anda com a peça. Sem o chão (`sombras`), que
   * fica na imagem da peça.
   */
  soASombraProjetada?: { readonly sobre: readonly Peca[] }
}
