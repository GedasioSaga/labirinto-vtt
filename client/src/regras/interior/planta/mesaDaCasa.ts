import type { RegionPoint, TipoMobilia } from '../../../types/map'
import { tamanhoPadrao } from '../../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../../lib/mobilia/usoDoObjeto'
import { posicaoValida, type ContextoDaPosicao } from '../../posicaoValida'
import type { PecaPosta } from '../colocacao'
import { vaoEntre, type OndeFicamAsCamas } from './camasDoQuarto'
import type { UsoDoComodo } from './programa'

/*
 * A MESA DA CASA (24/12/2026, o conselho dos cômodos, item 13): à mesa há um lugar para cada um que dorme na casa, até
 * 8. O Mobiliar põe a mesa de cada cômodo sem saber quantas camas a casa tem; aqui a mesa principal ganha as cadeiras
 * que faltam e perde as que sobram.
 */

/** Mais que isto a mesa não acompanha: a casa cheia come em duas vezes. */
export const LUGARES_ATE = 8
/** Onde se come, na ordem em que se escolhe a mesa quando duas têm os mesmos lugares. */
export const ONDE_SE_COME: readonly UsoDoComodo[] = ['jantar', 'salaDeEstar', 'cozinha']

/** O assento é da mesa até esta distância dela, em casas. */
const DA_MESA = 0.6
/** Da beira da mesa ao assento novo, em casas. */
const FOLGA = 0.08
/** A largura de quem come, em casas. */
const POR_PESSOA = 0.62
/** A mesa maior, para quando não cabe mais cadeira na que está lá. */
const MESA_MAIOR: TipoMobilia = 'mesa'

export interface MesaPosta {
  readonly mesa: PecaPosta
  readonly assentos: readonly PecaPosta[]
  /** Quantos sentam: os da peça e os dos assentos em volta. */
  readonly lugares: number
}

const embutidos = (tipo: TipoMobilia): number => usoDoObjeto(tipo)?.lugares ?? 0
const sentam = (p: PecaPosta): number => {
  const uso = usoDoObjeto(p.tipo)
  return uso?.papel === 'assento' ? uso.lugares : 0
}
/** Mesa de comer: serve de dois lados ou mais (a escrivaninha só tem a frente). */
const ehDeComer = (p: PecaPosta): boolean => {
  const uso = usoDoObjeto(p.tipo)
  return p.emCima !== true && uso?.papel === 'mesa' && uso.frente.length > 1
}

const lugaresDe = (mesa: PecaPosta, pecas: readonly PecaPosta[], lado: number): MesaPosta => {
  const assentos = pecas.filter((p) => sentam(p) > 0 && vaoEntre(p, mesa) <= DA_MESA * lado)
  return { mesa, assentos, lugares: embutidos(mesa.tipo) + assentos.reduce((s, p) => s + sentam(p), 0) }
}

/** A mesa do cômodo em que mais gente senta; `null` = o cômodo não tem mesa de comer. */
export function mesaPrincipal(pecas: readonly PecaPosta[], lado: number): MesaPosta | null {
  let melhor: MesaPosta | null = null
  for (const mesa of pecas.filter(ehDeComer)) {
    const posta = lugaresDe(mesa, pecas, lado)
    if (melhor === null || posta.lugares > melhor.lugares) melhor = posta
  }
  return melhor
}

type Cabe = (p: PecaPosta, entre: readonly PecaPosta[]) => boolean

/** Quantos lugares da mesa nova se experimentam, do mais perto de onde a outra estava para o mais longe. */
const LUGARES_DA_MESA_NOVA = 6
const PASSO = 0.5

/**
 * Os jeitos de o cômodo ficar com `pede` lugares à mesa, do que menos mexe para o que mais mexe: tirar ou somar
 * cadeiras na mesa que está lá, a de dois no lugar dela, e a de dois em outro lugar do cômodo.
 */
export function* jeitosDaMesa(pecas: readonly PecaPosta[], pede: number, cadeira: TipoMobilia, { contexto, lado, naoBarra }: OndeFicamAsCamas): Generator<PecaPosta[]> {
  if (contexto === null) return
  const cabe: Cabe = (p, entre) => posicaoValida(p, { ...contexto, outras: [...contexto.outras, ...entre.filter((q) => !naoBarra(q))] }).ok
  const certo = (ps: readonly PecaPosta[]): boolean => mesaPrincipal(ps, lado)?.lugares === pede
  const daCasa = mesaPrincipal(pecas, lado)
  const deUm = daCasa?.assentos.find((p) => sentam(p) === 1)?.tipo ?? cadeira
  const semSobra = semLugaresAMais(pecas, daCasa?.mesa ?? null, pede, lado)
  if (daCasa !== null && embutidos(daCasa.mesa.tipo) <= pede) {
    const feita = comMaisCadeiras(semSobra, daCasa.mesa, pede, deUm, lado, cabe)
    if (certo(feita)) yield feita
  }
  const semMesa = daCasa === null ? semSobra : semSobra.filter((p) => p !== daCasa.mesa && !daCasa.assentos.includes(p))
  const { width, height } = tamanhoPadrao(MESA_MAIOR, 'frente', lado)
  let feitas = 0
  for (const { x, y } of pontosEmVolta(daCasa?.mesa ?? null, contexto, lado)) {
    for (const giro of [0, 90]) {
      const mesa: PecaPosta = { peca: daCasa?.mesa.peca ?? MESA_MAIOR, tipo: MESA_MAIOR, x, y, largura: width, altura: height, giro }
      if (!cabe(mesa, semMesa)) continue
      const feita = comMaisCadeiras([...semMesa, mesa], mesa, pede, deUm, lado, cabe)
      if (!certo(feita)) continue
      yield feita
      feitas += 1
      if (feitas >= LUGARES_DA_MESA_NOVA) return
    }
  }
}

/** Os pontos do cômodo, de meia em meia casa, a partir de onde a mesa estava (ou do meio do cômodo). */
function pontosEmVolta(mesa: PecaPosta | null, contexto: ContextoDaPosicao, lado: number): RegionPoint[] {
  const cantos = contexto.sala ?? contexto.paredes.flatMap((p) => [{ x: p.x1, y: p.y1 }, { x: p.x2, y: p.y2 }])
  if (cantos.length === 0) return mesa === null ? [] : [{ x: mesa.x, y: mesa.y }]
  const [xs, ys] = [cantos.map((p) => p.x), cantos.map((p) => p.y)]
  const [x1, x2, y1, y2] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const [cx, cy] = mesa === null ? [(x1 + x2) / 2, (y1 + y2) / 2] : [mesa.x, mesa.y]
  const pontos: RegionPoint[] = []
  for (let y = cy - Math.floor((cy - y1) / (PASSO * lado)) * PASSO * lado; y <= y2; y += PASSO * lado) {
    for (let x = cx - Math.floor((cx - x1) / (PASSO * lado)) * PASSO * lado; x <= x2; x += PASSO * lado) pontos.push({ x, y })
  }
  return pontos.sort((p, q) => Math.hypot(p.x - cx, p.y - cy) - Math.hypot(q.x - cx, q.y - cy))
}

/** Toda mesa do cômodo com `pede` lugares no máximo: saem os assentos a mais, os que não são da mesa principal antes. */
function semLugaresAMais(pecas: readonly PecaPosta[], principal: PecaPosta | null, pede: number, lado: number): PecaPosta[] {
  let atuais = [...pecas]
  for (const mesa of pecas.filter(ehDeComer).sort((a, b) => Number(b === principal) - Number(a === principal))) {
    const posta = lugaresDe(mesa, atuais, lado)
    const daPrincipal = principal === null || mesa === principal ? [] : lugaresDe(principal, atuais, lado).assentos
    atuais = semOsQueSobram(atuais, { ...posta, assentos: [...posta.assentos].sort((a, b) => Number(daPrincipal.includes(a)) - Number(daPrincipal.includes(b))) }, pede)
  }
  return atuais
}

/** Sem os assentos que passam de `pede`: o maior que não tira gente demais sai antes; a de lugares desenhados fica. */
function semOsQueSobram(pecas: readonly PecaPosta[], { assentos, lugares }: MesaPosta, pede: number): PecaPosta[] {
  const ficam = [...assentos].sort((a, b) => sentam(b) - sentam(a))
  let tem = lugares
  while (tem > pede && ficam.length > 0) {
    // Sem nenhum que caiba na sobra, sai o menor, e as cadeiras completam depois.
    const n = ficam.findIndex((p) => sentam(p) <= tem - pede)
    const [saiu] = ficam.splice(n < 0 ? ficam.length - 1 : n, 1)
    tem -= sentam(saiu)
  }
  const saem = new Set(assentos.filter((p) => !ficam.includes(p)))
  return pecas.filter((p) => !saem.has(p))
}

/** Mais cadeiras em volta da mesa, de frente para ela, até `pede` lugares: os lados compridos antes, um de cada vez. */
function comMaisCadeiras(pecas: readonly PecaPosta[], mesa: PecaPosta, pede: number, cadeira: TipoMobilia, lado: number, cabe: Cabe): PecaPosta[] {
  const atuais = [...pecas]
  let tem = lugaresDe(mesa, atuais, lado).lugares
  const { width, height } = tamanhoPadrao(cadeira, 'frente', lado)
  for (const v of voltaDaMesa(mesa, height, lado)) {
    if (tem >= pede) break
    const nova: PecaPosta = { peca: mesa.peca, tipo: cadeira, x: v.x, y: v.y, largura: width, altura: height, giro: v.giro }
    if (!cabe(nova, atuais)) continue
    atuais.push(nova)
    tem += sentam(nova)
  }
  return atuais
}

/** Onde cabem cadeiras em volta da mesa, os pares de frente um para o outro primeiro. */
function voltaDaMesa(mesa: PecaPosta, fundo: number, lado: number): { x: number; y: number; giro: number }[] {
  const a = (mesa.giro * Math.PI) / 180
  const noMundo = (dx: number, dy: number, giro: number): { x: number; y: number; giro: number } => ({
    x: mesa.x + dx * Math.cos(a) - dy * Math.sin(a),
    y: mesa.y + dx * Math.sin(a) + dy * Math.cos(a),
    giro: (((giro + mesa.giro) % 360) + 360) % 360,
  })
  const [longe, aoLado] = [mesa.altura / 2 + FOLGA * lado + fundo / 2, mesa.largura / 2 + FOLGA * lado + fundo / 2]
  const noTrecho = (L: number): number[] => {
    const n = Math.max(1, Math.floor(L / (POR_PESSOA * lado)))
    return Array.from({ length: n }, (_, k) => (k + 0.5) * (L / n) - L / 2).sort((p, q) => Math.abs(p) - Math.abs(q))
  }
  // A cadeira sem giro olha para o sul: em cima da mesa ela já está de frente.
  const norteESul = noTrecho(mesa.largura).flatMap((d) => [noMundo(d, -longe, 0), noMundo(d, longe, 180)])
  const lesteEOeste = noTrecho(mesa.altura).flatMap((d) => [noMundo(aoLado, d, 90), noMundo(-aoLado, d, 270)])
  return mesa.largura >= mesa.altura ? [...norteESul, ...lesteEOeste] : [...lesteEOeste, ...norteESul]
}
