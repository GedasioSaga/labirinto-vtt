import { distanciaDoTrecho, FRESTA_FECHADA_CASAS, pontasDaParede, type ParedeDaFresta } from '../regras/fresta'
import type { RegionPoint } from '../types/map'

/**
 * ENCOSTAR A PAREDE (27/12/2026): a parede desenhada à mão para a poucos px da outra, e o vão que sobra não deixa a ficha
 * passar (`regras/fresta.ts`). A ferramenta Parede fecha esse vão ao desenhar, no mesmo limite da regra, medido em casas:
 * em px de tela, como no ímã de ponta (`VERTEX_MAGNET_SCREEN_PX`), a fresta sobrava com o zoom perto.
 *
 * As paredes CRESCEM RETO até se encontrar, em vez de a nova entortar até a ponta da outra: a sala fica do tamanho
 * desenhado. O que o mestre separou de propósito fica: a paralela ao lado, a parede curtinha e o traço com Ctrl (que nem
 * chega aqui).
 *
 * Puro: sem store, sem DOM, sem Pixi. Quem chama: `pixi/canvas/ponteiro/rascunhoComGuia.ts` (`tracoDaParede`).
 */

/** A parede não cresce mais que isto do próprio comprimento: o pilar de 12 px continua um pilar. */
const CRESCE_NO_MAXIMO = 1 / 4
/** Até isto, em px, as paredes já se tocam. */
const JA_ENCOSTA_PX = 0.01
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

type ParedeComId = ParedeDaFresta & { readonly id: string }

/** A ponta `q` da parede `w`; `longe` é a outra ponta dela. */
interface PontaDeParede<W> {
  readonly w: W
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
function limiteDe(comprimento: number, casa: number): number {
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

/**
 * O traço `inicio`-`fim` encostado nas `paredes` do piso, e as pontas delas que crescem até ele. `mexe` diz que parede já
 * desenhada pode crescer (a de Sala, a de desenho, a com porta e a travada, não: a nova é que vai até elas).
 */
export function encostarParede<W extends ParedeComId>(
  inicio: RegionPoint,
  fim: RegionPoint,
  paredes: readonly W[],
  casa: number,
  mexe: (parede: W) => boolean,
): ParedeEncostada {
  const comprimento = distancia(inicio, fim)
  if (comprimento === 0) return { inicio, fim, vizinhas: [] }
  const limite = limiteDe(comprimento, casa)
  const inteiras = paredes.filter((w) => comprimentoDa(w) > 0)
  /** A ponta `q` de `w` pode crescer: a parede se mexe, e nenhuma terceira está emendada ali. */
  const solta = (w: W, q: RegionPoint): boolean => mexe(w) && !inteiras.some((o) => o !== w && distanciaDoTrecho(q, ...pontasDaParede(o)) <= JA_ENCOSTA_PX)

  /** Até onde a ponta solta de outra parede cresce, reto, para encostar no trecho `a`-`b`; `null` = não chega. */
  const cresceAte = ({ w, q, longe }: PontaDeParede<W>, a: RegionPoint, b: RegionPoint): RegionPoint | null => {
    const daParede = limiteDe(comprimentoDa(w), casa)
    const falta = distanciaDoTrecho(q, a, b)
    if (falta <= JA_ENCOSTA_PX || falta > daParede || !solta(w, q)) return null
    const d = rumo(longe, q)
    const k = cruzamento(q, d, a, b)
    return k !== null && k.s > 0 && k.s <= daParede && k.u >= -BEIRA && k.u <= 1 + BEIRA ? adiante(q, d, k.s) : null
  }

  const encostoDa = (p: RegionPoint, oposta: RegionPoint): Encosto<W> => {
    const d = rumo(oposta, p)
    const perto = inteiras.filter((w) => distanciaDoTrecho(p, ...pontasDaParede(w)) <= limite)
    for (const w of perto) {
      if (distanciaDoTrecho(p, ...pontasDaParede(w)) <= JA_ENCOSTA_PX) return { tipo: 'presa' }
      const k = cruzamento(p, d, ...pontasDaParede(w))
      if (k !== null && k.s <= 0 && k.s >= -comprimento && k.u >= 0 && k.u <= 1) return { tipo: 'presa' }
    }
    // Seguindo reto, bate no corpo de outra parede.
    const noCorpo = criarMelhor()
    for (const w of perto) {
      const k = cruzamento(p, d, ...pontasDaParede(w))
      if (k !== null && k.s > 0 && k.s <= limite && k.u >= 0 && k.u <= 1) noCorpo.oferecer(adiante(p, d, k.s), k.s)
    }
    const corpo = noCorpo.escolhido()
    if (corpo !== null) return { tipo: 'vai', ate: corpo }
    // Canto: as duas crescem até onde as retas se encontram. A da outra parede cresce no fim, como toda ponta solta.
    const noCanto = criarMelhor()
    for (const w of inteiras) {
      const [a, b] = pontasDaParede(w)
      for (const [q, longe] of [[a, b], [b, a]] as const) {
        if (distancia(p, q) > limite * Math.SQRT2 || !solta(w, q)) continue
        const k = cruzamento(p, d, a, b)
        if (k === null || k.s < 0 || k.s > limite) continue
        const canto = adiante(p, d, k.s)
        const daOutra = rumo(longe, q)
        const cresce = (canto.x - q.x) * daOutra.x + (canto.y - q.y) * daOutra.y
        if (cresce >= 0 && cresce <= limiteDe(comprimentoDa(w), casa)) noCanto.oferecer(canto, k.s)
      }
    }
    const canto = noCanto.escolhido()
    if (canto !== null) return { tipo: 'vai', ate: canto }
    // A ponta da outra. A paralela ao lado (parede dupla) não puxa: só a que vem na frente. Nem a que chega sozinha ao
    // traço, crescendo reto (a mão passou um pouco do canto): ir até ela entortaria a parede nova.
    const naPonta = criarMelhor()
    const chegam: PontaDeParede<W>[] = []
    for (const w of perto) {
      const daOutra = rumo(...pontasDaParede(w))
      const aoLado = Math.abs(d.x * daOutra.y - d.y * daOutra.x) < SENO_DE_LADO_A_LADO
      const [a, b] = pontasDaParede(w)
      for (const [q, longe] of [[a, b], [b, a]] as const) {
        if (distancia(p, q) > limite) continue
        if (cresceAte({ w, q, longe }, oposta, p) !== null) {
          chegam.push({ w, q, longe })
          continue
        }
        const naFrente = (q.x - p.x) * d.x + (q.y - p.y) * d.y
        const paraOLado = Math.abs((q.x - p.x) * d.y - (q.y - p.y) * d.x)
        if (aoLado && !(naFrente > 0 && paraOLado <= naFrente)) continue
        naPonta.oferecer(q, distancia(p, q))
      }
    }
    const ponta = naPonta.escolhido()
    return ponta === null ? { tipo: 'solta', chegam } : { tipo: 'vai', ate: ponta }
  }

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
    return dela.chegam.every((ponta) => cresceAte(ponta, daOposta.ate, andou) !== null) ? andou : p
  }
  const novoInicio = assentar(inicio, doInicio, fim, doFim)
  const novoFim = assentar(fim, doFim, inicio, doInicio)

  // A ponta solta de outra parede que para perto DESTA cresce reto até ela: fecha o canto de cima e o T.
  const vizinhas: PontaQueCresce[] = []
  for (const w of inteiras) {
    const [a, b] = pontasDaParede(w)
    for (const [ponta, q, longe] of [[0, a, b], [1, b, a]] as const) {
      const ate = cresceAte({ w, q, longe }, novoInicio, novoFim)
      if (ate !== null) vizinhas.push({ id: w.id, ponta, de: q, ate })
    }
  }
  return { inicio: novoInicio, fim: novoFim, vizinhas }
}
