/**
 * A LEMBRANÇA DO PISO DE BAIXO, VISTA DE CIMA (29/12/2026). Quem está na muralha olha o térreo; quando se afasta, o que olhou fica
 * apagado e sem fichas, como a lembrança do piso em que ela anda. Mora na memória do piso de CIMA (`PlayerMemory.deCima`), à parte
 * da memória do térreo: ver do alto não é ter estado lá, e nada disto aparece quando ela desce.
 *
 * Só vira lembrança a casa inteira que ela enxergou e que o chão dela não cobria. Do que ela só viu andando lá embaixo, de cima
 * nada aparece até ela olhar daqui: mostrar diria onde o andar dela tem ou não tem chão.
 */
import { marcarSoCasas, mergeExploration, type Exploration, type ExploredWire } from '../../lib/exploration'
import { emptyPlanMemory, type PlanMemory, type PlayerMapView } from '../../lib/fogFilter'
import { moveisQueFicaram } from '../../lib/nevoa/moveisLembrados'
import { pointInPolygonInclusive } from '../../lib/roomNesting'
import type { LembrancaDeOutroPiso } from '../../lib/nevoa/tiposDaVista'
import type { OlharParaBaixo } from '../../lib/terrenoAlto'
import type { MapData, RegionPoint, Wall } from '../../types/map'
import { blankExploration, dimsOf, herdarPortas, rememberDoor, type LembrancaDeCima, type PlayerMemory, type SceneMemory } from '../memoriaNoHost'
import { encodeExplorationKept } from '../telaEnviadaNoHost'
import { salasFechadasSoPara, somarPlantas, somarPlantasSemAsSalas } from './plantaLembradaNaSessao'

/** Quanto os cantos da casa entram para dentro dela antes de perguntar pelo chão: o que só encosta na beirada não cobre a casa. */
const RECUO_DO_CANTO = 0.05

export function lembrancaVazia(map: MapData): LembrancaDeCima {
  const [exp, telhados, noFio] = [blankExploration(dimsOf(map)), blankExploration(dimsOf(map)), blankExploration(dimsOf(map))]
  return { exp, telhados, noFio, plan: emptyPlanMemory(), doors: new Map(), doorSeen: new Map(), comodos: new Set() }
}

/** O que o recorte do piso de baixo lê dela. */
export const lembrancaParaORecorte = ({ exp, doors, plan, comodos }: LembrancaDeCima): LembrancaDeOutroPiso => ({ explorado: exp, portas: doors, ...(plan === undefined ? {} : { planta: plan }), comodos })

/**
 * O explorado da mesa gravada que o primeiro recorte ainda tem de ler: sem planta, para sair o que está no mapa de agora. Só quando ela
 * já tem a planta de outra jogadora (`herdarLembrancaDeCima`); sem planta nenhuma, o recorte de sempre já o lê. `null` = nada a ler.
 */
export function soDaMesaGravada({ semPlanta, plan: _plan, ...resto }: LembrancaDeCima): LembrancaDeCima | null {
  return semPlanta === undefined ? null : { ...resto, exp: semPlanta }
}

/**
 * MESA RETOMADA: as paredes e os móveis que ela viu dali e que seguem iguais no mapa entram na planta do primeiro recorte. A parede que
 * fecha o que ela olhou fica na beira do explorado, e ele sozinho não a traz. Devolve se o recorte tem de sair de novo.
 */
export function devolverDaMesa(deCima: LembrancaDeCima, map: MapData, { plan }: Pick<PlayerMapView, 'plan'>): boolean {
  const guardadas = new Map((deCima.paredesGuardadas ?? []).map((g) => [g.id, g]))
  const moveis = moveisQueFicaram(map.props, deCima.moveisGuardados ?? new Map<string, string>())
  const somar = deCima.semPlanta !== undefined
  deCima.paredesGuardadas = undefined
  deCima.moveisGuardados = undefined
  deCima.semPlanta = undefined
  if (guardadas.size + moveis.size === 0 && !somar) return false
  const iguais = map.walls.flatMap((w): [string, Wall][] => {
    const g = guardadas.get(w.id)
    return g !== undefined && g.x1 === w.x1 && g.y1 === w.y1 && g.x2 === w.x2 && g.y2 === w.y2 ? [[w.id, w]] : []
  })
  const daMesa: PlanMemory = { ...plan, walls: new Map([...iguais, ...plan.walls]), construcoes: new Map([...moveis, ...(plan.construcoes ?? [])]) }
  deCima.plan = somar && deCima.plan !== undefined ? somarPlantas(deCima.plan, daMesa) : daMesa
  return somar || iguais.length + moveis.size > 0
}

/** A porta lembrada é a da vista mais nova, de cima ou de baixo. */
export function trazerPortasDeBaixo(deCima: LembrancaDeCima, embaixo: SceneMemory | undefined): void {
  if (embaixo !== undefined) herdarPortas(deCima, embaixo)
}

/**
 * "Passar fichas e mapa a…": quem recebe soma o que a outra olhou deste mesmo piso, como já soma o piso em que as duas andaram. Vale
 * a versão de quem recebe, e a sala secreta que só uma das duas tinha aberta fica de fora. Quem nunca olhou daqui fica com a dela.
 */
export function herdarLembrancaDeCima(minha: PlayerMemory, { deCima: dela }: PlayerMemory): void {
  if (dela === undefined) return
  const meu = minha.deCima
  if (meu?.secretasFechadas === undefined) {
    minha.deCima = dela
    return
  }
  const abertasAMim = [...salasFechadasSoPara(dela, meu).values()]
  // O que veio da mesa gravada e ainda não passou por um recorte não tem planta: soma-se à da outra no primeiro, e até lá fica à parte.
  const semPlanta = [meu, dela].flatMap((d) => (d.plan === undefined ? [d.exp] : (d.semPlanta ?? [])))
  const umaTemPlanta = meu.plan !== undefined || dela.plan !== undefined
  const aLer = umaTemPlanta && semPlanta.length > 0 ? { ...meu.exp, bits: new Uint8Array(meu.exp.bits.length), rings: [], ringVertices: 0 } : undefined
  if (aLer !== undefined) for (const exp of semPlanta) mergeExploration(aLer, exp, abertasAMim)
  mergeExploration(meu.exp, dela.exp, abertasAMim)
  mergeExploration(meu.telhados, dela.telhados, abertasAMim)
  herdarPortas(meu, dela)
  const fechadasSoAMim = salasFechadasSoPara(meu, dela)
  if (umaTemPlanta) meu.plan = somarPlantasSemAsSalas(meu.plan ?? emptyPlanMemory(), dela.plan ?? emptyPlanMemory(), fechadasSoAMim)
  meu.semPlanta = aLer
  // Da sala que só ela tinha aberta, nada: a parede de lá fica com ela.
  const naSalaDela = ({ x1, y1, x2, y2 }: Pick<Wall, 'x1' | 'y1' | 'x2' | 'y2'>): boolean => [...fechadasSoAMim.values()].some((sala) => pointInPolygonInclusive({ x: x1, y: y1 }, sala) && pointInPolygonInclusive({ x: x2, y: y2 }, sala))
  const [minhas, delas] = [meu.paredesGuardadas ?? [], dela.paredesGuardadas ?? []]
  const jaTenho = new Set(minhas.map((g) => g.id))
  meu.paredesGuardadas = [...minhas, ...delas.filter((g) => !jaTenho.has(g.id) && !naSalaDela(g))]
  meu.moveisGuardados = new Map([...(dela.moveisGuardados ?? []), ...(meu.moveisGuardados ?? [])])
  for (const comodo of dela.comodos) if (!fechadasSoAMim.has(comodo)) meu.comodos.add(comodo)
}

/**
 * A mesma soma para a sacada e o buraco que dão em outra cena: vale a vista de quem recebe, se ela chegou a olhar dali. O que está
 * escondido dela não passa: a lembrança é cortada a cada tela pelo que ela pode ver (`net/vistaDoPredioNoHost.ts`).
 */
export function herdarAberturas(minha: PlayerMemory, { aberturas: dela }: PlayerMemory): void {
  for (const [id, vista] of dela ?? []) {
    const jaOlhou = (minha.aberturas?.get(id)?.olho ?? null) !== null
    if (!jaOlhou) (minha.aberturas ??= new Map()).set(id, vista)
  }
}

const casasPorTeto = new WeakMap<readonly RegionPoint[], { grade: string; casas: readonly number[] }>()

/** As casas inteiras dentro do telhado, com a régua de `forgetInside`. O telhado não muda entre um passo e outro: conta uma vez. */
function casasDoTeto(teto: readonly RegionPoint[], { cell, cols, rows }: Exploration): readonly number[] {
  const grade = `${cell}|${cols}|${rows}`
  const guardadas = casasPorTeto.get(teto)
  if (guardadas?.grade === grade) return guardadas.casas
  const poligono = teto.map(({ x, y }) => ({ x, y }))
  const [xs, ys] = [poligono.map((p) => p.x), poligono.map((p) => p.y)]
  const casas: number[] = []
  for (let row = Math.max(0, Math.floor(Math.min(...ys) / cell)); row < Math.min(rows, Math.ceil(Math.max(...ys) / cell)); row += 1) {
    for (let col = Math.max(0, Math.floor(Math.min(...xs) / cell)); col < Math.min(cols, Math.ceil(Math.max(...xs) / cell)); col += 1) {
      if (pontosDaCasa(col, row, cell, 0).every((p) => pointInPolygonInclusive(p, poligono))) casas.push(row * cols + col)
    }
  }
  casasPorTeto.set(teto, { grade, casas })
  return casas
}

const tetosNaGrade = new WeakMap<Exploration, { tetos: readonly (readonly RegionPoint[])[]; bits: Uint8Array }>()

/** As casas sob os telhados fechados de agora, no formato do explorado. Só se refaz quando um deles abre, fecha ou muda. */
function mascaraDosTetos(exp: Exploration, tetos: readonly (readonly RegionPoint[])[]): Uint8Array {
  const guardada = tetosNaGrade.get(exp)
  if (guardada !== undefined && guardada.tetos.length === tetos.length && guardada.tetos.every((teto, i) => teto === tetos[i])) return guardada.bits
  const bits = new Uint8Array(exp.bits.length)
  for (const teto of tetos) for (const casa of casasDoTeto(teto, exp)) bits[casa >> 3] |= 1 << (casa & 7)
  tetosNaGrade.set(exp, { tetos: [...tetos], bits })
  return bits
}

/** O centro e os quatro cantos da casa, com os cantos `recuo` (em casas) para dentro. */
function pontosDaCasa(col: number, row: number, cell: number, recuo: number): RegionPoint[] {
  const [x0, y0, x1, y1] = [(col + recuo) * cell, (row + recuo) * cell, (col + 1 - recuo) * cell, (row + 1 - recuo) * cell]
  return [{ x: (col + 0.5) * cell, y: (row + 0.5) * cell }, { x: x0, y: y0 }, { x: x1, y: y0 }, { x: x0, y: y1 }, { x: x1, y: y1 }]
}

/**
 * Guarda o que ela olhou agora e devolve o explorado que vai com o piso de baixo; `null` = ela ainda não lembra nada. `mudou`: a
 * lembrança cresceu ou encolheu, e o próximo recorte já parte dela.
 */
export function guardarOlhar(deCima: LembrancaDeCima, { view, cobre }: OlharParaBaixo, seq: number): { explored: ExploredWire | null; mudou: boolean } {
  const { exp, telhados, noFio } = deCima
  const { cell, cols } = exp
  const tetos = mascaraDosTetos(exp, view.roofs)
  let mudou = false
  // O teto que fechou apaga o que ela viu lá dentro, como no piso dela; o que abriu apaga o telhado, e a casa volta a contar como
  // não vista: sem isto, o de dentro que ela olhasse depois não viraria lembrança.
  for (let i = 0; i < tetos.length; i += 1) {
    const dentro = exp.bits[i] & ~tetos[i]
    const telhado = telhados.bits[i] & tetos[i]
    if (dentro === exp.bits[i] && telhado === telhados.bits[i]) continue
    exp.bits[i] = dentro
    telhados.bits[i] = telhado
    mudou = true
  }
  // O telhado visto de cima é lembrado à parte: aberto o teto, o lugar volta a ser preto, porque o de dentro ela nunca viu.
  const marcou = marcarSoCasas([exp, telhados], view.vision, view.blocked, (col, row) => {
    if (cobre !== null && pontosDaCasa(col, row, cell, RECUO_DO_CANTO).some(cobre)) return null
    const casa = row * cols + col
    return (tetos[casa >> 3] & (1 << (casa & 7))) !== 0 ? telhados : exp
  })
  deCima.plan = view.plan
  lembrarPortas(deCima, view, seq)
  for (const comodo of view.rememberedRooms) deCima.comodos.add(comodo.id)
  let lembraAlgo = false
  for (let i = 0; i < tetos.length; i += 1) {
    noFio.bits[i] = exp.bits[i] | telhados.bits[i]
    if (noFio.bits[i] !== 0) lembraAlgo = true
  }
  return { explored: lembraAlgo ? encodeExplorationKept(noFio) : null, mudou: marcou || mudou }
}

function lembrarPortas(deCima: LembrancaDeCima, view: PlayerMapView, seq: number): void {
  const aVista = new Set(view.visibleDoorIds)
  for (const w of view.map.walls) if (w.door !== null && aVista.has(w.id)) rememberDoor(deCima, w.id, w.door, seq)
}
