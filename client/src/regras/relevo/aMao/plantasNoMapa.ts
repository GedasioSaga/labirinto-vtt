/**
 * O PINCEL DE PLANTAS E PEDRAS NO MAPA: leva o que ele fez para o relevo do andar e tira também as árvores queimadas e as pedras que nasceram com
 * um vulcão, que são carimbos do mapa. Tudo no mesmo gesto, para um Ctrl+Z só. O carimbo trancado fica. Puro.
 */
import { comCarimbos } from '../../../lib/carimbos'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { Carimbo, MapData } from '../../../types/map'
import type { FormaDoRelevo, MontanhaDoRelevo, PenhascoDoRelevo, PinceladaDoRelevo } from '../../../types/mapa/relevo'
import { comprimento, type Ponto } from '../../cidade/contas'
import { mudarForma } from '../gestos'
import { lugarDoEnfeite } from '../lugarDosEnfeites'
import { celulaEm, malhaDoPiso } from '../malha'
import { alturasDoAndar, cenaDoRelevo, comOGestoNoRelevo, comPlantasDaMao, type RelevoNoMapa } from '../noMapa'
import type { PlantaDoRelevo } from '../plantas'
import { ARVORES_DO_VULCAO, PEDRA_DO_VULCAO } from '../vulcao'
import { caixaDaForma } from './contorno'
import { formaDoId } from './editar'
import { porPlantas, tirarPlantas, type Quadrados } from './plantas'

/** O desenho do carimbo não enche a caixa dele: é por esta parte que o pincel o encontra. */
const CORPO_DO_CARIMBO = 0.4
const SEM_LUGAR = 'Aqui planta nenhuma nasce: é sala, caminho, água, escada ou parede em pé.'

function plantaDoCarimbo(tipo: string): PlantaDoRelevo | null {
  if (tipo === PEDRA_DO_VULCAO) return 'pedras'
  return tipo === ARVORES_DO_VULCAO.apagada || tipo === ARVORES_DO_VULCAO.acesa ? 'arvores' : null
}

/** As árvores queimadas e as pedras de vulcão que o pincel encontra neste ponto, em quadrados. */
export function carimbosNoPincel(map: MapData, piso: number, [x, y]: Ponto, raio: number, quais: readonly PlantaDoRelevo[]): Carimbo[] {
  const { grade } = cenaDoRelevo(map, piso).piso
  return (map.carimbos ?? []).filter((c) => {
    const planta = plantaDoCarimbo(c.tipo)
    if (planta === null || !quais.includes(planta) || c.locked === true || pisoDe(c) !== piso) return false
    return comprimento(c.x / grade - x, c.y / grade - y) <= Math.max(raio, (c.tamanho / grade) * CORPO_DO_CARIMBO)
  })
}

const semCarimbos = (map: MapData, saem: ReadonlySet<string>): MapData => (saem.size === 0 ? map : comCarimbos(map, (map.carimbos ?? []).filter((c) => !saem.has(c.id))))

/** Nada impede uma planta de nascer no lugar dela neste quadrado? `reservas`: o que já é de outra ferramenta. */
export function ondeCabePlanta(map: MapData, piso: number, reservas: Uint8Array): (i: number, j: number) => boolean {
  const cena = cenaDoRelevo(map, piso)
  const M = malhaDoPiso(cena.piso, cena.medida)
  return (i, j) => {
    const q = celulaEm(M, ...lugarDoEnfeite(i, j))
    return q >= 0 && reservas[q] === 0 && M.face[q] === 0 && M.pass[q] === 0 && M.agua[q] === 0
  }
}

export interface PlantasDoGesto {
  readonly quadrados: Quadrados
  readonly quais: readonly PlantaDoRelevo[]
  readonly tira: boolean
  readonly tamanho: number
  /** Os carimbos que o pincel encontrou. */
  readonly carimbos: ReadonlySet<string>
}

export function passarPlantas(map: MapData, piso: number, { quadrados, quais, tira, tamanho, carimbos }: PlantasDoGesto, cabe: (i: number, j: number) => boolean): RelevoNoMapa {
  const antes = alturasDoAndar(map, piso)
  if (tira) {
    // Sem relevo no andar nada nasce sozinho: não há o que marcar.
    const comAMao = antes === undefined ? map : comPlantasDaMao(map, piso, tirarPlantas(antes.plantasDaMao, quadrados, quais))
    return { map: semCarimbos(comAMao, carimbos), id: null, avisos: [] }
  }
  const novas = porPlantas(antes?.plantasDaMao, quadrados, quais, tamanho, cabe)
  return { map: comPlantasDaMao(map, piso, novas), id: null, avisos: [...quadrados].length > 0 && novas === antes?.plantasDaMao ? [SEM_LUGAR] : [] }
}

export type FormaComPlantas = MontanhaDoRelevo | PenhascoDoRelevo | PinceladaDoRelevo
/** As que erguem ou cavam chão: a pedra delas é que faz nascer mato em volta. */
export const temPlantas = (f: FormaDoRelevo | undefined): f is FormaComPlantas => f?.tipo === 'montanha' || f?.tipo === 'penhasco' || f?.tipo === 'pincel'

/** Nem árvore, nem mato, nem pedra nesta forma e em volta dela. No vulcão, também as queimadas que nasceram com ele. */
export function limparEmVolta(map: MapData, piso: number, id: string): RelevoNoMapa {
  const cena = cenaDoRelevo(map, piso)
  const f = formaDoId(cena.piso, id)
  if (!temPlantas(f)) return { map, id: null, avisos: [] }
  const feito = comOGestoNoRelevo(map, piso, mudarForma(cena, id, { plantas: { arvores: 0, mato: 0, pedras: 0 } }))
  if (f.tipo !== 'montanha' || f.vulcao === undefined || f.trancada === true) return feito
  const [x0, y0, x1, y1] = caixaDaForma(f)
  const [folga, { grade }] = [f.raio * Math.max(0.5, f.vulcao.cinza), cena.piso]
  const perto = (c: Carimbo): boolean => c.x / grade > x0 - folga && c.x / grade < x1 + folga && c.y / grade > y0 - folga && c.y / grade < y1 + folga
  const saem = (feito.map.carimbos ?? []).filter((c) => plantaDoCarimbo(c.tipo) !== null && c.locked !== true && pisoDe(c) === piso && perto(c))
  return { ...feito, id, map: semCarimbos(feito.map, new Set(saem.map((c) => c.id))) }
}
