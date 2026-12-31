/** A luz do mapa (saiu do `types/map.ts`, Fase 3). */

import type { Periodo } from './ambiente'
import type { NaCamada } from './camadas'
import type { EfeitoNaLuz, RegraDeEstado } from './estadoDoMundo'
import type { FormaDaLuz } from './luzViva'
import type { NoPiso } from './pisos'

/**
 * O jeito de a luz bater. Os quatro da 0.6.41 (treme como fogo, pulsa, acende e apaga como sirene, falha como lâmpada
 * velha) e os 13 do item 12 (22/12/2026), que o app de antes do formato 8 lê como luz parada (`ehAnimacaoNova`).
 */
export type TipoDeRitmoDaLuz =
  | 'crepita' | 'pulsa' | 'sirene' | 'falha'
  | 'vela' | 'tocha' | 'brasa' | 'respira' | 'coracao' | 'relampago'
  | 'neon' | 'giratoria' | 'ondas' | 'redemoinho' | 'arcoiris' | 'fantasma'
  | 'musica'
export type VelocidadeDoRitmo = 'lenta' | 'media' | 'rapida'

/** Lido e contado em `lib/ritmoDaLuz.ts`. O que é igual ao de sempre fica ausente. */
export interface RitmoDaLuz {
  tipo: TipoDeRitmoDaLuz
  /** Ausente = média. */
  velocidade?: VelocidadeDoRitmo
  /** O brilho no ponto mais fraco, em % da intensidade. Ausente = o do tipo. */
  minimo?: number
  /** Bate junto com as outras luzes deste ritmo, em vez de cada uma no seu passo. */
  juntas?: boolean
  /**
   * A força da animação, em % (10 a 100): quanto dela aparece, no brilho, no tamanho, na cor e no desenho. Ausente =
   * inteira. Grava o formato 9 (`lib/doMapFile/formato9.ts`).
   */
  forca?: number
}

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
  /** PUZZLE DO BARCO (25/12/2026): o id do desafio que pôs esta lanterna na ficha do barco (`puzzles/barco/noMapa.ts`). Vale
   *  presa a ela: solta, é uma luz comum. Segue a luz em toda cópia. NUNCA sai no recorte do jogador. Ausente = luz de sempre. */
  daMelhoria?: string
  /** "Vista de longe" (lampião, janela acesa, farol): com linha de visão livre
   *  até ela, o jogador recebe a luz mesmo FORA do raio — só como ponto aceso,
   *  com raio 0 e sem a ficha que a carrega (`lib/fogFilter.ts`), nunca o que
   *  ela ilumina. `undefined` === false (comportamento de antes), sem migração. */
  vistaDeLonge?: boolean
  /** SÓ NO APP, nunca no arquivo nem no fio: a luz passa por cima da beira do relevo (a lava da cratera clareia a fumaça em volta). Parede, casa e rocha da caverna seguem segurando. */
  porCimaDoRelevo?: true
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
  /**
   * RITMO (0.6.41): o claro desta luz bate (`lib/ritmoDaLuz.ts`), de dia no
   * halo e à noite no mapa de luz. Só o desenho: o que o jogador enxerga conta
   * a luz acesa o tempo todo. Vai ao jogador (`lightForPlayer`). Ausente = parada.
   */
  ritmo?: RitmoDaLuz
  /**
   * TINGE O OBJETO (0.6.41): a luz do objeto que brilha pinta o próprio objeto no pico, de dia (`pixi/drawLights.ts`).
   * `raio` em px do mundo, do tamanho do objeto; `forca` de 0,1 a 1. Nasce na leitura (`lib/luzDoItem.ts`), nunca é
   * gravada; vai ao jogador (`lightForPlayer`). Ausente = só o halo.
   */
  tingeDoObjeto?: { raio: number; forca: number }
  /**
   * A FORMA DA LUZ (22/12/2026, item 11, `lib/luzViva.ts`): o raio claro e o cone. Ausente = a luz redonda de sempre.
   * Grava o formato 8.
   */
  forma?: FormaDaLuz
}
