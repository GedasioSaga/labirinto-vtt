/**
 * O CLARO QUE VEM DE FORA (29/12/2026): no escuro, a luz parada além da borda do mapa ainda clareia o que alcança do lado de
 * dentro, como a do poste na calçada. A luz entra, a fonte não: ela já saiu do mapa do recorte (`mapaAteABorda.ts`), e quem mede o
 * claro, aparado na borda, é o escuro (`lib/darkness.ts`). Do lado de dentro seguram a luz as paredes de quem olha, as mesmas da
 * visão; daqui vão só as de lá, na cena como ela a conhece (`pisoComoElaConhece`): sem o que mora na zona oculta, sem a sala
 * secreta fechada e sem o que é de camada que ela não vê.
 *
 * A luz que a jogadora não receberia (escondida, secreta, apagada, em zona oculta, em sala secreta ou sob teto) não clareia, e a
 * tocha presa a uma ficha de fora também não: o claro andando contaria por onde ela vai.
 */
import { bordaDoMapa, dentroDaBorda, ladoDaCaixa, renteABorda, trechosForaDaBorda } from '../../regras/bordaDoMapa'
import { emCimaDeEscondido } from '../../regras/interior/oQueEstaEmCima'
import { paredesComVaoDasPortas } from '../../regras/vaoDaPorta'
import type { FloorPiece, MapData, Prop, RegionPoint } from '../../types/map'
import { aguasDaVisaoDoJogador } from '../agua/comoChao'
import type { DarkLight } from '../darkness'
import { pointInRing } from '../floorContour'
import { luzDoCarimbo, luzDoObjeto, luzesDosCarimbos, raioDaLuzDoObjeto, raioDaLuzDosCarimbos } from '../luzDoFogo'
import { foraDoChaoLivre } from '../offFloor'
import { mapaDoPiso } from '../pisos'
import { roomHasRoof } from '../roomOps'
import { type Segment, visionSegments } from '../visibility'
import { drawingSamplePoints, floorPieceSamples, mostly, propSamplePoints } from './amostras'
import { cortesPorLista } from './cortesDaZona'
import { type OQueAbriuParaEla, pisoComoElaConhece, type SalasFechadas } from './escondidoDela'
import type { faseDasCamadasEDosOlhos } from './faseDasCamadasEDosOlhos'
import { soLuzesAcesas } from './olhos'
import { soAsDeDentro } from './pecasNaBorda'
import { semOsDaParedeEscondida, semOsPenduradosDaSecreta } from './penduradoNaSecreta'
import type { GroupViewer } from './tiposDaVista'

type NaCamadaDoJogador = ReturnType<typeof faseDasCamadasEDosOlhos>['naCamadaDoJogador']

/** A peça de Chão cortada volta na mesma lista: o contorno dela é caro, e fica guardado por lista. */
const chaoSemASecreta = cortesPorLista<FloorPiece>()

/** O Chão que limita a luz, e o de quem pousa, é só o que ela conhece: a passagem por dentro de uma forma escondida contaria que ela está lá. */
export function comOChaoDela(cena: MapData, { inSecretRoom, isClosedSecret, secretRoomIds, dentroDaSecreta }: SalasFechadas, naCamadaDoJogador: NaCamadaDoJogador): MapData {
  if (foraDoChaoLivre(cena)) return cena
  const daSecreta = (amostras: readonly RegionPoint[]): boolean => mostly(amostras, inSecretRoom)
  const saem = new Set(cena.floor.filter((f) => (cena.versaoDasCamadas === 2 && naCamadaDoJogador('peca', [f]).length === 0) || daSecreta(floorPieceSamples(f))).map((f) => f.id))
  return {
    ...cena,
    floor: saem.size === 0 ? cena.floor : chaoSemASecreta(cena.floor, [...saem].join(' '), (pecas) => pecas.filter((f) => !saem.has(f.id))),
    regions: soAsDeDentro(cena.regions, (r) => !secretRoomIds.has(r.id) && !isClosedSecret(r) && !dentroDaSecreta(r) && naCamadaDoJogador('regiao', [r]).length > 0),
    drawings: soAsDeDentro(cena.drawings, (d) => d.secret !== true && naCamadaDoJogador('desenho', [d]).length > 0 && !daSecreta(drawingSamplePoints(d))),
    texturas: cena.texturas === undefined ? undefined : soAsDeDentro(cena.texturas, (t) => (t.tipo !== 'pincel' && t.tipo !== 'borracha') || !daSecreta(t.pontos)),
    aguas: aguasDaVisaoDoJogador(cena.aguas, true),
  }
}

export function clarosDeFora(ctx: {
  /** A cena como o mestre a tem, sem corte nenhum. */
  mapaDoMestre: MapData
  /** A cena até a borda, antes do corte da zona: o objeto com uma ponta do lado de dentro continua nela, e é luz do mapa. */
  mapaDaCena: MapData
  piso: number
  viewers: readonly GroupViewer[]
  naCamadaDoJogador: NaCamadaDoJogador
  abriu: OQueAbriuParaEla
}): DarkLight[] {
  const { mapaDoMestre, mapaDaCena, piso, viewers, naCamadaDoJogador, abriu } = ctx
  if (mapaDaCena.lights === mapaDoMestre.lights && mapaDaCena.props === mapaDoMestre.props && mapaDaCena.carimbos === mapaDoMestre.carimbos) return []
  const borda = bordaDoMapa(mapaDoMestre)
  const alem = (p: RegionPoint): boolean => !dentroDaBorda(borda, p)
  const fichas = new Set(mapaDoMestre.tokens.map((t) => t.id))
  const noMapa = new Set(mapaDaCena.props.map((p) => p.id))

  /** As luzes de fora que alcançam o mapa, menos as que `some` tira. */
  const acesas = (cena: MapData, objetos: readonly Prop[], some: { ponto: (p: RegionPoint) => boolean; objeto: (p: Prop) => boolean }): DarkLight[] => {
    const luzes = naCamadaDoJogador('luz', cena.lights)
      .filter((l) => alem(l) && !l.hidden && l.apagada !== true && Number.isFinite(l.radius) && l.radius > 0 && !(l.attachedTokenId !== undefined && fichas.has(l.attachedTokenId)) && !some.ponto(l))
      .map((l): DarkLight => ({ x: l.x, y: l.y, radius: l.radius, forma: l.forma }))
    const deObjeto = objetos.flatMap((objeto): DarkLight[] => {
      const luz = noMapa.has(objeto.id) || objeto.secret === true ? null : luzDoObjeto(objeto)
      return luz === null || some.objeto(objeto) ? [] : [{ x: objeto.x, y: objeto.y, radius: raioDaLuzDoObjeto(objeto, luz, cena.grid), capped: true }]
    })
    const carimbos = naCamadaDoJogador('carimbo', cena.carimbos ?? []).filter((c) => alem(c) && luzDoCarimbo(c.tipo) !== null && !some.ponto(c))
    const deCarimbo = luzesDosCarimbos(carimbos, cena.grid).map((c): DarkLight => ({ x: c.x, y: c.y, radius: raioDaLuzDosCarimbos(c, cena.grid), capped: true }))
    return [...luzes, ...deObjeto, ...deCarimbo].filter(({ x, y, radius }) => ladoDaCaixa(borda, { minX: x - radius, minY: y - radius, maxX: x + radius, maxY: y + radius }) !== 'fora')
  }

  const acesa = soLuzesAcesas(mapaDoMestre, viewers)
  const inteiro = mapaDoPiso(acesa, piso)
  const nunca = (): boolean => false
  // Quase toda cena para aqui: a conta de baixo é cara, e só vale com uma luz de fora que chega ao mapa.
  if (acesas(inteiro, naCamadaDoJogador('objeto', inteiro.props), { ponto: nunca, objeto: nunca }).length === 0) return []

  const { map: cena, salas } = pisoComoElaConhece(acesa, piso, abriu)
  const tetos = cena.regions.filter((r) => roomHasRoof(r.room) && r.points.length >= 3)
  const fechado = (p: RegionPoint): boolean => salas.inSecretRoom(p) || tetos.some((r) => pointInRing(p, r.points))
  const objetoFechado = (p: Prop): boolean => propSamplePoints(p).some(fechado)
  const daParedeEscondida = semOsDaParedeEscondida(
    semOsPenduradosDaSecreta(naCamadaDoJogador('objeto', cena.props), inteiro.walls, cena.grid, salas.secretRoomRings),
    inteiro.walls,
    cena.grid,
    (w) => cena.versaoDasCamadas === 2 && naCamadaDoJogador('parede', [w]).length === 0,
  )
  const dela = new Set(daParedeEscondida.map((p) => p.id))
  const luzes = acesas(cena, daParedeEscondida, {
    ponto: fechado,
    objeto: (p) => objetoFechado(p) || emCimaDeEscondido(p, inteiro.props, (movel) => !dela.has(movel.id) || objetoFechado(movel)),
  })
  if (luzes.length === 0) return []

  const trechos = visionSegments({ ...comOChaoDela(cena, salas, naCamadaDoJogador), walls: paredesComVaoDasPortas(cena.walls) }).flatMap((s): Segment[] =>
    // A parede que corre em cima da borda vai inteira daqui: a do mapa cortado o escuro não conta duas vezes.
    renteABorda(borda, s) ? [s] : trechosForaDaBorda(borda, s).map((pedaco) => ({ ...s, ...pedaco })),
  )
  return luzes.map((luz) => ({ ...luz, deFora: { borda, trechos } }))
}
