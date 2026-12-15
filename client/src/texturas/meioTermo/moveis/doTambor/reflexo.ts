/**
 * O REFLEXO NA BORRA PARADA (14/12/2026): a poça do tambor tombado (`tamborQuimico.ts`) e a da caldeira rachada
 * (`caldeiraColossal.ts`). A borra de `doTubulao/borra.ts` tem a beira roliça e o meio liso; numa poça grande esse meio
 * vira uma mancha chapada. Aqui ele ganha a nata, em veios tortos, e um reflexo largo e fosco do céu. Nunca néon.
 */
import type { Rgb } from '../../../ruido'
import { ruido } from '../motor'
import type { PecaNaVista } from '../tubosEmDuasVistas'
import { degrau, puxar } from '../doTubulao/chapa'

const NATA: Rgb = [0x7c, 0x66, 0x86]
const FUNDO_DA_NATA: Rgb = [0x4e, 0x38, 0x60]
const CEU: Rgb = [0xa6, 0x92, 0xae]

/** A nata e o reflexo em `s`, no ponto (x, y) em px do protótipo; `dentro` = quantos px para dentro da beira. */
export function pintarNata(s: Float32Array, x: number, y: number, dentro: number): void {
  const longeDaBeira = degrau(2.5, 6.5, dentro)
  if (longeDaBeira <= 0) return
  // O ruído entorta o próprio ruído: os veios fazem voltas, e não listras.
  const tx = ruido(x * 0.06 + 3, y * 0.06) * 3
  const ty = ruido(x * 0.06, y * 0.06 + 8) * 3
  const veio = ruido(x * 0.07 + tx, y * 0.12 + ty)
  puxar(s, NATA, 0.5 * degrau(0.06, 0.34, veio) * longeDaBeira)
  puxar(s, FUNDO_DA_NATA, 0.42 * degrau(-0.08, -0.36, veio) * longeDaBeira)
  const ceu = degrau(0.2, 0.42, ruido((x * 0.61 - y * 0.79) * 0.09 + 5, (x * 0.79 + y * 0.61) * 0.028 + tx * 0.2))
  puxar(s, CEU, 0.4 * ceu * longeDaBeira)
}

/** As peças de uma poça, com a nata e o reflexo por cima do que cada uma já pinta. */
export function comReflexo(poca: readonly PecaNaVista[], k: number): PecaNaVista[] {
  return poca.map((p) => {
    const { textura } = p.o
    if (textura === undefined || textura === null) return p
    return {
      ...p,
      o: {
        ...p.o,
        textura: (u, v, X, Y, peca, s, escala) => {
          textura(u, v, X, Y, peca, s, escala)
          pintarNata(s, X / k, Y / k, -p.forma.d(X, Y) / k)
        },
      },
    }
  })
}
