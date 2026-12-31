import type { MapData, Pin } from '../../types/map'
import type { ChaveDaRegra, RegraEscolhida, VitrineDaLoja } from '../../types/mapa/loja'
import { lojaDoPino, quantoPaga } from '../populacao/loja/balcao'
import { PAGA_PADRAO } from '../populacao/loja/limites'
import { comLojaPorDentro } from '../populacao/loja/mudancas'
import { comAsMudadas, soAsMudadas, type RegrasDaLoja, type RegrasMudadas } from './escolhas'

/**
 * AS REGRAS DESTA LOJA. Moram na vitrine do pino, menos duas da loja da aba População, que já tinham casa em `LojaAberta`: quanto ela paga
 * e "cada compra espera você". Um lugar só para cada uma: aqui se lê e se grava no certo.
 */

/** A loja de antes da vitrine, que o mestre ainda não abriu na tela nova: compra de tudo, e no ponto solto cada compra espera por ele, como sempre esperou. */
const ehAntiga = (pin: Pick<Pin, 'loja' | 'vitrine'>): boolean => pin.vitrine === undefined && (pin.loja?.length ?? 0) > 0
const REGRAS_DA_ANTIGA: RegrasMudadas = { compraTudo: { liga: true }, esperaVoce: { liga: true } }

export function regrasDaLoja(map: MapData, pin: Pick<Pin, 'id' | 'loja' | 'vitrine'>): RegrasDaLoja {
  const regras = comAsMudadas(ehAntiga(pin) ? REGRAS_DA_ANTIGA : pin.vitrine?.regras)
  const daCidade = lojaDoPino(map, pin.id)
  if (daCidade === null) return regras
  const paga = quantoPaga(daCidade.loja)
  return { ...regras, vender: { liga: paga > 0, valor: paga }, esperaVoce: { liga: daCidade.loja.pergunta === true, valor: 0 } }
}

/** A vitrine em que se vai mexer: a loja antiga leva escrito o jeito como já funcionava, para o primeiro toque não mudar regra nenhuma. */
export function vitrineParaMexer(map: MapData, pin: Pick<Pin, 'id' | 'loja' | 'vitrine'>): VitrineDaLoja {
  if (pin.vitrine !== undefined) return pin.vitrine
  if (!ehAntiga(pin)) return {}
  const { esperaVoce, ...resto } = REGRAS_DA_ANTIGA
  return { regras: lojaDoPino(map, pin.id) === null ? { ...resto, esperaVoce } : resto }
}

/** As regras que medem o estoque contra o costume da loja (`LojaItem.comum`). */
const CONTAM_O_COSTUME: readonly ChaveDaRegra[] = ['renova', 'escassez']
export function contaOCostume(vitrine: Pick<VitrineDaLoja, 'regras'>): boolean {
  const regras = comAsMudadas(vitrine.regras)
  return CONTAM_O_COSTUME.some((chave) => regras[chave].liga)
}

const NA_CIDADE: readonly ChaveDaRegra[] = ['vender', 'esperaVoce']

/** O mapa com a regra mudada, no lugar em que ela mora. */
export function comRegra(map: MapData, pinId: string, chave: ChaveDaRegra, nova: RegraEscolhida): MapData {
  const pin = map.pins.find((p) => p.id === pinId)
  if (pin === undefined) return map
  const daCidade = lojaDoPino(map, pinId)
  if (daCidade !== null && NA_CIDADE.includes(chave)) {
    if (chave === 'esperaVoce') return comLojaPorDentro(map, daCidade.loja.id, { pergunta: nova.liga })
    const paga = nova.liga ? (nova.valor ?? (quantoPaga(daCidade.loja) || PAGA_PADRAO)) : 0
    return comLojaPorDentro(map, daCidade.loja.id, { paga: paga === PAGA_PADRAO ? null : paga })
  }
  const vitrine = vitrineParaMexer(map, pin)
  const antes = comAsMudadas(vitrine.regras)
  const regras = soAsMudadas(comAsMudadas({ ...vitrine.regras, [chave]: { liga: nova.liga, valor: nova.valor ?? antes[chave].valor } }))
  const { regras: _antes, ...semRegras } = vitrine
  // O costume é o estoque de quando a regra que conta com ele foi ligada, para o que ainda não tem um.
  const loja = CONTAM_O_COSTUME.includes(chave) && nova.liga ? pin.loja?.map((item) => (item.estoque === undefined || item.comum !== undefined ? item : { ...item, comum: item.estoque })) : pin.loja
  const novo: Pin = { ...pin, vitrine: { ...semRegras, ...(regras === undefined ? {} : { regras }) }, ...(loja === undefined ? {} : { loja }) }
  return { ...map, pins: map.pins.map((p) => (p.id === pinId ? novo : p)) }
}
