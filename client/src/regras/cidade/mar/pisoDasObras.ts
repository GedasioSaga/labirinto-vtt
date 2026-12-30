/**
 * O PISO DAS OBRAS (P46): em cima de que obra da rua um ponto está. A ponte, o píer, o cais e o quebra-mar são chão por cima da
 * água; o cais e o quebra-mar são pedra até o fundo, e ali nem o bote passa. Vale para o mapa do mestre e para o recorte. Pura.
 */
import { pontosDoCorredor } from '../../../lib/floorSdf'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { FloorPiece, RegionPoint } from '../../../types/map'
import type { TipoDaObra } from '../../../types/mapa/cidadeDoMar'
import { ehChaoNaAgua, ehSeca } from './obraDaRua'

/** Lado de cada bloco do índice, em px de mundo: umas quatro casas da grade comum. */
const BLOCO = 256
const COLUNAS_NA_CHAVE = 65536

/** Um pedaço reto de obra. `abre` e `fecha`: ali o trecho começa ou acaba, reto, sem a ponta redonda da emenda. */
interface Pedaco {
  readonly tipo: TipoDaObra
  readonly a: RegionPoint
  readonly b: RegionPoint
  readonly meia: number
  readonly abre: boolean
  readonly fecha: boolean
}

export type ObraNoPonto = (p: RegionPoint) => TipoDaObra | null

const mistura = (a: RegionPoint, b: RegionPoint, t: number): RegionPoint => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

function pedacosDaPeca(peca: FloorPiece): Pedaco[] {
  const { obra, shape } = peca
  if (obra === undefined || shape.kind !== 'corridor') return []
  const linha = pontosDoCorredor(shape)
  const saida: Pedaco[] = []
  for (const [tipo, de, ate] of obra.trechos) {
    if (!ehChaoNaAgua(tipo)) continue
    let s = 0
    for (let i = 1; i < linha.length; i += 1) {
      const [a, b] = [linha[i - 1], linha[i]]
      const l = Math.hypot(b.x - a.x, b.y - a.y)
      const [s0, s1] = [Math.max(s, de), Math.min(s + l, ate)]
      if (l > 0 && s1 > s0) saida.push({ tipo, a: mistura(a, b, (s0 - s) / l), b: mistura(a, b, (s1 - s) / l), meia: shape.width / 2, abre: s0 === de || s0 === 0, fecha: s1 === ate || i === linha.length - 1 })
      s += l
    }
  }
  return saida
}

function noPedaco({ a, b, meia, abre, fecha }: Pedaco, p: RegionPoint): boolean {
  const [dx, dy] = [b.x - a.x, b.y - a.y]
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)
  if ((abre && t < 0) || (fecha && t > 1)) return false
  const k = Math.min(1, Math.max(0, t))
  return Math.hypot(p.x - (a.x + dx * k), p.y - (a.y + dy * k)) <= meia
}

function montar(floor: readonly FloorPiece[], piso: number): ObraNoPonto | null {
  const blocos = new Map<number, Pedaco[]>()
  for (const peca of floor) {
    if (peca.obra === undefined || pisoDe(peca) !== piso) continue
    for (const pedaco of pedacosDaPeca(peca)) {
      const { a, b, meia } = pedaco
      for (let i = Math.floor((Math.min(a.x, b.x) - meia) / BLOCO); i <= Math.floor((Math.max(a.x, b.x) + meia) / BLOCO); i += 1) {
        for (let j = Math.floor((Math.min(a.y, b.y) - meia) / BLOCO); j <= Math.floor((Math.max(a.y, b.y) + meia) / BLOCO); j += 1) {
          const chave = j * COLUNAS_NA_CHAVE + i
          const lista = blocos.get(chave)
          if (lista === undefined) blocos.set(chave, [pedaco])
          else lista.push(pedaco)
        }
      }
    }
  }
  if (blocos.size === 0) return null
  return (p) => {
    let achada: TipoDaObra | null = null
    for (const pedaco of blocos.get(Math.floor(p.y / BLOCO) * COLUNAS_NA_CHAVE + Math.floor(p.x / BLOCO)) ?? []) {
      if (!noPedaco(pedaco, p)) continue
      // Onde o píer encosta no cais, manda a pedra.
      if (ehSeca(pedaco.tipo)) return pedaco.tipo
      achada = pedaco.tipo
    }
    return achada
  }
}

/** Guardado pela lista de chão, que troca de objeto a cada edição. */
const guardados = new WeakMap<readonly FloorPiece[], Map<number, ObraNoPonto | null>>()

/** A obra em que cada ponto do piso está (`null` = nenhuma), ou `null` quando o piso não tem obra na água. */
export function obraNoPonto(floor: readonly FloorPiece[] | undefined, piso: number): ObraNoPonto | null {
  if (floor === undefined || floor.length === 0) return null
  let porPiso = guardados.get(floor)
  if (porPiso === undefined) {
    porPiso = new Map()
    guardados.set(floor, porPiso)
  }
  let pronta = porPiso.get(piso)
  if (pronta === undefined) {
    pronta = montar(floor, piso)
    porPiso.set(piso, pronta)
  }
  return pronta
}
