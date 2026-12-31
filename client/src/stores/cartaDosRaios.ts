import type { MapData, Token } from '../types/map'
import type { AreaDeRaios } from '../types/mapa/raiosNaArea'
import { useCanhaoStore } from './canhaoStore'
import { linhasDaCarta } from './danoDoCanhao'
import { useMapStore } from './mapStore'

/**
 * A CARTA DOS RAIOS NUMA ÁREA (31/12/2026): a mesma do raio do clique, uma por área. Enquanto ela espera o mestre, o raio seguinte soma nela, em
 * vez de abrir outra. Decidida, o próximo que pegar alguém abre a de baixo. Nada sai da vida de ninguém sem o "Aplicar".
 */
interface CartaAberta {
  readonly id: string
  /** O dano somado de cada ficha, pelo token. */
  readonly danos: Map<string, number>
  raios: number
}

const abertas = new Map<string, CartaAberta>()

const titulo = (raios: number): string => (raios === 1 ? 'Raio na área' : `${raios} raios na área`)

function cartaDaArea(chave: string): CartaAberta {
  const antes = abertas.get(chave)
  if (antes !== undefined && useCanhaoStore.getState().cartas.some((c) => c.id === antes.id && c.estado === 'pendente')) return antes
  const nova: CartaAberta = { id: `raios-${crypto.randomUUID()}`, danos: new Map(), raios: 0 }
  abertas.set(chave, nova)
  return nova
}

/** Um raio da área pegou estas fichas. Ninguém pego = nenhuma carta. */
export function somarNaCartaDosRaios({ id }: Pick<AreaDeRaios, 'id'>, map: MapData, pegos: readonly Token[], dano: number): void {
  if (pegos.length === 0) return
  const carta = cartaDaArea(`${map.id}|${id}`)
  carta.raios += 1
  for (const ficha of pegos) carta.danos.set(ficha.id, (carta.danos.get(ficha.id) ?? 0) + dano)
  // A ficha que saiu do mapa enquanto a carta esperava sai dela também.
  const ainda = [...carta.danos].filter(([tokenId]) => map.tokens.some((t) => t.id === tokenId))
  useCanhaoStore.getState().abrirCarta({
    id: carta.id, titulo: titulo(carta.raios), estado: 'pendente', tirada: [], daJogadora: false,
    atingidos: linhasDaCarta(ainda.map(([tokenId, soma]) => ({ id: tokenId, dano: soma, balas: 1 })), map.tokens),
    ...(map.id === useMapStore.getState().map.id ? {} : { onde: map.name }),
  })
}
