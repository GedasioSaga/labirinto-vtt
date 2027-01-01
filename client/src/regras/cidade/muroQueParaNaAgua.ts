/**
 * O MURO QUE PARA NA ÁGUA: os pedaços da linha dele sem pedra, com um pé dentro da água de cada lado. A água estreita ele atravessa inteiro.
 * É outra conta que a da cidade pronta (`mar/muroNaAgua.ts`): aqui o muro é um só, com os pontos que o mestre puxa. Pura.
 */
import type { MuralhaDoMapa } from '../../types/mapa/cidade'
import { curto } from './contas'
import type { Fundura } from './mar/aguasDeDentro'
import { trechosNaAgua } from './mar/margem'
import { linhaDaMuralha } from './terreno'

/** Água mais estreita que isto não para o muro. */
const ATRAVESSA = 4
/** Quanto o muro entra na água, e o menor pedaço que fica aberto de cada lado do meio. */
const [PE_NA_AGUA, MEIO_ABERTO] = [2.5, 1.5]

type Trechos = NonNullable<MuralhaDoMapa['naAgua']>
/** A mesma lista quando nada mudou: o muro igual continua o mesmo objeto. */
export function comOsTrechosMolhados(m: MuralhaDoMapa, agua: Fundura | null): MuralhaDoMapa {
  if (m.naAgua === undefined) return m
  const linha = linhaDaMuralha(m)
  const naAgua: Trechos = agua === null ? [] : trechosNaAgua(agua, linha, { fundo: 0.4, emenda: 4, menor: ATRAVESSA }).map(({ s0, s1, abre, fecha, total }) => {
    const pe = Math.max(0, Math.min(PE_NA_AGUA, (s1 - s0) / 2 - MEIO_ABERTO))
    // A ponta que já está na água não tem muro do outro lado.
    return [abre ? 0 : curto(s0 + pe), fecha ? curto(total) : curto(s1 - pe)] as const // as const: o par como tupla
  })
  return JSON.stringify(naAgua) === JSON.stringify(m.naAgua) ? m : { ...m, naAgua }
}
