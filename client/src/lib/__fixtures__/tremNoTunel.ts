/** A cena do trem que atravessa um túnel, com a Ana e a Bia no mesmo vagão: para os testes de quem vai debaixo da terra. */
import { posicionar } from '../../regras/ferrovia/composicao'
import { comAParteAVista, lugarNoTunel, type CarroNaCena } from '../../regras/ferrovia/naCena'
import { percursoDoTrem } from '../../regras/ferrovia/percurso'
import { lugarNoMapa } from '../../regras/ferrovia/quemVai'
import type { MapData, Token, Trilho } from '../../types/map'
import type { Trem } from '../../types/mapa/trens'
import { createEmptyMap } from '../mapFactory'

export const G = 50
/** O túnel vai da casa 22 à 46 do mapa, na linha de y = 6 casas. */
const LINHA: Trilho = { id: 'linha', nome: 'Linha', tipo: 'carga', bitola: 1.4, pontos: Array.from({ length: 64 }, (_, i) => ({ x: (i + 1) * G, y: 6 * G })), trechos: [{ jeito: 'tunel', de: 21, ate: 45 }] }
const TREM: Trem = { id: 'trem', nome: 'Trem', trilho: 'linha', pos: 0, sentido: 1, velocidade: 6, vagoes: [{ id: 'v_loco', tipo: 'diesel' }, { id: 'v_fechado', tipo: 'fechado' }] }

export const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null, color: '#336699', ...extra })

/** O mapa com o trem parado em `casa`, a Ana e a Bia a 2,2 casas uma da outra no segundo carro, marcadas como o relógio do mestre marca. */
export function mapaComOTremEm(casa: number, extra: Partial<MapData> = {}): { map: MapData; trem: Trem; carros: readonly CarroNaCena[] } {
  const percurso = percursoDoTrem([LINHA], LINHA.id, G)
  if (percurso === null) throw new Error('sem percurso')
  const trem = { ...TREM, pos: casa }
  const carros = comAParteAVista(percurso, posicionar(percurso, TREM.vagoes, casa * G, 1, G))
  const vagao = carros[1]
  const aBordo = (id: string, frente: number): Token => {
    const { x, y } = lugarNoMapa(vagao, { frente, lado: 0 }, G)
    return ficha(id, x, y, { playerCharacter: true, ...(lugarNoTunel(vagao, frente, G) ? { noTunel: TREM.id } : {}) })
  }
  return { map: { ...createEmptyMap('m', 'Mapa', 70, 20, G), trilhos: [LINHA], trens: [trem], tokens: [aBordo('ana', 1), aBordo('bia', -1.2)], ...extra }, trem, carros }
}
