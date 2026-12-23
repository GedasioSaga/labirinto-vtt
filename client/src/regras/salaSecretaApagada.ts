/**
 * A SALA SECRETA APAGADA (caça de bugs, rodada 2, 23/12/2026): o que o mestre pôs à mão dentro dela só não chegava à
 * jogadora por causa dela. Sem a sala, a ficha, o baú e a carta apareciam na tela dela na mesma hora. Aqui cada um passa a
 * secreto. Pura.
 *
 * As réguas são as do recorte (`lib/nevoa/`): o ponto da ficha e do pino, uma ponta que seja do objeto, a maior parte da
 * escada, do desenho e do gás. A ficha de jogador fica como está: o dono dela a perderia da tela.
 *
 * A parede solta, a luz, o chão, o carimbo e o abismo não têm a chave de secreto: `sobrouSemChave` diz se ficou algum, para
 * o aviso.
 */
import { drawingSamplePoints, floorPieceSamples, interiorSamples, mostly, propSamplePoints, stairSamples, wallMidpoint } from '../lib/nevoa/amostras'
import { boxRings, inAnyRing } from '../lib/nevoa/caixas'
import { aguaEscondidaDosJogadores } from '../lib/nevoa/escondidoDosJogadores'
import { isUsablePolygon, secretRoomsOf, strictlyInside } from '../lib/nevoa/salaSecreta'
import { pisoDe } from '../lib/pisoDaEntidade'
import type { MapData, NoPiso, PlayerSecret, RegionPoint } from '../types/map'
import type { GasDaCena, GasPintado } from '../types/mapa/gas'
import { gasOndePassa, quantasCasas } from './gas'

type Lugar = (p: RegionPoint) => boolean

/** O que só as salas secretas apagadas escondiam, num piso. */
interface LugarAberto {
  readonly piso: number
  readonly abriu: Lugar
  /** O mesmo, sem a borda: a parede da sala vizinha corre nela. */
  readonly dentro: Lugar
}

/** Os lugares que as salas secretas de `antes`, já fora de `depois`, escondiam. O que outra sala secreta ainda cobre não abriu. */
function lugaresAbertos(antes: MapData, depois: MapData): readonly LugarAberto[] {
  const ficaram = new Set(depois.regions.map((r) => r.id))
  const apagadas = secretRoomsOf(antes).filter((r) => !ficaram.has(r.id) && isUsablePolygon(r.points))
  return [...new Set(apagadas.map(pisoDe))].map((piso) => {
    const aneis = boxRings(apagadas.filter((r) => pisoDe(r) === piso).map((r) => r.points))
    const outras = boxRings(secretRoomsOf(depois).filter((r) => pisoDe(r) === piso).map((r) => r.points))
    const abriu: Lugar = (p) => inAnyRing(aneis, p) && !inAnyRing(outras, p)
    return { piso, abriu, dentro: (p) => abriu(p) && apagadas.some((r) => pisoDe(r) === piso && strictlyInside(r.points, p)) }
  })
}

const noPiso = (item: NoPiso, piso: number): boolean => pisoDe(item) === piso

/** A lista com `secret` nos que estavam escondidos. Nenhum: a mesma lista. */
function comSegredo<T extends PlayerSecret>(lista: T[], estava: (item: T) => boolean): T[] {
  if (!lista.some((item) => item.secret !== true && estava(item))) return lista
  return lista.map((item) => (item.secret !== true && estava(item) ? { ...item, secret: true } : item))
}

/** A maior parte das casas do gás, naquele piso, está no lugar. */
const gasMoraEm =
  (gas: GasDaCena, piso: number, lugar: Lugar) =>
  (g: GasPintado): boolean => {
    const soEle = { ...gas, gases: [g] }
    const la = gasOndePassa(soEle, lugar)
    return la !== undefined && la.gases.some((parte) => quantasCasas(la, parte, piso) * 2 > quantasCasas(soEle, g, piso))
  }

/** `depois` com o que as salas secretas apagadas escondiam já secreto. Nada a esconder = o mesmo `depois`. */
export function comOSegredoDaSala(antes: MapData, depois: MapData): MapData {
  return lugaresAbertos(antes, depois).reduce((map, { piso, abriu }): MapData => {
    const [aguaEscondida, aguaSegueEscondida] = [aguaEscondidaDosJogadores(antes), aguaEscondidaDosJogadores(map)]
    return {
      ...map,
      tokens: comSegredo(map.tokens, (t) => noPiso(t, piso) && t.playerCharacter !== true && abriu(t)),
      props: comSegredo(map.props, (p) => noPiso(p, piso) && propSamplePoints(p).some(abriu)),
      pins: comSegredo(map.pins, (p) => noPiso(p, piso) && abriu(p)),
      stairs: comSegredo(map.stairs, (s) => noPiso(s, piso) && mostly(stairSamples(s), abriu)),
      drawings: comSegredo(map.drawings, (d) => noPiso(d, piso) && mostly(drawingSamplePoints(d), abriu)),
      regions: comSegredo(map.regions, (r) => noPiso(r, piso) && r.points.length >= 3 && interiorSamples(r.points, r.points).every(abriu)),
      ...(map.pocas === undefined ? {} : { pocas: comSegredo(map.pocas, (p) => noPiso(p, piso) && abriu(p)) }),
      ...(map.plataformas === undefined
        ? {}
        : { plataformas: comSegredo(map.plataformas, (p) => p.paradas.includes(piso) && abriu({ x: p.x + p.largura / 2, y: p.y + p.altura / 2 })) }),
      ...(map.aguas === undefined
        ? {}
        : { aguas: comSegredo(map.aguas, (a) => noPiso(a, piso) && a.pontos.length > 0 && aguaEscondida(a, a.pontos[0]) && !aguaSegueEscondida(a, a.pontos[0])) }),
      ...(map.gas === undefined ? {} : { gas: { ...map.gas, gases: comSegredo(map.gas.gases, gasMoraEm(map.gas, piso, abriu)) } }),
    }
  }, depois)
}

/** Ficou na sala secreta apagada algo que o mapa não sabe esconder sozinho: parede solta, luz, chão, carimbo ou abismo. */
export function sobrouSemChave(antes: MapData, depois: MapData): boolean {
  return lugaresAbertos(antes, depois).some(
    ({ piso, abriu, dentro }) =>
      depois.walls.some((w) => noPiso(w, piso) && w.hidden !== true && dentro(wallMidpoint(w))) ||
      depois.lights.some((l) => noPiso(l, piso) && l.hidden !== true && abriu(l)) ||
      depois.floor.some((f) => noPiso(f, piso) && mostly(floorPieceSamples(f), abriu)) ||
      (depois.carimbos ?? []).some((c) => noPiso(c, piso) && abriu(c)) ||
      (depois.abismos ?? []).some((a) => noPiso(a, piso) && mostly(a.pontos, abriu)),
  )
}

const secretosDe = (map: MapData): Set<string> =>
  new Set(
    [map.tokens, map.props, map.pins, map.stairs, map.drawings, map.regions, map.pocas, map.plataformas, map.aguas, map.gas?.gases].flatMap((lista: readonly (PlayerSecret & { id: string })[] = [], qual) =>
      lista.filter((item) => item.secret === true).map((item) => `${qual}:${item.id}`),
    ),
  )

/** Quantos itens passaram a secretos entre os dois mapas, para o aviso. */
export function quantosViraramSecretos(antes: MapData, depois: MapData): number {
  if (antes === depois) return 0
  const eram = secretosDe(antes)
  return [...secretosDe(depois)].filter((id) => !eram.has(id)).length
}
