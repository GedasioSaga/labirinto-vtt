/**
 * O CAMPO DA ÁGUA AOS PEDAÇOS: a mesma conta de `fazerCampo` das cidades, só na janela que mudou. O mapa inteiro leva
 * perto de 100 ms; puxar um lago não pode custar isso.
 */
import { caixaDosPontos, entre, enxugar, ruido, varrerContorno, varrerLinha } from '../../cidades/fonte/contas.js'
import { CAIS, FALESIA, PRAIA, espalhar, medidorDaForma, tracoDaForma } from '../../cidades/fonte/agua.js'

const ESCALA = 256
const LONGE = 120
/** Até aqui da beira a distância aparece em alguma conta; a janela vê este tanto a mais, para ninguém ler um número torto. */
const ALCANCE = 26
const VOLTA = 16

/** Sem mar, rio nem lago: tudo é terra, longe da água. */
export const campoSeco = ({ largura, altura }) => ({ passo: 1, L: largura, A: altura, d: new Int16Array(largura * altura).fill(-LONGE * ESCALA), beira: new Uint8Array(largura * altura) })

/** O campo novo a partir do velho, refeito em volta de `caixa`; `null` se vale mais refazer tudo. */
export function remendarCampo(velho, agua, caixa) {
  const { passo, L, A } = velho
  if (passo !== 1) return null
  const cola = [Math.max(0, Math.floor(caixa[0] - VOLTA)), Math.max(0, Math.floor(caixa[1] - VOLTA)), Math.min(L, Math.ceil(caixa[2] + VOLTA)), Math.min(A, Math.ceil(caixa[3] + VOLTA))]
  const jan = [Math.max(0, cola[0] - ALCANCE), Math.max(0, cola[1] - ALCANCE), Math.min(L, cola[2] + ALCANCE), Math.min(A, cola[3] + ALCANCE)]
  const [w, h] = [jan[2] - jan[0], jan[3] - jan[1]]
  if (w <= 0 || h <= 0 || w * h > L * A * 0.45) return null

  // As contas de varrer andam em meio quadrado: na malha de 1, os pontos vão pela metade.
  const M = { x0: jan[0] / 2, y0: jan[1] / 2, L: w, A: h }
  const molhada = new Uint8Array(w * h).fill(agua.base === 'agua' ? 1 : 0)
  const formas = agua.formas.map((f) => {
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
      // A margem à mão nunca é régua: o mesmo tremor da conta inteira, contado do lugar no mapa.
      const treme = qual === FALESIA ? ruido(x * 0.8, y * 0.8) * 0.75 + ruido(x * 0.3, y * 0.3) * 0.25 : ruido(x * 0.28, y * 0.28) * 0.7 + ruido(x * 0.9 + 7, y * 0.9) * 0.25
      longe[q] = d + (qual === CAIS ? 0 : treme)
      beira[q] = qual
    }
  }
  espalhar(longe, beira, exata, w, h, 1)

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
