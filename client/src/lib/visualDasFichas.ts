/** O visual das fichas do mapa que nasce agora (22/12/2026, itens 33 e 34). Pura. */
import type { MapData } from '../types/map'
import type { FichasNaCena } from '../types/mapa/visualDasFichas'

/** O que um mapa novo traz. Função: cada mapa ganha o seu objeto. */
export function visualNovoDasFichas(): FichasNaCena {
  return { ligado: true, moldura: 'latao', grossura: 100, sai: 40, segundaBarra: { ligada: true } }
}

/** O mapa com o visual das fichas, se ainda não tem o campo; quem já tem (mesmo desligado) volta igual. */
export function comVisualNovoDasFichas(map: MapData): MapData {
  return map.visualDasFichas === undefined ? { ...map, visualDasFichas: visualNovoDasFichas() } : map
}
