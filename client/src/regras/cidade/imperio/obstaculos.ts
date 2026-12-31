/**
 * O QUE O IMPÉRIO TOMA DO CHÃO: o monumento é um retângulo reservado, e o pé do aqueduto é uma faixa onde casa não nasce. Quem enche
 * bairro, espalha quintal e lança o traço pergunta aqui.
 */
import type { MonumentoDoMapa } from '../../../types/mapa/imperio'
import { BARRADO, LIVRE, RESERVADO, caixaDosPontos, cantosDoRetangulo, dentroDoContorno, pontoMaisPerto, varrerContorno, varrerLinha, type Caixa, type Cantos, type Malha } from '../contas'
import { riscar, type Barrado, type CenaDaCidade, type Terreno } from '../terreno'

/** Entre a parede da casa e a pedra do monumento, em casas. */
const FOLGA_DO_MONUMENTO = 0.4
/** A casa que encosta demais: a conta exata olha um pouco além da pedra. */
const RENTE = 0.15
/** Metade da faixa que os pilares e a sombra do aqueduto tomam. */
export const MEIO_AQUEDUTO = 1.1

export const cantosDoMonumento = (m: Pick<MonumentoDoMapa, 'x' | 'y' | 'giro' | 'w' | 'd'>, folga = 0): Cantos => cantosDoRetangulo(m.x, m.y, m.giro, m.w, m.d, folga)

/** Risca no terreno de um bairro o que as obras tomam. */
export function riscarOImperio({ monumentos = [], aquedutos = [] }: Pick<CenaDaCidade, 'monumentos' | 'aquedutos'>, T: Terreno, caixa: Caixa): void {
  const longe = ([x0, y0, x1, y1]: Caixa): boolean => x0 > caixa[2] || x1 < caixa[0] || y0 > caixa[3] || y1 < caixa[1]
  for (const m of monumentos) {
    const P = cantosDoMonumento(m)
    if (longe(caixaDosPontos(P, 2))) continue
    varrerContorno(T.M, cantosDoMonumento(m, 0.2), riscar(T.M, RESERVADO))
    T.lotes.por(caixaDosPontos(P, 1), { P: cantosDoMonumento(m, RENTE), folga: FOLGA_DO_MONUMENTO - RENTE })
  }
  for (const { p } of aquedutos) {
    // Por baixo dele a rua passa: só o chão livre vira do aqueduto.
    varrerLinha(T.M, p, MEIO_AQUEDUTO + 1, (q) => { if (T.M.m[q] === LIVRE) T.M.m[q] = BARRADO })
    for (let i = 1; i < p.length; i += 1) T.barras.por(caixaDosPontos([p[i - 1], p[i]], MEIO_AQUEDUTO + 2), { a: p[i - 1], b: p[i], r: MEIO_AQUEDUTO })
  }
}

/** O monumento ou o aqueduto debaixo do ponto: ele passa por cima da rua, então vem antes dela. */
export function obraNoPonto({ monumentos = [], aquedutos = [] }: Pick<CenaDaCidade, 'monumentos' | 'aquedutos'>, x: number, y: number): { readonly tipo: 'monumento' | 'aqueduto'; readonly id: number } | null {
  const m = monumentos.find((v) => dentroDoContorno(cantosDoMonumento(v), x, y))
  if (m !== undefined) return { tipo: 'monumento', id: m.id }
  const a = aquedutos.find((v) => pontoMaisPerto(v.p, x, y).d <= MEIO_AQUEDUTO + 0.3)
  return a === undefined ? null : { tipo: 'aqueduto', id: a.id }
}

/** Na malha do quintal: nada de horta, árvore solta ou roça onde há obra do império. */
export function marcarOImperio({ monumentos = [], aquedutos = [] }: Pick<CenaDaCidade, 'monumentos' | 'aquedutos'>, M: Malha): void {
  const reservar = (q: number): void => { M.m[q] = RESERVADO }
  for (const m of monumentos) varrerContorno(M, cantosDoMonumento(m, 0.3), reservar)
  for (const { p } of aquedutos) varrerLinha(M, p, MEIO_AQUEDUTO + 0.7, reservar)
}

/** O mesmo, para o campo em volta, que pergunta por linhas e áreas. */
export function barradoDoImperio({ monumentos = [], aquedutos = [] }: Pick<CenaDaCidade, 'monumentos' | 'aquedutos'>): Barrado {
  return { linhas: aquedutos.map(({ p }) => ({ p, r: MEIO_AQUEDUTO + 0.7 })), areas: monumentos.map((m) => ({ p: cantosDoMonumento(m, 0.3) })) }
}
