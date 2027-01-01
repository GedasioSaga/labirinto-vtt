/** ANDAR PELA MARGEM (P46): o ponto no nível, o caminho pela beira, e onde uma linha passa por cima da água. Pura. */
import { comprimento, medirLinha, pontoMaisPerto, type Ponto } from '../contas'
import { aguaEm, rumoDoMar, type CampoDoMar } from './campo'
import { amostrar } from './curvas'

/** O ponto mais perto em que a margem está a `nivel` casas. */
export function noNivel(campo: CampoDoMar, x: number, y: number, nivel: number, voltas = 24): Ponto | null {
  let [px, py] = [x, y]
  for (let k = 0; k < voltas; k += 1) {
    const falta = nivel - aguaEm(campo, px, py)
    if (Math.abs(falta) < 0.03) break
    const g = rumoDoMar(campo, px, py)
    if (g === null) return null
    px += g[0] * falta * 0.9
    py += g[1] * falta * 0.9
  }
  return [px, py]
}

const PASSOS_PELA_MARGEM = 900

/** Anda pela margem, a `nivel` casas dela, de A até B. Dos dois lados possíveis, o que acompanha a `guia` (ou o mais curto). */
export function pelaMargem(campo: CampoDoMar, A: Ponto, B: Ponto, nivel: number, guia: readonly Ponto[] | null = null): Ponto[] | null {
  const a = noNivel(campo, A[0], A[1], nivel)
  const b = noNivel(campo, B[0], B[1], nivel)
  if (a === null || b === null) return null
  let melhor: { readonly nota: number; readonly p: Ponto[] } | null = null
  for (const lado of [1, -1]) {
    const p: Ponto[] = [a]
    let chegou = false
    for (let k = 0; k < PASSOS_PELA_MARGEM && !chegou; k += 1) {
      const [x, y] = p[p.length - 1]
      const g = rumoDoMar(campo, x, y)
      const v = g === null ? null : noNivel(campo, x - g[1] * lado, y + g[0] * lado, nivel, 3)
      if (v === null || v[0] < 0 || v[1] < 0 || v[0] > campo.L * campo.passo || v[1] > campo.A * campo.passo) break
      if (k > 6 && comprimento(v[0] - a[0], v[1] - a[1]) < 0.7) break
      p.push(v)
      chegou = comprimento(v[0] - b[0], v[1] - b[1]) < 1.1
    }
    if (!chegou) continue
    p.push(b)
    const nota = guia === null ? p.length : p.reduce((s, v) => s + pontoMaisPerto(guia, v[0], v[1]).d, 0) / p.length + p.length * 0.002
    if (melhor === null || nota < melhor.nota) melhor = { nota, p }
  }
  return melhor === null ? null : melhor.p
}

export interface TrechoNaAgua {
  readonly s0: number
  readonly s1: number
  /** A linha começa na água. */
  readonly abre: boolean
  /** A linha acaba na água. */
  readonly fecha: boolean
  /** O comprimento da linha inteira. */
  readonly total: number
}

/** Os trechos de uma linha que passam na água. `agua`: o mar da cidade, ou a conta de quanta água há em cada ponto. */
export function trechosNaAgua(agua: CampoDoMar | ((x: number, y: number) => number), linha: readonly Ponto[], { fundo = 0.15, emenda = 1.5, menor = 0.75 } = {}): TrechoNaAgua[] {
  const fundura = typeof agua === 'function' ? agua : (x: number, y: number): number => aguaEm(agua, x, y)
  const pontos = amostrar(linha, 0.25)
  const trechos: { s0: number; s1: number }[] = []
  let s = 0
  pontos.forEach((p, i) => {
    if (i > 0) s += comprimento(p[0] - pontos[i - 1][0], p[1] - pontos[i - 1][1])
    if (fundura(p[0], p[1]) <= fundo) return
    const ultimo = trechos[trechos.length - 1]
    if (trechos.length > 0 && s - ultimo.s1 <= emenda) ultimo.s1 = s
    else trechos.push({ s0: s, s1: s })
  })
  return trechos.filter((t) => t.s1 - t.s0 >= menor).map((t) => ({ s0: t.s0, s1: t.s1, abre: t.s0 < 0.3, fecha: t.s1 > s - 0.3, total: s }))
}

/** O pedaço da linha entre `s0` e `s1`, com as quinas dela. */
export function pedacoDaLinha(linha: readonly Ponto[], s0: number, s1: number): Ponto[] {
  const medida = medirLinha(linha)
  const saida: Ponto[] = [medida.em(Math.max(0, s0))]
  let s = 0
  for (let i = 1; i < linha.length; i += 1) {
    s += comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1])
    if (s > s0 + 0.01 && s < s1 - 0.01) saida.push(linha[i])
  }
  saida.push(medida.em(Math.min(medida.total, s1)))
  return saida
}

/** Ponto colado na beira do mapa sai dele: senão o mar puxado até o canto ganharia praia na moldura. */
export function passarDaMoldura(p: readonly Ponto[], largura: number, altura: number): Ponto[] {
  const fora = (v: number, limite: number): number => (v < 2.5 ? -30 : v > limite - 2.5 ? limite + 30 : v)
  return p.map(([x, y]): Ponto => [fora(x, largura), fora(y, altura)])
}
