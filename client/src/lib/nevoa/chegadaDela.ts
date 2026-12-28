/**
 * ONDE ELA CHEGA (27/12/2026): o chão em que o mestre procura a casa de quem atravessa um pino, é levada por ele ou sai do veículo. A
 * parede que a tela dela não mostra não desvia ninguém: a casa pulada contaria que há algo ali. Mas ninguém chega do outro lado da de
 * uma sala secreta fechada, nem dentro dela, que abriria. É a peça única das chegadas e das ações do mestre. Quem chama:
 * `chegadasNaSessao.ts`, `passagensDoMestreNaSessao.ts`, `fichaNaSessao.ts`, `movimentoNaSessao.ts` e `veiculosNaSessao.ts`, em
 * `net/sessao/`, `lib/caravan.ts` e `lib/gatherParty.ts`.
 */
import type { MapData, RegionPoint, Token } from '../../types/map'
import { moveCrossesWall } from '../collision'
import { mapaDoPiso, pisoDe } from '../pisos'
import { paredesComASecretaFechada, salasFechadasPara } from './escondidoDela'
import { comAsSecretasAbertas, semAParedeSobEla, semParedesDaZonaPara } from './escondidoDosJogadores'
import { isUsablePolygon, strictlyInside } from './salaSecreta'

export interface ChaoDaChegada {
  /** O mapa em que se procura a casa: só com as paredes do andar em que ela chega, sem as que ela não vê. */
  mapa: MapData
  /** De `de` até `casa` há uma parede que o `mapa` não tem, ou a casa cai na sala secreta fechada: ali ela não chega. */
  cortada: (de: RegionPoint, casa: RegionPoint) => boolean
  /** A casa cai numa sala secreta fechada para ela: chegar ali a abriria. */
  naSecreta: (casa: RegionPoint) => boolean
}

export interface QuemChega {
  playerId: string
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
  salasDescobertas: ReadonlySet<string> | undefined
  paredesEsbarradas: ReadonlySet<string> | undefined
}

const NADA_FECHADO = { cortada: (): boolean => false, naSecreta: (): boolean => false }

/** O chão sem nada escondido: vale o mapa que veio. */
export const chaoInteiro = (mapa: MapData): ChaoDaChegada => ({ mapa, ...NADA_FECHADO })

/**
 * `ficha`: a dela, já no pino ou na casa de chegada. A sala secreta em que ela já chega dentro está aberta para ela, e segura. `null` =
 * o mestre ainda não disse onde (a cena sem pino): o térreo, só com o que ela já descobriu.
 */
export function chaoDaChegada(map: MapData, ficha: Token | null, { playerId, secretReveals, salasDescobertas, paredesEsbarradas }: QuemChega): ChaoDaChegada {
  const piso = ficha === null ? 0 : pisoDe(ficha)
  const dela = comAsSecretasAbertas(semParedesDaZonaPara(map, piso, playerId, secretReveals), piso, { olhos: ficha === null ? [] : [ficha], descobertas: salasDescobertas })
  const andar = mapaDoPiso(dela, piso)
  // As que abriram já perderam a marca: as que sobram estão fechadas.
  const { secretRooms, daSalaSecreta } = salasFechadasPara(andar, undefined)
  if (secretRooms.length === 0) return { mapa: andar.walls === dela.walls ? dela : { ...dela, walls: andar.walls }, ...NADA_FECHADO }
  const salas = secretRooms.filter((r) => isUsablePolygon(r.points))
  const tiradas = andar.walls.filter(daSalaSecreta)
  const naSecreta = (casa: RegionPoint): boolean => salas.some((r) => strictlyInside(r.points, casa))
  return {
    mapa: { ...dela, walls: paredesComASecretaFechada(andar, { salasDescobertas: undefined, paredesEsbarradas }) },
    naSecreta,
    // O pino pode estar bem em cima da linha da parede: essa não corta, senão nenhuma casa servia.
    cortada: (de, casa) => naSecreta(casa) || semAParedeSobEla(tiradas, de).some((w) => moveCrossesWall(de, casa, w)),
  }
}

/**
 * As casas de quem fica junto de uma ficha em `de`. `procura` recebe o que cada casa tem de passar: a cortada é pulada, e a ficha senta
 * na livre seguinte, porque empilhada com chão livre em volta ela contaria que há algo ali. Se o corte tira todas, a própria casa de
 * quem a leva; `null` = não cabe nem sem ele.
 */
export function casasJuntoDe({ cortada }: Pick<ChaoDaChegada, 'cortada'>, de: RegionPoint, procura: (serve?: (casa: RegionPoint) => boolean) => readonly (RegionPoint | null)[]): (RegionPoint | null)[] {
  const casas = procura((casa) => !cortada(de, casa))
  const semCorte = casas.includes(null) ? procura() : casas
  return casas.map((casa, i) => casa ?? ((semCorte[i] ?? null) === null ? null : { x: de.x, y: de.y }))
}
