/**
 * A SALA SECRETA APAGADA (caça de bugs, rodada 2, 23/12/2026): o que o mestre pôs à mão dentro dela só não chegava à
 * jogadora por causa dela. Sem a sala, a ficha, o baú e a carta apareciam na tela dela na mesma hora. Aqui cada um passa a
 * secreto. Pura.
 *
 * APAGAR NUNCA TIRA DA TELA O QUE ALGUÉM JÁ VIU (`OQueAMesaViu`): a sala secreta que um jogador já descobriu sai sem esconder
 * nada, e a ficha de jogador nunca vira secreta. Só a sala que ninguém achou passa o que tem dentro para secreto.
 *
 * As réguas são as do recorte (`lib/nevoa/`): o ponto da ficha e do pino, uma ponta que seja do objeto e da escada, a maior
 * parte do desenho e do gás. O trilho usa a própria conta do recorte (`trilhosSemASalaApagada`).
 *
 * A luz, o papel no chão, a parede solta e outros não têm a chave de secreto: `semChaveNaSala` diz quais ficaram, para o aviso.
 */
import { drawingSamplePoints, floorPieceSamples, interiorSamples, mostly, propSamplePoints, stairSamples, wallMidpoint } from '../lib/nevoa/amostras'
import { boxRings, inAnyRing } from '../lib/nevoa/caixas'
import { aguaEscondidaDosJogadores } from '../lib/nevoa/escondidoDosJogadores'
import { estacaoMoraEm } from '../lib/nevoa/estacoesParaJogador'
import { faseDasZonasOcultas } from '../lib/nevoa/faseDasZonasOcultas'
import { penduradoNaSecreta } from '../lib/nevoa/penduradoNaSecreta'
import { isUsablePolygon, secretRoomsOf, strictlyInside } from '../lib/nevoa/salaSecreta'
import { ficouTrechoAVista, trilhosSemASalaApagada, type EsconderijosDoTrilho } from '../lib/nevoa/trilhosParaJogador'
import { mapaDoPiso, pisoDe } from '../lib/pisos'
import type { MapData, NoPiso, PlayerSecret, Prop, RegionPoint, Stair } from '../types/map'
import type { GasDaCena, GasPintado } from '../types/mapa/gas'
import type { Plataforma } from '../types/mapa/plataformas'
import { gasOndePassa, quantasCasas } from './gas'

type Lugar = (p: RegionPoint) => boolean

/** O que a memória da sessão sabe de uma cena (`HostSession.vistoPelosJogadores`), somados todos os jogadores. */
export interface VistoPelosJogadores {
  /** As salas secretas que algum deles já descobriu. */
  readonly salas: ReadonlySet<string>
  /** Os andares de que algum deles já recebeu a tela. */
  readonly pisos: ReadonlySet<number>
}

/** O que a mesa já viu do mapa. Quem lê a sessão, as fichas e os donos é a store (`stores/mapa/oQueAMesaViu.ts`). */
export interface OQueAMesaViu {
  /** As fichas que nunca viram secretas: as de jogador, e as ligadas a uma ficha de personagem que não está aqui (pode ser de um). */
  readonly deJogador: ReadonlySet<string>
  /** As salas secretas que algum jogador já descobriu, ou em que está agora, e as zonas ocultas reveladas a alguém. */
  readonly descobertas: ReadonlySet<string>
  /** Os andares que algum jogador já viu: a escada e a plataforma aparecem em dois, e esconder num as tiraria do outro. */
  readonly pisos: ReadonlySet<number>
}

const NENHUM: ReadonlySet<string> = new Set()
export const NINGUEM_VIU: OQueAMesaViu = { deJogador: NENHUM, descobertas: NENHUM, pisos: new Set() }

/** O que só as salas secretas apagadas escondiam, num piso. */
interface LugarAberto {
  readonly piso: number
  readonly abriu: Lugar
  /** Uma ponta que seja estava lá, e nenhuma está noutra sala secreta. */
  readonly abriuUmaPonta: (pontos: readonly RegionPoint[]) => boolean
  /** O que pende da parede dela, virado para dentro, com o meio no corpo da parede. */
  readonly pendurado: (p: Prop) => boolean
  /** O mesmo, sem a borda: a parede da sala vizinha corre nela. */
  readonly dentro: Lugar
  readonly doTrilho: EsconderijosDoTrilho
}

/** As salas secretas que ninguém descobriu: as que escondem de todos. */
const fechadasDe = (map: MapData, { descobertas }: OQueAMesaViu): MapData['regions'] => secretRoomsOf(map).filter((r) => !descobertas.has(r.id))

/**
 * Os lugares que as salas secretas de `antes`, já fora de `depois`, escondiam de todos. A sala que alguém já descobriu não
 * escondia dele; o que outra sala secreta ainda cobre não abriu.
 */
function lugaresAbertos(antes: MapData, depois: MapData, viu: OQueAMesaViu): readonly LugarAberto[] {
  const ficaram = new Set(depois.regions.map((r) => r.id))
  const apagadas = fechadasDe(antes, viu).filter((r) => !ficaram.has(r.id) && isUsablePolygon(r.points))
  return [...new Set(apagadas.map(pisoDe))].map((piso) => {
    const aneis = boxRings(apagadas.filter((r) => pisoDe(r) === piso).map((r) => r.points))
    const outras = boxRings(fechadasDe(depois, viu).filter((r) => pisoDe(r) === piso).map((r) => r.points))
    const nasApagadas: Lugar = (p) => inAnyRing(aneis, p)
    const nasOutras: Lugar = (p) => inAnyRing(outras, p)
    const abriu: Lugar = (p) => nasApagadas(p) && !nasOutras(p)
    return {
      piso,
      abriu,
      abriuUmaPonta: (pontos) => pontos.some(nasApagadas) && !pontos.some(nasOutras),
      pendurado: penduradoNaSecreta(antes.walls.filter((w) => pisoDe(w) === piso), antes.grid, aneis),
      dentro: (p) => abriu(p) && apagadas.some((r) => pisoDe(r) === piso && strictlyInside(r.points, p)),
      doTrilho: {
        zona: faseDasZonasOcultas({ map: mapaDoPiso(antes, piso), revealedToPlayer: (id) => viu.descobertas.has(id) }).inConcealZone,
        salasDeAntes: (p) => nasApagadas(p) || nasOutras(p),
        salasQueFicam: nasOutras,
      },
    }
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

/** Um item que aparece em mais de um andar, no mesmo ponto: a escada (o dela e o a que leva) e a plataforma (as paradas). */
interface DeVariosAndares {
  readonly andares: readonly number[]
  readonly pontos: readonly RegionPoint[]
}

const daEscada = (s: Stair): DeVariosAndares => ({ andares: s.levaAoPiso === undefined ? [pisoDe(s)] : [pisoDe(s), s.levaAoPiso], pontos: stairSamples(s) })
const daPlataforma = (p: Plataforma): DeVariosAndares => ({ andares: p.paradas, pontos: [{ x: p.x + p.largura / 2, y: p.y + p.altura / 2 }] })

/**
 * O item de dois andares que a sala apagada escondia num deles: vira secreto (`some`), ou fica (`fica`) porque no outro andar
 * um jogador já o vê, fora de sala secreta fechada. A chave de secreto é uma só: esconderia nos dois.
 */
function noutroAndar({ andares, pontos }: DeVariosAndares, lugar: LugarAberto, antes: MapData, viu: OQueAMesaViu): 'some' | 'fica' | null {
  if (!andares.includes(lugar.piso) || !lugar.abriuUmaPonta(pontos)) return null
  const escondidoEm = (andar: number): boolean => {
    const aneis = boxRings(fechadasDe(antes, viu).filter((r) => pisoDe(r) === andar).map((r) => r.points))
    return pontos.some((p) => inAnyRing(aneis, p))
  }
  return andares.some((andar) => andar !== lugar.piso && viu.pisos.has(andar) && !escondidoEm(andar)) ? 'fica' : 'some'
}

/** `depois` com o que as salas secretas apagadas escondiam já secreto. Nada a esconder = o mesmo `depois`. */
export function comOSegredoDaSala(antes: MapData, depois: MapData, viu: OQueAMesaViu = NINGUEM_VIU): MapData {
  return lugaresAbertos(antes, depois, viu).reduce((map, lugar): MapData => {
    const { piso, abriu, abriuUmaPonta, pendurado } = lugar
    const [aguaEscondida, aguaSegueEscondida] = [aguaEscondidaDosJogadores(antes), aguaEscondidaDosJogadores(map)]
    return {
      ...map,
      tokens: comSegredo(map.tokens, (t) => noPiso(t, piso) && !viu.deJogador.has(t.id) && abriu(t)),
      props: comSegredo(map.props, (p) => noPiso(p, piso) && (abriuUmaPonta(propSamplePoints(p)) || pendurado(p))),
      pins: comSegredo(map.pins, (p) => noPiso(p, piso) && abriu(p)),
      stairs: comSegredo(map.stairs, (s) => noutroAndar(daEscada(s), lugar, antes, viu) === 'some'),
      drawings: comSegredo(map.drawings, (d) => noPiso(d, piso) && mostly(drawingSamplePoints(d), abriu)),
      regions: comSegredo(map.regions, (r) => noPiso(r, piso) && r.points.length >= 3 && interiorSamples(r.points, r.points).every(abriu)),
      ...(map.pocas === undefined ? {} : { pocas: comSegredo(map.pocas, (p) => noPiso(p, piso) && abriu(p)) }),
      ...(map.plataformas === undefined ? {} : { plataformas: comSegredo(map.plataformas, (p) => noutroAndar(daPlataforma(p), lugar, antes, viu) === 'some') }),
      ...(map.aguas === undefined
        ? {}
        : { aguas: comSegredo(map.aguas, (a) => noPiso(a, piso) && a.pontos.length > 0 && aguaEscondida(a) && !aguaSegueEscondida(a)) }),
      ...(map.trilhos === undefined ? {} : { trilhos: trilhosSemASalaApagada(map.trilhos, (t) => noPiso(t, piso), lugar.doTrilho, map.grid) }),
      // Medida nas linhas de antes: a que acabou de ser partida na entrada da sala já conta o lugar de outro jeito.
      ...(map.estacoes === undefined ? {} : { estacoes: comSegredo(map.estacoes, (e) => estacaoMoraEm(e, antes, piso, abriu)) }),
      ...(map.gas === undefined ? {} : { gas: { ...map.gas, gases: comSegredo(map.gas.gases, gasMoraEm(map.gas, piso, abriu)) } }),
    }
  }, depois)
}

/** O que ficou na sala secreta apagada e o mapa não sabe esconder sozinho, pelo nome que vai no aviso. */
export function semChaveNaSala(antes: MapData, depois: MapData, viu: OQueAMesaViu = NINGUEM_VIU): readonly string[] {
  const lugares = lugaresAbertos(antes, depois, viu)
  const ficou = <T extends NoPiso>(lista: readonly T[] | undefined, la: (item: T, lugar: LugarAberto) => boolean): boolean =>
    lugares.some((lugar) => (lista ?? []).some((item) => noPiso(item, lugar.piso) && la(item, lugar)))
  const ficouPeloOutroAndar = (secreto: boolean | undefined, item: DeVariosAndares): boolean => secreto !== true && lugares.some((lugar) => noutroAndar(item, lugar, antes, viu) === 'fica')
  const porNome: readonly (readonly [string, boolean])[] = [
    ['escada para outro andar', depois.stairs.some((s) => ficouPeloOutroAndar(s.secret, daEscada(s)))],
    ['plataforma', (depois.plataformas ?? []).some((p) => ficouPeloOutroAndar(p.secret, daPlataforma(p)))],
    ['luz', ficou(depois.lights, (l, { abriu }) => l.hidden !== true && abriu(l))],
    ['papel', ficou(depois.documentos, (d, { abriu }) => d.lugar.tipo === 'ponto' && abriu(d.lugar))],
    ['desafio', ficou(depois.desafios, (d, { abriu }) => d.lugar.tipo === 'ponto' && abriu(d.lugar))],
    // A marca não guarda andar: é do térreo.
    ['bilhete ou seta', lugares.some(({ piso, abriu }) => piso === 0 && (depois.marcas ?? []).some(abriu))],
    ['parede solta', ficou(depois.walls, (w, { dentro }) => w.hidden !== true && dentro(wallMidpoint(w)))],
    ['chão', ficou(depois.floor, (f, { abriu }) => mostly(floorPieceSamples(f), abriu))],
    ['linha', ficou(depois.lines, (l, { abriuUmaPonta }) => abriuUmaPonta(l.points))],
    ['marcador', ficou(depois.markers, (m, { abriu }) => abriu({ x: m.cx, y: m.cy }))],
    ['carimbo', ficou(depois.carimbos, (c, { abriu }) => abriu(c))],
    ['abismo', ficou(depois.abismos, (a, { abriu }) => mostly(a.pontos, abriu))],
    ['ponte ou túnel do trilho', ficou(depois.trilhos, (t, { doTrilho }) => ficouTrechoAVista(t, doTrilho, depois.grid))],
  ]
  return porNome.filter(([, tem]) => tem).map(([nome]) => nome)
}

/** Saiu uma sala secreta que alguém já conhecia, e o que havia nela ficou à vista de todos por isso. */
export function ficouAVistaPorDescoberta(antes: MapData, depois: MapData, viu: OQueAMesaViu): boolean {
  return viu.descobertas.size > 0 && quantosViraramSecretos(depois, comOSegredoDaSala(antes, depois, { ...viu, descobertas: NENHUM })) > 0
}

const secretosDe = (map: MapData): Set<string> =>
  new Set(
    [map.tokens, map.props, map.pins, map.stairs, map.drawings, map.regions, map.pocas, map.plataformas, map.aguas, map.gas?.gases, map.trilhos, map.estacoes].flatMap((lista: readonly (PlayerSecret & { id: string })[] = [], qual) =>
      lista.filter((item) => item.secret === true).map((item) => `${qual}:${item.id}`),
    ),
  )

/** Quantos itens passaram a secretos entre os dois mapas, para o aviso. */
export function quantosViraramSecretos(antes: MapData, depois: MapData): number {
  if (antes === depois) return 0
  const eram = secretosDe(antes)
  return [...secretosDe(depois)].filter((id) => !eram.has(id)).length
}
