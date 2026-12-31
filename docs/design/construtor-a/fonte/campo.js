/**
 * O CAMPO DA ÁGUA AOS PEDAÇOS: a mesma conta de `fazerCampo` das cidades, só na janela que mudou. O mapa inteiro leva
 * perto de 100 ms; puxar um lago não pode custar isso.
 */
import { caixaDosPontos, comprimento, entre, enxugar, medirLinha, pontoMaisPerto, ruido, varrerContorno, varrerLinha } from '../../cidades/fonte/contas.js'
import { CAIS, FALESIA, PRAIA, ladoDaAgua, medidorDaForma, tracoDaForma } from '../../cidades/fonte/agua.js'

const ESCALA = 256
const LONGE = 120
/** Até aqui da beira a distância aparece em alguma conta; a janela vê este tanto a mais, para ninguém ler um número torto. */
const ALCANCE = 26
const VOLTA = 16

/** Sem mar, rio nem lago: tudo é terra, longe da água. */
export const campoSeco = ({ largura, altura }) => ({ passo: 1, L: largura, A: altura, d: new Int16Array(largura * altura).fill(-LONGE * ESCALA), beira: new Uint8Array(largura * altura) })

/** O campo novo a partir do velho, refeito em volta de `caixa`; `null` se vale mais refazer tudo. */
export function remendarCampo(velho, agua, caixa, cais = []) {
  const { passo, L, A } = velho
  const cola = [Math.max(0, Math.floor(caixa[0] - VOLTA)), Math.max(0, Math.floor(caixa[1] - VOLTA)), Math.min(L, Math.ceil(caixa[2] + VOLTA)), Math.min(A, Math.ceil(caixa[3] + VOLTA))]
  const jan = [Math.max(0, cola[0] - ALCANCE), Math.max(0, cola[1] - ALCANCE), Math.min(L, cola[2] + ALCANCE), Math.min(A, cola[3] + ALCANCE)]
  const [w, h] = [jan[2] - jan[0], jan[3] - jan[1]]
  if (w <= 0 || h <= 0) return velho

  // As contas de varrer andam em meio quadrado: na malha de 1, os pontos vão pela metade.
  const M = { x0: jan[0] / 2, y0: jan[1] / 2, L: w, A: h }
  const molhada = new Uint8Array(w * h).fill(agua.base === 'agua' ? 1 : 0)
  const formas = [...agua.formas, ...cais.flatMap((o) => formasDoCais(agua, o))].map((f) => {
    const linha = tracoDaForma(f)
    return { ...f, linha, medir: medidorDaForma(f), caixa: caixaDosPontos(linha, (f.raio || f.folga || 0) + 3), qual: f.beira === 'falesia' ? FALESIA : f.beira === 'cais' ? CAIS : PRAIA }
  }).filter((f) => f.caixa[0] < jan[2] && f.caixa[2] > jan[0] && f.caixa[1] < jan[3] && f.caixa[3] > jan[1])
  for (const f of formas) {
    const vale = f.faz === 'agua' ? 1 : 0
    const linha = f.linha.map(([x, y]) => [x / 2, y / 2])
    if (!f.raio) varrerContorno(M, linha, (q) => { molhada[q] = vale })
    if (f.raio || f.folga) varrerLinha(M, enxugar(linha, 0.05), (f.raio || f.folga) / 2, (q) => { molhada[q] = vale })
  }

  const longe = new Float32Array(w * h)
  const beira = new Uint8Array(w * h)
  const exata = new Uint8Array(w * h)
  for (let q = 0; q < longe.length; q += 1) longe[q] = molhada[q] ? LONGE : -LONGE
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const q = j * w + i
      if (!(i + 1 < w && molhada[q + 1] !== molhada[q]) && !(j + 1 < h && molhada[q + w] !== molhada[q])) continue
      for (let v = j; v <= Math.min(h - 1, j + 1); v += 1) for (let u = i; u <= Math.min(w - 1, i + 1); u += 1) exata[v * w + u] = 1
    }
  }
  for (let j = 0, q = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1, q += 1) {
      if (!exata[q]) continue
      const [x, y] = [jan[0] + i + 0.5, jan[1] + j + 0.5]
      let d = agua.base === 'agua' ? LONGE : -LONGE
      let qual = PRAIA
      for (const f of formas) {
        if (x < f.caixa[0] || y < f.caixa[1] || x > f.caixa[2] || y > f.caixa[3]) continue
        const s = f.medir(x, y)
        const novo = f.faz === 'agua' ? Math.max(d, s) : Math.min(d, -s)
        if (novo !== d) qual = f.qual
        d = novo
      }
      // A margem à mão nunca é régua (a do cais é): o mesmo tremor da conta inteira, contado do lugar no mapa.
      let doCais = Infinity
      for (const o of cais) doCais = Math.min(doCais, pontoMaisPerto(o.p, x, y).d - o.largura / 2)
      if (doCais < 1.6) qual = CAIS
      const treme = qual === FALESIA ? ruido(x * 0.8, y * 0.8) * 0.75 + ruido(x * 0.3, y * 0.3) * 0.25 : ruido(x * 0.28, y * 0.28) * 0.7 + ruido(x * 0.9 + 7, y * 0.9) * 0.25
      longe[q] = d + (qual === CAIS && doCais >= 1.6 ? 0 : treme * entre((doCais - 1) / 3, 0, 1))
      beira[q] = qual
    }
  }
  espalharDepressa(longe, beira, exata, w, h)

  const novo = { passo, L, A, d: velho.d.slice(), beira: velho.beira.slice() }
  for (let y = cola[1]; y < cola[3]; y += 1) {
    for (let x = cola[0]; x < cola[2]; x += 1) {
      const [q, k] = [y * L + x, (y - jan[1]) * w + x - jan[0]]
      novo.d[q] = Math.round(entre(longe[k], -LONGE, LONGE) * ESCALA)
      novo.beira[q] = beira[k]
    }
  }
  return novo
}

/** A mesma conta das cidades: a faixa do cais é terra firme e, na frente, a água encosta direto na pedra. */
function formasDoCais(agua, cais) {
  const lado = ladoDaAgua(agua, cais.p, cais.largura)
  const medida = medirLinha(cais.p)
  const frente = []
  for (let s = 1.6; s <= medida.total - 1.6; s += 1) {
    const [a, b] = [medida.em(s - 0.5), medida.em(s + 0.5)]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const f = lado * (cais.largura / 2 + 1.3)
    frente.push([(a[0] + b[0]) / 2 - ((b[1] - a[1]) / l) * f, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / l) * f])
  }
  const faixa = { faz: 'terra', reta: true, p: cais.p, raio: cais.largura / 2 - 0.1, beira: 'praia' }
  return frente.length > 1 ? [{ faz: 'agua', reta: true, p: frente, raio: 1.5, beira: 'praia' }, faixa] : [faixa]
}

const VIZINHOS = [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.4142], [1, -1, 1.4142], [-2, -1, 2.2361], [2, -1, 2.2361], [-1, -2, 2.2361], [1, -2, 2.2361]]
/** A mesma conta de `espalhar` das cidades, com os saltos em listas de números: seis vezes mais rápida, igual ponto a ponto. */
function espalharDepressa(longe, beira, exata, L, A) {
  for (const s of [1, -1]) {
    const dx = Int32Array.from(VIZINHOS, ([x]) => x * s)
    const dy = Int32Array.from(VIZINHOS, ([, y]) => y * s)
    const pula = Int32Array.from(VIZINHOS, ([x, y]) => y * s * L + x * s)
    const custo = Float64Array.from(VIZINHOS, ([, , c]) => c)
    for (let j = s > 0 ? 0 : A - 1; j >= 0 && j < A; j += s) {
      for (let i = s > 0 ? 0 : L - 1; i >= 0 && i < L; i += s) {
        const q = j * L + i
        if (exata[q]) continue
        const lado = longe[q] >= 0 ? 1 : -1
        const naMargem = i < 2 || j < 2 || i >= L - 2 || j >= A - 2
        let menor = longe[q] * lado
        for (let k = 0; k < 8; k += 1) {
          if (naMargem) {
            const [u, v] = [i + dx[k], j + dy[k]]
            if (u < 0 || v < 0 || u >= L || v >= A) continue
          }
          const outro = longe[q + pula[k]]
          if (outro === LONGE || outro === -LONGE) continue
          const t = outro * lado + custo[k]
          if (t >= menor) continue
          menor = t
          beira[q] = beira[q + pula[k]]
        }
        longe[q] = lado * Math.max(menor, 0.02)
      }
    }
  }
}
