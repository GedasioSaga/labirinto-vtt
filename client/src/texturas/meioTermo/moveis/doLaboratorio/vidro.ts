/**
 * O VIDRO REDONDO (14/12/2026): o que a luz desenha num vidro de pé (a faixa comprida do lado dela, a beira grossa e
 * escura) e numa tampa deitada (o arco). Serve ao tanque de vidro e aos garrafões do destilador. O que se vê através dele
 * é de cada peça; aqui só entra o que está na superfície.
 */
import type { Rgb } from '../../../ruido'
import { ruido } from '../motor'
import { degrau, puxar } from '../doTubulao/chapa'
import { quina } from '../doCorpoEmPe/chapaEmPe'

/** O céu frio da sala no vidro: um lilás quase branco, nunca branco puro. */
export const CLARAO_DO_VIDRO: Rgb = [0xe2, 0xd8, 0xe4]
/** A grossura do vidro vista de lado. */
export const BEIRA_DO_VIDRO: Rgb = [0x4c, 0x41, 0x5a]

/** Onde fica a faixa larga no vidro de pé (radianos, 0 = de frente): a beira de fora é seca, a de dentro se desfaz. */
const FAIXA = { fora: -0.74, dentro: -0.36 } as const
/** Onde ela se parte: a barra da janela de onde a luz vem (fração da altura). */
const BARRA_DA_JANELA = 0.66

/** A faixa do vidro de pé no lado `ang` da volta, a `alto` (0 no pé, 1 em cima). `forca` de 0 a 1. */
export function reflexoDePe(s: Float32Array, ang: number, alto: number, forca: number): void {
  if (forca <= 0) return
  const torta = ang + Math.sin(alto * 4.2 + 0.6) * 0.022
  const pontas = degrau(0.03, 0.09, alto) * degrau(0.97, 0.9, alto)
  let quanto = 0
  if (torta > FAIXA.fora - 0.04 && torta < FAIXA.dentro) {
    const miolo = degrau(FAIXA.fora - 0.035, FAIXA.fora + 0.015, torta) * degrau(FAIXA.dentro, FAIXA.fora + 0.06, torta)
    quanto = 0.78 * miolo * (1 - 0.82 * quina(alto - BARRA_DA_JANELA - torta * 0.03, 0.022))
  } else if (torta > -0.3 && torta < -0.2) {
    quanto = 0.4 * quina(torta + 0.25, 0.04) * degrau(0.12, 0.3, alto) * degrau(0.84, 0.6, alto)
  } else if (torta > 0.5 && torta < 0.72) {
    quanto = 0.26 * degrau(0.5, 0.56, torta) * degrau(0.72, 0.64, torta) * degrau(0.2, 0.42, alto) * degrau(0.94, 0.8, alto)
  }
  if (quanto > 0) puxar(s, CLARAO_DO_VIDRO, quanto * pontas * forca * (1 + ruido(ang * 9, alto * 4) * 0.3))
}

/** A beira do vidro de pé: `lado` de -1 a 1 na largura dele. Escura na grossura, com um fio de luz por dentro. */
export function beiraDoVidro(s: Float32Array, lado: number, forca: number): void {
  const longe = Math.abs(lado)
  if (longe < 0.8) return
  puxar(s, BEIRA_DO_VIDRO, 0.8 * forca * degrau(0.82, 0.99, longe))
  puxar(s, CLARAO_DO_VIDRO, (lado < 0 ? 0.5 : 0.3) * forca * quina(longe - 0.93, 0.022))
}

/** O arco de luz numa tampa deitada: (x, y) do meio dela, em raios. Mais grosso no meio, e some nas pontas. */
export function arcoNaTampa(s: Float32Array, x: number, y: number, forca: number): void {
  const r = Math.sqrt(x * x + y * y)
  if (r < 0.5 || r > 0.95) return
  // De 0 (o meio do arco, à esquerda e um pouco acima) para os dois lados, em radianos.
  let a = Math.atan2(y, x) + 2.83
  a -= Math.round(a / (Math.PI * 2)) * Math.PI * 2
  const grosso = 0.085 * degrau(0.95, 0.2, Math.abs(a))
  const largo = grosso > 0.004 ? degrau(grosso, grosso * 0.55, Math.abs(r - 0.8 + a * 0.02)) : 0
  const fino = a > -0.35 && a < 0.5 ? quina(r - 0.655, 0.022) * degrau(0.5, 0.2, a) * degrau(-0.35, -0.15, a) * 0.5 : 0
  const quanto = Math.max(largo * 0.82 * degrau(0.95, 0.55, Math.abs(a)), fino)
  if (quanto > 0) puxar(s, CLARAO_DO_VIDRO, quanto * forca)
}
