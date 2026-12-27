import type { MapData, Pin } from '../../../types/map'
import type { LojaAberta } from '../../../types/mapa/moradia'
import { comMoradia } from '../../moradia/mudancas'
import { textoDoBoato } from './boato'
import { AJUDANTES_MAX, FILA_MAX, PAGA_MAX } from './limites'

/*
 * O QUE OS CONTROLES DA LOJA GRAVAM (População, fatia 2). Puras; nada mudou, o MESMO mapa. O valor de fábrica não fica no arquivo.
 */

/** O que muda na loja; `null` tira (desliga), ausente deixa como está. */
export interface MudancaDaLoja {
  banca?: string | null
  fila?: number | null
  ajudantes?: number
  vigia?: boolean
  boato?: string | null
  /** "Contar de novo": esquece quem já ouviu. */
  ninguemOuviu?: true
  paga?: number | null
  pergunta?: boolean
}

const entre = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, Math.round(n)))

const CAMPOS = ['banca', 'fila', 'equipe', 'boato', 'paga', 'pergunta'] as const

/** A loja com os campos trocados; o que fica `undefined` sai do arquivo. */
function com(loja: LojaAberta, campos: Partial<Pick<LojaAberta, (typeof CAMPOS)[number]>>): LojaAberta {
  const nova: LojaAberta = { ...loja, ...campos }
  for (const campo of CAMPOS) if (nova[campo] === undefined) delete nova[campo]
  return nova
}

function mudada(loja: LojaAberta, muda: MudancaDaLoja): LojaAberta {
  let l = loja
  if (muda.banca !== undefined) l = com(l, { banca: muda.banca ?? undefined })
  if (muda.fila !== undefined) l = com(l, { fila: muda.fila === null ? undefined : entre(muda.fila, 1, FILA_MAX) })
  if (muda.ajudantes !== undefined || muda.vigia !== undefined) {
    const ajudantes = entre(muda.ajudantes ?? l.equipe?.ajudantes ?? 0, 0, AJUDANTES_MAX)
    const vigia = muda.vigia ?? l.equipe?.vigia === true
    l = com(l, { equipe: ajudantes === 0 && !vigia ? undefined : { ...(ajudantes === 0 ? {} : { ajudantes }), ...(vigia ? { vigia: true as const } : {}) } })
  }
  if (muda.boato !== undefined) {
    const texto = muda.boato === null ? null : textoDoBoato(muda.boato)
    // Boato novo, ninguém ouviu ainda.
    l = com(l, { boato: texto === null ? undefined : texto === l.boato?.texto ? l.boato : { texto } })
  }
  if (muda.ninguemOuviu === true && l.boato?.ouviram !== undefined) l = com(l, { boato: { texto: l.boato.texto } })
  if (muda.paga !== undefined) l = com(l, { paga: muda.paga === null ? undefined : entre(muda.paga, 0, PAGA_MAX) })
  if (muda.pergunta !== undefined) l = com(l, { pergunta: muda.pergunta ? true : undefined })
  return l
}

/** "Pôr mercadorias no balcão": o ponto "!" entra no mapa já ligado à loja, num passo só. */
export function comMercadorias(map: MapData, lojaId: string, pino: Pin): MapData {
  return comLojaPorDentro({ ...map, pins: [...map.pins, pino] }, lojaId, { banca: pino.id })
}

/** Um ponto "!" serve a uma loja só: ligado a esta, sai da outra, senão as duas venderiam a mesma estante e o cartão só leria as horas de uma. */
export function comLojaPorDentro(map: MapData, lojaId: string, muda: MudancaDaLoja): MapData {
  const lojas = map.moradia?.lojas ?? []
  const banca = muda.banca ?? null
  const novas = lojas.map((l) => (l.id === lojaId ? mudada(l, muda) : banca !== null && l.banca === banca ? com(l, { banca: undefined }) : l))
  return novas.every((l, i) => JSON.stringify(l) === JSON.stringify(lojas[i])) ? map : comMoradia(map, map.moradia?.casas ?? [], novas)
}
