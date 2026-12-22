/**
 * A TÁBUA QUE BOIA (não é carimbo): a mesma tábua de `_madeiraCaida.ts`, com uma ponta fora da água e a outra afundando.
 * Quem usa: `tabuasSoltas.ts`.
 *
 * O que está debaixo da água não tem cor de madeira: é um vulto escuro que deixa passar a cor da água e some no fundo, o
 * mesmo jeito do capim e da pedra de margem. Perto da linha da água a madeira está molhada, mais escura.
 */
import { passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Forma } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { camadasDoPedaco, formaDoMolde, moldar, naTabua, type Molde, type Pedaco, type Sorte } from './_madeiraCaida'
import type { ContextoDoCarimbo } from './pintura'

/** O vulto do que está debaixo da água, e o fio claro onde a água encosta na madeira: os mesmos do capim da margem. */
const AFUNDADO: Rgb = rgb('#1f4a56')
const FIO_DA_AGUA: Rgb = rgb('#d3e2de')
export const CORES_DA_AGUA: readonly Rgb[] = [AFUNDADO, FIO_DA_AGUA]

export interface Mergulho {
  /** Que ponta afunda: a segunda (1), a primeira (-1), ou a tábua inteira está debaixo da água (0). */
  readonly lado: 1 | -1 | 0
  /** Onde a água a cobre, da primeira ponta (-1) à segunda (1). */
  readonly linha: number
}

/** Px para dentro da água a partir da linha dela; a linha anda em onda. */
function fundura(m: Molde, g: Mergulho, a: number, b: number): number {
  if (g.lado === 0) return 40
  return (a - g.linha * m.meio) * g.lado + ruido(b * 0.13 + m.beira, a * 0.05) * 9
}

/** O vulto: perto da linha ainda se vê a madeira pela água; dali para o fundo ela vira a cor da água e some. */
function texturaDoVulto(m: Molde, g: Mergulho, madeira: Rgb): Textura {
  const lugar = new Float64Array(2)
  return (_u, _v, x, y, p, s) => {
    naTabua(m, x, y, lugar)
    const f = fundura(m, g, lugar[0], lugar[1])
    const longe = passoSuave(0, m.meio * 0.9, f)
    const clara = 0.42 * (1 - longe)
    for (let q = 0; q < 3; q += 1) s[q] += (madeira[q] - s[q]) * clara
    s[3] += ruido(lugar[0] * 0.04 + p.su, lugar[1] * 0.5 + p.sv) * 0.3
    s[5] = passoSuave(-5, 1, f) * (g.lado === 0 ? 0.36 : 0.62 - 0.5 * longe)
  }
}

/** A água por cima de uma camada da tábua: molhada perto da linha, coberta depois dela. */
function coberta(m: Molde, g: Mergulho): (textura: Textura | null) => Textura {
  const lugar = new Float64Array(2)
  return (textura) => (u, v, x, y, p, s, escala) => {
    textura?.(u, v, x, y, p, s, escala)
    naTabua(m, x, y, lugar)
    const f = fundura(m, g, lugar[0], lugar[1])
    s[3] -= 0.2 * passoSuave(-13, -1, f)
    s[5] = 1 - passoSuave(-2.4, 2, f)
  }
}

/** A linha a `longe` px da beira da forma. */
function emVolta(forma: Forma, longe: number, meia: number): Forma {
  const folga = longe + meia + 1
  const [x0, y0, x1, y1] = forma.b
  return { b: [x0 - folga, y0 - folga, x1 + folga, y1 + folga], d: (x, y) => Math.abs(forma.d(x, y) - longe) - meia }
}

/** A água encostada na madeira: um fio claro aos pedaços, em volta do que está fora dela. */
function texturaDoFio(m: Molde, g: Mergulho, cheia: number): Textura {
  const lugar = new Float64Array(2)
  return (_u, _v, x, y, p, s) => {
    naTabua(m, x, y, lugar)
    const f = fundura(m, g, lugar[0], lugar[1])
    s[5] = cheia * (1 - passoSuave(-3, 5, f)) * passoSuave(-0.05, 0.28, ruido(x * 0.07 + p.su, y * 0.07 + p.sv))
  }
}

/** O fio que atravessa a tábua onde ela entra na água. */
function texturaDaLinha(m: Molde, g: Mergulho): Textura {
  const lugar = new Float64Array(2)
  return (_u, _v, x, y, p, s) => {
    naTabua(m, x, y, lugar)
    const longe = (fundura(m, g, lugar[0], lugar[1]) - 1.2) / 0.85
    s[5] = 0.6 * Math.exp(-longe * longe) * (0.7 + ruido(x * 0.3 + p.su, y * 0.3 + p.sv))
  }
}

/** Põe na cena a tábua que boia: o vulto por baixo, a parte de fora, e o fio de água em volta dela. */
export function porBoiando(c: ContextoDoCarimbo, cena: Cena, t: Pedaco, g: Mergulho, sorte: Sorte, tom = 1): void {
  const m = moldar(t, sorte)
  const forma = formaDoMolde(m, m.fibras)
  const semente = 300 + t.numero * 8
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: AFUNDADO }, { bisel: 0, contorno: 0, suave: 2.6, semente, textura: texturaDoVulto(m, g, t.cor) }))
  if (g.lado === 0) return
  // A sombra dentro da água: só do que está fora, curta e da cor do vulto.
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: AFUNDADO }, { bisel: 0, contorno: 0, suave: 2.4, alfa: 0.5, dx: 1.9, dy: 2, semente: semente + 1, textura: coberta(m, g)(null) }))
  const fio = { classe: 'liso', rgb: FIO_DA_AGUA } as const
  cena.partes.push(c.peca(emVolta(forma, 3.6, 0.4), fio, { bisel: 0, contorno: 0, suave: 0.8, semente: semente + 2, textura: texturaDoFio(m, g, 0.26) }))
  cena.partes.push(c.peca(emVolta(forma, 0.9, 0.45), fio, { bisel: 0, contorno: 0, suave: 0.6, semente: semente + 3, textura: texturaDoFio(m, g, 0.55) }))
  cena.partes.push(...camadasDoPedaco(c, t, m, sorte, { z: 1.4, grossura: 0.5, tom, cobrir: coberta(m, g) }))
  cena.partes.push(c.peca(forma, fio, { bisel: 0, contorno: 0, semente: semente + 4, textura: texturaDaLinha(m, g) }))
}
