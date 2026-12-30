/**
 * O QUE O MONUMENTO E O AQUEDUTO TOMAM DO CHÃO: o retângulo exato de um, a faixa do outro. A casa, o beco e o quintal
 * passam longe deles pelo mesmo caminho em que já passam longe de rua e de muro.
 */
import { MURO, LIVRE, RESERVADO, caixaDosPontos, cantosDoRetangulo, dentroDoContorno, pontoMaisPerto, varrerContorno, varrerLinha } from '../contas.js'

/** Quanto o monumento guarda de distância da casa vizinha. */
const FOLGA_DO_MONUMENTO = 0.4
/** Parte dessa distância vale também para o beco: a curva dele ainda muda um pouco quando os pontos são arredondados. */
const RENTE = 0.15
/** Meia largura da faixa que o aqueduto não divide com ninguém. */
export const MEIO_AQUEDUTO = 1.1

export const cantosDoMonumento = (m, folga = 0) => cantosDoRetangulo(m.x, m.y, m.giro, m.w, m.d, folga)

/** No terreno de um bairro (`T`, de `cidade.js`). */
export function riscarOImperio(estado, T, caixa) {
  const longe = ([x0, y0, x1, y1]) => x0 > caixa[2] || x1 < caixa[0] || y0 > caixa[3] || y1 < caixa[1]
  for (const m of estado.monumentos) {
    const P = cantosDoMonumento(m)
    if (longe(caixaDosPontos(P, 2))) continue
    varrerContorno(T.M, cantosDoMonumento(m, 0.2), T.risca(RESERVADO))
    T.casas.por(caixaDosPontos(P, 1), { P: cantosDoMonumento(m, RENTE), folga: FOLGA_DO_MONUMENTO - RENTE })
  }
  for (const a of estado.aquedutos) {
    // Por baixo dele a rua passa: só o chão livre vira do aqueduto.
    varrerLinha(T.M, a.p, MEIO_AQUEDUTO + 1, (q) => { if (T.M.m[q] === LIVRE) T.M.m[q] = MURO })
    for (let i = 1; i < a.p.length; i += 1) T.muros.por(caixaDosPontos([a.p[i - 1], a.p[i]], MEIO_AQUEDUTO + 2), { a: a.p[i - 1], b: a.p[i], r: MEIO_AQUEDUTO })
  }
}

/** O monumento ou o aqueduto debaixo do ponto: ele passa por cima da rua, então vem antes dela. */
export function obraNoPonto(estado, x, y) {
  const m = estado.monumentos.find((v) => dentroDoContorno(cantosDoMonumento(v), x, y))
  if (m) return { tipo: 'monumento', id: m.id }
  const a = estado.aquedutos.find((v) => pontoMaisPerto(v.p, x, y).d <= MEIO_AQUEDUTO + 0.3)
  return a ? { tipo: 'aqueduto', id: a.id } : null
}

/** Na malha do quintal: nada de horta, árvore solta ou roça onde há obra do império. */
export function marcarOImperio(estado, M) {
  for (const m of estado.monumentos) varrerContorno(M, cantosDoMonumento(m, 0.3), (q) => { M.m[q] = RESERVADO })
  for (const a of estado.aquedutos) varrerLinha(M, a.p, MEIO_AQUEDUTO + 0.7, (q) => { M.m[q] = RESERVADO })
}
