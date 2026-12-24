import type { MapData, Prop, Region, RegionPoint, Wall } from '../../../types/map'
import { objetosDoComodo } from '../citados'
import { assinaturaDaParede } from './paredes'

/*
 * O QUE O MESTRE MUDOU NA PLANTA (24/12/2026): a parede arrastada, a porta trancada ou secreta, a porta nova numa parede
 * da planta e o móvel tirado do lugar. Trocar de planta desfaz isso, e a tela diz quanto antes; "Tirar a planta" deixa
 * tudo isso na casa. O que ele pôs por conta própria não leva a marca da planta e nunca sai.
 */

/** Quanto um móvel anda, em px, sem contar como mexido. */
const NO_LUGAR_PX = 1
/** E quanto gira, em graus. */
const MESMO_GIRO = 0.5

type MapaDaCasa = Pick<MapData, 'regions' | 'props' | 'walls'>

/** O que a casa inteira andou desde que a planta foi posta: girou `giro` graus em volta da origem do mapa e andou `dx`, `dy`. */
interface Movimento {
  readonly giro: number
  readonly dx: number
  readonly dy: number
}
const PARADA: Movimento = { giro: 0, dx: 0, dy: 0 }

const girar = (p: RegionPoint, graus: number): RegionPoint => {
  if (graus === 0) return p
  const r = (graus * Math.PI) / 180
  return { x: p.x * Math.cos(r) - p.y * Math.sin(r), y: p.x * Math.sin(r) + p.y * Math.cos(r) }
}
const volta = (graus: number): number => ((graus % 360) + 360) % 360

/** Onde a coisa da planta está agora, se só a casa andou. */
const levar = (p: RegionPoint, m: Movimento): RegionPoint => {
  const g = girar(p, m.giro)
  return { x: g.x + m.dx, y: g.y + m.dy }
}
/** Onde a coisa estaria se a casa não tivesse andado. */
const trazer = (p: RegionPoint, m: Movimento): RegionPoint => girar({ x: p.x - m.dx, y: p.y - m.dy }, -m.giro)

/** A parede ainda é como a planta a pôs, descontado o que a casa andou: a assinatura confere (abrir a porta e repintar não contam). */
function comoAPlantaPos(w: Wall, m: Movimento): boolean {
  if (w.planta === undefined) return false
  if (m === PARADA) return assinaturaDaParede(w) === w.planta.assinatura
  const [a, b] = [trazer({ x: w.x1, y: w.y1 }, m), trazer({ x: w.x2, y: w.y2 }, m)]
  return assinaturaDaParede({ ...w, x1: a.x, y1: a.y, x2: b.x, y2: b.y }) === w.planta.assinatura
}

/** A parede leva uma escolha do mestre que se vê sem a assinatura: a trava, a invisível, a porta com chave ou secreta. */
const comEscolhaDoMestre = (w: Wall): boolean => w.locked === true || w.hidden === true || w.door?.locked === true || w.door?.secret === true

const paredesDaCasa = (walls: readonly Wall[], salaId: string): Wall[] => walls.filter((w) => w.planta?.casa === salaId)

/** Os móveis da planta dentro da casa, com o lugar em que ela os pôs. */
const moveisComLugar = (map: Pick<MapData, 'regions' | 'props'>, sala: Region) =>
  objetosDoComodo(map, sala).flatMap((p) => (p.planta?.casa === sala.id && p.planta.posto !== undefined ? [{ p, posto: p.planta.posto }] : []))

/**
 * O que a casa andou inteira. A assinatura da parede guarda o lugar, e na casa arrastada ou girada nenhuma confere
 * (24/12/2026: a parede mexida nela se perdia na troca de planta, sem a pergunta). Cada móvel da planta diz um movimento
 * possível, e vale o que mais paredes confirmam: basta um móvel no lugar dele. `null` = nenhum (a casa perdeu os móveis).
 */
function movimentoDaCasa(map: MapaDaCasa, sala: Region): Movimento | null {
  const paredes = paredesDaCasa(map.walls, sala.id)
  const conferem = (m: Movimento): number => paredes.filter((w) => comoAPlantaPos(w, m)).length
  let melhor: Movimento | null = null
  let n = conferem(PARADA)
  if (n > 0) melhor = PARADA
  if (n * 2 > paredes.length) return melhor
  const vistos = new Set<string>()
  for (const { p, posto } of moveisComLugar(map, sala)) {
    const giro = volta((p.rotation ?? 0) - posto.giro)
    const g = girar(posto, giro)
    const m: Movimento = { giro, dx: p.x - g.x, dy: p.y - g.y }
    const chave = [m.giro, m.dx, m.dy].map(Math.round).join()
    if (vistos.has(chave)) continue
    vistos.add(chave)
    const quantas = conferem(m)
    if (quantas <= n) continue
    n = quantas
    melhor = m
  }
  return melhor
}

/**
 * As paredes da planta que o mestre mudou. Na casa que andou sem nenhum móvel da planta não se sabe para onde ela foi, e
 * só conta a parede que leva uma escolha dele.
 */
export function paredesMudadas(map: MapaDaCasa, salaId: string): Wall[] {
  const daCasa = paredesDaCasa(map.walls, salaId)
  const sala = map.regions.find((r) => r.id === salaId)
  const m = sala === undefined ? null : movimentoDaCasa(map, sala)
  if (m === null) return daCasa.length > 1 ? daCasa.filter(comEscolhaDoMestre) : daCasa
  return daCasa.filter((w) => !comoAPlantaPos(w, m))
}

/** Os móveis da planta que o mestre arrastou ou girou, dentro da casa. O estado da sala também os tira do lugar, e não conta. */
export function moveisMexidos(map: MapaDaCasa, sala: Region): Prop[] {
  const casa = sala.estadoDoInterior === undefined ? movimentoDaCasa(map, sala) : null
  if (casa === null) return []
  return moveisComLugar(map, sala).filter(({ p, posto }) => {
    const lugar = levar(posto, casa)
    const giro = volta((p.rotation ?? 0) - posto.giro - casa.giro)
    return Math.abs(p.x - lugar.x) > NO_LUGAR_PX || Math.abs(p.y - lugar.y) > NO_LUGAR_PX || Math.min(giro, 360 - giro) > MESMO_GIRO
  }).map(({ p }) => p)
}

/**
 * As marcas da casa que andou, postas em dia: o que era como a planta pôs passa a ser "como a planta pôs" no lugar de
 * agora. Antes de a casa mudar de tamanho ou de fechar as paredes, para a conta não confundir a parede esticada com a que
 * o mestre mudou. A casa parada, ou sem móvel que diga para onde foi: o mesmo mapa.
 */
export function comAsMarcasNoLugar<M extends MapaDaCasa>(map: M, salaId: string): M {
  const sala = map.regions.find((r) => r.id === salaId)
  const m = sala === undefined ? null : movimentoDaCasa(map, sala)
  if (sala === undefined || m === null || m === PARADA) return map
  const movel = new Set(moveisComLugar(map, sala).map(({ p }) => p.id))
  return {
    ...map,
    walls: map.walls.map((w) => (w.planta?.casa === salaId && comoAPlantaPos(w, m) ? { ...w, planta: { ...w.planta, assinatura: assinaturaDaParede(w) } } : w)),
    props: map.props.map((p) => (p.planta?.posto === undefined || !movel.has(p.id) ? p : { ...p, planta: { ...p.planta, posto: { ...levar(p.planta.posto, m), giro: volta(p.planta.posto.giro + m.giro) } } })),
  }
}

/** As mudanças por tipo, para a pergunta da tela. */
export interface MudancasNaPlanta {
  readonly paredes: number
  readonly portasSecretas: number
  readonly portasTrancadas: number
  readonly portas: number
  readonly moveis: number
}

/** A parede partida por uma porta nova são três pedaços com a mesma assinatura de origem: uma mudança só. */
export function contarMudancas(paredes: readonly Wall[], moveis: number): MudancasNaPlanta {
  const porOrigem = new Map<string, Wall[]>()
  for (const w of paredes) {
    const origem = w.planta?.assinatura ?? w.id
    porOrigem.set(origem, [...(porOrigem.get(origem) ?? []), w])
  }
  const conta = { paredes: 0, portasSecretas: 0, portasTrancadas: 0, portas: 0 }
  for (const pedacos of porOrigem.values()) {
    if (pedacos.some((w) => w.door?.secret === true)) conta.portasSecretas += 1
    else if (pedacos.some((w) => w.door?.locked === true)) conta.portasTrancadas += 1
    else if (pedacos.some((w) => w.door !== null)) conta.portas += 1
    else conta.paredes += 1
  }
  return { ...conta, moveis }
}

export const quantasMudancas = (m: MudancasNaPlanta): number => m.paredes + m.portasSecretas + m.portasTrancadas + m.portas + m.moveis
