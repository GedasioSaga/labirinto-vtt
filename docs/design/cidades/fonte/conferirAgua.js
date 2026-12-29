/**
 * A CONFERÊNCIA DA ÁGUA, por uma conta à parte da que põe as coisas: olha os traços do mestre direto, sem o campo que as
 * casas leram.
 */
import { comprimento, medirLinha } from './contas.js'
import { aguaNoPonto } from './agua.js'
import { linhaDaRua, partesDaRua } from './ruas.js'

/** `naAgua`: casas fechadas com alguma beira na água. `ilhaSolta`: terra com casas sem caminho até a maior. `caisSolto`: cais longe da margem. */
export function faltasDaAgua(estado, cantos) {
  const { agua } = estado
  const naAgua = cantos.filter((P) => P.some((a, i) => {
    const b = P[(i + 1) % 4]
    const n = Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) / 0.25)
    for (let k = 0; k < n; k += 1) if (aguaNoPonto(agua, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n)) return true
    return false
  })).length
  return { naAgua, ilhaSolta: ilhasSoltas(estado, cantos), caisSolto: estado.ruas.filter((r) => r.feitio === 'cais' && !encosta(agua, r)).length }
}

/** Em quase todo ponto do cais, de um lado há água e do outro terra, a menos de dois quadrados das beiras dele. */
function encosta(agua, cais) {
  const medida = medirLinha(cais.p)
  let [bons, todos] = [0, 0]
  for (let s = 1; s < medida.total - 0.5; s += 1) {
    const [a, b] = [medida.em(s - 0.5), medida.em(s + 0.5)]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const f = cais.largura / 2 + 2
    const molha = [1, -1].map((lado) => aguaNoPonto(agua, a[0] - ((b[1] - a[1]) / l) * f * lado, a[1] + ((b[0] - a[0]) / l) * f * lado))
    todos += 1
    if (molha[0] !== molha[1]) bons += 1
  }
  return bons >= todos * 0.85
}

function ilhasSoltas(estado, cantos) {
  const { agua, largura, altura } = estado
  const [L, A] = [Math.ceil(largura), Math.ceil(altura)]
  const terra = new Int32Array(L * A)
  for (let q = 0; q < terra.length; q += 1) terra[q] = aguaNoPonto(agua, (q % L) + 0.5, Math.floor(q / L) + 0.5) ? 0 : -1
  let quantas = 0
  for (let q = 0; q < terra.length; q += 1) {
    if (terra[q] !== -1) continue
    quantas += 1
    const pilha = [q]
    terra[q] = quantas
    while (pilha.length) {
      const k = pilha.pop()
      const i = k % L
      for (const v of [i > 0 ? k - 1 : -1, i < L - 1 ? k + 1 : -1, k - L, k + L]) {
        if (v < 0 || v >= terra.length || terra[v] !== -1) continue
        terra[v] = quantas
        pilha.push(v)
      }
    }
  }
  const moradores = new Map()
  for (const P of cantos) {
    const ilha = daIlha(...P[0])
    if (ilha) moradores.set(ilha, (moradores.get(ilha) || 0) + 1)
  }
  const chefe = Array.from({ length: quantas + 1 }, (_, i) => i)
  const quem = (i) => (chefe[i] === i ? i : (chefe[i] = quem(chefe[i])))
  for (const rua of estado.ruas) {
    // A rua anda por cima de tudo: quem ela toca, a pé ou de balsa, fica ligado.
    const { travessias } = partesDaRua(estado, rua)
    if (!travessias.length) continue
    const tocadas = linhaDaRua(rua).map(([x, y]) => daIlha(x, y, 0)).filter(Boolean)
    for (const i of tocadas) chefe[quem(i)] = quem(tocadas[0])
  }
  const maior = [...moradores].sort((a, b) => b[1] - a[1])[0]
  return maior ? [...moradores.keys()].filter((i) => quem(i) !== quem(maior[0])).length : 0

  function daIlha(x, y, alcance = 2) {
    for (let r = 0; r <= alcance; r += 1) {
      for (let v = -r; v <= r; v += 1) {
        for (let u = -r; u <= r; u += 1) {
          const [i, j] = [Math.floor(x) + u, Math.floor(y) + v]
          if (i >= 0 && j >= 0 && i < L && j < A && terra[j * L + i] > 0) return terra[j * L + i]
        }
      }
    }
    return 0
  }
}

