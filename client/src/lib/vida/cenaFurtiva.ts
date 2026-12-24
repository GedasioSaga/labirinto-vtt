import type { MapData } from '../../types/map'
import type { TelaDaFicha } from './furtividade'
import type { CenaDaVida } from './tipos'

/**
 * A FURTIVIDADE SEM GUARDA (23/12/2026, pedido do dono: "mesmo com o furtividade ligado, não aparece para o jogador"):
 * o anel do passo, a pedra e a lanterna são da jogadora, e valem mesmo com a cena vazia de NPC. Puro.
 */

/** A Furtividade está ligada nesta cena? */
export function furtividadeLigada(map: MapData): boolean {
  return map.vidaDaCena?.furtividade?.ligada === true
}

/** Alguma cena com a Furtividade ligada tem ficha de jogador: o relógio da vida roda por ela, com ou sem NPC. */
export function algumaCenaFurtivaComJogador(cenas: readonly CenaDaVida[], jogadores: ReadonlySet<string>): boolean {
  if (jogadores.size === 0) return false
  return cenas.some(({ map }) => furtividadeLigada(map) && map.tokens.some((t) => jogadores.has(t.id)))
}

type TelasDaCena = ReadonlyMap<string, TelaDaFicha>

/** As telas da cena, cada uma com a referência de antes se diz o mesmo; tudo igual devolve o mapa de antes. */
function telasDaCena(antes: TelasDaCena, agora: TelasDaCena): TelasDaCena {
  let mudou = antes.size !== agora.size
  const juntas = new Map<string, TelaDaFicha>()
  for (const [id, tela] of agora) {
    const deAntes = antes.get(id)
    const igual = deAntes !== undefined && JSON.stringify(deAntes) === JSON.stringify(tela)
    juntas.set(id, igual ? deAntes : tela)
    if (!igual) mudou = true
  }
  return mudou ? juntas : antes
}

/**
 * As telas deste tique com a referência das de antes onde nada mudou: a jogadora parada não recebe envio a cada tique,
 * nem quando é a colega que anda (`net/vidaNoHost.ts` e `doApp/useAvisosAsPontes.ts` comparam por referência).
 */
export function telasQueMudaram(antes: ReadonlyMap<string, TelasDaCena>, agora: ReadonlyMap<string, TelasDaCena>): ReadonlyMap<string, TelasDaCena> {
  let mudou = antes.size !== agora.size
  const juntas = new Map<string, TelasDaCena>()
  for (const [sceneId, telas] of agora) {
    const deAntes = antes.get(sceneId)
    const daCena = deAntes === undefined ? telas : telasDaCena(deAntes, telas)
    juntas.set(sceneId, daCena)
    if (daCena !== deAntes) mudou = true
  }
  return mudou ? juntas : antes
}

/** Os NPCs pausaram: nenhum tique vem medir o passo, e o anel de cada uma volta a "Parada" em vez de ficar no último tamanho. */
export function comOsAneisParados(telas: ReadonlyMap<string, TelasDaCena>): ReadonlyMap<string, TelasDaCena> {
  const parada = (tela: TelaDaFicha): TelaDaFicha => (tela.a === undefined ? tela : { ...tela, a: 0 })
  return telasQueMudaram(telas, new Map([...telas].map(([sceneId, daCena]) => [sceneId, new Map([...daCena].map(([id, tela]) => [id, parada(tela)]))])))
}
