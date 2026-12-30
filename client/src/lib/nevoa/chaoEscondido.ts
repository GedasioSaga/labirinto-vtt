/**
 * O TERRENO DA TELA DE QUEM JOGA (30/12/2026): o Chão, as Salas, os desenhos e a tinta sem o que o recorte nunca entrega, para a beira das
 * plataformas no ar (`regras/ceu/beirada.ts`). A beira se abre onde há Chão do outro lado, de peça, de Sala, de desenho ou de tinta: a
 * resposta do passo só pode seguir o que está na tela dela. Saem os da camada escondida, os da zona oculta ativa (pelo mesmo corte do
 * recorte, `zonaComoChao.ts`: o que só entra nela acaba na borda) e os da sala secreta fechada, cada tipo pela régua dele no recorte.
 * As mesmas listas devolvem as MESMAS listas: a beira guarda a conta por elas.
 */
import type { Drawing, FloorPiece, MapData, PinceladaDeTextura, Region, RegionPoint, Wall } from '../../types/map'
import { contextoDeCamadas, olhosDosJogadores } from '../camadas/consulta'
import { dentroOuNaBorda } from '../faixasDoPoligono'
import { pointInRing } from '../floorContour'
import { mapaDoPiso } from '../pisos'
import { subtreeIds } from '../roomNesting'
import { areaPassaPorParede } from '../texturas'
import { drawingSamplePoints, floorPieceSamples, interiorSamples, mostly } from './amostras'
import { chaveDosObjetos, cortesPorLista } from './cortesDaZona'
import { comCamadaApagadaOcultaDoJogador } from './escondidoDosJogadores'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { SEM_TEXTURAS } from './listasVazias'
import { isUsablePolygon, secretRoomsOf } from './salaSecreta'
import { mapaSemOQueMoraNaZona } from './zonaComoChao'

type Terreno = Pick<MapData, 'floor'> & Partial<Pick<MapData, 'regions' | 'drawings' | 'texturas'>>

const pecasDela = cortesPorLista<FloorPiece>()
const salasDela = cortesPorLista<Region>()
const desenhosDela = cortesPorLista<Drawing>()
const tintaDela = cortesPorLista<PinceladaDeTextura>()

const SEM_SALAS: Region[] = []
const SEM_DESENHOS: Drawing[] = []
const SEM_PAREDES: Wall[] = []
const NINGUEM: ReadonlySet<string> = new Set()

/** A mesma lista quando nada saiu. */
function ficam<T>(lista: T[], fica: (item: T) => boolean): T[] {
  const restam = lista.filter(fica)
  return restam.length === lista.length ? lista : restam
}

/** Só o terreno importa ao corte da zona: o resto do mapa sai antes, para a conta não o percorrer. */
function semAZona(doPiso: MapData): MapData {
  const zonas = faseDasZonasOcultas({ map: doPiso, revealedToPlayer: () => false })
  if (zonas.zones.length === 0) return doPiso
  const soOTerreno: MapData = {
    ...doPiso,
    tokens: [],
    walls: SEM_PAREDES,
    props: [],
    lights: [],
    pins: [],
    stairs: [],
    lines: [],
    markers: [],
    aguas: undefined,
    alturas: undefined,
    carimbos: undefined,
    cavernas: undefined,
    trilhos: undefined,
  }
  return mapaSemOQueMoraNaZona({ map: soOTerreno, mapaInteiro: soOTerreno, remembered: undefined, zonas, fichasQueFicam: NINGUEM, delaMesma: NINGUEM }).map
}

/** `map`: o do passo dela (`mapaDoPasso`), em que a sala secreta que já abriu é sala comum e a zona aberta só a ela não está. */
export function terrenoDeQuemJoga(map: MapData): <T extends Terreno>(deste: T, piso: number) => T {
  return (deste, piso) => {
    const doPiso = mapaDoPiso(map, piso)
    const cortado = semAZona({ ...doPiso, floor: deste.floor, regions: deste.regions ?? SEM_SALAS, drawings: deste.drawings ?? SEM_DESENHOS, texturas: deste.texturas })
    const dela = comCamadaApagadaOcultaDoJogador(doPiso)
    const camadas = contextoDeCamadas(dela)
    const secretas = secretRoomsOf(cortado).filter((sala) => isUsablePolygon(sala.points))
    const naSecreta = (p: RegionPoint): boolean => secretas.some((sala) => pointInRing(p, sala.points))
    const chave = `${chaveDosObjetos(secretas)}:${JSON.stringify(olhosDosJogadores(dela))}`

    const somem = new Set(cortado.regions.filter((r) => r.hidden === true || r.secret === true).flatMap((r) => [r.id, ...subtreeIds(cortado.regions, r.id)]))
    // A área enchida que encosta na sala secreta, ou que corre numa parede que ela não recebe, não vai: o contorno dela desenharia a parede.
    const paredesEscondidas = doPiso.walls.filter((w) => w.hidden === true || (w.regionId !== undefined && somem.has(w.regionId)))
    const areaDenuncia = (pontos: readonly RegionPoint[]): boolean =>
      pontos.some((p) => secretas.some((sala) => dentroOuNaBorda(p, sala.points))) || areaPassaPorParede(pontos, paredesEscondidas, doPiso.grid, doPiso.walls)
    const tintaFica = (t: PinceladaDeTextura): boolean => {
      if (t.tipo === 'pincel' || t.tipo === 'borracha') return !mostly(t.pontos, naSecreta)
      return (t.tipo !== 'balde' && t.tipo !== 'esvaziar') || t.alvo.tipo !== 'area' || !areaDenuncia(t.alvo.pontos)
    }

    return {
      ...deste,
      floor: pecasDela(cortado.floor, chave, (pecas) => ficam(pecas, (f) => camadas.jogadorVeItem('peca', f) && !mostly(floorPieceSamples(f), naSecreta))),
      regions: salasDela(cortado.regions, chave, (salas) =>
        ficam(salas, (r) => !somem.has(r.id) && camadas.jogadorVeItem('regiao', r) && (secretas.length === 0 || !interiorSamples(r.points, r.points).every(naSecreta))),
      ),
      drawings: desenhosDela(cortado.drawings, chave, (desenhos) => ficam(desenhos, (d) => d.secret !== true && camadas.jogadorVeItem('desenho', d) && !mostly(drawingSamplePoints(d), naSecreta))),
      texturas:
        cortado.texturas === undefined || !camadas.jogadorVe('terreno')
          ? SEM_TEXTURAS
          : tintaDela(cortado.texturas, `${chave}:${chaveDosObjetos(paredesEscondidas)}`, (passos) => ficam(passos, tintaFica)),
    }
  }
}
