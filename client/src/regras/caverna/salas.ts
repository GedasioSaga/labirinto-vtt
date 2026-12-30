/**
 * A SALA GANHA DA ROCHA: a célula que uma Sala toca não é rocha. A conta é na leitura e não apaga nada: movida a Sala, a
 * rocha que estava debaixo dela volta. No mapa da jogadora só estão as Salas que ela recebe. Pura.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, RegionPoint } from '../../types/map'
import { dentroDoContorno, type Ponto } from '../cidade/contas'
import { CELULAS } from './malha'

/** As células que uma Sala toca, num retângulo: `bits[(j - j0) * w + i - i0]`. */
export interface SalaEmCelulas {
  readonly i0: number
  readonly j0: number
  readonly w: number
  readonly h: number
  readonly bits: Uint8Array
  /** O contorno, em quadrados da caverna: o desenho recorta por ele. */
  readonly contorno: readonly Ponto[]
}

/** A parede encaixada na grade corre em cima da divisa das células: a conta é feita um fio para dentro da Sala. */
const FIO = 0.05
const deCadaSala = new WeakMap<readonly RegionPoint[], { readonly grade: number; readonly sala: SalaEmCelulas | null }>()

/** As células que um contorno (em px de mundo) toca, na grade da caverna. A mesma lista de pontos devolve o MESMO objeto. */
export function celulasDoContorno(pontos: readonly RegionPoint[], grade: number): SalaEmCelulas | null {
  const pronta = deCadaSala.get(pontos)
  if (pronta !== undefined && pronta.grade === grade) return pronta.sala
  const sala = contar(pontos, grade)
  deCadaSala.set(pontos, { grade, sala })
  return sala
}

function contar(pontos: readonly RegionPoint[], grade: number): SalaEmCelulas | null {
  if (pontos.length < 3) return null
  const p = pontos.map(({ x, y }): Ponto => [(x / grade) * CELULAS, (y / grade) * CELULAS])
  const xs = p.map((v) => v[0])
  const ys = p.map((v) => v[1])
  const [i0, j0] = [Math.max(0, Math.floor(Math.min(...xs) + FIO)), Math.max(0, Math.floor(Math.min(...ys) + FIO))]
  const [w, h] = [Math.ceil(Math.max(...xs) - FIO) - i0, Math.ceil(Math.max(...ys) - FIO) - j0]
  if (w <= 0 || h <= 0 || !Number.isFinite(w * h)) return null
  const bits = new Uint8Array(w * h)
  const marcar = (x: number, y: number): void => {
    const [i, j] = [Math.floor(x) - i0, Math.floor(y) - j0]
    if (i >= 0 && j >= 0 && i < w && j < h) bits[j * w + i] = 1
  }
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) if (dentroDoContorno(p, i + i0 + 0.5, j + j0 + 0.5)) bits[j * w + i] = 1
  // Pela beira: a célula em que a Sala só entra por um canto também é dela.
  let area = 0
  for (let k = 0; k < p.length; k += 1) {
    const [a, b] = [p[k], p[(k + 1) % p.length]]
    area += a[0] * b[1] - b[0] * a[1]
  }
  const lado = area > 0 ? FIO : -FIO
  for (let k = 0; k < p.length; k += 1) {
    const [a, b] = [p[k], p[(k + 1) % p.length]]
    const comprido = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (comprido < 1e-6) continue
    const [ux, uy] = [(b[0] - a[0]) / comprido, (b[1] - a[1]) / comprido]
    for (let t = FIO; t < comprido; t += 0.25) marcar(a[0] + ux * t - uy * lado, a[1] + uy * t + ux * lado)
    if (comprido > FIO * 2) marcar(b[0] - ux * FIO - uy * lado, b[1] - uy * FIO + ux * lado)
  }
  return { i0, j0, w, h, bits, contorno: p.map(([x, y]): Ponto => [x / CELULAS, y / CELULAS]) }
}

const SEM_SALA: readonly SalaEmCelulas[] = []

/** As Salas do andar em células da caverna. `piso` null = todas as da lista (o recorte de uma jogadora só tem o andar dela). */
export function salasDaCaverna(regions: MapData['regions'] | undefined, piso: number | null, grade: number): readonly SalaEmCelulas[] {
  if (regions === undefined || regions.length === 0) return SEM_SALA
  return regions.flatMap((r) => {
    if (r.room === undefined || (piso !== null && pisoDe(r) !== piso)) return []
    const sala = celulasDoContorno(r.points, grade)
    return sala === null ? [] : [sala]
  })
}

/** A célula é de alguma Sala? */
export const naSala = (salas: readonly SalaEmCelulas[], i: number, j: number): boolean => salas.some((s) => i >= s.i0 && j >= s.j0 && i < s.i0 + s.w && j < s.j0 + s.h && s.bits[(j - s.j0) * s.w + i - s.i0] === 1)
