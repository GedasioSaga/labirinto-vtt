import type { Region, RegionPoint, Wall } from '../../../types/map'
import { noPoligono, type MapaDaGrade } from '../gradeDaSala'
import { ateAParedeDeFora, cruzaEm, ladosDoContorno, PAREDE_DO_CONTORNO, PASSOU_DA_PAREDE, type Reta } from './encontroDasParedes'
import { assinaturaDaParede } from './paredes'
import { ehParedeDaPlanta } from './portasDeFora'
import { caiNaPorta } from './vaoDaPorta'
import { meiaDoCorpo } from '../../posicaoValida'

/*
 * "FECHAR AS PAREDES" (24/12/2026): o conserto da casa que foi dividida antes de as paredes nascerem fechadas, ou que
 * mudou de tamanho depois de dividida. Só anda a PONTA da parede que sobrou solta, na reta dela, até a parede de fora; a
 * que passou da casa encolhida volta até ela, e só pela ponta que está na rua. Nada mais muda: nem a planta, nem os
 * móveis, nem a parede que o mestre mexeu e já encosta noutra. Quem chama é o botão da ficha e o fim do gesto que muda o
 * tamanho da casa (`aoMudarOTamanho.ts`); ao abrir o mapa, nunca.
 *
 * O que fica como está, e o aviso conta (`naRua`): a parede inteira na rua, a de que sobraria um toco, a porta e a parede
 * travada ou invisível que passam da casa. Encurtar qualquer uma delas sumiria com o que o mestre pôs.
 *
 * Ponta solta é a que não encosta em NENHUMA outra parede. A boca do corredor (a passagem sem parede) não é ponta solta:
 * ali sempre chega a parede do lado. E a porta nunca é esticada: a ponta solta dela é um pedaço de parede que o mestre
 * apagou para abrir o cômodo. A travada e a invisível também não: são escolha dele.
 */

/** A ponta encosta noutra parede até esta distância, em casas. */
const ENCOSTA = 0.01
/** Menos que isto, em casas, é sempre a sobra da casa quebrada; daí em diante, só a casa que aumentou de tamanho. */
const UMA_CASA = 0.999
/** Com menos que isto dentro da casa, em casas, a parede é da rua: encurtada, sobraria um toco. */
const TOCO = 0.05

type Ponta = 'a' | 'b'
type Acerto = Partial<Record<Ponta, RegionPoint>>

const pisoDe = (coisa: { readonly piso?: number }): number => coisa.piso ?? 0
const pontaDe = (w: Reta, qual: Ponta): RegionPoint => (qual === 'a' ? { x: w.x1, y: w.y1 } : { x: w.x2, y: w.y2 })

function distancia(p: RegionPoint, r: Reta): number {
  const dx = r.x2 - r.x1
  const dy = r.y2 - r.y1
  const c2 = dx * dx + dy * dy
  const t = c2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - r.x1) * dx + (p.y - r.y1) * dy) / c2))
  return Math.hypot(p.x - (r.x1 + t * dx), p.y - (r.y1 + t * dy))
}

interface PontaSolta {
  readonly parede: Wall
  readonly qual: Ponta
  readonly ponto: RegionPoint
  readonly rumo: RegionPoint
  /** Quanto falta até a parede de fora, em px (negativo = passou da casa). */
  readonly falta: number
}

const andar = (p: PontaSolta): RegionPoint => ({ x: p.ponto.x + p.rumo.x * p.falta, y: p.ponto.y + p.rumo.y * p.falta })

/** O lado do contorno em que o ponto está. */
function ladoDe(p: RegionPoint, contorno: readonly Reta[]): number {
  let melhor = 0
  for (let i = 1; i < contorno.length; i += 1) if (distancia(p, contorno[i]) < distancia(p, contorno[melhor])) melhor = i
  return melhor
}

/** As paredes da planta fora do lugar, por casa. */
export interface EstadoDasParedes {
  /** Param antes da parede de fora: o botão as estica. */
  readonly curtas: number
  /** Passam da parede de fora: o botão as encurta. */
  readonly compridas: number
  /** Estão na rua e o botão não mexe nelas. */
  readonly naRua: number
  /** Terminam no vão de uma porta de fora: a porta anda com a parede quando a casa muda de tamanho. O botão não mexe. */
  readonly naPorta: number
}

interface ParedesDaCasa extends EstadoDasParedes {
  /** Onde cada ponta vai parar, por id da parede. Vazio = nada a fechar. */
  readonly acertos: ReadonlyMap<string, Acerto>
}

/** A parede `id`, na ponta `qual`, encostava na parede de fora antes de a casa mudar de tamanho. */
export type EncostavaAntes = (id: string, qual: Ponta) => boolean

/** As pontas das paredes da planta que encostam na parede de fora, para fechar as mesmas depois de a casa mudar de tamanho. */
export function pontasNaParedeDeFora(map: MapaDaGrade, salaId: string): EncostavaAntes {
  const sala = map.regions.find((r) => r.id === salaId)
  const pontas = new Set<string>()
  if (sala === undefined) return () => false
  const contorno = ladosDoContorno(sala.points)
  const deFora = map.walls.filter((w) => pisoDe(w) === pisoDe(sala) && !ehParedeDaPlanta(w, salaId) && contorno.some((l) => distancia({ x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }, l) <= PAREDE_DO_CONTORNO * map.grid))
  for (const w of map.walls) {
    if (!ehParedeDaPlanta(w, salaId)) continue
    for (const qual of ['a', 'b'] as const) {
      const p = pontaDe(w, qual)
      if ([...contorno, ...deFora].some((r) => distancia(p, r) <= ENCOSTA * map.grid)) pontas.add(`${w.id}:${qual}`)
    }
  }
  return (id, qual) => pontas.has(`${id}:${qual}`)
}

function paredesDaCasa(map: MapaDaGrade, salaId: string, encostava?: EncostavaAntes): ParedesDaCasa {
  const acertos = new Map<string, Acerto>()
  const conta = { curtas: 0, compridas: 0, naRua: 0, naPorta: 0 }
  const sala: Region | undefined = map.regions.find((r) => r.id === salaId)
  if (sala === undefined || !map.walls.some((w) => ehParedeDaPlanta(w, salaId))) return { ...conta, acertos }
  const casa = map.grid
  const doPiso = map.walls.filter((w) => pisoDe(w) === pisoDe(sala))
  const daPlanta = doPiso.filter((w) => ehParedeDaPlanta(w, salaId))
  const deFora = doPiso.filter((w) => !ehParedeDaPlanta(w, salaId))
  const portasDeFora = deFora.filter((w) => w.door !== null).map((w) => ({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, meia: meiaDoCorpo(w, casa), porta: true }))
  const contorno = ladosDoContorno(sala.points)
  const soltas: PontaSolta[] = []
  /** Os lados da casa em que alguma parede da planta já encosta: ali a casa não aumentou. */
  const ladosTocados = new Set<number>()

  /** Quanto a ponta `p` passou da parede de fora, em px, voltando por `volta`; 0 = está dentro, ou em cima dela. */
  const passouDaCasa = (p: RegionPoint, volta: RegionPoint): number => {
    if (noPoligono(p, sala.points, 0) || deFora.some((o) => distancia(p, o) <= ENCOSTA * casa)) return 0
    const passou = ateAParedeDeFora(p, volta, contorno, deFora, casa, -PAREDE_DO_CONTORNO)
    // A reta que não corta a casa corre do lado de fora dela.
    if (passou === null) return Number.POSITIVE_INFINITY
    return passou > ENCOSTA * casa ? passou : 0
  }

  for (const w of daPlanta) {
    const presa = w.locked === true || w.hidden === true
    const tamanho = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if (tamanho === 0) continue
    const sentido = { x: (w.x2 - w.x1) / tamanho, y: (w.y2 - w.y1) / tamanho }
    const passou: Record<Ponta, number> = { a: passouDaCasa(pontaDe(w, 'a'), sentido), b: passouDaCasa(pontaDe(w, 'b'), { x: -sentido.x, y: -sentido.y }) }
    if (passou.a > 0 || passou.b > 0) {
      const sobra = tamanho - passou.a - passou.b
      if ((passou.a > 0 && passou.b > 0) || sobra <= TOCO * casa || presa || w.door !== null) {
        conta.naRua += 1
        continue
      }
      conta.compridas += 1
    }
    for (const qual of ['a', 'b'] as const) {
      const ponto = pontaDe(w, qual)
      const outra = pontaDe(w, qual === 'a' ? 'b' : 'a')
      const rumo = { x: (ponto.x - outra.x) / tamanho, y: (ponto.y - outra.y) / tamanho }
      if (passou[qual] > 0) {
        soltas.push({ parede: w, qual, ponto, rumo, falta: -passou[qual] })
        continue
      }
      const encosta = doPiso.some((o) => {
        if (o === w) return false
        if (distancia(ponto, o) <= ENCOSTA * casa) return true
        const t = cruzaEm(ponto, rumo, o)
        return t !== null && t <= 0 && t >= -PASSOU_DA_PAREDE * casa
      })
      const falta = ateAParedeDeFora(ponto, rumo, contorno, deFora, casa)
      if (falta === null) continue
      if (encosta) {
        if (Math.abs(falta) <= ENCOSTA * casa) ladosTocados.add(ladoDe(ponto, contorno))
        continue
      }
      if (w.door !== null || presa || falta <= 0) continue
      if (encostava !== undefined && !encostava(w.id, qual)) continue
      // Outra parede de dentro vem antes da de fora: este vão é do mestre, não da sobra da casa.
      if (daPlanta.some((o) => o !== w && entre(cruzaEm(ponto, rumo, o), 0, falta - PASSOU_DA_PAREDE * casa))) continue
      soltas.push({ parede: w, qual, ponto, rumo, falta })
    }
  }
  for (const w of daPlanta) if (portasDeFora.some((d) => caiNaPorta(pontaDe(w, 'a'), d, casa) || caiNaPorta(pontaDe(w, 'b'), d, casa))) conta.naPorta += 1
  for (const p of soltas) {
    const destino = andar(p)
    if (encostava === undefined && p.falta >= UMA_CASA * casa && ladosTocados.has(ladoDe(destino, contorno))) continue
    if (p.falta > 0 && acertos.get(p.parede.id) === undefined) conta.curtas += 1
    acertos.set(p.parede.id, { ...acertos.get(p.parede.id), [p.qual]: destino })
  }
  return { ...conta, acertos }
}

const entre = (t: number | null, de: number, ate: number): boolean => t !== null && t > de && t < ate

/** O que o aviso da ficha conta: quantas param antes da parede de fora, passam dela, estão na rua ou caem numa porta. */
export function estadoDasParedes(map: MapaDaGrade, salaId: string): EstadoDasParedes {
  const { curtas, compridas, naRua, naPorta } = paredesDaCasa(map, salaId)
  return { curtas, compridas, naRua, naPorta }
}

/** Há o que o "Fechar as paredes" acerte nesta casa. */
export const temFresta = (map: MapaDaGrade, salaId: string): boolean => paredesDaCasa(map, salaId).acertos.size > 0

/**
 * A casa com as paredes da planta levadas até a parede de fora. Nada a fechar = o mesmo mapa. A parede que ainda era como
 * a planta a pôs continua sendo ("Tirar a planta" a leva); a que o mestre mudou continua dele. Com `encostava`, só se
 * estica a ponta que encostava na parede de fora antes: a que o mestre encurtou de propósito fica curta.
 */
export function fecharAsParedes<M extends MapaDaGrade>(map: M, salaId: string, encostava?: EncostavaAntes): M {
  const { acertos } = paredesDaCasa(map, salaId, encostava)
  if (acertos.size === 0) return map
  const walls = map.walls.map((w) => {
    const acerto = acertos.get(w.id)
    if (acerto === undefined || w.planta === undefined) return w
    const a = acerto.a ?? pontaDe(w, 'a')
    const b = acerto.b ?? pontaDe(w, 'b')
    const nova: Wall = { ...w, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
    return assinaturaDaParede(w) === w.planta.assinatura ? { ...nova, planta: { ...w.planta, assinatura: assinaturaDaParede(nova) } } : nova
  })
  return { ...map, walls }
}
