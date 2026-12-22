/** Moldura e segunda barra das fichas (goal de 22/12/2026, itens 33 e 34). Lidas em `lib/molduras.ts` e `lib/doMapFile/visualDasFichasDoArquivo.ts`. */

import type { TomDoRecurso } from '../../lib/sistemaDeRpg'
import type { TokenHealth } from './fichas'

/** Id novo entra aqui e em `MOLDURAS` (`lib/molduras.ts`); id não muda depois de publicado. */
export type IdDaMoldura = 'latao' | 'ferro' | 'ouro' | 'madeira' | 'osso' | 'corda' | 'pedra' | 'rubi'

/** A segunda barra da cena, embaixo da vida. */
export interface SegundaBarraDaCena {
  /** Desligada = só a vida, como antes. */
  ligada: boolean
  /** Id do recurso do sistema, 1 a 40 letras. Ausente ou desconhecido = a energia com máximo. */
  recurso?: string
  /** Só o mestre vê; nada vai ao jogador. Ausente = o jogador vê onde já vê a vida. */
  soMestre?: true
}

/** O visual das fichas nesta cena. Ausente no mapa = o desenho de antes, igual. */
export interface FichasNaCena {
  /** Desligado = o desenho de antes, com os ajustes guardados. */
  ligado: boolean
  /** A moldura de quem não escolheu a sua. Ausente = o aro liso de antes. */
  moldura?: IdDaMoldura
  /** %, 60 a 160. Ausente = 100. */
  grossura?: number
  /** Quanto o personagem sai do anel, %, 0 a 100. Ausente = 0. Só vale em arte de fundo transparente. */
  sai?: number
  segundaBarra?: SegundaBarraDaCena
}

/** A escolha DESTA ficha, do mestre. Nunca vai pela rede. Ausente = a da cena. */
export interface MolduraDaFicha {
  /** 'nenhuma' = o aro liso de antes, mesmo com a cena ligada. Ausente = a da cena (só o `sai` é desta ficha). */
  id?: IdDaMoldura | 'nenhuma'
  /** `false` = esta não sai do anel. Ausente = o que a cena diz. */
  sai?: false
}

/** Campo de FIO: a moldura já resolvida pelo mestre. */
export interface MolduraNaTela {
  id: IdDaMoldura
  grossura: number
  sai: number
}

/** Campo de FIO: a segunda barra, só a proporção em centésimos e o tom. */
export interface SegundaBarraNaTela {
  proporcao: TokenHealth
  tom: TomDoRecurso
}
