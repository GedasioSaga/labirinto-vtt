/**
 * ALCANCE: A FORMA DO GOLPE NA HORA (plano docs/design/habilidades/ALCANCE.md §3.2, §4 e §5). O
 * alcance do cartão (`alcanceDoCartao`, o único leitor; o Atacar desarmado é o alvo colado) com as
 * condições de quem usa (`alcanceComCondicoes`): a do selo montado e, sem ela, a da tabela de
 * condições pelo nome. O mesmo no host (`podeAgir`) e na mira.
 *
 * Puro: sem store, sem rede, sem Pixi.
 */

import { selosDoAlcance } from '../../../regras/batalha/alcance'
import { alcanceDaForma } from '../../ajusteDaFicha'
import type { Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { ALCANCE_DESARMADO, alcanceDoCartao, type CartaoComAlcance } from '../alcanceDoCartao'
import type { SeloDaBatalha } from '../combate'
import { alcanceComCondicoes, type GrupoDoAlcance, type SeloQueMudaOAlcance } from './condicoes'
import type { FormaDoAlcance } from './forma'

/**
 * A recusa do host quando o alvo, o centro ou um marcado está fora das casas acesas e o pedido não
 * trouxe a confirmação; a mira abre o "Fora do alcance, usar mesmo assim?" ao ler esta frase.
 */
export const MOTIVO_FORA_DO_ALCANCE = 'Fora do alcance: confirme para usar mesmo assim'

/**
 * Transformações, item 35: o que muda o alcance de quem age, os selos dele e o Alcance das formas ligadas da ficha
 * (`alcanceDaForma`, armas e técnicas). Sem a ficha ou o sistema, só os selos. Fase 2, item 6: os selos pela leitura
 * de `regras/batalha/alcance.ts` (`selosDoAlcance`), a mesma que põe esses selos antes do teto da carta do jogador.
 */
export function mudancasDoAlcanceDeQuemAge(selos: readonly SeloDaBatalha[] | undefined, tokenId: string, personagem: Personagem | null, sistema: SistemaDeRpg | null): SeloQueMudaOAlcance[] {
  const dosSelos = selosDoAlcance(selos, tokenId)
  return personagem === null || sistema === null ? dosSelos : [...dosSelos, ...alcanceDaForma(personagem, sistema)]
}

export interface AlcanceDoGolpe {
  forma: FormaDoAlcance
  /** "Alcance 6 → 4 (Ofuscado)"; `null` = nenhuma condição vale. */
  aviso: string | null
}

/** A forma que vale agora; `cartao` `null` = o Atacar desarmado. `null` = sem alcance definido (nada acende, o host não confere). */
export function alcanceDoGolpe(cartao: CartaoComAlcance | null, grupo: GrupoDoAlcance, selos: readonly SeloQueMudaOAlcance[]): AlcanceDoGolpe | null {
  const base = cartao === null ? ALCANCE_DESARMADO : (alcanceDoCartao(cartao)?.forma ?? null)
  if (base === null) return null
  const { forma, aviso } = alcanceComCondicoes(base, grupo, selos)
  return { forma, aviso }
}
