/** O PINTOR DO CHÃO DA CIDADE: por cima do terreno em volta, só onde a cidade é, com a passagem de um para o outro. */
import { LADO_DO_AZULEJO as S } from '../cena.js'
import { entre, mistura, ruido } from '../contas.js'
import { suave } from '../pincel.js'
import { dentroEm, qualEm } from './areaDaCidade.js'

/** Que cor a rua pega em cada chão, e quanto. A primeira é o chão de fora, a segunda a grama: ali ela fica como é. */
const TINTA_DA_RUA = [null, null, [176, 148, 112, 0.3], [222, 194, 150, 0.46], [98, 96, 106, 0.72], [164, 160, 152, 0.4], [186, 176, 158, 0.42], [118, 130, 144, 0.84], [214, 220, 228, 0.34], [112, 105, 104, 0.7]]
/** Quanto do chão o vento e os pés levam para cima da rua. */
const POEIRA = [0, 0.35, 0.6, 0.85, 0.7, 0.3, 0.12, 0, 0.8, 0.75]
/** Nestes a rua é quase da cor do chão: um fio escuro na beira separa os dois. */
const COM_MEIO_FIO = [0, 0, 0, 0, 0.16, 0.26, 0.3, 0.42, 0.06, 0.2]

export function criarPintorDoSolo({ cor, daRua, materiais }) {
  let solo = null
  let hora = 'dia'
  /** O número do chão de cada pixel e quanto dele se vê; e a cor dele, que a rua empresta para a poeira. */
  const [qualDaqui, quanto, guardada] = [new Uint8Array(S * S), new Float32Array(S * S), new Float32Array(S * S * 3)]
  const brasa = new Float32Array(S * S)
  let tem = false
  return { trocarCena, pintarChao, pintarRuas, dentro, acender }

  function trocarCena(cena) {
    solo = cena.solo || null
    hora = cena.hora || (cena.noite ? 'noite' : 'dia')
  }

  /** Que chãos aparecem neste azulejo. Azulejo só de campo não faz conta nenhuma. */
  function chaosDoAzulejo(T) {
    const { L, A, K, d } = solo.area
    const quais = new Set()
    const longe = -(solo.area.abre + 1.4) * 8
    for (let j = Math.max(0, Math.floor(T.y0) - 3); j <= Math.min(A - 1, T.caixa[3] + 3); j += 1) for (let i = Math.max(0, Math.floor(T.x0) - 3); i <= Math.min(L - 1, T.caixa[2] + 3); i += 1) {
      const q = j * L + i
      if (K[q] && d[q] > longe) quais.add(K[q])
    }
    return quais
  }

  function pintarChao(T, pisadaEm) {
    quanto.fill(0)
    brasa.fill(0)
    const quais = chaosDoAzulejo(T)
    tem = quais.size > 0
    if (!tem) return
    materiais.abrir(T, quais, solo.onde, hora)
    const { area, chaos } = solo
    const { P } = materiais
    const { abre } = area
    // Na passagem suave as manchas são grandes, como tufo que avança; na seca só a beira treme.
    const manchas = suave(0.5, 6, abre)
    for (let py = 0, q = 0; py < S; py += 1) {
      const y = T.y0 + (py + 0.5) * T.passo
      for (let px = 0; px < S; px += 1, q += 1) {
        const x = T.x0 + (px + 0.5) * T.passo
        const v = dentroEm(area, x, y)
        if (v < -abre - 1.4) continue
        let a = 1
        if (v < abre + 1.4) {
          const n = ruido(x * 0.13, y * 0.13) * manchas * 0.8 + ruido(x * 0.45, y * 0.45) * 0.6 + ruido(x * 1.9, y * 1.9) * 0.36 + ruido(x * 6, y * 6) * 0.16
          a = suave(-0.2, 0.2, v / abre + n)
          if (a <= 0) continue
        }
        const [tx, ty] = [ruido(x * 0.8, y * 0.8) * 1.7 + ruido(x * 3.1, y * 3.1) * 0.7, ruido(x * 0.8 + 77, y * 0.8) * 1.7 + ruido(x * 3.1 + 77, y * 3.1) * 0.7]
        const qual = qualEm(area, x + tx, y + ty) || qualEm(area, x, y)
        if (!qual) continue
        materiais.pintar(qual, q, x, y, pisadaEm(x, y), chaos[qual])
        qualDaqui[q] = qual
        quanto[q] = a
        brasa[q] = materiais.saiu.brasa * a
        const c = q * 3
        for (let k = 0; k < 3; k += 1) cor[c + k] = guardada[c + k] = mistura(cor[c + k], P[k], a)
      }
    }
  }

  /** Quanto deste pixel é da cidade: o vento do deserto não enche de areia o chão que não é dela. */
  function dentro(q) {
    return tem ? quanto[q] : 0
  }

  /** De noite a brasa do chão de cinza continua acesa, menos onde há coisa por cima. `folha` tem a metade do lado do azulejo. */
  function acender(T, folha) {
    if (!tem || hora === 'dia' || hora === 'tarde') return
    for (let j = 0, n = 0; j < S; j += 2) for (let i = 0; i < S; i += 2, n += 4) {
      const q = j * S + i
      if (brasa[q] < 0.02 || Math.abs(cor[q * 3] - guardada[q * 3]) > 14) continue
      folha[n] += 235 * brasa[q]
      folha[n + 1] += 92 * brasa[q]
      folha[n + 2] += 22 * brasa[q]
    }
  }

  function pintarRuas(T) {
    if (!tem || !solo.ruas) return
    for (let py = 0, q = 0; py < S; py += 1) for (let px = 0; px < S; px += 1, q += 1) {
      const d = daRua[q]
      if (d > 0.35 || quanto[q] <= 0) continue
      const qual = qualDaqui[q]
      const tinta = TINTA_DA_RUA[qual]
      const c = q * 3
      if (tinta) {
        const luz = (cor[c] * 0.3 + cor[c + 1] * 0.59 + cor[c + 2] * 0.11) / 150
        const f = tinta[3] * quanto[q]
        for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], tinta[k] * luz, f)
      }
      const [x, y] = [T.x0 + px * T.passo, T.y0 + py * T.passo]
      const po = suave(-1.3, 0.05, d + ruido(x * 0.5, y * 0.5) * 1.3 + ruido(x * 2.6, y * 2.6) * 0.5) * POEIRA[qual] * quanto[q]
      if (po > 0) for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], guardada[c + k], entre(po, 0, 0.9))
      const fio = COM_MEIO_FIO[qual] * (1 - suave(0.02, 0.14 + T.passo * 0.5, Math.abs(d + 0.06))) * quanto[q]
      if (fio > 0) for (let k = 0; k < 3; k += 1) cor[c + k] *= 1 - fio
    }
  }
}
