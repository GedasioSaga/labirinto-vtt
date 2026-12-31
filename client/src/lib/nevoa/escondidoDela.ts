/**
 * O QUE ESTÁ ESCONDIDO DELA NESTE PISO, para as mensagens que correm ao lado do recorte: a abertura para o andar de
 * baixo (`andarVistoDeCima.ts`), o tiro do canhão (`net/sessao/canhaoNaSessao.ts`) e o recado do mundo que muda
 * (`net/sessao/recadosDoMundoNaSessao.ts`). E o mapa inteiro como ela o conhece (`comoElaConhece`), para o tiro dela. Cada uma fazia a sua conta do que está à vista, só com a luz e o teto, e a
 * peça que o recorte não entrega aparecia por elas (22/12/2026). A luz e o teto continuam sendo de quem chama.
 *
 * As contas são as das fases do recorte (`lib/fogFilter.ts`), não cópias: camada, zona oculta (com o pincel de revelar)
 * e sala secreta fechada.
 */
import { bordaDoMapa, dentroDaBorda } from '../../regras/bordaDoMapa'
import type { Light, MapData, Prop, Region, Token, Wall } from '../../types/map'
import { contextoDeCamadas } from '../camadas/consulta'
import { semCarimbosQueTapamEscondidos } from '../carimbosQueBarram'
import { comParedesDaImagem } from '../importarMapa/paredesDaImagem'
import { objetoTapaVisao } from '../obstaculosDeObjeto'
import { mapaDoPiso, pisoDe } from '../pisos'
import { DOOR_VISION_PROBE, doorSamples, interiorSamples, propSamplePoints, wallMidpoint } from './amostras'
import { comCamadaApagadaOcultaDoJogador, semParedesDaCamadaEscondida } from './escondidoDosJogadores'
import { faseDasSalasSecretas } from './faseDasSalasSecretas'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { cavernasSemASecreta } from './cavernaEscondida'
import { largadoAqui } from './largadoNaZona'
import { mapaAteABorda } from './mapaAteABorda'
import { paredesComoElaConhece } from './paredesDaPortaSecreta'
import { reguaDasParedes } from './paredesForaDaZona'
import { penduradoNaSecreta } from './penduradoNaSecreta'
import { alturasSemASecreta } from './relevoEscondido'
import { isUsablePolygon } from './salaSecreta'
import { comAsAparadas, dentroDaSecretaFechada, soltasDaSecreta, soltasNaTelaDela, type ParedesQueElaConhece } from './soltaNaSecreta'
import { mapaSemOQueMoraNaZona } from './zonaComoChao'

export interface OQueAbriuParaEla {
  /** As salas secretas que ela já achou (`PlayerMemory.secretRooms`; a sala em que a ficha dela pisa entra na 1ª tela). */
  salasDescobertas?: ReadonlySet<string>
  /** "Revelar para…": a zona ou a peça secreta que o mestre abriu só a ela. */
  reveladoAEla?: (id: string) => boolean
  /** As paredes em que ela esbarrou, no lugar de então (`esbarradasNoLugar`): o lado da sala secreta fechada já está na tela dela. */
  paredesEsbarradas?: ReadonlySet<string>
  /** As portas que ela já viu (`SceneMemory.doors`): a solta na beira da sala secreta fechada segue porta. */
  portasVistas?: ParedesQueElaConhece['portasVistas']
  /** As fichas dela: o túnel da caverna em que uma pisa está aberto na tela, mesmo dentro da zona oculta. */
  fichasDela?: ReadonlySet<string>
}

const NADA_REVELADO = (): boolean => false
const NENHUMA_FICHA: ReadonlySet<string> = new Set()

/** As salas secretas que seguem fechadas para ela, com o que some junto, e as perguntas por parede, Sala e porta. */
export function salasFechadasPara(map: MapData, salasDescobertas: ReadonlySet<string> | undefined) {
  // Sem olhos: só o que ela já descobriu abre.
  const salas = faseDasSalasSecretas({
    cegas: new Set(),
    discoveredSecretRooms: salasDescobertas,
    limitesDaVisao: new Map(),
    map,
    noite: false,
    olhoDeCima: true,
    ownTokens: [],
    radiusByToken: new Map(),
  })
  const fechadas = salas.secretRooms.filter((r) => isUsablePolygon(r.points))
  const soltas = soltasDaSecreta(map, salas.secretRooms, salas.playerRegions)
  const soltaLaDentro = (w: Wall): boolean => (dentroDaSecretaFechada(salas.secretRoomRings, w) && !soltas.passam.has(w.id)) || soltas.somem.has(w.id)
  /** A parede da sala secreta fechada, ou a solta lá dentro sem o vínculo dela; a que só corre na borda não conta. */
  const daSalaSecreta = (w: Wall): boolean => (w.regionId !== undefined && salas.secretRoomIds.has(w.regionId)) || soltaLaDentro(w)
  /**
   * A Sala ou a Área inteira lá dentro sem `parentId` (a Área nunca tem; o cômodo desenhado antes da secreta também
   * não): o recorte só a entrega por uma amostra à vista, e nenhuma das dela está. A que tem um pedaço fora segue indo.
   */
  const dentroDaSecreta = (r: Region): boolean => fechadas.length > 0 && r.points.length >= 3 && interiorSamples(r.points, r.points).every(salas.inSecretRoom)
  /** A porta com o meio lá dentro, mesmo solta e atravessada na borda; em cima da borda, um dos lados fica de fora. */
  const portaNaSecreta = (w: Wall): boolean => daSalaSecreta(w) || (fechadas.length > 0 && doorSamples(w, DOOR_VISION_PROBE).every(salas.inSecretRoom))
  /** A que na tela dela não está, ou está só até a beira da sala: segura o passo, e esbarrar nela a mostra. */
  const seguraSemMostrar = (w: Wall): boolean => daSalaSecreta(w) || (w.regionId === undefined && soltas.aparadas.has(w.id))
  return { ...salas, soltas, soltaLaDentro, daSalaSecreta, seguraSemMostrar, dentroDaSecreta, portaNaSecreta }
}

export type SalasFechadas = ReturnType<typeof salasFechadasPara>

/**
 * As paredes de um piso com a sala secreta fechada como está na tela dela: fora, menos o disfarce da borda e o lado em que ela
 * esbarrou. É a conta do recorte para as paredes, e serve ao que o mestre responde a ela sem ser o recorte: a parada da bala, o
 * passo que uma parede de lá segurou, a casa em que ela chega. Nenhuma sala secreta fechada: a mesma lista.
 */
export function paredesComASecretaFechada(map: MapData, { salasDescobertas, paredesEsbarradas, portasVistas }: Pick<OQueAbriuParaEla, 'salasDescobertas' | 'paredesEsbarradas' | 'portasVistas'>): Wall[] {
  const { secretRoomIds, playerRegions, soltas, soltaLaDentro, daSalaSecreta } = salasFechadasPara(map, salasDescobertas)
  if (secretRoomIds.size === 0) return map.walls
  const conhecidas = paredesComoElaConhece(map.walls, secretRoomIds, playerRegions, paredesEsbarradas, soltaLaDentro)
  const naTela = soltasNaTelaDela(map.walls, conhecidas, paredesEsbarradas, soltaLaDentro, soltas)
  return comAsAparadas(conhecidas.filter((w) => naTela.has(w) || !daSalaSecreta(w)), soltas, { paredesEsbarradas, portasVistas })
}

/** O lugar deste piso que está fechado a ela: a zona oculta, fora do pedaço pintado, e a sala secreta fechada. */
export function lugarEscondidoDela(mapaInteiro: MapData, piso: number, abriu: OQueAbriuParaEla = {}): (p: { x: number; y: number }) => boolean {
  const map = comCamadaApagadaOcultaDoJogador(mapaDoPiso(mapaInteiro, piso))
  const { inConcealZone } = faseDasZonasOcultas({ map, revealedToPlayer: abriu.reveladoAEla ?? NADA_REVELADO })
  const { inSecretRoom } = salasFechadasPara(map, abriu.salasDescobertas)
  return (p) => inConcealZone(p) || inSecretRoom(p)
}

/** As perguntas por peça num piso do mapa do mestre. `true` = o recorte dela não a entrega. */
export function escondidoDela(mapaInteiro: MapData, piso: number, abriu: OQueAbriuParaEla = {}): { objeto: (prop: Prop) => boolean; porta: (wall: Wall) => boolean; luz: (light: Light) => boolean; ficha: (token: Token) => boolean } {
  const reveladoAEla = abriu.reveladoAEla ?? NADA_REVELADO
  const map = comCamadaApagadaOcultaDoJogador(mapaDoPiso(mapaInteiro, piso))
  const zonas = faseDasZonasOcultas({ map, revealedToPlayer: reveladoAEla })
  const { inConcealZone } = zonas
  const { passagemEscondida } = reguaDasParedes(map, zonas)
  const { inSecretRoom, portaNaSecreta, secretRoomRings } = salasFechadasPara(map, abriu.salasDescobertas)
  const naParedeDaSecreta = penduradoNaSecreta(map.walls, map.grid, secretRoomRings)
  const camadas = contextoDeCamadas(map)
  // O MAPA ACABA NA BORDA (`mapaAteABorda.ts`): do lado de fora nada chega a ela. O móvel com uma ponta dentro ainda vai.
  const borda = bordaDoMapa(map)
  const alem = (p: { x: number; y: number }): boolean => !dentroDaBorda(borda, p)
  const lugarEscondido = (p: { x: number; y: number }): boolean => inConcealZone(p) || inSecretRoom(p)
  const fichaEscondida = (t: Token): boolean =>
    t.hidden === true || (t.secret === true && !reveladoAEla(t.id)) || pisoDe(t) !== piso || !camadas.jogadorVeItem('ficha', t) || alem(t) || lugarEscondido(t)
  return {
    objeto: (prop) =>
      prop.hidden === true ||
      (prop.secret === true && !reveladoAEla(prop.id)) ||
      pisoDe(prop) !== piso ||
      !camadas.jogadorVeItem('objeto', prop) ||
      (alem(prop) && propSamplePoints(prop).every(alem)) ||
      (!largadoAqui(prop) && propSamplePoints(prop).some(lugarEscondido)) ||
      naParedeDaSecreta(prop),
    // A porta que a zona esconde, a secreta e a da sala fechada vão como parede lisa, ou não vão.
    porta: (wall) =>
      wall.hidden === true ||
      wall.door?.secret === true ||
      pisoDe(wall) !== piso ||
      !camadas.jogadorVeItem('parede', wall) ||
      alem(wallMidpoint(wall)) ||
      passagemEscondida(wall) ||
      portaNaSecreta(wall),
    // Apagada pelo estado do mundo não conta: é a mudança que o recado diz. A tocha presa segue a ficha que a leva.
    luz: (light) => {
      if (light.hidden === true || pisoDe(light) !== piso || !camadas.jogadorVeItem('luz', light) || alem(light) || lugarEscondido(light)) return true
      const dono = light.attachedTokenId === undefined ? undefined : mapaInteiro.tokens.find((t) => t.id === light.attachedTokenId)
      return dono !== undefined && fichaEscondida(dono)
    },
    ficha: fichaEscondida,
  }
}

/**
 * O PISO COMO ELA O CONHECE, para o que o mestre responde a ela sem ser o recorte: hoje, onde para a bala do canhão. Sem o que
 * mora na zona oculta nem do que está além da borda, com a sala secreta fechada disfarçada como no recorte, e sem a parede, a construção e o carimbo que ela não
 * recebe (os da camada que os jogadores não veem também): parar no que ela não vê contaria que está ali. A parede que só a névoa
 * cobre fica: ela segura a bala, e o que chega a ela é igual. Nada escondido: o mesmo mapa.
 */
export function comoElaConhece(doMestre: MapData, piso: number, abriu: OQueAbriuParaEla = {}): MapData {
  const mapaInteiro = mapaAteABorda(doMestre)
  const { map, igual } = pisoComoElaConhece(mapaInteiro, piso, abriu)
  return igual ? mapaInteiro : map
}

/**
 * A conta de cima sem o corte da borda, com as salas que seguem fechadas para ela. `igual`: nada está escondido neste piso. É dela
 * que saem as paredes do lado de fora do mapa que fazem sombra na luz de lá (`clarosDeFora.ts`).
 */
export function pisoComoElaConhece(mapaInteiro: MapData, piso: number, abriu: OQueAbriuParaEla = {}): { map: MapData; salas: SalasFechadas; igual: boolean } {
  const doPiso = comCamadaApagadaOcultaDoJogador(comParedesDaImagem(mapaDoPiso(mapaInteiro, piso)))
  const zonas = faseDasZonasOcultas({ map: doPiso, revealedToPlayer: abriu.reveladoAEla ?? NADA_REVELADO })
  const semZona = zonas.zones.length === 0
  const map = semZona ? doPiso : mapaSemOQueMoraNaZona({ map: doPiso, mapaInteiro: doPiso, remembered: undefined, zonas, fichasQueFicam: NENHUMA_FICHA, delaMesma: abriu.fichasDela ?? NENHUMA_FICHA }).map
  const salas = salasFechadasPara(map, abriu.salasDescobertas)
  const camadas = contextoDeCamadas(map)
  const { walls } = semParedesDaCamadaEscondida({ ...map, walls: paredesComASecretaFechada(map, abriu) })
  const props = map.props.filter((p) => !objetoTapaVisao(p) || (camadas.jogadorVeItem('objeto', p) && !propSamplePoints(p).some(salas.inSecretRoom)))
  const carimbos = semCarimbosQueTapamEscondidos(map.carimbos, (c) => !camadas.jogadorVeItem('carimbo', c) || salas.inSecretRoom(c))
  // RELEVO E CAVERNA (29/12/2026): a rocha, a beira e a queda que ela não recebe, na mesma conta do recorte.
  const veOTerreno = camadas.jogadorVe('terreno')
  const alturas = veOTerreno ? alturasSemASecreta(map, salas.secretRooms, camadas.jogadorVe('chao')) : undefined
  const cavernas = veOTerreno ? cavernasSemASecreta(map, salas.secretRooms) : undefined
  const doTerreno = { ...(alturas === map.alturas ? {} : { alturas }), ...(cavernas === map.cavernas ? {} : { cavernas }) }
  const igual = semZona && walls === map.walls && props.length === map.props.length && carimbos === map.carimbos && alturas === map.alturas && cavernas === map.cavernas
  return { map: igual ? map : { ...map, walls, props, ...(carimbos === map.carimbos ? {} : { carimbos }), ...doTerreno }, salas, igual }
}
