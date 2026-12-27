/**
 * O QUE ESTÁ ESCONDIDO DELA NESTE PISO, para as mensagens que correm ao lado do recorte: a abertura para o andar de
 * baixo (`andarVistoDeCima.ts`), o tiro do canhão (`net/sessao/canhaoNaSessao.ts`) e o recado do mundo que muda
 * (`net/sessao/recadosDoMundoNaSessao.ts`). Cada uma fazia a sua conta do que está à vista, só com a luz e o teto, e a
 * peça que o recorte não entrega aparecia por elas (22/12/2026). A luz e o teto continuam sendo de quem chama.
 *
 * As contas são as das fases do recorte (`lib/fogFilter.ts`), não cópias: camada, zona oculta (com o pincel de revelar)
 * e sala secreta fechada.
 */
import type { Light, MapData, Prop, Region, Token, Wall } from '../../types/map'
import { contextoDeCamadas } from '../camadas/consulta'
import { mapaDoPiso, pisoDe } from '../pisos'
import { pointInPolygonInclusive } from '../roomNesting'
import { DOOR_VISION_PROBE, doorSamples, interiorSamples, propSamplePoints, wallSamples } from './amostras'
import { comCamadaApagadaOcultaDoJogador } from './escondidoDosJogadores'
import { faseDasSalasSecretas } from './faseDasSalasSecretas'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { reguaDasParedes } from './paredesForaDaZona'
import { penduradoNaSecreta } from './penduradoNaSecreta'
import { isUsablePolygon, strictlyInside } from './salaSecreta'

export interface OQueAbriuParaEla {
  /** As salas secretas que ela já achou (`PlayerMemory.secretRooms`; a sala em que a ficha dela pisa entra na 1ª tela). */
  salasDescobertas?: ReadonlySet<string>
  /** "Revelar para…": a zona ou a peça secreta que o mestre abriu só a ela. */
  reveladoAEla?: (id: string) => boolean
}

const NADA_REVELADO = (): boolean => false

/** As salas secretas que seguem fechadas para ela, com o que some junto, e as perguntas por parede, Sala e porta. */
export function salasFechadasPara(map: MapData, salasDescobertas: ReadonlySet<string> | undefined) {
  // Sem olhos: só o que ela já descobriu abre.
  const salas = faseDasSalasSecretas({
    cegas: new Set(),
    discoveredSecretRooms: salasDescobertas,
    limitesDaVisao: new Map(),
    map,
    olhoDeCima: true,
    ownTokens: [],
    radiusByToken: new Map(),
  })
  const fechadas = salas.secretRooms.filter((r) => isUsablePolygon(r.points))
  /** A parede da sala secreta fechada, ou a solta lá dentro sem o vínculo dela; a que só corre na borda não conta. */
  const daSalaSecreta = (w: Wall): boolean =>
    (w.regionId !== undefined && salas.secretRoomIds.has(w.regionId)) ||
    fechadas.some((r) => {
      const amostras = wallSamples(w)
      return amostras.every((p) => pointInPolygonInclusive(p, r.points)) && amostras.some((p) => strictlyInside(r.points, p))
    })
  /**
   * A Sala ou a Área inteira lá dentro sem `parentId` (a Área nunca tem; o cômodo desenhado antes da secreta também
   * não): o recorte só a entrega por uma amostra à vista, e nenhuma das dela está. A que tem um pedaço fora segue indo.
   */
  const dentroDaSecreta = (r: Region): boolean => fechadas.length > 0 && r.points.length >= 3 && interiorSamples(r.points, r.points).every(salas.inSecretRoom)
  /** A porta com o meio lá dentro, mesmo solta e atravessada na borda; em cima da borda, um dos lados fica de fora. */
  const portaNaSecreta = (w: Wall): boolean => daSalaSecreta(w) || (fechadas.length > 0 && doorSamples(w, DOOR_VISION_PROBE).every(salas.inSecretRoom))
  return { ...salas, daSalaSecreta, dentroDaSecreta, portaNaSecreta }
}

/** As perguntas por peça num piso do mapa do mestre. `true` = o recorte dela não a entrega. */
export function escondidoDela(mapaInteiro: MapData, piso: number, abriu: OQueAbriuParaEla = {}): { objeto: (prop: Prop) => boolean; porta: (wall: Wall) => boolean; luz: (light: Light) => boolean } {
  const reveladoAEla = abriu.reveladoAEla ?? NADA_REVELADO
  const map = comCamadaApagadaOcultaDoJogador(mapaDoPiso(mapaInteiro, piso))
  const zonas = faseDasZonasOcultas({ map, revealedToPlayer: reveladoAEla })
  const { inConcealZone } = zonas
  const { passagemEscondida } = reguaDasParedes(map.regions, zonas)
  const { inSecretRoom, portaNaSecreta, secretRoomRings } = salasFechadasPara(map, abriu.salasDescobertas)
  const naParedeDaSecreta = penduradoNaSecreta(map.walls, map.grid, secretRoomRings)
  const camadas = contextoDeCamadas(map)
  const lugarEscondido = (p: { x: number; y: number }): boolean => inConcealZone(p) || inSecretRoom(p)
  const fichaEscondida = (t: Token): boolean =>
    t.hidden === true || (t.secret === true && !reveladoAEla(t.id)) || pisoDe(t) !== piso || !camadas.jogadorVeItem('ficha', t) || lugarEscondido(t)
  return {
    objeto: (prop) =>
      prop.hidden === true ||
      (prop.secret === true && !reveladoAEla(prop.id)) ||
      pisoDe(prop) !== piso ||
      !camadas.jogadorVeItem('objeto', prop) ||
      propSamplePoints(prop).some(lugarEscondido) ||
      naParedeDaSecreta(prop),
    // A porta que a zona esconde, a secreta e a da sala fechada vão como parede lisa, ou não vão.
    porta: (wall) =>
      wall.hidden === true ||
      wall.door?.secret === true ||
      pisoDe(wall) !== piso ||
      !camadas.jogadorVeItem('parede', wall) ||
      passagemEscondida(wall) ||
      portaNaSecreta(wall),
    // Apagada pelo estado do mundo não conta: é a mudança que o recado diz. A tocha presa segue a ficha que a leva.
    luz: (light) => {
      if (light.hidden === true || pisoDe(light) !== piso || !camadas.jogadorVeItem('luz', light) || lugarEscondido(light)) return true
      const dono = light.attachedTokenId === undefined ? undefined : mapaInteiro.tokens.find((t) => t.id === light.attachedTokenId)
      return dono !== undefined && fichaEscondida(dono)
    },
  }
}
