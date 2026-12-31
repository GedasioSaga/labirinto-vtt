/**
 * A CONFERÊNCIA DA ÁGUA, por uma conta à parte da que põe as coisas: olha os traços do mestre direto, sem o campo que as
 * casas leram.
 */
import { Blocos, amostrar, caixaDosPontos, comprimento, dentroDoContorno, distanciaAoTrecho, medirLinha } from './contas.js'
import { aguaNoPonto, tracoDaForma } from './agua.js'
import { linhaDaRua, partesDaRua } from './ruas.js'

/** `naAgua`: casas fechadas com alguma beira na água. `ilhaSolta`: terra com casas sem caminho até a maior. `caisSolto`: cais longe da margem. `pracaNaAgua`: praça com algum pedaço no mar. */
export function faltasDaAgua(estado, cantos) {
  const { agua } = estado
  const tracos = new Blocos(16)
  for (const f of agua.formas) {
    const linha = tracoDaForma(f)
    linha.forEach((b, i) => tracos.por(caixaDosPontos([linha[Math.max(0, i - 1)], b], f.raio || f.folga || 0), b))
  }
  const naAgua = cantos.filter((P) => (longeDaBeira(P) ? false : P.some((a, i) => {
    const b = P[(i + 1) % 4]
    const n = Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) / 0.25)
    for (let k = 0; k < n; k += 1) if (aguaNoPonto(agua, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n)) return true
    return false
  }))).length
  function longeDaBeira(P) {
    // Quem está a mais de 9 quadrados de qualquer traço está de um lado só dele: o meio da casa responde por ela toda.
    const [x, y] = [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2]
    return !tracos.perto([x - 9, y - 9, x + 9, y + 9]).length && !aguaNoPonto(agua, x, y)
  }
  return { naAgua, ilhaSolta: ilhasSoltas(estado, cantos), caisSolto: estado.ruas.filter((r) => r.feitio === 'cais' && !encosta(agua, r)).length, pracaNaAgua: estado.pracas.filter(({ p }) => molhada(agua, p)).length }
}

function molhada(agua, p) {
  const [x0, y0, x1, y1] = caixaDosPontos(p)
  for (let y = y0 + 0.5; y < y1; y += 1) for (let x = x0 + 0.5; x < x1; x += 1) if (dentroDoContorno(p, x, y) && aguaNoPonto(agua, x, y)) return true
  return false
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

/** Água ou terra no meio de cada quadrado: a mesma resposta de `aguaNoPonto`, uma linha do mapa por vez. */
function aguaNasLinhas(agua, L, A) {
  const molhada = new Uint8Array(L * A).fill(agua.base === 'agua' ? 1 : 0)
  for (const f of agua.formas) {
    const linha = tracoDaForma(f)
    const folga = f.raio || f.folga || 0
    const [x0, y0, x1, y1] = caixaDosPontos(linha, folga)
    for (let j = Math.max(0, Math.floor(y0)); j <= Math.min(A - 1, y1); j += 1) {
      const y = j + 0.5
      const perto = folga ? linha.flatMap((b, i) => (Math.min(b[1], linha[Math.max(0, i - 1)][1]) - folga <= y && Math.max(b[1], linha[Math.max(0, i - 1)][1]) + folga >= y ? [[linha[Math.max(0, i - 1)], b]] : [])) : []
      const cruza = f.raio ? [] : linha.flatMap((b, i) => {
        const a = linha[i ? i - 1 : linha.length - 1]
        return a[1] > y !== b[1] > y ? [a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])] : []
      })
      for (let i = Math.max(0, Math.floor(x0)); i <= Math.min(L - 1, x1); i += 1) {
        const x = i + 0.5
        const dentro = cruza.filter((v) => v > x).length % 2 === 1
        if (dentro || perto.some(([a, b]) => distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) < folga)) molhada[j * L + i] = f.faz === 'agua' ? 1 : 0
      }
    }
  }
  return molhada
}

function ilhasSoltas(estado, cantos) {
  const { agua, largura, altura } = estado
  const [L, A] = [Math.ceil(largura), Math.ceil(altura)]
  const terra = new Int32Array(L * A)
  const molhada = aguaNasLinhas(agua, L, A)
  for (let q = 0; q < terra.length; q += 1) terra[q] = molhada[q] ? 0 : -1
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
    if (!travessias.some((t) => t.tipo !== 'nada')) continue
    // A avenida reta tem só as duas pontas guardadas: quem conta é a linha inteira, não os pontos dela.
    const tocadas = amostrar(linhaDaRua(rua), 1).map(([x, y]) => daIlha(x, y, 0)).filter(Boolean)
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

