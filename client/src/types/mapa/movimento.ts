/** Altura e jeito de andar, custo do terreno e efeito de condição (goal de 22/12/2026, itens 22, 30 e 31). Lidos em `regras/movimento/leitura.ts`. */

import type { LuzDoItem } from './itens'

/** Como a ficha anda. 'andar' é o ausente: nunca se grava. */
export type JeitoDeAndar = 'andar' | 'nadar' | 'voar' | 'escalar'
export type JeitoEspecial = Exclude<JeitoDeAndar, 'andar'>

/** Ausente = anda no chão, como antes. */
export interface MovimentoDaFicha {
  /** Ausente = andar. */
  jeito?: JeitoEspecial
  /** Casas acima do chão, 0,5 a 20, passo 0,5. Ausente = no chão. Voar sem altura gravada = 1. */
  altura?: number
  /** Os jeitos que a dona pode ligar pela tela dela. Ausente = só o mestre troca. Nunca vai aos colegas. */
  doDono?: readonly JeitoEspecial[]
}

/** O objeto presente = ligado, até vazio (`{}`). Cada número: casas de custo por casa andada, 1 a 5, passo 0,5; ausente = 2. */
export interface CustoDoTerreno {
  /** Andar ou escalar dentro da água. */
  agua?: number
  /** Nadar fora da água. */
  foraDaAgua?: number
  /** Subir ou descer o barranco, ou passar por cima de móvel baixo, escalando. */
  escalar?: number
}

/** O que as condições podem mudar nas fichas desta cena. Chave ausente = não muda, como antes. */
export interface EfeitosNasFichas {
  visao?: true
  tamanho?: true
  luz?: true
}

/** O que UMA condição faz na ficha enquanto dura. A força mora aqui, por condição. */
export interface EfeitoNaFicha {
  /** Vê no máximo até aqui, em casas, 0,5 a 20, passo 0,5. */
  visao?: number
  /** Multiplica o tamanho, 0,25 a 4. */
  tamanho?: number
  /** A ficha ilumina como se levasse este item aceso. */
  luz?: LuzDoItem
}
