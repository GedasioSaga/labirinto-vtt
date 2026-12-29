import { cleanItemName, quantidadeDe } from '../../../lib/items'
import type { AcervoDaMochila } from '../../../lib/mochila/armaNaMochila'
import { vendaDaVaga } from '../../../lib/mochila/banca'
import { lerPeriodo, PERIODO_PADRAO, type PeriodoLido } from '../../../lib/periodo'
import { MOEDAS_MAX, moedasDe } from '../../../lib/troca'
import type { CarriedItem, LojaItem, MapData, Periodo, Pin, Token } from '../../../types/map'
import type { LojaAberta } from '../../../types/mapa/moradia'
import { moradiaDaCena, type LojaComDono } from '../../moradia/quemMoraOnde'
import { LOJA_COMPLETA } from './chave'
import { PAGA_PADRAO } from './limites'

/*
 * O BALCÃO (População, fatia 2): a loja da aba População e as mercadorias do pino "!" são a mesma loja. `LojaAberta.banca` diz qual pino
 * é o dela; as mercadorias, os preços e o estoque continuam no pino (`Pin.loja`, `lib/loja.ts`), com a mesma compra. Aqui mora o que a
 * loja acrescenta: abre e fecha pela hora, o lojista vende sozinho, compra da mochila e conta o boato. Puro.
 */

/** Quanto a loja paga, em %; 0 = ela não compra. */
export const quantoPaga = (loja: Pick<LojaAberta, 'paga'>): number => loja.paga ?? PAGA_PADRAO

/** A loja da População que atende pelo pino `pinId`; `null` = o pino é uma banca solta, como sempre foi. */
export function lojaDoPino(map: MapData, pinId: string): LojaComDono | null {
  if (!LOJA_COMPLETA || map.moradia?.lojas?.some((l) => l.banca === pinId) !== true) return null
  return moradiaDaCena(map).lojas.find((l) => l.loja.banca === pinId) ?? null
}

/**
 * A hora que abre e fecha a loja: a da sessão, em toda cena. A luz da cena interior ou presa num período (`periodoDaCena`) não conta: quem
 * atende vive pela hora da sessão, e a loja fecha quando ele vai dormir.
 */
export const horaDaLoja = (sessao: PeriodoLido | null | undefined): Periodo => lerPeriodo(sessao) ?? PERIODO_PADRAO

/** A cena tem loja que vende no balcão: a hora da loja muda a tela de quem está nela. */
export const temBalcao = (map: Pick<MapData, 'moradia'>): boolean => LOJA_COMPLETA && map.moradia?.lojas?.some((l) => l.banca !== undefined) === true

/** Tem quem atenda e é hora dela. */
export const abertaAgora = (loja: LojaComDono, periodo: Periodo): boolean => loja.falta === null && loja.abre.includes(periodo)

/** O que a jogadora sabe do balcão: se a loja está aberta. Quem atende, a fila, a equipe e o boato ficam com o mestre. */
export interface BalcaoNoPino {
  aberta: boolean
}

/**
 * Os pinos do recorte dela com o balcão de cada loja. Só mexe em pino que já passou pela névoa. No que ela vê AGORA (`aVista`), aberta = há
 * quem atenda. No que ela só lembra, vale o horário e nada mais: a loja que perdeu o dono ou o balcão longe dela contaria isso, e o toque
 * de recolher (`fechadas`) também, então ele só fecha a que ela vê. A compra é sempre decidida pela regra inteira (`abertaAgora`).
 */
export function comBalcaoParaJogador(pins: readonly Pin[], map: MapData, periodo: Periodo, aVista: ReadonlySet<string>, fechadas = false): Pin[] {
  if (!temBalcao(map)) return [...pins]
  return pins.map((pin) => {
    const loja = lojaDoPino(map, pin.id)
    return loja === null ? pin : { ...pin, balcao: { aberta: aVista.has(pin.id) ? !fechadas && abertaAgora(loja, periodo) : loja.abre.includes(periodo) } }
  })
}

/** O que o lojista paga por uma vaga da mochila. Vai só o id da vaga: o nome é o que ela já lê na mochila dela. */
export interface OfertaDoLojista {
  vagaId: string
  paga: number
}

/** As vagas que o lojista compra, com o preço de cada uma. Arma equipada, item sem preço e o que não vale nada ficam de fora. */
export function ofertasDoLojista(mochila: readonly CarriedItem[], banca: readonly LojaItem[], porcento: number, acervo: Pick<AcervoDaMochila, 'paraDar'>, precoDoAcervo: (itemId: string) => number | null | undefined): OfertaDoLojista[] {
  if (porcento <= 0) return []
  return mochila.flatMap((vaga) => {
    const venda = vendaDaVaga(mochila, vaga.id, banca, acervo, precoDoAcervo, 'previa', porcento)
    return 'recusa' in venda || venda.recebeu <= 0 ? [] : [{ vagaId: vaga.id, paga: venda.recebeu }]
  })
}

/** Por que o lojista não comprou. `mudou`: a vaga saiu da mochila, foi equipada ou perdeu o preço. `bolsa`: não caberia mais dinheiro. */
export type RecusaDoLojista = 'mudou' | 'bolsa'

/** A venda pronta para uma gravação só: a mochila, a bolsa e a mercadoria que volta à prateleira. */
export interface VendaAoLojista {
  mochila: CarriedItem[]
  moedas: number
  recebeu: number
  nome: string
  /** A mercadoria da loja que vende o mesmo item e conta estoque; `null` = nenhuma. */
  reposta: string | null
}

/** Vende 1 da vaga ao lojista. Moeda nunca some: a bolsa que não aguenta o preço inteiro recusa. */
export function venderAoLojista(ficha: Pick<Token, 'mochila' | 'moedas'>, vagaId: string, banca: readonly LojaItem[], porcento: number, acervo: Pick<AcervoDaMochila, 'paraDar'>, precoDoAcervo: (itemId: string) => number | null | undefined, freshId: string): VendaAoLojista | RecusaDoLojista {
  const mochila = ficha.mochila ?? []
  const vaga = mochila.find((item) => item.id === vagaId)
  const venda = vaga === undefined || porcento <= 0 ? null : vendaDaVaga(mochila, vagaId, banca, acervo, precoDoAcervo, freshId, porcento)
  if (vaga === undefined || venda === null || 'recusa' in venda || venda.recebeu <= 0 || quantidadeDe(vaga) < 1) return 'mudou'
  const moedas = moedasDe(ficha) + venda.recebeu
  if (moedas > MOEDAS_MAX) return 'bolsa'
  const mercadoria = banca.find((m) => m.id === venda.mercadoriaId)
  return { mochila: venda.mochila, moedas, recebeu: venda.recebeu, nome: cleanItemName(vaga.nome), reposta: mercadoria?.estoque === undefined ? null : mercadoria.id }
}
