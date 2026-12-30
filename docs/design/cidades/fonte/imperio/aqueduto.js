/**
 * O AQUEDUTO: uma linha que atravessa a cidade por cima das ruas. Os pilares nunca se gravam: saem daqui a cada conta,
 * por isso a rua puxada depois ganha um arco maior por cima dela em vez de um pilar no meio.
 */
import { aguaEm, campoDoEstado } from '../agua.js'
import { tracosDaMuralha } from '../muralha.js'
import { linhaDaRua } from '../ruas.js'
import { caixaDosPontos, comprimento, curto, medirLinha, pontoMaisPerto } from '../contas.js'

export const LARGURA_DO_AQUEDUTO = 2.2
/** De pilar a pilar, e meio pilar ao longo da linha. */
const [VAO, MEIO_PILAR] = [4.4, 0.75]
const PASSO = 0.25

const feitos = new WeakMap()

/** `[{ x, y, giro, s }]`, na ordem da linha. `s` é quanto se andou nela. */
export function pilaresDoAqueduto(estado, a) {
  const campo = campoDoEstado(estado)
  const antes = feitos.get(a)
  if (antes && antes.ruas === estado.ruas && antes.muralhas === estado.muralhas && antes.campo === campo) return antes.pilares
  const caixa = caixaDosPontos(a.p, 4)
  const perto = (linha, folga) => {
    const c = caixaDosPontos(linha, folga)
    return c[0] < caixa[2] && c[2] > caixa[0] && c[1] < caixa[3] && c[3] > caixa[1]
  }
  const ruas = estado.ruas.map((r) => ({ linha: linhaDaRua(r), r: r.largura / 2 + MEIO_PILAR + 0.55 })).filter(({ linha, r }) => perto(linha, r))
  const muros = estado.muralhas.flatMap((m) => tracosDaMuralha(estado, m).map((linha) => ({ linha, r: m.largura / 2 + MEIO_PILAR + 0.5 })))
  const barra = [...ruas, ...muros]
  const medida = medirLinha(a.p)
  const n = Math.floor(medida.total / PASSO)
  const livre = Array.from({ length: n + 1 }, (_, k) => {
    const [x, y] = medida.em(k * PASSO)
    return !(campo && aguaEm(campo, x, y) > -MEIO_PILAR - 0.6) && !barra.some(({ linha, r }) => pontoMaisPerto(linha, x, y).d < r)
  })
  const pilares = []
  const por = (s) => {
    const [x, y] = medida.em(s)
    const [p, q] = [medida.em(Math.max(0, s - 0.5)), medida.em(Math.min(medida.total, s + 0.5))]
    pilares.push({ x: curto(x), y: curto(y), giro: curto(Math.atan2(q[1] - p[1], q[0] - p[0])), s })
  }
  for (let k = 0; k <= n;) {
    if (!livre[k]) {
      k += 1
      continue
    }
    let ate = k
    while (ate < n && livre[ate + 1]) ate += 1
    // Em cada pedaço livre os pilares das pontas encostam na beira do que há ali, e os do meio se repartem por igual.
    const [s0, s1] = [k * PASSO, ate * PASSO]
    const quantos = Math.round((s1 - s0) / VAO)
    if (s1 - s0 < 1.2) por((s0 + s1) / 2)
    else for (let i = 0; i <= Math.max(1, quantos); i += 1) por(s0 + ((s1 - s0) * i) / Math.max(1, quantos))
    k = ate + 1
  }
  feitos.set(a, { ruas: estado.ruas, muralhas: estado.muralhas, campo, pilares })
  return pilares
}

/** Os lances entre um pilar e outro, mais as pontas que passam deles: é o que se vê de cima. */
export function lancesDoAqueduto(estado, a) {
  const medida = medirLinha(a.p)
  const pilares = pilaresDoAqueduto(estado, a)
  // Na dobra também acaba um lance: senão ele cortaria a quina.
  const dobras = a.p.slice(1, -1).reduce((l, p, i) => [...l, (l[i - 1] || 0) + comprimento(p[0] - a.p[i][0], p[1] - a.p[i][1])], [])
  const cortes = [0, ...[...pilares.map((p) => p.s), ...dobras].sort((s, t) => s - t), medida.total].filter((s, i, l) => i === 0 || s - l[i - 1] > 0.3)
  return cortes.slice(1).map((s, i) => {
    const [p, q] = [medida.em(cortes[i]), medida.em(s)]
    return { x: curto((p[0] + q[0]) / 2), y: curto((p[1] + q[1]) / 2), giro: curto(Math.atan2(q[1] - p[1], q[0] - p[0])), comprido: curto(comprimento(q[0] - p[0], q[1] - p[1]) + 0.1) }
  })
}
