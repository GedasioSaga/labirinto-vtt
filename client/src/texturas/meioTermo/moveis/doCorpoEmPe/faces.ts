/**
 * FACES NO ESPAÇO (14/12/2026): uma chapa plana em qualquer inclinação, vista de cima ou na 3/4 (a porta da fornalha da
 * caldeira, a tampa encostada no tambor). A face é dita por um ponto e pelos dois lados dela; o que se desenha nela
 * (a moldura, as barras) é dito em px da própria face, e a mesma conta leva de volta do pixel para o ponto da face.
 */
import { poligono, type Forma, type Ponto } from '../formas'
import type { Olhar } from '../tubosEmDuasVistas'
import { LUZ_EM_PE, type Ponto3 } from './corpo'

export interface Face {
  /** O ponto (0, 0) da face. */
  readonly o: Ponto3
  /** Os dois lados dela (comprimento 1): `u` corre para a direita de quem a olha de frente, `v` sobe. */
  readonly u: Ponto3
  readonly v: Ponto3
}

export interface FaceNaTela {
  /** A face está virada para quem olha? */
  readonly visivel: boolean
  /** Quanto a luz bate nela de frente (a conta da luz do motor). */
  readonly direta: number
  /** Quantos px da tela vale um px da face em cada lado dela. */
  readonly porU: number
  readonly porV: number
  /** Onde aparece na tela o ponto (u, v) da face. */
  ponto(u: number, v: number): Ponto
  /** O ponto da face que aparece em (X, Y), em `NA_FACE`. */
  ler(X: number, Y: number): void
}

/** O ponto da face achado por `FaceNaTela.ler` (um só, reescrito a cada ponto). */
export const NA_FACE = { u: 0, v: 0 }

/** Menos que isto a face está de perfil: não se vê nada dela. */
const DE_PERFIL = 0.04

/** Para onde a face está virada (comprimento 1). */
export function normalDaFace({ u, v }: Face): Ponto3 {
  return [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]
}

export function faceNaTela(f: Face, olhar: Olhar): FaceNaTela {
  const n = normalDaFace(f)
  const L = LUZ_EM_PE[olhar]
  const [ox, oy] = [f.o[0], f.o[1] - olhar * f.o[2]]
  const [ux, uy] = [f.u[0], f.u[1] - olhar * f.u[2]]
  const [vx, vy] = [f.v[0], f.v[1] - olhar * f.v[2]]
  const det = ux * vy - uy * vx
  return {
    visivel: n[1] * olhar + n[2] > DE_PERFIL && Math.abs(det) > DE_PERFIL,
    direta: n[0] * L[0] + n[1] * L[1] + n[2] * L[2],
    porU: Math.hypot(ux, uy),
    porV: Math.hypot(vx, vy),
    ponto: (u, v) => [ox + u * ux + v * vx, oy + u * uy + v * vy],
    ler(X, Y) {
      const x = X - ox
      const y = Y - oy
      NA_FACE.u = (x * vy - y * vx) / det
      NA_FACE.v = (ux * y - uy * x) / det
    },
  }
}

/** Um polígono desenhado na face. */
export function naFace(f: FaceNaTela, pontos: readonly Ponto[]): Forma {
  return poligono(pontos.map(([u, v]) => f.ponto(u, v)))
}

/** O retângulo de (u0, v0) a (u1, v1) com os cantos chanfrados em `canto` px. */
export function retangulo(u0: number, v0: number, u1: number, v1: number, canto = 0): Ponto[] {
  if (canto <= 0) return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]
  return [[u0 + canto, v0], [u1 - canto, v0], [u1, v0 + canto], [u1, v1 - canto], [u1 - canto, v1], [u0 + canto, v1], [u0, v1 - canto], [u0, v0 + canto]]
}

/** O vão em arco: reto embaixo e dos lados, abatido em cima. */
export function emArco(meia: number, v0: number, v1: number, flecha: number, passos = 10): Ponto[] {
  const alto = Array.from({ length: passos + 1 }, (_, i): Ponto => {
    const t = (i / passos) * 2 - 1
    return [-meia * t, v1 - flecha * t * t]
  })
  return [[-meia, v0], [meia, v0], ...alto]
}
