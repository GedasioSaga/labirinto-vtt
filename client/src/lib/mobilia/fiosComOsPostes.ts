import type { MapData, Prop } from '../../types/map'
import { comGiros, ehPosteDeFio, encaixaNumPoste, girosDosPostes, jeitoDoFio, travessaDoPoste } from './fio'
import { muroDoTraco, type PontoDoMuro } from './muroDeFogo'

/**
 * O POSTE MOVIDO LEVA O FIO (25/12/2026): a ponta e os cantos que estavam na travessa vão com ela; os outros ficam. Quem
 * chama é a store (`mapStore.ts`, no `withHistory` e no fim do arrasto): todo jeito de mover ou girar o poste passa por lá,
 * e o Ctrl+Z devolve os dois juntos. Durante o arrasto o fio espera: o desenho dele é refeito ponto a ponto, e a cada
 * quadro pesaria. O fio travado não anda, e o que se mexeu no mesmo passo já está onde devia.
 *
 * Mudou a direção do fio, os postes dele viram de novo, o movido e os vizinhos: senão os cabos saíam fora da travessa.
 */

/** Até onde a ponta conta como presa à travessa, em casas: a fração gravada arredonda. */
const PRESA = 0.05

interface PassoDaTravessa {
  readonly piso: number
  readonly de: PontoDoMuro
  readonly para: PontoDoMuro
}

/** As travessas que saíram do lugar entre um mapa e o outro. */
function travessasQueAndaram(antes: readonly Prop[], depois: ReadonlyMap<string, Prop>): PassoDaTravessa[] {
  return antes.flatMap((poste) => {
    const agora = ehPosteDeFio(poste.mobilia) ? depois.get(poste.id) : undefined
    if (agora === undefined || agora === poste) return []
    const de = travessaDoPoste(poste)
    const para = travessaDoPoste(agora)
    return de.x === para.x && de.y === para.y ? [] : [{ piso: poste.piso ?? 0, de, para }]
  })
}

/** O passo da travessa em que este canto do fio estava preso. */
function passoDoCanto(canto: PontoDoMuro, passos: readonly PassoDaTravessa[], piso: number, grade: number): PassoDaTravessa | undefined {
  return passos.find((passo) => passo.piso === piso && Math.hypot(passo.de.x - canto.x, passo.de.y - canto.y) <= PRESA * grade)
}

/** Os cantos do fio em px do mapa. */
function cantosNoMapa(fio: Prop, tracado: readonly PontoDoMuro[]): PontoDoMuro[] {
  const giro = ((fio.rotation ?? 0) * Math.PI) / 180
  return tracado.map((ponto) => {
    const x = (ponto.x - 0.5) * fio.width
    const y = (ponto.y - 0.5) * fio.height
    return { x: fio.x + x * Math.cos(giro) - y * Math.sin(giro), y: fio.y + x * Math.sin(giro) + y * Math.cos(giro) }
  })
}

function mesmoLugar(a: Prop, b: Prop): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height && (a.rotation ?? 0) === (b.rotation ?? 0) && a.tracado === b.tracado
}

/** O giro que o fio daria aos postes do piso dele, como se todos ainda estivessem retos: id -> graus. */
function girosPeloFio(cantos: readonly PontoDoMuro[], props: readonly Prop[], piso: number, grade: number): Map<string, number> {
  const retos = props.filter((prop) => ehPosteDeFio(prop.mobilia) && (prop.piso ?? 0) === piso).map((prop) => ({ ...prop, rotation: 0 }))
  const giros = girosDosPostes(cantos, retos, grade)
  // `girosDosPostes` cala sobre quem já está certo reto; aqui o zero também é resposta.
  for (const poste of retos) {
    if (!giros.has(poste.id) && poste.locked !== true && cantos.some((canto) => encaixaNumPoste(canto, [poste], grade))) giros.set(poste.id, 0)
  }
  return giros
}

/** Quantos graus separam dois giros, de 0 a 180. */
function grausEntre(a: number, b: number): number {
  const volta = Math.abs(a - b) % 360
  return Math.min(volta, 360 - volta)
}

/** A travessa cruza o fio igual dos dois lados: fica o lado mais perto do giro que o poste já tinha, senão a base pulava. */
function ladoMaisPerto(novo: number, tinha: number): number {
  return grausEntre(novo, tinha) <= 90 ? novo : (novo + 180) % 360
}

/**
 * Os postes dos fios que andaram, com o giro novo. Quem o mestre girou à mão fica: só vira o poste que estava com o giro que
 * o próprio fio lhe deu, de um lado ou do outro (1 grau de folga, do arredondamento), e que não foi girado neste mesmo passo.
 */
function comOsPostesVirados(antes: readonly Prop[], depois: MapData, passos: readonly PassoDaTravessa[]): MapData {
  const agora = new Map(depois.props.map((prop) => [prop.id, prop]))
  const giros = new Map<string, number>()
  for (const fio of antes) {
    const mesmo = agora.get(fio.id)
    if (jeitoDoFio(fio.mobilia) !== 'esticado' || fio.tracado === undefined || fio.locked === true || mesmo === undefined || !mesmoLugar(fio, mesmo)) continue
    const piso = fio.piso ?? 0
    const eram = cantosNoMapa(fio, fio.tracado)
    const cantos = eram.map((canto) => passoDoCanto(canto, passos, piso, depois.grid)?.para ?? canto)
    if (cantos.every((canto, i) => canto === eram[i])) continue
    const deAntes = girosPeloFio(eram, antes, piso, depois.grid)
    const deAgora = girosPeloFio(cantos, depois.props, piso, depois.grid)
    for (const poste of antes) {
      const giro = poste.rotation ?? 0
      const deu = deAntes.get(poste.id)
      const novo = deAgora.get(poste.id)
      if (deu === undefined || novo === undefined || giros.has(poste.id) || grausEntre(ladoMaisPerto(deu, giro), giro) > 1 || (agora.get(poste.id)?.rotation ?? 0) !== giro) continue
      giros.set(poste.id, ladoMaisPerto(novo, giro))
    }
  }
  return giros.size === 0 ? depois : { ...depois, props: comGiros(depois.props, giros) }
}

export function comOsFiosNosPostes(antes: Pick<MapData, 'props'>, movido: MapData): MapData {
  if (antes.props === movido.props || !movido.props.some((prop) => jeitoDoFio(prop.mobilia) === 'esticado')) return movido
  const andaram = travessasQueAndaram(antes.props, new Map(movido.props.map((prop) => [prop.id, prop])))
  if (andaram.length === 0) return movido
  const depois = comOsPostesVirados(antes.props, movido, andaram)
  // Virar o poste também tira a travessa do lugar: a conta é feita de novo, e o vizinho virado puxa a ponta dele.
  const passos = travessasQueAndaram(antes.props, new Map(depois.props.map((prop) => [prop.id, prop])))
  const eram = new Map(antes.props.map((prop) => [prop.id, prop]))
  let mudou = false
  const props = depois.props.map((fio) => {
    const era = eram.get(fio.id)
    if (jeitoDoFio(fio.mobilia) !== 'esticado' || fio.tracado === undefined || fio.locked === true || era === undefined || !mesmoLugar(era, fio)) return fio
    let preso = false
    const cantos = cantosNoMapa(fio, fio.tracado).map((canto) => {
      const passo = passoDoCanto(canto, passos, fio.piso ?? 0, depois.grid)
      if (passo !== undefined) preso = true
      return passo?.para ?? canto
    })
    // `null`: os dois postes ficaram quase no mesmo lugar, e o fio não tem mais por onde passar.
    const linha = preso ? muroDoTraco(cantos, depois.grid) : null
    if (linha === null) return fio
    mudou = true
    return { ...fio, x: linha.x, y: linha.y, width: linha.width, height: linha.height, tracado: linha.tracado, ...(fio.rotation === undefined ? {} : { rotation: 0 }) }
  })
  return mudou ? { ...depois, props } : depois
}
