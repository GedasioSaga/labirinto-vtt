import { distanciaDoTrecho, FRESTA_FECHADA_CASAS, pontasDaParede, pontoMaisPertoNoTrecho, type ParedeDaFresta } from '../regras/fresta'
import type { RegionPoint, Wall } from '../types/map'
import type { ContextoDeCamadas } from './camadas/consulta'

/**
 * ENCOSTAR A PAREDE (27/12/2026): a parede desenhada à mão para a poucos px da outra, e o vão que sobra não deixa a ficha
 * passar (`regras/fresta.ts`). A ferramenta Parede fecha esse vão ao desenhar, no mesmo limite da regra, medido em casas:
 * em px de tela, como no ímã de ponta (`VERTEX_MAGNET_SCREEN_PX`), a fresta sobrava com o zoom perto.
 *
 * As paredes CRESCEM RETO até se encontrar, em vez de a nova entortar até a ponta da outra: a sala fica do tamanho
 * desenhado. O que o mestre separou de propósito fica: a paralela ao lado, a parede curtinha e o traço com Ctrl (que nem
 * chega aqui).
 *
 * A mesma conta serve à ponta puxada e à Sala livre (`encostarPonta`, `pontasQueChegam`) e ao botão que fecha as frestas
 * de um mapa antigo (`lib/frestasDoMapa.ts`), desde 28/12/2026.
 *
 * Puro: sem store, sem DOM, sem Pixi. Quem chama na tela: `pixi/canvas/ponteiro/rascunhoComGuia.ts`.
 */

/** A parede não cresce mais que isto do próprio comprimento: o pilar de 12 px continua um pilar. */
const CRESCE_NO_MAXIMO = 1 / 4
/** Até isto, em px, as paredes já se tocam. */
export const JA_ENCOSTA_PX = 0.01
/** Paredes a menos de 15 graus uma da outra correm lado a lado. */
const SENO_DE_LADO_A_LADO = Math.sin(Math.PI / 12)
/** Erro de conta tolerado na beira do traço. */
const BEIRA = 1e-6

/** A ponta solta de uma parede que já estava no mapa e cresce até a nova. */
export interface PontaQueCresce {
  readonly id: string
  /** Qual ponta: 0 = (x1, y1), 1 = (x2, y2). */
  readonly ponta: 0 | 1
  readonly de: RegionPoint
  readonly ate: RegionPoint
}

export interface ParedeEncostada {
  readonly inicio: RegionPoint
  readonly fim: RegionPoint
  readonly vizinhas: readonly PontaQueCresce[]
}

/**
 * D33 (29/12/2026): na Sala livre, o lado com um canto clicado com o Ctrl não puxa parede nenhuma, nem a que aponta para o
 * meio dele. O lado é o CLICADO mais perto de onde a ponta chegaria: com o Arredondar, a curva já não passa pelos cantos.
 * Entre um lado solto e um comum à mesma distância, vale o solto.
 */
export function foraDosLadosSoltos(chegam: readonly PontaQueCresce[], cliques: readonly RegionPoint[], fechado: boolean, soltos: readonly RegionPoint[]): PontaQueCresce[] {
  const solto = (p: RegionPoint): boolean => soltos.some((s) => s.x === p.x && s.y === p.y)
  const volta = fechado && cliques.length > 2 ? [...cliques, cliques[0]] : cliques
  const lados = volta.slice(1).map((ate, i) => ({ de: volta[i], ate, solto: solto(volta[i]) || solto(ate) }))
  return chegam.filter(({ ate }) => {
    const maisPerto = (dosSoltos: boolean): number => Math.min(...lados.filter((lado) => lado.solto === dosSoltos).map((lado) => distanciaDoTrecho(ate, lado.de, lado.ate)))
    return maisPerto(false) < maisPerto(true) - BEIRA
  })
}

/** Um trecho reto, de uma ponta à outra. */
export type Trecho = readonly [RegionPoint, RegionPoint]

export type ParedeComId = ParedeDaFresta & { readonly id: string }

/** Esta ponta da parede pode andar? */
export type PodeMexer<W> = (parede: W, ponta: 0 | 1) => boolean

/** A ponta que está em `de` pode ficar em `ate`? Vale para a da mão e para a das vizinhas (`lib/encostoSemSegredo.ts`). */
export type PodeIr = (de: RegionPoint, ate: RegionPoint) => boolean

/** A ponta `q` da parede `w`; `longe` é a outra ponta dela. */
interface PontaDeParede<W> {
  readonly w: W
  readonly ponta: 0 | 1
  readonly q: RegionPoint
  readonly longe: RegionPoint
}

/**
 * `presa`: a ponta já toca (ou cruza) outra parede. `solta`: nada a que ir. `chegam`: as pontas de outras paredes que param
 * perto dela e, crescendo reto, fecham sozinhas no traço.
 */
type Encosto<W> = { tipo: 'solta'; chegam: readonly PontaDeParede<W>[] } | { tipo: 'presa' } | { tipo: 'vai'; ate: RegionPoint }

function distancia(a: RegionPoint, b: RegionPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** O rumo (comprimento 1) de `de` para `ate`. */
function rumo(de: RegionPoint, ate: RegionPoint): RegionPoint {
  const comprimento = distancia(de, ate)
  return { x: (ate.x - de.x) / comprimento, y: (ate.y - de.y) / comprimento }
}

function adiante(p: RegionPoint, d: RegionPoint, px: number): RegionPoint {
  return { x: p.x + d.x * px, y: p.y + d.y * px }
}

/** De `p` no rumo `d`: a quantos px (`s`) fica a reta a-b, e onde no trecho dela (`u`, de 0 a 1) cai. `null` = paralelas. */
function cruzamento(p: RegionPoint, d: RegionPoint, a: RegionPoint, b: RegionPoint): { s: number; u: number } | null {
  const ex = b.x - a.x
  const ey = b.y - a.y
  const denominador = d.x * ey - d.y * ex
  if (Math.abs(denominador) < 1e-9 * Math.hypot(ex, ey)) return null
  return { s: ((a.x - p.x) * ey - (a.y - p.y) * ex) / denominador, u: ((a.x - p.x) * d.y - (a.y - p.y) * d.x) / denominador }
}

function comprimentoDa(w: ParedeDaFresta): number {
  return Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
}

/** Até quanto uma parede deste comprimento cresce, em px. */
export function limiteDoEncosto(comprimento: number, casa: number): number {
  return Math.min(casa * FRESTA_FECHADA_CASAS, comprimento * CRESCE_NO_MAXIMO)
}

/** O mais perto dos destinos possíveis de uma ponta. */
function criarMelhor(): { oferecer: (ate: RegionPoint, custo: number) => void; escolhido: () => RegionPoint | null } {
  let melhor: { ate: RegionPoint; custo: number } | null = null
  return {
    oferecer: (ate, custo) => {
      if (melhor === null || custo < melhor.custo) melhor = { ate, custo }
    },
    escolhido: () => melhor?.ate ?? null,
  }
}

/** As duas pontas da parede, cada uma com a oposta. */
function pontasDe<W extends ParedeDaFresta>(w: W): readonly [PontaDeParede<W>, PontaDeParede<W>] {
  const [a, b] = pontasDaParede(w)
  return [
    { w, ponta: 0, q: a, longe: b },
    { w, ponta: 1, q: b, longe: a },
  ]
}

/**
 * Até onde a ponta da parede cresce, RETO, para encostar no trecho `a`-`b`, sem perguntar se ela pode; `null` = não chega na
 * régua, ou já encosta.
 */
export function cresceReto(q: RegionPoint, longe: RegionPoint, [a, b]: Trecho, casa: number): RegionPoint | null {
  const daParede = limiteDoEncosto(distancia(longe, q), casa)
  const falta = distanciaDoTrecho(q, a, b)
  if (falta <= JA_ENCOSTA_PX || falta > daParede) return null
  const d = rumo(longe, q)
  const k = cruzamento(q, d, a, b)
  return k !== null && k.s > 0 && k.s <= daParede && k.u >= -BEIRA && k.u <= 1 + BEIRA ? adiante(q, d, k.s) : null
}

/** A outra parede corre ao lado da que chega em `p` no rumo `d` (parede dupla), e a ponta `q` dela não vem na frente. */
function correAoLado(p: RegionPoint, d: RegionPoint, w: ParedeDaFresta, q: RegionPoint): boolean {
  const daOutra = rumo(...pontasDaParede(w))
  if (Math.abs(d.x * daOutra.y - d.y * daOutra.x) >= SENO_DE_LADO_A_LADO) return false
  const naFrente = (q.x - p.x) * d.x + (q.y - p.y) * d.y
  const paraOLado = Math.abs((q.x - p.x) * d.y - (q.y - p.y) * d.x)
  return !(naFrente > 0 && paraOLado <= naFrente)
}

/** `correAoLado` para uma parede inteira, medida pelo ponto dela mais perto de `p`. */
export function paredeAoLado(p: RegionPoint, oposta: RegionPoint, outra: ParedeDaFresta): boolean {
  if (distancia(p, oposta) === 0 || comprimentoDa(outra) === 0) return false
  return correAoLado(p, rumo(oposta, p), outra, pontoMaisPertoNoTrecho(p, ...pontasDaParede(outra)))
}

/** A conta que todos dividem: para onde vai uma ponta entre as `paredes`, e quem cresce até um trecho. */
interface ContaDoEncosto<W> {
  encostoDa: (p: RegionPoint, oposta: RegionPoint) => Encosto<W>
  /** Até onde a ponta solta de outra parede cresce, reto, até o trecho; `null` = não chega ou não pode. */
  cresceAte: (ponta: PontaDeParede<W>, trecho: Trecho) => RegionPoint | null
  /** As pontas soltas que crescem reto até algum dos trechos; entre dois, o mais perto. */
  queCrescem: (trechos: readonly Trecho[]) => PontaQueCresce[]
}

function criarEncosto<W extends ParedeComId>(paredes: readonly W[], casa: number, mexe: PodeMexer<W>, podeIr: PodeIr): ContaDoEncosto<W> {
  const inteiras = paredes.filter((w) => comprimentoDa(w) > 0)
  /** A ponta pode crescer: a parede se mexe, e nenhuma terceira está emendada ali. */
  const solta = ({ w, ponta, q }: PontaDeParede<W>): boolean => mexe(w, ponta) && !inteiras.some((o) => o !== w && distanciaDoTrecho(q, ...pontasDaParede(o)) <= JA_ENCOSTA_PX)

  const cresceAte = (ponta: PontaDeParede<W>, trecho: Trecho): RegionPoint | null => {
    const ate = cresceReto(ponta.q, ponta.longe, trecho, casa)
    return ate !== null && solta(ponta) && podeIr(ponta.q, ate) ? ate : null
  }

  const encostoDa = (p: RegionPoint, oposta: RegionPoint): Encosto<W> => {
    const comprimento = distancia(oposta, p)
    if (comprimento === 0) return { tipo: 'presa' }
    const limite = limiteDoEncosto(comprimento, casa)
    const d = rumo(oposta, p)
    const perto = inteiras.filter((w) => distanciaDoTrecho(p, ...pontasDaParede(w)) <= limite)
    for (const w of perto) {
      if (distanciaDoTrecho(p, ...pontasDaParede(w)) <= JA_ENCOSTA_PX) return { tipo: 'presa' }
      const k = cruzamento(p, d, ...pontasDaParede(w))
      if (k !== null && k.s <= 0 && k.s >= -comprimento - BEIRA && k.u >= -BEIRA && k.u <= 1 + BEIRA) return { tipo: 'presa' }
    }
    // Seguindo reto, bate no corpo de outra parede.
    const noCorpo = criarMelhor()
    for (const w of perto) {
      const k = cruzamento(p, d, ...pontasDaParede(w))
      if (k === null || k.s <= 0 || k.s > limite || k.u < 0 || k.u > 1) continue
      const noMeio = adiante(p, d, k.s)
      if (podeIr(p, noMeio)) noCorpo.oferecer(noMeio, k.s)
    }
    const corpo = noCorpo.escolhido()
    if (corpo !== null) return { tipo: 'vai', ate: corpo }
    // Canto: as duas crescem até onde as retas se encontram. A da outra parede cresce no fim, como toda ponta solta.
    const noCanto = criarMelhor()
    for (const w of inteiras) {
      for (const ponta of pontasDe(w)) {
        const { q, longe } = ponta
        if (distancia(p, q) > limite * Math.SQRT2 || !solta(ponta)) continue
        const k = cruzamento(p, d, q, longe)
        if (k === null || k.s < 0 || k.s > limite) continue
        const canto = adiante(p, d, k.s)
        const daOutra = rumo(longe, q)
        const cresce = (canto.x - q.x) * daOutra.x + (canto.y - q.y) * daOutra.y
        if (cresce >= 0 && cresce <= limiteDoEncosto(comprimentoDa(w), casa) && podeIr(p, canto) && podeIr(q, canto)) noCanto.oferecer(canto, k.s)
      }
    }
    const canto = noCanto.escolhido()
    if (canto !== null) return { tipo: 'vai', ate: canto }
    // A ponta da outra. A paralela ao lado (parede dupla) não puxa: só a que vem na frente. Nem a que chega sozinha ao
    // traço, crescendo reto (a mão passou um pouco do canto): ir até ela entortaria a parede nova.
    const naPonta = criarMelhor()
    const chegam: PontaDeParede<W>[] = []
    for (const w of perto) {
      for (const outra of pontasDe(w)) {
        const { q } = outra
        if (distancia(p, q) > limite) continue
        if (cresceAte(outra, [oposta, p]) !== null) {
          chegam.push(outra)
          continue
        }
        if (!correAoLado(p, d, w, q) && podeIr(p, q)) naPonta.oferecer(q, distancia(p, q))
      }
    }
    const ponta = naPonta.escolhido()
    return ponta === null ? { tipo: 'solta', chegam } : { tipo: 'vai', ate: ponta }
  }

  const queCrescem = (trechos: readonly Trecho[]): PontaQueCresce[] =>
    inteiras.flatMap(pontasDe).flatMap((ponta) => {
      const maisPerto = criarMelhor()
      for (const trecho of trechos) {
        const ate = cresceAte(ponta, trecho)
        if (ate !== null) maisPerto.oferecer(ate, distancia(ponta.q, ate))
      }
      const ate = maisPerto.escolhido()
      return ate === null ? [] : [{ id: ponta.w.id, ponta: ponta.ponta, de: ponta.q, ate }]
    })

  return { encostoDa, cresceAte, queCrescem }
}

/**
 * A parede JÁ DESENHADA que pode crescer. A de Sala, a de desenho e a da planta da casa seguem a forma delas, e a porta tem a
 * largura que o mestre deu: a outra é que vai até lá. A travada (ela ou a camada) também fica.
 */
export function paredePodeCrescer(w: Wall, camadas: Pick<ContextoDeCamadas, 'podeMexer'>): boolean {
  return w.regionId === undefined && w.desenhoId === undefined && w.planta === undefined && w.door === null && camadas.podeMexer('parede', w)
}

/**
 * O traço `inicio`-`fim` encostado nas `paredes` do piso, e as pontas delas que crescem até ele. `mexe` diz que parede já
 * desenhada pode crescer (`paredePodeCrescer`), e `podeIr`, que ponta pode ir aonde.
 */
export function encostarParede<W extends ParedeComId>(
  inicio: RegionPoint,
  fim: RegionPoint,
  paredes: readonly W[],
  casa: number,
  mexe: PodeMexer<W>,
  podeIr: PodeIr,
): ParedeEncostada {
  if (distancia(inicio, fim) === 0) return { inicio, fim, vizinhas: [] }
  const { encostoDa, cresceAte, queCrescem } = criarEncosto(paredes, casa, mexe, podeIr)
  const doInicio = encostoDa(inicio, fim)
  const doFim = encostoDa(fim, inicio)
  const u = rumo(inicio, fim)
  /**
   * Onde fica a ponta `p`. Solta, ela acompanha a puxada da outra PARA O LADO: a parede anda inteira e continua reta. Menos
   * quando isso a tiraria do alcance de quem ia crescer até ela, e o canto ficaria aberto.
   */
  const assentar = (p: RegionPoint, dela: Encosto<W>, oposta: RegionPoint, daOposta: Encosto<W>): RegionPoint => {
    if (dela.tipo === 'vai') return dela.ate
    if (dela.tipo === 'presa' || daOposta.tipo !== 'vai') return p
    const vx = daOposta.ate.x - oposta.x
    const vy = daOposta.ate.y - oposta.y
    const aoLongo = vx * u.x + vy * u.y
    const andou = { x: p.x + vx - u.x * aoLongo, y: p.y + vy - u.y * aoLongo }
    return podeIr(p, andou) && dela.chegam.every((ponta) => cresceAte(ponta, [daOposta.ate, andou]) !== null) ? andou : p
  }
  const novoInicio = assentar(inicio, doInicio, fim, doFim)
  const novoFim = assentar(fim, doFim, inicio, doInicio)

  // A ponta solta de outra parede que para perto DESTA cresce reto até ela: fecha o canto de cima e o T.
  return { inicio: novoInicio, fim: novoFim, vizinhas: queCrescem([[novoInicio, novoFim]]) }
}

export interface PontaEncostada {
  /** Onde a ponta fica; o lugar de antes quando não há a que ir. */
  readonly ate: RegionPoint
  readonly vizinhas: readonly PontaQueCresce[]
}

/**
 * Uma ponta SÓ encostada nas `paredes` do piso (sem a dela): a `oposta` fica onde está. As vizinhas são as pontas soltas em
 * volta do encontro, e não as que param perto do meio da parede.
 */
export function encostarPonta<W extends ParedeComId>(
  p: RegionPoint,
  oposta: RegionPoint,
  paredes: readonly W[],
  casa: number,
  mexe: PodeMexer<W>,
  podeIr: PodeIr,
): PontaEncostada {
  if (distancia(p, oposta) === 0) return { ate: p, vizinhas: [] }
  const { encostoDa, queCrescem } = criarEncosto(paredes, casa, mexe, podeIr)
  const encosto = encostoDa(p, oposta)
  const ate = encosto.tipo === 'vai' ? encosto.ate : p
  return { ate, vizinhas: queCrescem([[oposta, ate]]).filter((v) => distancia(v.de, ate) <= alcanceDoCanto(casa)) }
}

/** Até onde fica do canto a ponta que vem a ele: cada uma anda até 1/3 de casa para um lado, e a diagonal é a distância maior. */
function alcanceDoCanto(casa: number): number {
  return casa * FRESTA_FECHADA_CASAS * Math.SQRT2 + BEIRA
}

/** As pontas soltas das `paredes` que crescem reto até algum dos `trechos` (o contorno da Sala livre). */
export function pontasQueChegam<W extends ParedeComId>(trechos: readonly Trecho[], paredes: readonly W[], casa: number, mexe: PodeMexer<W>, podeIr: PodeIr): PontaQueCresce[] {
  return criarEncosto(paredes, casa, mexe, podeIr).queCrescem(trechos)
}
