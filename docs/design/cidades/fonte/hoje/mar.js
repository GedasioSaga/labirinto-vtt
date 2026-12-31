/**
 * O MAR das cidades de hoje: uma mancha de vários anéis, com `p` por fora e `outros` para a ilha no meio dela ou o pedaço
 * separado. Dentro é quem está em número ímpar de anéis. A jogadora só recebe o mar até onde os olhos dela já foram.
 */
import { curto, dentroDoContorno, entre, enxugar, pontoMaisPerto } from '../contas.js'
import { areaDaVolta, malhaDe, voltasDaMalha } from '../formatos/contorno.js'

const MENOR_ANEL = 260
/** A malha do mar dela, em quadrados, e quanto ela passa do que foi visto: a beira cortada fica debaixo da névoa. */
const [PASSO, NOS_DE_SOBRA] = [4, 2]
const LONGE = 30

export const aneisDoMar = ({ p, outros }) => (outros ? [p, ...outros] : [p])
export const noMar = (mar, x, y) => aneisDoMar(mar).reduce((dentro, p) => (dentroDoContorno(p, x, y) ? !dentro : dentro), false)
/** Distância até a praia: negativa dentro da água. */
export const longeDaPraia = (mar, x, y) => aneisDoMar(mar).reduce((d, p) => Math.min(d, pontoMaisPerto([...p, p[0]], x, y).d), Infinity) * (noMar(mar, x, y) ? -1 : 1)

/** As voltas de uma malha como um mar só, ou `null` se não há água que valha. */
export function marDasVoltas(voltas) {
  const [p, ...outros] = voltas.filter((v) => Math.abs(areaDaVolta(v)) > MENOR_ANEL).sort((a, b) => Math.abs(areaDaVolta(b)) - Math.abs(areaDaVolta(a))).map((v) => enxugar(v, 0.6).map((c) => c.map(curto)))
  return p ? { p, ...(outros.length ? { outros } : null), lago: true, mar: true } : null
}

const medidos = new WeakMap()
/** A distância até a praia em cada nó da malha, feita uma vez por cidade. */
function medir(mar, n, m) {
  if (!medidos.has(mar)) medidos.set(mar, Float32Array.from({ length: n * m }, (_, k) => Math.min(LONGE, -longeDaPraia(mar, (k % n) * PASSO, Math.floor(k / n) * PASSO))))
  return medidos.get(mar)
}

/** O mar que ela já viu. `pisado` são os quadrados à vista até agora, pelo número deles numa folha de `L` por `A`. */
export function marQueElaViu(mar, pisado, L, A) {
  const [n, m] = [Math.ceil(L / PASSO) + 1, Math.ceil(A / PASSO) + 1]
  const visto = new Uint8Array(n * m)
  for (const q of pisado) visto[Math.floor(Math.floor(q / L) / PASSO) * n + Math.floor((q % L) / PASSO)] = 1
  const conhecido = new Uint8Array(n * m)
  visto.forEach((v, k) => {
    if (!v) return
    for (let j = Math.max(0, Math.floor(k / n) - NOS_DE_SOBRA); j <= Math.min(m - 1, Math.floor(k / n) + NOS_DE_SOBRA + 1); j += 1) for (let i = Math.max(0, (k % n) - NOS_DE_SOBRA); i <= Math.min(n - 1, (k % n) + NOS_DE_SOBRA + 1); i += 1) conhecido[j * n + i] = 1
  })
  const fundo = medir(mar, n, m)
  // Fora do mapa continua como na beira dele: sem isso ela veria uma praia na moldura.
  const no = (x, y) => entre(Math.round(y / PASSO), 0, m - 1) * n + entre(Math.round(x / PASSO), 0, n - 1)
  const caixa = [-LONGE, -LONGE, L + LONGE, A + LONGE].map((v) => Math.round(v / PASSO) * PASSO)
  return marDasVoltas(voltasDaMalha(malhaDe(caixa, PASSO, (x, y) => Math.min(fundo[no(x, y)], conhecido[no(x, y)] ? LONGE : -1))))
}
