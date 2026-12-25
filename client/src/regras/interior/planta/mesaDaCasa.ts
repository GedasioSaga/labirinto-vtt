import type { RegionPoint, TipoMobilia } from '../../../types/map'
import { tamanhoPadrao } from '../../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../../lib/mobilia/usoDoObjeto'
import { posicaoValida, type ContextoDaPosicao } from '../../posicaoValida'
import type { PecaPosta } from '../colocacao'
import { naParede, vaoEntre, type OndeFicamAsCamas } from './camasDoQuarto'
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
const LUGARES_DA_MESA_NOVA = 12
const PASSO = 0.5

/**
 * Os jeitos de o cômodo ficar com `pede` lugares à mesa, do que menos mexe para o que mais mexe: tirar ou somar
 * cadeiras na mesa que está lá, a de dois no lugar dela ou em outro lugar do cômodo, e a de dois no lugar das poltronas
 * e dos bancos soltos (quem come na sala tira a sala de visita).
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
  const semAssentos = semMesa.filter((p) => sentam(p) === 0)
  for (const ficam of semAssentos.length < semMesa.length ? [semMesa, semAssentos] : [semMesa]) {
    let feitas = 0
    for (const mesa of mesasNovas(daCasa?.mesa ?? null, contexto, lado)) {
      if (!cabe(mesa, ficam)) continue
      const feita = comMaisCadeiras([...ficam, mesa], mesa, pede, deUm, lado, cabe)
      if (!certo(feita)) continue
      yield feita
      feitas += 1
      if (feitas >= LUGARES_DA_MESA_NOVA) break
    }
  }
}

/** A mesa de dois, deitada e em pé, em cada ponto do cômodo: a partir de onde a outra estava. */
function* mesasNovas(antiga: PecaPosta | null, contexto: ContextoDaPosicao, lado: number): Generator<PecaPosta> {
  const { width, height } = tamanhoPadrao(MESA_MAIOR, 'frente', lado)
  for (const { x, y } of pontosEmVolta(antiga, contexto, lado)) {
    for (const giro of [0, 90]) yield { peca: antiga?.peca ?? MESA_MAIOR, tipo: MESA_MAIOR, x, y, largura: width, altura: height, giro }
  }
}

/** Quantas peças encostadas na parede se experimentam para encher o cômodo que perdeu cadeiras, por tipo. */
const LUGARES_DO_APOIO = 3

/** O cômodo com mais um móvel de parede, longe dos outros: sem as cadeiras a mais, ele ficava vazio demais. */
export function* comMaisUmNaParede(pecas: readonly PecaPosta[], tipos: readonly TipoMobilia[], { contexto, lado, naoBarra }: OndeFicamAsCamas): Generator<PecaPosta[]> {
  if (contexto === null) return
  const barram = pecas.filter((q) => !naoBarra(q))
  const folga = (p: PecaPosta): number => Math.min(...barram.map((q) => vaoEntre(p, q)))
  for (const tipo of tipos) {
    const lugares = naParede(tipo, tipo, { ...contexto, outras: [...contexto.outras, ...barram] }, lado).sort((a, b) => folga(b) - folga(a))
    for (const p of lugares.slice(0, LUGARES_DO_APOIO)) yield [...pecas, p]
  }
}

/** Se o ponto está numa cabeceira da mesa, e não num lado comprido. */
function naCabeceira(p: RegionPoint, mesa: PecaPosta): boolean {
  const { u, v } = naMesa(p, mesa)
  return Math.abs(v) / mesa.altura <= Math.abs(u) / mesa.largura
}

/** De que lado comprido da mesa a cadeira está: -1 em cima, 1 embaixo, 0 na cabeceira ou sem ser cadeira de um. */
function ladoDaMesa(p: PecaPosta, mesa: PecaPosta): -1 | 0 | 1 {
  if (sentam(p) !== 1 || naCabeceira(p, mesa)) return 0
  return naMesa(p, mesa).v > 0 ? 1 : -1
}

/** As cadeiras dos dois lados compridos da mesa, o lado mais cheio antes. */
function ladosDa(mesa: PecaPosta, pecas: readonly PecaPosta[], lado: number): { readonly cheio: readonly PecaPosta[]; readonly vazio: readonly PecaPosta[] } {
  const { assentos } = lugaresDe(mesa, pecas, lado)
  const [emCima, embaixo] = [assentos.filter((p) => ladoDaMesa(p, mesa) === -1), assentos.filter((p) => ladoDaMesa(p, mesa) === 1)]
  return emCima.length > embaixo.length ? { cheio: emCima, vazio: embaixo } : { cheio: embaixo, vazio: emCima }
}

/** Com tantas cadeiras a mais que o outro, um lado da mesa é uma fila. */
const CADEIRAS_EM_FILA = 2
const emFila = (mesa: PecaPosta, pecas: readonly PecaPosta[], lado: number): boolean => {
  const { cheio, vazio } = ladosDa(mesa, pecas, lado)
  return cheio.length - vazio.length >= CADEIRAS_EM_FILA
}

/** O ponto no quadro da mesa: `u` ao longo dela, `v` de um lado ao outro. */
function naMesa(p: RegionPoint, mesa: PecaPosta): { readonly u: number; readonly v: number } {
  const a = (mesa.giro * Math.PI) / 180
  const [dx, dy] = [p.x - mesa.x, p.y - mesa.y]
  return { u: dx * Math.cos(a) + dy * Math.sin(a), v: -dx * Math.sin(a) + dy * Math.cos(a) }
}

/**
 * As cadeiras em fila de um lado só passam para os dois lados da mesa, frente a frente, quando do outro lado cabe
 * (24/12/2026: três banquetas de um lado e ninguém do outro). `null` = nada a mudar.
 */
export function dosDoisLados(pecas: readonly PecaPosta[], { contexto, lado, naoBarra }: OndeFicamAsCamas): PecaPosta[] | null {
  if (contexto === null) return null
  let atuais = [...pecas]
  for (const mesa of pecas.filter(ehDeComer)) {
    while (emFila(mesa, atuais, lado)) {
      const nova = ladosDa(mesa, atuais, lado).cheio.map((p) => ({ p, q: defronte(p, mesa) })).find(({ p, q }) => posicaoValida(q, { ...contexto, outras: [...contexto.outras, ...atuais.filter((o) => o !== p && !naoBarra(o))] }).ok)
      if (nova === undefined) break
      atuais = atuais.map((p) => (p === nova.p ? nova.q : p))
    }
  }
  return atuais.some((p, k) => p !== pecas[k]) ? atuais : null
}

/** A mesma cadeira do outro lado da mesa, de frente para onde estava. */
function defronte(p: PecaPosta, mesa: PecaPosta): PecaPosta {
  const a = (mesa.giro * Math.PI) / 180
  const { v } = naMesa(p, mesa)
  return { ...p, x: p.x + 2 * v * Math.sin(a), y: p.y - 2 * v * Math.cos(a), giro: (p.giro + 180) % 360 }
}

/** A mesa encostada sai da parede até este tanto, de quarto em quarto de casa: uma cadeira cabe atrás dela. */
const SAI_DA_PAREDE_ATE = 1.5
const PASSO_DA_MESA = 0.25

/**
 * Os jeitos de a mesa ficar com gente em volta, e não com as cadeiras em fila de um lado só, do melhor para o pior
 * (24/12/2026): a mesa encostada sai da parede com o que é dela, para as cadeiras irem aos dois lados; onde ela não sai,
 * as que sobram vão para as cabeceiras; e, sem nada disso, as que cabem do outro lado.
 */
export function* jeitosDasCadeiras(pecas: readonly PecaPosta[], onde: OndeFicamAsCamas): Generator<PecaPosta[]> {
  const lados = dosDoisLados(pecas, onde)
  const atuais = lados ?? pecas
  const mesa = atuais.find((p) => ehDeComer(p) && emFila(p, atuais, onde.lado))
  if (mesa !== undefined) {
    for (let anda = PASSO_DA_MESA; anda <= SAI_DA_PAREDE_ATE; anda += PASSO_DA_MESA) {
      const fora = foraDaParede(mesa, atuais, anda * onde.lado, onde)
      const feita = fora === null ? null : dosDoisLados(fora.pecas, onde)
      if (fora !== null && feita !== null && !emFila(fora.mesa, feita, onde.lado)) yield feita
    }
    const comCabeceiras = nasCabeceiras(mesa, atuais, onde)
    if (comCabeceiras !== null) yield comCabeceiras
  }
  if (lados !== null) yield lados
}

/** A mesa, as cadeiras dela, o que está em cima e o tapete embaixo, `anda` mais longe da parede; `null` = não cabem ali. */
function foraDaParede(mesa: PecaPosta, pecas: readonly PecaPosta[], anda: number, { contexto, lado, naoBarra }: OndeFicamAsCamas): { readonly mesa: PecaPosta; readonly pecas: PecaPosta[] } | null {
  if (contexto === null) return null
  const a = (mesa.giro * Math.PI) / 180
  const para = ladoDaMesa(ladosDa(mesa, pecas, lado).cheio[0], mesa) * anda
  const andou = (p: PecaPosta): PecaPosta => ({ ...p, x: p.x - para * Math.sin(a), y: p.y + para * Math.cos(a) })
  const junto = (p: PecaPosta): boolean => {
    const { u, v } = naMesa(p, mesa)
    return naoBarra(p) && Math.abs(u) <= mesa.largura / 2 && Math.abs(v) <= mesa.altura / 2
  }
  const daMesa = new Set([mesa, ...lugaresDe(mesa, pecas, lado).assentos, ...pecas.filter(junto)])
  const outras = [...contexto.outras, ...pecas.filter((p) => !daMesa.has(p) && !naoBarra(p))]
  // O tapete passa por baixo dos móveis, e não da parede.
  const cabe = (p: PecaPosta): boolean => p.emCima === true || posicaoValida(p, { ...contexto, outras: naoBarra(p) ? [] : outras }).ok
  if ([...daMesa].some((p) => !cabe(andou(p)))) return null
  const nova = andou(mesa)
  return { mesa: nova, pecas: pecas.map((p) => (p === mesa ? nova : daMesa.has(p) ? andou(p) : p)) }
}

/** As cadeiras que sobram na fila passam para as cabeceiras; `null` = nenhuma coube. */
function nasCabeceiras(mesa: PecaPosta, pecas: readonly PecaPosta[], { contexto, lado, naoBarra }: OndeFicamAsCamas): PecaPosta[] | null {
  if (contexto === null) return null
  let atuais = [...pecas]
  const fundo = ladosDa(mesa, pecas, lado).cheio[0].altura
  for (const ponta of voltaDaMesa(mesa, fundo, lado).filter((v) => naCabeceira(v, mesa))) {
    if (!emFila(mesa, atuais, lado)) break
    // Vai a cadeira mais perto da ponta: as do meio ficam onde estão.
    const [sai] = [...ladosDa(mesa, atuais, lado).cheio].sort((p, q) => Math.hypot(p.x - ponta.x, p.y - ponta.y) - Math.hypot(q.x - ponta.x, q.y - ponta.y))
    const nova = { ...sai, x: ponta.x, y: ponta.y, giro: ponta.giro }
    const cabe = posicaoValida(nova, { ...contexto, outras: [...contexto.outras, ...atuais.filter((o) => o !== sai && !naoBarra(o))] }).ok
    if (cabe) atuais = atuais.map((p) => (p === sai ? nova : p))
  }
  return atuais.some((p, k) => p !== pecas[k]) ? atuais : null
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
function semOsQueSobram(pecas: readonly PecaPosta[], { mesa, assentos, lugares }: MesaPosta, pede: number): PecaPosta[] {
  const ficam = [...assentos].sort((a, b) => sentam(b) - sentam(a))
  let tem = lugares
  while (tem > pede && ficam.length > 0) {
    const doLado = (p: PecaPosta): number => (ladoDaMesa(p, mesa) === 0 ? 0 : ficam.filter((q) => ladoDaMesa(q, mesa) === ladoDaMesa(p, mesa)).length)
    // Sem nenhum que caiba na sobra, sai o menor, e as cadeiras completam depois. Entre iguais, sai do lado mais cheio.
    const cabem = ficam.filter((p) => sentam(p) <= tem - pede).sort((a, b) => sentam(b) - sentam(a) || doLado(b) - doLado(a))
    const [saiu] = ficam.splice(cabem.length === 0 ? ficam.length - 1 : ficam.indexOf(cabem[0]), 1)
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
