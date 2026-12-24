import type { Region, RegionPoint, Wall } from '../../../types/map'
import type { MapaDaGrade } from '../gradeDaSala'
import { ateAParedeDeFora, cruzaEm, ladosDoContorno, PASSOU_DA_PAREDE, type Reta } from './encontroDasParedes'
import { assinaturaDaParede } from './paredes'

/*
 * "FECHAR AS PAREDES" (24/12/2026): o conserto da casa que foi dividida antes de as paredes nascerem fechadas, ou que
 * mudou de tamanho depois de dividida. Só anda a PONTA da parede que sobrou solta, na reta dela, até a parede de fora; a
 * que passou da casa encolhida volta até ela. Nada mais muda: nem a planta, nem os móveis, nem a parede que o mestre
 * mexeu e já encosta noutra. Nunca roda sozinho: quem chama é o botão da ficha, que só aparece quando há o que fechar.
 *
 * Ponta solta é a que não encosta em NENHUMA outra parede. A boca do corredor (a passagem sem parede) não é ponta solta:
 * ali sempre chega a parede do lado. E a porta nunca é esticada: a ponta solta dela é um pedaço de parede que o mestre
 * apagou para abrir o cômodo.
 */

/** A ponta encosta noutra parede até esta distância, em casas. */
const ENCOSTA = 0.01
/** Menos que isto, em casas, é sempre a sobra da casa quebrada; daí em diante, só a casa que aumentou de tamanho. */
const UMA_CASA = 0.999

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

/** O que falta acertar em cada parede da planta desta casa, por id. Vazio = a casa está fechada. */
function acertosDaCasa(map: MapaDaGrade, salaId: string): Map<string, Acerto> {
  const acertos = new Map<string, Acerto>()
  const sala: Region | undefined = map.regions.find((r) => r.id === salaId)
  if (sala === undefined || !map.walls.some((w) => w.planta?.casa === salaId)) return acertos
  const casa = map.grid
  const doPiso = map.walls.filter((w) => pisoDe(w) === pisoDe(sala))
  const daPlanta = doPiso.filter((w) => w.planta?.casa === salaId)
  const deFora = doPiso.filter((w) => w.planta?.casa !== salaId)
  const contorno = ladosDoContorno(sala.points)
  const soltas: PontaSolta[] = []
  /** Os lados da casa em que alguma parede da planta já encosta: ali a casa não aumentou. */
  const ladosTocados = new Set<number>()

  for (const w of daPlanta) {
    for (const qual of ['a', 'b'] as const) {
      const ponto = pontaDe(w, qual)
      const outra = pontaDe(w, qual === 'a' ? 'b' : 'a')
      const comprimento = Math.hypot(ponto.x - outra.x, ponto.y - outra.y)
      if (comprimento === 0) continue
      const rumo = { x: (ponto.x - outra.x) / comprimento, y: (ponto.y - outra.y) / comprimento }
      const saida = ateAParedeDeFora(outra, rumo, contorno, deFora, casa, PASSOU_DA_PAREDE)
      if (saida !== null && comprimento - saida > PASSOU_DA_PAREDE * casa) {
        soltas.push({ parede: w, qual, ponto, rumo, falta: saida - comprimento })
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
      if (w.door !== null || falta <= 0) continue
      // Outra parede de dentro vem antes da de fora: este vão é do mestre, não da sobra da casa.
      if (daPlanta.some((o) => o !== w && entre(cruzaEm(ponto, rumo, o), 0, falta - PASSOU_DA_PAREDE * casa))) continue
      soltas.push({ parede: w, qual, ponto, rumo, falta })
    }
  }
  for (const p of soltas) {
    const destino = andar(p)
    if (p.falta >= UMA_CASA * casa && ladosTocados.has(ladoDe(destino, contorno))) continue
    acertos.set(p.parede.id, { ...acertos.get(p.parede.id), [p.qual]: destino })
  }
  return acertos
}

const entre = (t: number | null, de: number, ate: number): boolean => t !== null && t > de && t < ate

/** Alguma parede da planta desta casa para antes da parede de fora (ou passa dela). */
export const temFresta = (map: MapaDaGrade, salaId: string): boolean => acertosDaCasa(map, salaId).size > 0

/**
 * A casa com as paredes da planta levadas até a parede de fora. Nada a fechar = o mesmo mapa. A parede que ainda era como
 * a planta a pôs continua sendo ("Tirar a planta" a leva); a que o mestre mudou continua dele.
 */
export function fecharAsParedes<M extends MapaDaGrade>(map: M, salaId: string): M {
  const acertos = acertosDaCasa(map, salaId)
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
