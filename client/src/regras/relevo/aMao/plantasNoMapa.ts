/**
 * O PINCEL DE PLANTAS E PEDRAS NO MAPA: leva o que ele fez para o relevo do andar e tira também as árvores queimadas e as pedras que nasceram com
 * um vulcão, que são carimbos do mapa. Tudo no mesmo gesto, para um Ctrl+Z só. O carimbo trancado fica. Puro.
 */
import { comCarimbos } from '../../../lib/carimbos'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { Carimbo, MapData } from '../../../types/map'
import type { FormaDoRelevo, MontanhaDoRelevo, PenhascoDoRelevo, PinceladaDoRelevo } from '../../../types/mapa/relevo'
import { comprimento, type Ponto } from '../../cidade/contas'
import { colunaDe, lerMancha, linhaDe } from '../celulas'
import { mudarForma } from '../gestos'
import { lugarDoEnfeite } from '../lugarDosEnfeites'
import { celulaEm, malhaDoPiso } from '../malha'
import { alturasDoAndar, cenaDoRelevo, comOGestoNoRelevo, comPlantasDaMao, type RelevoNoMapa } from '../noMapa'
import { estaTrancada } from '../partesDoVulcao'
import type { PlantaDoRelevo } from '../plantas'
import { EM_VOLTA, PLANTAS } from '../plantasNaMalha'
import { ARVORES_DO_VULCAO, PEDRA_DO_VULCAO } from '../vulcao'
import { lerSolta, reguaDaSolta } from '../../soltas/tipos'
import { areaDaForma, caixaDaForma } from './contorno'
import { formaDoId } from './editar'
import { porPlantas, tirarPlantas, tirarPostas, type Quadrados } from './plantas'

/** O desenho do carimbo não enche a caixa dele: é por esta parte que o pincel o encontra. */
const CORPO_DO_CARIMBO = 0.4
const SEM_LUGAR = 'Aqui planta nenhuma nasce: é sala, caminho, água, escada ou parede em pé.'

function plantaDoCarimbo(tipo: string): PlantaDoRelevo | null {
  if (tipo === PEDRA_DO_VULCAO) return 'pedras'
  if (tipo === ARVORES_DO_VULCAO.apagada || tipo === ARVORES_DO_VULCAO.acesa) return 'arvores'
  const solta = lerSolta(tipo)
  return solta === null ? null : reguaDaSolta(solta)
}

/** As árvores queimadas, as pedras de vulcão e as plantas que o mestre pegou, que o pincel encontra neste ponto, em quadrados. */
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

/** Os quadrados desta forma e do chão em volta dela em que o pincel pôs planta. O que está em cima de outra forma é da outra. */
function postasEmVolta(map: MapData, piso: number, f: FormaComPlantas): Set<number> {
  const { formas, plantasDaMao } = cenaDoRelevo(map, piso).piso
  const longe = EM_VOLTA / 2
  const [x0, y0, x1, y1] = caixaDaForma(f)
  const postas = PLANTAS.flatMap((planta) => {
    const mancha = plantasDaMao?.poe?.[planta]
    return mancha === undefined ? [] : (lerMancha(mancha) ?? [])
  }).filter((q) => colunaDe(q) > x0 - longe - 1 && colunaDe(q) < x1 + longe && linhaDe(q) > y0 - longe - 1 && linhaDe(q) < y1 + longe)
  if (postas.length === 0) return new Set()
  const nela = quePisa(f)
  const vizinhas = formas.filter((v) => {
    const [a0, b0, a1, b1] = caixaDaForma(v)
    return v.id !== f.id && temPlantas(v) && a0 < x1 + longe && a1 > x0 - longe && b0 < y1 + longe && b1 > y0 - longe
  }).map(quePisa)
  return new Set(postas.filter((q) => {
    const [x, y] = [colunaDe(q) + 0.5, linhaDe(q) + 0.5]
    return nela(x, y) || (pertoDe(nela, x, y, longe) && !vizinhas.some((outra) => outra(x, y)))
  }))
}

/** Este ponto, em quadrados, é desta forma? */
function quePisa(f: FormaDoRelevo): (x: number, y: number) => boolean {
  const area = areaDaForma(f)
  if (area === null) return () => false
  const { i0, j0, L, A, dentro } = area
  return (x, y) => {
    const [i, j] = [Math.floor(x * 2) - i0, Math.floor(y * 2) - j0]
    return i >= 0 && j >= 0 && i < L && j < A && dentro[j * L + i] === 1
  }
}

/** Há chão da forma a até esta distância? De quadrado em quadrado: são poucas as plantas postas à mão. */
function pertoDe(nela: (x: number, y: number) => boolean, x: number, y: number, longe: number): boolean {
  for (let dy = -Math.ceil(longe); dy <= longe; dy += 1) for (let dx = -Math.ceil(longe); dx <= longe; dx += 1) if (comprimento(dx, dy) <= longe && nela(x + dx, y + dy)) return true
  return false
}

/** As árvores queimadas e as pedras do vulcão em volta dele. A trancada fica. */
function queimadasEmVolta(map: MapData, piso: number, f: FormaComPlantas): Carimbo[] {
  if (f.tipo !== 'montanha' || f.vulcao === undefined) return []
  const { grade } = cenaDoRelevo(map, piso).piso
  const [x0, y0, x1, y1] = caixaDaForma(f)
  const folga = f.raio * Math.max(0.5, f.vulcao.cinza)
  const perto = (c: Carimbo): boolean => c.x / grade > x0 - folga && c.x / grade < x1 + folga && c.y / grade > y0 - folga && c.y / grade < y1 + folga
  return (map.carimbos ?? []).filter((c) => plantaDoCarimbo(c.tipo) !== null && c.locked !== true && pisoDe(c) === piso && perto(c))
}

/** "Tirar tudo em volta" ainda mudaria alguma coisa nesta forma? */
export function temOQueTirar(map: MapData, piso: number, id: string): boolean {
  const { piso: andar } = cenaDoRelevo(map, piso)
  const f = formaDoId(andar, id)
  if (!temPlantas(f)) return false
  const { plantas } = f
  return plantas === undefined || PLANTAS.some((planta) => plantas[planta] !== 0) || postasEmVolta(map, piso, f).size > 0 || queimadasEmVolta(map, piso, f).length > 0
}

/** Nem árvore, nem mato, nem pedra nesta forma e em volta dela: nem as que nascem sozinhas, nem as que o pincel pôs, nem as queimadas do vulcão. */
export function limparEmVolta(map: MapData, piso: number, id: string): RelevoNoMapa {
  const cena = cenaDoRelevo(map, piso)
  const f = formaDoId(cena.piso, id)
  if (!temPlantas(f)) return { map, id: null, avisos: [] }
  const feito = comOGestoNoRelevo(map, piso, mudarForma(cena, id, { plantas: { arvores: 0, mato: 0, pedras: 0 } }))
  if (estaTrancada(cena.piso, id)) return feito
  const semAsPostas = comPlantasDaMao(feito.map, piso, tirarPostas(cena.piso.plantasDaMao, postasEmVolta(map, piso, f)))
  return { ...feito, id, map: semCarimbos(semAsPostas, new Set(queimadasEmVolta(map, piso, f).map((c) => c.id))) }
}
