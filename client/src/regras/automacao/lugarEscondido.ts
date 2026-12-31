/** O lugar que uma frase do pino aponta: uma sala ou uma zona oculta da cena, pelo mesmo id. É o alvo do efeito "revelar" e do "ao entrar". */
import type { MapData } from '../../types/map'
import type { NomeNaFrase } from './frases'

export function nomeDoLugarEscondido(map: MapData, id: string): NomeNaFrase | null {
  const sala = map.regions.find((r) => r.id === id)
  if (sala !== undefined) {
    const nome = sala.room?.name.trim() ?? ''
    return { artigo: 'a', nome: nome === '' ? 'sala' : `sala ${nome}` }
  }
  const zona = (map.concealZones ?? []).find((z) => z.id === id)
  if (zona === undefined) return null
  const nome = zona.name.trim()
  return { artigo: 'a', nome: nome === '' ? 'zona oculta' : `zona “${nome}”` }
}
