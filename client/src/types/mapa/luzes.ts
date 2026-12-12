/** A luz do mapa (saiu do `types/map.ts`, Fase 3). */

import type { Periodo } from './ambiente'
import type { NaCamada } from './camadas'
import type { EfeitoNaLuz, RegraDeEstado } from './estadoDoMundo'
import type { NoPiso } from './pisos'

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
