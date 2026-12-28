/**
 * ONDE ELA CHEGA (27/12/2026): o chão em que o mestre procura a casa de quem atravessa um pino ou sai do veículo. A parede que a tela
 * dela não mostra não desvia ninguém: a casa pulada contaria que há algo ali. Mas ninguém chega do outro lado dela, nem dentro da
 * sala secreta fechada, que abriria. Quem chama: `net/sessao/chegadasNaSessao.ts` e `net/sessao/veiculosNaSessao.ts`.
 */
import type { MapData, RegionPoint, Token, Wall } from '../../types/map'
import { moveCrossesWall } from '../collision'
import { mapaDoPiso, pisoDe } from '../pisos'
import { paredesComASecretaFechada, salasFechadasPara } from './escondidoDela'
import { semAParedeSobEla, semParedesDaZonaPara } from './escondidoDosJogadores'
import { isUsablePolygon, salasSecretasPara, strictlyInside } from './salaSecreta'

export interface ChaoDaChegada {
  /** O mapa em que se procura a casa, sem as paredes que ela não vê. */
  mapa: MapData
  /** De `de` até `casa` há uma parede que o `mapa` não tem, ou a casa cai na sala secreta fechada: ali ela não chega. */
  cortada: (de: RegionPoint, casa: RegionPoint) => boolean
}

export interface QuemChega {
  playerId: string
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
  salasDescobertas: ReadonlySet<string> | undefined
  paredesEsbarradas: ReadonlySet<string> | undefined
}

const NADA_CORTA = (): boolean => false

/** `ficha`: a dela, já no pino ou na casa de chegada. A sala secreta em que ela já chega dentro está aberta para ela, e segura. */
export function chaoDaChegada(map: MapData, ficha: Token, { playerId, secretReveals, salasDescobertas, paredesEsbarradas }: QuemChega): ChaoDaChegada {
  const piso = pisoDe(ficha)
  const semZona = semParedesDaZonaPara(map, piso, playerId, secretReveals)
  const andar = mapaDoPiso(semZona, piso)
  const abertas = new Set(salasSecretasPara(andar, [ficha], salasDescobertas).abertas.map((sala) => sala.id))
  const walls = paredesComASecretaFechada(andar, { salasDescobertas: abertas, paredesEsbarradas })
  if (walls === andar.walls) return { mapa: semZona, cortada: NADA_CORTA }
  const { secretRooms, daSalaSecreta } = salasFechadasPara(andar, abertas)
  const salas = secretRooms.filter((r) => isUsablePolygon(r.points))
  const tiradas: Wall[] = andar.walls.filter(daSalaSecreta)
  return {
    mapa: { ...semZona, walls },
    // O pino pode estar bem em cima da linha da parede: essa não corta, senão nenhuma casa servia.
    cortada: (de, casa) => salas.some((r) => strictlyInside(r.points, casa)) || semAParedeSobEla(tiradas, de).some((w) => moveCrossesWall(de, casa, w)),
  }
}
