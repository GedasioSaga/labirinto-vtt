import type { RegionPoint, Wall } from '../../../types/map'
import { BIT_DO_LADO, doQuadroAoMundo, LADOS, noPoligono, noQuadro, type GradeDaSala, type Lado, type MapaDaGrade } from '../gradeDaSala'
import { ladoDaPorta, portaPrincipal } from '../zonas'
import { PAREDE_DO_CONTORNO } from './encontroDasParedes'
import type { PlantaGerada } from './gerador'
import { assinaturaDaParede } from './paredes'

/*
 * AS PORTAS QUE A PLANTA ABRE NA PAREDE DE FORA (24/12/2026, o conselho dos cômodos): a oficina tem porta para a rua (o
 * freguês não entra pela sala) e o muro do quintal tem portão (a carroça e a lenha não passam por dentro de casa). A
 * parede de fora é do mestre: a planta a parte em até três pedaços e, ao sair, junta de novo (`semPortasDeFora`). O
 * primeiro pedaço continua sendo a parede dele, com o mesmo id; a porta e o último levam a marca `planta` com `deFora`.
 */

export interface PortaDeFora {
  readonly comodo: number
  readonly tipo: 'rua' | 'portao'
  /** As pontas do vão no mundo, na linha das casas (a parede de verdade pode estar um pouco adiante). */
  readonly a: RegionPoint
  readonly b: RegionPoint
}

/** As casas do portão, para a carroça passar; sem lugar, 1. */
const CASAS_DO_PORTAO = 2
/** A parede de cada lado da porta, em casas. */
const LONGE_DO_CANTO = 1
/** O ponto que diz o que há do outro lado da parede, em casas para fora. */
const DO_OUTRO_LADO = 0.6
/** Pedaço de parede menor que isto não nasce, em px. */
const PEDACO_MINIMO = 0.5
/** Dois pedaços emendam pela ponta até esta distância, em px. */
const EMENDA = 1
const PARALELAS = 0.02

const passo: Readonly<Record<Lado, readonly [number, number]>> = { norte: [0, -1], leste: [1, 0], sul: [0, 1], oeste: [-1, 0] }

/** As duas pontas no quadro da grade (coluna, linha) das casas `de` a `ate` do lado `lado` da fila. */
function pontas(g: GradeDaSala, lado: Lado, fila: number, de: number, ate: number): readonly [RegionPoint, RegionPoint] {
  const emPe = lado === 'leste' || lado === 'oeste'
  const linha = fila + (lado === 'leste' || lado === 'sul' ? 1 : 0)
  const ponto = (k: number): RegionPoint => doQuadroAoMundo(g.quadro, emPe ? noQuadro(g, linha, k) : noQuadro(g, k, linha))
  return [ponto(de), ponto(ate)]
}

/** O que há fora da parede, no ponto: `null` = nada, ou só a casa e as salas em que ela está. */
function quemEstaFora(mapa: Pick<MapaDaGrade, 'regions'>, g: GradeDaSala): (p: RegionPoint) => string | null {
  const casa = mapa.regions.find((r) => r.id === g.salaId)
  if (casa === undefined) return () => null
  const outras = mapa.regions.filter((r) => r.id !== casa.id && r.room !== undefined && (r.piso ?? 0) === (casa.piso ?? 0) && !casa.points.every((p) => noPoligono(p, r.points, 0)))
  return (p) => outras.find((r) => noPoligono(p, r.points, 0))?.id ?? null
}

/**
 * Onde a planta abre as portas de fora. O trecho tem parede lisa, longe do canto e da porta que já existe, e do outro
 * lado há rua: nunca a sala do vizinho, salvo a mesma para onde dá a porta da rua. A oficina prefere a frente da casa; o
 * portão, a parede mais comprida do quintal. No meio do trecho.
 */
export function portasDeFora(g: GradeDaSala, planta: PlantaGerada, mapa: Pick<MapaDaGrade, 'regions'>): PortaDeFora[] {
  const fora = quemEstaFora(mapa, g)
  const alem = (lado: Lado, a: RegionPoint, b: RegionPoint): string | null => {
    const [dx, dy] = passo[lado]
    const o = doQuadroAoMundo(g.quadro, g.quadro.origem)
    const d = doQuadroAoMundo(g.quadro, { x: g.quadro.origem.x + dx * g.lado * DO_OUTRO_LADO, y: g.quadro.origem.y + dy * g.lado * DO_OUTRO_LADO })
    return fora({ x: (a.x + b.x) / 2 + d.x - o.x, y: (a.y + b.y) / 2 + d.y - o.y })
  }
  const principal = portaPrincipal(g)
  const frente = principal === undefined ? undefined : ladoDaPorta(g, principal.ancora)
  let naRua: string | null = null
  if (principal !== undefined && frente !== undefined) {
    const [c, l] = [principal.ancora % g.colunas, Math.floor(principal.ancora / g.colunas)]
    const emPe = frente === 'leste' || frente === 'oeste'
    const [a, b] = pontas(g, frente, emPe ? c : l, emPe ? l : c, (emPe ? l : c) + 1)
    naRua = alem(frente, a, b)
  }
  return planta.comodos.flatMap(({ comodo, casas }, k): PortaDeFora[] => {
    if (comodo.uso !== 'oficina' && comodo.uso !== 'quintal') return []
    const tipo = comodo.uso === 'oficina' ? 'rua' : 'portao'
    let melhor: { readonly nota: number; readonly porta: PortaDeFora } | null = null
    for (const trecho of trechosLisos(g, casas)) {
      const largura = tipo === 'portao' && trecho.ate - trecho.de >= CASAS_DO_PORTAO + 2 * LONGE_DO_CANTO ? CASAS_DO_PORTAO : 1
      const sobra = trecho.ate - trecho.de - largura
      if (sobra < 2 * LONGE_DO_CANTO) continue
      const de = trecho.de + Math.floor(sobra / 2)
      const [a, b] = pontas(g, trecho.lado, trecho.fila, de, de + largura)
      const la = alem(trecho.lado, a, b)
      if (la !== null && la !== naRua) continue
      const nota = (tipo === 'rua' && trecho.lado === frente ? 100 : 0) + trecho.ate - trecho.de
      if (melhor === null || nota > melhor.nota) melhor = { nota, porta: { comodo: k, tipo, a, b } }
    }
    return melhor === null ? [] : [melhor.porta]
  })
}

interface TrechoLiso {
  readonly lado: Lado
  /** A linha (norte e sul) ou a coluna (leste e oeste) das casas. */
  readonly fila: number
  readonly de: number
  readonly ate: number
}

/** Os trechos da parede de fora de um cômodo, sem porta nem janela. */
function trechosLisos(g: GradeDaSala, casas: readonly number[]): TrechoLiso[] {
  const saida: TrechoLiso[] = []
  for (const lado of LADOS) {
    const [dx, dy] = passo[lado]
    const emPe = lado === 'leste' || lado === 'oeste'
    const filas = new Map<number, number[]>()
    for (const i of casas) {
      const [c, l] = [i % g.colunas, Math.floor(i / g.colunas)]
      const [vc, vl] = [c + dx, l + dy]
      if (vc >= 0 && vl >= 0 && vc < g.colunas && vl < g.linhas && g.dentro[vl * g.colunas + vc] === 1) continue
      if ((g.encosto[i] & BIT_DO_LADO[lado]) === 0) continue
      const fila = emPe ? c : l
      filas.set(fila, [...(filas.get(fila) ?? []), emPe ? l : c])
    }
    for (const [fila, ks] of filas) {
      let de: number | null = null
      const ordem = ks.sort((a, b) => a - b)
      ordem.forEach((k, n) => {
        de ??= k
        if (ordem[n + 1] === k + 1) return
        saida.push({ lado, fila, de, ate: k + 1 })
        de = null
      })
    }
  }
  return saida
}

const pisoDe = (c: { readonly piso?: number }): number => c.piso ?? 0

export interface ContornoComPortas {
  readonly walls: readonly Wall[]
  /** As portas e os pedaços que nasceram, com a marca da planta. */
  readonly postas: readonly Wall[]
}

/** As portas de fora postas: a parede do mestre partida em cada uma. A que não acha parede lisa não entra. */
export function comPortasDeFora(walls: readonly Wall[], g: GradeDaSala, portas: readonly PortaDeFora[], novoId: () => string): ContornoComPortas {
  let atuais = [...walls]
  const nasceram: string[] = []
  for (const p of portas) {
    const partida = partir(atuais, g, p, novoId)
    if (partida === null) continue
    atuais = atuais.flatMap((w) => (w.id === partida.id ? partida.pedacos : [w]))
    nasceram.push(...partida.pedacos.filter((w) => w.planta !== undefined).map((w) => w.id))
  }
  return { walls: atuais, postas: atuais.filter((w) => nasceram.includes(w.id)) }
}

function partir(walls: readonly Wall[], g: GradeDaSala, p: PortaDeFora, novoId: () => string): { readonly id: string; readonly pedacos: Wall[] } | null {
  const vao = Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y)
  const meio = { x: (p.a.x + p.b.x) / 2, y: (p.a.y + p.b.y) / 2 }
  let melhor: { readonly w: Wall; readonly de: number; readonly total: number; readonly longe: number } | null = null
  for (const w of walls) {
    if (pisoDe(w) !== g.piso || w.door !== null || w.janela === true || w.locked === true || w.hidden === true || !w.blocksMove) continue
    const total = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if (total === 0) continue
    const [ux, uy] = [(w.x2 - w.x1) / total, (w.y2 - w.y1) / total]
    if (Math.abs(ux * (p.b.y - p.a.y) - uy * (p.b.x - p.a.x)) > PARALELAS * vao) continue
    const longe = Math.abs((meio.x - w.x1) * uy - (meio.y - w.y1) * ux)
    const de = (meio.x - w.x1) * ux + (meio.y - w.y1) * uy - vao / 2
    if (longe > PAREDE_DO_CONTORNO * g.lado || de < -PEDACO_MINIMO || de + vao > total + PEDACO_MINIMO) continue
    if (melhor === null || longe < melhor.longe) melhor = { w, de: Math.max(0, de), total, longe }
  }
  if (melhor === null) return null
  const { w, de, total } = melhor
  const ate = Math.min(total, de + vao)
  const em = (d: number): RegionPoint => (d === 0 ? { x: w.x1, y: w.y1 } : d === total ? { x: w.x2, y: w.y2 } : { x: w.x1 + ((w.x2 - w.x1) * d) / total, y: w.y1 + ((w.y2 - w.y1) * d) / total })
  const pedaco = (s: number, t: number): Wall => {
    const q: Wall = { ...w, x1: em(s).x, y1: em(s).y, x2: em(t).x, y2: em(t).y }
    return q.planta === undefined ? q : { ...q, planta: { ...q.planta, assinatura: assinaturaDaParede(q) } }
  }
  const daPlanta = (q: Wall): Wall => {
    const nova = { ...q, id: novoId() }
    return { ...nova, planta: { casa: g.salaId, assinatura: assinaturaDaParede(nova), deFora: true } }
  }
  const { janelaDePerto: _daJanela, ...folha } = pedaco(de, ate)
  const porta = daPlanta({ ...folha, door: { open: false, locked: false, kind: p.tipo === 'portao' ? 'gate' : 'normal' } })
  const antes = de > PEDACO_MINIMO ? [pedaco(0, de)] : []
  const depois = total - ate > PEDACO_MINIMO ? [antes.length === 0 ? pedaco(ate, total) : daPlanta(pedaco(ate, total))] : []
  // Sem parede do mestre sobrando, não há em que juntar depois: a porta não entra.
  return antes.length + depois.length === 0 ? null : { id: w.id, pedacos: [...antes, porta, ...depois] }
}

/** Uma peça da parede de fora que a planta desta casa abriu. */
export const ehPedacoDeFora = (w: Wall, salaId: string): boolean => w.planta?.casa === salaId && w.planta.deFora === true

/** Uma parede de dentro que a planta desta casa pôs. */
export const ehParedeDaPlanta = (w: Wall, salaId: string): boolean => w.planta?.casa === salaId && w.planta.deFora !== true

const pontaPerto = (w: Wall, p: RegionPoint): 'a' | 'b' | null =>
  Math.hypot(w.x1 - p.x, w.y1 - p.y) <= EMENDA ? 'a' : Math.hypot(w.x2 - p.x, w.y2 - p.y) <= EMENDA ? 'b' : null

const naMesmaReta = (w: Wall, o: Wall): boolean => {
  const [ux, uy] = [w.x2 - w.x1, w.y2 - w.y1]
  const [vx, vy] = [o.x2 - o.x1, o.y2 - o.y1]
  return Math.abs(ux * vy - uy * vx) <= PARALELAS * Math.hypot(ux, uy) * Math.hypot(vx, vy)
}

/**
 * A parede de fora como era antes da planta: cada peça `deFora` que `sai` volta a ser a parede vizinha, esticada por cima
 * dela. A que perdeu a vizinha (o mestre a apagou ou mudou) vira parede lisa: a casa nunca fica com um buraco. Nada a
 * juntar = a mesma lista.
 */
export function semPortasDeFora(walls: readonly Wall[], salaId: string, sai: (w: Wall) => boolean = () => true): readonly Wall[] {
  let atuais: Wall[] | null = null
  for (const { id } of walls.filter((w) => ehPedacoDeFora(w, salaId) && sai(w))) {
    const lista: readonly Wall[] = atuais ?? walls
    const peca = lista.find((w) => w.id === id)
    if (peca === undefined) continue
    const [a, b]: RegionPoint[] = [{ x: peca.x1, y: peca.y1 }, { x: peca.x2, y: peca.y2 }]
    const vizinha = lista.find((w) => w.id !== id && w.door === null && w.regionId === peca.regionId && pisoDe(w) === pisoDe(peca) && naMesmaReta(w, peca) && (pontaPerto(w, a) ?? pontaPerto(w, b)) !== null)
    if (vizinha === undefined) {
      const { planta: _planta, ...lisa } = peca
      atuais = lista.map((w) => (w.id === id ? { ...lisa, door: null } : w))
      continue
    }
    const pelaA = pontaPerto(vizinha, a)
    const longe = pelaA === null ? a : b
    const qual = pelaA ?? pontaPerto(vizinha, b)
    const esticada = qual === 'a' ? { ...vizinha, x1: longe.x, y1: longe.y } : { ...vizinha, x2: longe.x, y2: longe.y }
    const nova = esticada.planta === undefined ? esticada : { ...esticada, planta: { ...esticada.planta, assinatura: assinaturaDaParede(esticada) } }
    atuais = lista.filter((w) => w.id !== id).map((w) => (w.id === vizinha.id ? nova : w))
  }
  return atuais ?? walls
}

/**
 * As peças `deFora` que saem com a planta: todas, menos a que o mestre mudou e o pedaço de parede emendado numa porta que
 * fica (sem ele sobraria um buraco ao lado dela).
 */
export function deForaQueSaem(walls: readonly Wall[], salaId: string, mudadas: ReadonlySet<string>): ReadonlySet<string> {
  const pecas = walls.filter((w) => ehPedacoDeFora(w, salaId))
  const ficam = pecas.filter((w) => mudadas.has(w.id))
  const emendada = (w: Wall): boolean => w.door === null && ficam.some((f) => f.door !== null && (pontaPerto(w, { x: f.x1, y: f.y1 }) ?? pontaPerto(w, { x: f.x2, y: f.y2 })) !== null)
  return new Set(pecas.filter((w) => !mudadas.has(w.id) && !emendada(w)).map((w) => w.id))
}

/** As peças `deFora` que ainda eram como a planta as pôs em `antes` continuam sendo, no tamanho novo da casa. */
export function comMarcasDeForaEmDia(antes: readonly Wall[], walls: readonly Wall[], salaId: string): readonly Wall[] {
  const eram = new Set(antes.filter((w) => ehPedacoDeFora(w, salaId) && assinaturaDaParede(w) === w.planta?.assinatura).map((w) => w.id))
  if (eram.size === 0) return walls
  return walls.map((w) => (w.planta !== undefined && eram.has(w.id) ? { ...w, planta: { ...w.planta, assinatura: assinaturaDaParede(w) } } : w))
}
