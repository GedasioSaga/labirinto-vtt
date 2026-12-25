import { devolverBala } from '../lib/canhao/municaoNaMochila'
import { carriedItemsOf } from '../lib/items'
import type { AcaoDoTiro, BalaGasta, DecisaoDoTiro, TiroDoMestre } from '../net/canhaoNoHost'
import { pegosPelasBalas, type CanhaoResolvido } from '../regras/canhao'
import { applyItemsInScene, useAdventureStore } from '../stores/adventureStore'
import { useCanhaoStore, type CartaDoTiro } from '../stores/canhaoStore'
import { devolverVidaDoTiro, linhasDaCarta, tirarVidaDoTiro } from '../stores/danoDoCanhao'
import { useMapStore } from '../stores/mapStore'
import { devolverAAcao } from './canhaoNaBatalha'
import type { MapData } from '../types/map'

/**
 * A CARTA DO TIRO, a mesma para o tiro do mestre e o da jogadora: abre quando a última bala cai, com quem está no lugar
 * NAQUELA hora (quem correu durante o voo se salva), só no piso do canhão. O dano só sai no "Aplicar".
 */
export interface TiroComCarta {
  readonly tiro: Pick<TiroDoMestre, 'id' | 'peca' | 'mapId' | 'origem' | 'quedas'>
  readonly canhao: CanhaoResolvido
  readonly titulo: string
  /** Do disparo à última bala no chão, em s. */
  readonly ultimaQueda: number
  /** O tiro é de uma jogadora: a sessão anota quem ela vê ser pego, e a decisão chega a ela. */
  readonly caiu?: (pegos: readonly string[]) => void
  readonly acao?: AcaoDoTiro
  readonly bala?: BalaGasta
}

/** O mapa do tiro como está agora: o aberto, ou o de uma cena de fundo (o grupo dividido). */
function mapaDoTiro(mapId: string): MapData | null {
  const { map } = useMapStore.getState()
  if (map.id === mapId) return map
  for (const slot of Object.values(useAdventureStore.getState().cache)) if (slot.status === 'ok' && slot.map.id === mapId) return slot.map
  return null
}

/** A bala volta à mochila da ficha, na cena onde ela atirou. A ficha que saiu de lá fica sem: o mestre a dá à mão. */
function devolverABala({ mapId, sceneId, tokenId, vaga }: BalaGasta): void {
  const ficha = mapaDoTiro(mapId)?.tokens.find((t) => t.id === tokenId)
  if (ficha === undefined) return
  applyItemsInScene({ ...(sceneId === null ? {} : { sceneId }), mochilas: [{ tokenId, mochila: devolverBala(carriedItemsOf(ficha), vaga) }] })
}

export function abrirCartaNaQueda({ tiro, canhao, titulo, ultimaQueda, caiu, acao, bala }: TiroComCarta): void {
  window.setTimeout(() => {
    const map = mapaDoTiro(tiro.mapId)
    if (map === null) return
    const pegos = pegosPelasBalas(canhao, tiro, map)
    caiu?.(pegos.map((a) => a.id))
    useCanhaoStore.getState().abrirCarta({
      id: tiro.id, titulo, estado: 'pendente', atingidos: linhasDaCarta(pegos, map.tokens), tirada: [], daJogadora: caiu !== undefined,
      ...(map.id === useMapStore.getState().map.id ? {} : { onde: map.name }),
      ...(acao === undefined ? {} : { acao }),
      ...(bala === undefined ? {} : { bala }),
    })
  }, ultimaQueda * 1000)
}

export interface DecisoesDaCarta {
  aplicar: (carta: CartaDoTiro) => void
  naoVale: (carta: CartaDoTiro) => void
  desfazer: (carta: CartaDoTiro) => void
}

/** `aoDecidir`: a decisão do tiro de uma jogadora, que a ponte leva a ela. */
export function decisoesDaCarta(aoDecidir: (tiroId: string, decisao: DecisaoDoTiro) => void): DecisoesDaCarta {
  const contar = (carta: CartaDoTiro, decisao: DecisaoDoTiro) => {
    if (carta.daJogadora) aoDecidir(carta.id, decisao)
  }
  return {
    aplicar: (carta) => {
      const tirada = tirarVidaDoTiro(carta.atingidos)
      useCanhaoStore.getState().marcarCarta(carta.id, 'aplicado', tirada)
      contar(carta, 'valeu')
    },
    naoVale: (carta) => {
      useCanhaoStore.getState().marcarCarta(carta.id, 'nao-vale')
      contar(carta, 'naoVale')
    },
    desfazer: (carta) => {
      devolverVidaDoTiro(carta.tirada)
      if (carta.acao !== undefined) devolverAAcao(carta.acao)
      if (carta.bala !== undefined) devolverABala(carta.bala)
      useCanhaoStore.getState().fecharCarta(carta.id)
      contar(carta, 'desfeito')
    },
  }
}
