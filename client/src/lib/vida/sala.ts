import type { MapData, Region, Wall } from '../../types/map'
import type { AreaDeGente } from '../../types/mapa/vida'
import { abismosDoMapa } from '../abismoPintado'
import { paredesParaAndar } from '../barranco'
import { distanciaAoTraco, papelDaParede } from '../caminhamento/malha'
import { segmentsIntersect } from '../collision'
import { paredesDoNpc } from '../obstaculosDeObjeto'
import { type AguaDoPiso, aguaDoPiso } from '../../regras/populacao/rua/aguaDoPiso'
import { mesmasBarreiras, paredesDaRua } from '../../regras/populacao/rua/paredesDaRua'
import { casasNaGrade, pontoNaPintura } from '../../regras/populacao/rua/mancha'
import { criarPerto, type RuaViva, ruaViva } from '../../regras/populacao/rua/ruaViva'
import type { ManchaDeGente } from '../../types/mapa/manchaDeGente'
import { comABeiradaDoCeu } from '../../regras/ceu/beirada'
import { comAsCasasDeParede } from '../../regras/cidade/paredes'
import { paredesComVaoDasPortas } from '../../regras/vaoDaPorta'
import { mapaDoPiso, pisoDe } from '../pisos'
import { pointInPolygonInclusive, roomsAt } from '../roomNesting'
import type { Ponto, Sorte } from './tipos'

/**
 * A SALA de quem tem vida: onde ele pode pisar e o que o barra. Serve ao figurante
 * (`gente/passo.ts`) e à ficha com vida (`fichas.ts`). O passo nunca sai do polígono
 * da sala nem cruza parede, porta fechada, porta trancada, objeto que barra, beira
 * de abismo ou terra de barranco (`paredesDoNpc`, as mesmas do motor dos NPCs).
 * A gente de fundo e os moradores contornam também a mesa, o balcão, a banca e a água (`salaDaGente`, 28/12/2026); a ficha
 * com vida, maior que eles, segue pela `salaDaVida`.
 */
export interface SalaDaVida {
  readonly sala: Region
  readonly piso: number
  readonly grid: number
  /** As paredes do piso como o motor as vê (com os objetos que barram, os abismos e a terra do barranco). */
  readonly paredes: Wall[]
  /** As que barram o passo agora e ficam perto da sala. */
  readonly barreiras: readonly Wall[]
  /** Cidade viva, B5: a RUA PINTADA no lugar da Sala. As casas dela dizem o que é dentro, e não o polígono. */
  readonly rua?: RuaViva
  /** Só na Sala da gente: a casa com água não é chão, e as barreiras repartidas por casa. */
  readonly agua?: AguaDoPiso
  readonly perto?: RuaViva['perto']
  /** Só na Sala em que a gente fica num pedaço (`AreaDeGente.pedaco`): onde ela nasce, para e senta. O caminho cruza a Sala toda. */
  readonly pedaco?: { readonly pontos: readonly Ponto[]; readonly dentro: (p: Ponto) => boolean }
}

/** Longe de tudo: nenhum objeto nem abismo "contém" este ponto, então nenhum sai das paredes do motor. */
const FORA_DE_TUDO: Ponto = { x: -1e9, y: -1e9 }
/** Tentativas de sortear um ponto livre na sala (as do protótipo). */
const TENTATIVAS_DO_SORTEIO = 20
/** O ponto sorteado cai no meio de uma casa, com este desvio para cada lado, em casas (o protótipo). */
const DESVIO_NA_CASA = 0.2

/** As barreiras de cada sala, guardadas pela lista de paredes: porta que abre ou fecha troca a lista e refaz. */
const barreirasGuardadas = new WeakMap<readonly Wall[], Map<string, readonly Wall[]>>()

/** A parede barra o passo agora: parede, janela, porta trancada ou porta fechada. */
function barraAgora(w: Wall): boolean {
  const papel = papelDaParede(w)
  if (papel === 'ignora') return false
  if (papel === 'porta') return w.door === null || !w.door.open
  return true
}

function caixaDe(pontos: readonly Ponto[]): { x1: number; y1: number; x2: number; y2: number } {
  let x1 = Number.POSITIVE_INFINITY
  let y1 = Number.POSITIVE_INFINITY
  let x2 = Number.NEGATIVE_INFINITY
  let y2 = Number.NEGATIVE_INFINITY
  for (const p of pontos) {
    x1 = Math.min(x1, p.x)
    y1 = Math.min(y1, p.y)
    x2 = Math.max(x2, p.x)
    y2 = Math.max(y2, p.y)
  }
  return { x1, y1, x2, y2 }
}

/** As que barram agora e ficam a até uma casa da sala. */
function barreirasEmVolta(sala: Region, paredes: readonly Wall[], grid: number): readonly Wall[] {
  const c = caixaDe(sala.points)
  return paredes.filter(
    (w) => barraAgora(w) && Math.max(w.x1, w.x2) >= c.x1 - grid && Math.min(w.x1, w.x2) <= c.x2 + grid && Math.max(w.y1, w.y2) >= c.y1 - grid && Math.min(w.y1, w.y2) <= c.y2 + grid,
  )
}

function barreirasDa(sala: Region, paredes: readonly Wall[], grid: number): readonly Wall[] {
  let porSala = barreirasGuardadas.get(paredes)
  if (porSala === undefined) {
    porSala = new Map()
    barreirasGuardadas.set(paredes, porSala)
  }
  const guardadas = porSala.get(sala.id)
  if (guardadas !== undefined) return guardadas
  const perto = barreirasEmVolta(sala, paredes, grid)
  porSala.set(sala.id, perto)
  return perto
}

/** A sala `salaId` do mapa (ou a rua pintada com este id), pronta para o passo; `null` se ela não existe ou não é Sala. */
export function salaDaVida(map: MapData, salaId: string): SalaDaVida | null {
  const sala = map.regions.find((r) => r.id === salaId)
  if (sala === undefined) {
    const rua = ruaViva(map, salaId)
    return rua === null ? null : { sala: rua.regiao, piso: pisoDe(rua.regiao), grid: map.grid, paredes: rua.paredes, barreiras: rua.barreiras, rua }
  }
  if (sala.room === undefined || sala.points.length < 3) return null
  const piso = pisoDe(sala)
  const doPiso = mapaDoPiso(map, piso)
  // O barranco entra na linha da terra mesmo: aqui a distância do corpo é a de toda barreira (`pontoLivre`, `passoPassa`).
  const doChao = paredesParaAndar(comAsCasasDeParede(paredesComVaoDasPortas(doPiso.walls), map, piso, null), map, piso, 0)
  const paredes = comABeiradaDoCeu(paredesDoNpc(doChao, map.props, map.grid, piso, FORA_DE_TUDO, map.carimbos, abismosDoMapa(map)), map, piso, null)
  return { sala, piso, grid: map.grid, paredes, barreiras: barreirasDa(sala, paredes, map.grid) }
}

const salasDaGente = new WeakMap<Region, SalaDaVida>()

/**
 * A sala como a GENTE DE FUNDO e os MORADORES a andam: a de `salaDaVida` com a mesa, o balcão, a banca e a água no caminho, as
 * mesmas regras da rua pintada (`paredesDaRua`, `aguaDoPiso`). A rua já é assim. O MESMO objeto enquanto nada dela muda, e as
 * mesmas `barreiras` quando só mudou o que está longe dela.
 */
export function salaDaGente(map: MapData, salaId: string): SalaDaVida | null {
  const sala = map.regions.find((r) => r.id === salaId)
  if (sala === undefined) return salaDaVida(map, salaId)
  if (sala.room === undefined || sala.points.length < 3) return null
  const piso = pisoDe(sala)
  const { grid } = map
  const paredes = paredesDaRua(map, piso)
  const agua = aguaDoPiso(map, piso) ?? undefined
  const antes = salasDaGente.get(sala)
  const mesmaGrade = antes !== undefined && antes.grid === grid
  if (mesmaGrade && antes.paredes === paredes && antes.agua === agua) return antes
  const novas = barreirasEmVolta(sala, paredes, grid)
  const guarda = mesmaGrade && antes.perto !== undefined && mesmasBarreiras(antes.barreiras, novas)
  const barreiras = guarda ? antes.barreiras : novas
  const c = caixaDe(sala.points)
  const [c0, l0] = [Math.floor(c.x1 / grid) - 1, Math.floor(c.y1 / grid) - 1]
  const caixa = { c0, l0, colunas: Math.floor(c.x2 / grid) - c0 + 2, linhas: Math.floor(c.y2 / grid) - l0 + 2, grid }
  const feita: SalaDaVida = { sala, piso, grid, paredes, barreiras, perto: guarda ? antes.perto : criarPerto(caixa, barreiras), ...(agua === undefined ? {} : { agua }) }
  salasDaGente.set(sala, feita)
  return feita
}

const comPedaco = new WeakMap<ManchaDeGente, { readonly de: SalaDaVida; readonly feita: SalaDaVida }>()

/** A mesma Sala só com o pedaço pintado; ausente = ela toda. O MESMO objeto enquanto a Sala e a pintura não mudam. */
export function comOPedaco(sala: SalaDaVida, pedaco: ManchaDeGente | undefined): SalaDaVida {
  if (pedaco === undefined || sala.rua !== undefined) return sala
  const antes = comPedaco.get(pedaco)
  if (antes?.de === sala) return antes.feita
  const { grid } = sala
  const pontos = casasNaGrade(pedaco, grid).map(([c, l]) => ({ x: (c + 0.5) * grid, y: (l + 0.5) * grid })).filter((p) => dentroDaSala(sala, p))
  const feita: SalaDaVida = { ...sala, pedaco: { pontos, dentro: (p) => pontoNaPintura(pedaco, p) } }
  comPedaco.set(pedaco, { de: sala, feita })
  return feita
}

/** O ponto está onde a gente desta Sala fica: em qualquer lugar dela ou só no pedaço pintado. */
export const noPedaco = (s: SalaDaVida, p: Ponto): boolean => s.pedaco === undefined || s.pedaco.dentro(p)

/** A Sala mais de dentro onde o ponto está, no piso `piso`; `null` = fora de toda Sala. */
export function salaOnde(map: MapData, ponto: Ponto, piso: number): string | null {
  const sala = roomsAt(mapaDoPiso(map, piso).regions, ponto)[0]
  return sala === undefined ? null : sala.id
}

/** A Sala onde o ponto está ou, fora de toda Sala, a rua pintada; `null` = nenhuma das duas. */
export function lugarOnde(map: MapData, ponto: Ponto, piso: number): string | null {
  const naRua = (a: AreaDeGente): boolean => a.mancha !== undefined && pisoDe(a.mancha) === piso && ruaViva(map, a.sala)?.dentro(ponto) === true
  return salaOnde(map, ponto, piso) ?? map.gente?.find(naRua)?.sala ?? null
}

/** O ponto está dentro do polígono da sala (a borda conta) ou numa casa da rua. A água da Sala conta: a estátua no lago é da sala. */
export function noContorno(s: SalaDaVida, p: Ponto): boolean {
  return s.rua === undefined ? pointInPolygonInclusive(p, s.sala.points) : s.rua.dentro(p)
}

/** O ponto está na casa com água da Sala da gente. */
export function naAguaDaSala(s: SalaDaVida, p: Ponto): boolean {
  return s.agua?.(Math.floor(p.x / s.grid), Math.floor(p.y / s.grid)) === true
}

/** O ponto é chão da sala: no contorno dela e, para a gente, fora da água. */
export function dentroDaSala(s: SalaDaVida, p: Ponto): boolean {
  return !naAguaDaSala(s, p) && noContorno(s, p)
}

/** As barreiras que importam para a caixa de `a` a `b` com `folga` px em volta. Com o índice por casa, só as de perto; sem ele, todas as da Sala. */
function barreirasPerto(s: SalaDaVida, a: Ponto, b: Ponto, folga: number): readonly Wall[] {
  const perto = s.rua?.perto ?? s.perto
  return perto === undefined ? s.barreiras : perto(Math.min(a.x, b.x) - folga, Math.min(a.y, b.y) - folga, Math.max(a.x, b.x) + folga, Math.max(a.y, b.y) + folga)
}

/** O ponto está na sala e a pelo menos `folga` px de toda barreira. */
export function pontoLivre(s: SalaDaVida, p: Ponto, folga: number): boolean {
  if (!dentroDaSala(s, p)) return false
  for (const w of barreirasPerto(s, p, p, folga)) if (distanciaAoTraco(p.x, p.y, w.x1, w.y1, w.x2, w.y2) < folga) return false
  return true
}

/**
 * O ponto livre que também passa no filtro de quem escolhe: o TRECHO que ele alcança, ou o pedaço da porta onde a gente
 * nasce (`assentosDaCena.ts`, `trechoDe`). Ausente = todo ponto livre serve.
 */
export type AceitaPonto = (p: Ponto) => boolean

/** O ponto está livre (`pontoLivre`), no pedaço em que a gente fica, e passa no filtro `aceita` (ausente = passa). */
export function pontoQueServe(s: SalaDaVida, p: Ponto, folga: number, aceita: AceitaPonto | undefined): boolean {
  return noPedaco(s, p) && pontoLivre(s, p, folga) && (aceita === undefined || aceita(p))
}

/**
 * Um ponto livre sorteado na sala (no meio de uma casa, com um desvio) que passa no filtro `aceita`; `null` se nenhuma
 * tentativa achou.
 */
export function sortearPontoNaSala(s: SalaDaVida, folga: number, sorte: Sorte, aceita?: AceitaPonto): Ponto | null {
  const c = caixaDe(s.sala.points)
  const g = s.grid
  const casas = s.rua?.pontos ?? s.pedaco?.pontos
  for (let k = 0; k < TENTATIVAS_DO_SORTEIO; k += 1) {
    // Na rua e no pedaço o sorteio é entre as casas deles: a caixa de uma rua torta é quase toda de fora.
    const casa = casas?.[Math.floor(sorte() * casas.length)]
    if (casas !== undefined && casa === undefined) return null
    const x = casa?.x ?? c.x1 + sorte() * (c.x2 - c.x1)
    const y = casa?.y ?? c.y1 + sorte() * (c.y2 - c.y1)
    const p = { x: (Math.floor(x / g) + 0.5 + (sorte() - 0.5) * 2 * DESVIO_NA_CASA) * g, y: (Math.floor(y / g) + 0.5 + (sorte() - 0.5) * 2 * DESVIO_NA_CASA) * g }
    if (pontoQueServe(s, p, folga, aceita)) return p
  }
  return null
}

/** A reta de `de` a `para` cruza alguma barreira da sala. */
export function cruzaBarreira(s: SalaDaVida, de: Ponto, para: Ponto): boolean {
  // A caixa do passo antes do cruzamento: parede de caixa separada não cruza, e o teste exato (com os objetos que ele
  // cria) fica só para as perto. O mesmo resultado; o figurante que anda entre móveis pagava todas (cidade cheia, C3b).
  const minX = Math.min(de.x, para.x)
  const maxX = Math.max(de.x, para.x)
  const minY = Math.min(de.y, para.y)
  const maxY = Math.max(de.y, para.y)
  for (const w of barreirasPerto(s, de, para, 0)) {
    if (Math.max(w.x1, w.x2) < minX || Math.min(w.x1, w.x2) > maxX || Math.max(w.y1, w.y2) < minY || Math.min(w.y1, w.y2) > maxY) continue
    if (segmentsIntersect(de, para, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 })) return true
  }
  return false
}

/**
 * O passo de `de` a `para` vale: `para` fica na sala, o passo não cruza barreira, e o
 * corpo (`corpo` px) não encosta nela — quem já estava mais perto que isso (nasceu
 * ali, o mestre mexeu na parede) pode se afastar, nunca chegar mais perto. Com a
 * folga, um passo mais curto que dois corpos nunca corta a ponta de uma parede.
 */
export function passoPassa(s: SalaDaVida, de: Ponto, para: Ponto, corpo: number): boolean {
  if (!dentroDaSala(s, para) || cruzaBarreira(s, de, para)) return false
  for (const w of barreirasPerto(s, para, para, corpo)) {
    // A parede cuja caixa fica a mais de um corpo do ponto de chegada não encosta nele: pula a conta da distância.
    if (para.x < Math.min(w.x1, w.x2) - corpo || para.x > Math.max(w.x1, w.x2) + corpo || para.y < Math.min(w.y1, w.y2) - corpo || para.y > Math.max(w.y1, w.y2) + corpo) continue
    const longe = distanciaAoTraco(para.x, para.y, w.x1, w.y1, w.x2, w.y2)
    if (longe < corpo && longe < distanciaAoTraco(de.x, de.y, w.x1, w.y1, w.x2, w.y2)) return false
  }
  return true
}
