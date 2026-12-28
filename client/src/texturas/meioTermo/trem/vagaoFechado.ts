/** O VAGÃO FECHADO visto de cima: teto de chapa com as nervuras atravessadas, o passadiço no meio e as portas de correr aparecendo dos lados. */
import { abaulado, caixa, comAlfa, disco, encher, FERRO, gastar, grade, mistura, pePor, type Pincel, porBaixo, risco, tons } from './comum'

export function pintarFechado(g: Pincel, l: number, a: number, cor: string): void {
  const t = tons(cor)
  const [meio, m] = [l / 2, a / 2]
  porBaixo(g, l, a)
  pePor(g, () => {
    caixa(g, -meio, -m, l, a, 0.12)
    encher(g, abaulado(g, t, m), t.fundo, 0.07)
  })
  // As nervuras do teto: um risco fundo e um claro, a cada tábua de chapa.
  for (let x = -meio + 0.5; x < meio - 0.3; x += 0.62) {
    risco(g, x, -m + 0.05, x, m - 0.05, comAlfa(t.fundo, 0.42), 0.055)
    risco(g, x + 0.06, -m + 0.16, x + 0.06, m - 0.16, comAlfa(t.luz, 0.5), 0.045)
  }
  // A beira do teto e o trilho da porta de correr, um de cada lado, desencontrados como nos de verdade.
  for (const lado of [-1, 1]) {
    risco(g, -meio + 0.08, lado * (m - 0.13), meio - 0.08, lado * (m - 0.13), comAlfa(t.luz, 0.4), 0.05)
    const porta = lado * 0.55
    caixa(g, porta - 1.15, lado < 0 ? -m - 0.03 : m - 0.13, 2.3, 0.16, 0.03)
    encher(g, mistura(t.sombra, FERRO, 0.4), t.fundo, 0.04)
    risco(g, porta, lado * (m - 0.05), porta + 0.18, lado * (m - 0.05), '#cbbfa4', 0.05)
  }
  // O passadiço, com as pontes que saem para as escadas das duas quinas.
  grade(g, -meio + 0.16, -0.23, l - 0.32, 0.46)
  for (const lado of [-1, 1]) grade(g, lado * (meio - 0.72) - 0.19, lado < 0 ? -m + 0.1 : 0.23, 0.38, m - 0.33)
  // O volante do freio de mão, na testa de trás.
  disco(g, -meio + 0.42, 0.7, 0.2)
  g.strokeStyle = tons(FERRO).fundo
  g.lineWidth = 0.09
  g.stroke()
  disco(g, -meio + 0.42, 0.7, 0.2)
  g.strokeStyle = '#b9b1a6'
  g.lineWidth = 0.045
  g.stroke()
  gastar(g, l, a, 4201, 1)
}
