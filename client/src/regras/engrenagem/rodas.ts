/**
 * AS RODAS DENTADAS (29/12/2026, o céu steampunk): a conta dos dentes, igual para o desenho e para quem um dia engrenar uma peça na vizinha.
 * Pura. Tudo em px do desenho (56 por casa), a partir do meio da peça, com o y para baixo.
 *
 * Duas rodas só engrenam com o dente do mesmo tamanho. Por isso toda engrenagem do menu usa o mesmo módulo, e a maior tem mais dentes, e
 * não dentes maiores. E todas andam na mesma velocidade de dente: a volta é longa na proporção deles.
 */
export interface RodaDentada {
  readonly cx: number
  readonly cy: number
  readonly dentes: number
  /** O módulo: o raio primitivo é `modulo * dentes / 2`; o dente sobe `modulo` acima dele e desce 1,25 abaixo. */
  readonly modulo: number
  /** O ângulo de repouso (rad) do meio do 1º dente. */
  readonly fase: number
}

export const MODULO_DAS_RODAS = 3.4
/** Quantos dentes tem a roda de cada tamanho: 1x1, 2x2, 4x4 e 6x6 casas. */
export const DENTES_DA_RODA = { pequena: 14, media: 26, grande: 62, gigante: 96 } as const
/** O tempo de um dente: a roda média dá a volta em 18 segundos. */
const MS_POR_DENTE = 18000 / DENTES_DA_RODA.media

export const raioPrimitivo = (r: Pick<RodaDentada, 'dentes' | 'modulo'>): number => (r.modulo * r.dentes) / 2
export const raioDaPonta = (r: Pick<RodaDentada, 'dentes' | 'modulo'>): number => raioPrimitivo(r) + r.modulo
export const raioDaRaiz = (r: Pick<RodaDentada, 'dentes' | 'modulo'>): number => raioPrimitivo(r) - 1.25 * r.modulo

export const periodoDaRoda = (dentes: number): number => Math.round(MS_POR_DENTE * dentes)

const passoDe = (dentes: number): number => (2 * Math.PI) / dentes

/** A roda de `dentes` dentes engrenada na `outra`, para o lado `rumo` dela: encostada pelos raios primitivos, com um dente em cada vão. */
export function engrenadaEm(outra: RodaDentada, rumo: number, dentes: number): RodaDentada {
  const { modulo } = outra
  const longe = raioPrimitivo(outra) + raioPrimitivo({ dentes, modulo })
  // Quantos passos o encontro está depois de um dente da outra. Do lado de cá a volta anda ao contrário, e o dente cai meio passo adiante.
  const passos = (rumo - outra.fase) / passoDe(outra.dentes)
  return {
    cx: outra.cx + Math.cos(rumo) * longe,
    cy: outra.cy + Math.sin(rumo) * longe,
    dentes,
    modulo,
    fase: rumo + Math.PI + passoDe(dentes) * (passos - Math.floor(passos) + 0.5),
  }
}
