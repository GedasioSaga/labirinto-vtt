/**
 * A LAVA QUE FERE (31/12/2026): `Agua.dano`, chave do mestre que nasce desligada, com quanto tira e de quanto em quanto tempo. Na luta conta no
 * começo da vez de quem está nela (`stores/batalha/daVez/condicoesDaVez.ts`); fora da luta só vira pergunta na Caixa do mestre
 * (`doApp/vigiaDaLava.tsx`). Não vai à jogadora: nem o número, nem a chave.
 *
 * NÃO FERE: quem está numa ponte, voando ou levado por outra ficha; a "Lava fria"; o trecho que a comporta secou; e a lava que os jogadores não
 * podem ver, porque a linha do registro contaria que ela existe. Pura.
 */
import { ehLavaFria } from '../lib/agua/dados'
import { aguaEmCima } from '../lib/agua/regra'
import { alturaDaFicha } from './movimento/altura'
import { carrierOf } from '../lib/carry'
import { aguaEscondidaDosJogadores } from '../lib/nevoa/escondidoDosJogadores'
import { pisoDe } from '../lib/pisoDaEntidade'
import type { Agua, DanoDaLava, MapData, Token } from '../types/map'
import { sobrePonteDoRelevo } from './relevo/altura'

/** O que esta lava faz com quem está nela; `null` = nada. */
export const danoDestaLava = (agua: Agua): DanoDaLava | null => (agua.liquido === 'lava' && agua.dano?.ligado === true && !ehLavaFria(agua) ? agua.dano : null)

export const algumaLavaFere = ({ aguas }: Pick<MapData, 'aguas'>): boolean => aguas !== undefined && aguas.some((agua) => danoDestaLava(agua) !== null)

/** A lava que fere em cima desta ficha, ou `null`. */
export function lavaNaFicha(map: MapData, token: Token, agora: number = Date.now()): DanoDaLava | null {
  if (!algumaLavaFere(map) || alturaDaFicha(token) > 0 || carrierOf(map, token) !== null) return null
  if (sobrePonteDoRelevo(map, token)?.(token) === true) return null
  const escondida = aguaEscondidaDosJogadores(map)
  const lava = aguaEmCima(map, pisoDe(token), (agua) => danoDestaLava(agua) !== null && agua.secret !== true && !escondida(agua), agora)(token)
  return lava === null ? null : danoDestaLava(lava)
}

/** O maior dano de uma lava da cena, para o balanceador; 0 = nenhuma fere. */
export const danoDaLavaNaCena = ({ aguas }: Pick<MapData, 'aguas'>): number => Math.max(0, ...(aguas ?? []).map((agua) => danoDestaLava(agua)?.quanto ?? 0))
