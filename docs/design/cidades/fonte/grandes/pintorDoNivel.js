/**
 * O PINTOR DO NÍVEL: o leito que aparece na seca e a película de água que cobre as ruas na cheia. A cheia entra depois das
 * ruas e antes das sombras: telhado, copa e muralha saem dela sem ninguém recortar nada.
 */
import { CORES_DA_AGUA, aguaEm } from '../agua.js'
import { comprimento, entre, mistura, ruido, sorte } from '../contas.js'
import { distanciaAoConvexo } from '../contornos.js'
import { LADO_DO_AZULEJO as S } from '../cena.js'
import { cadaPixel, suave } from '../pincel.js'
import { contasDoNivel } from './nivelDaAgua.js'

const [LAMA, SEIXO, SECO] = [[122, 104, 80], [156, 148, 132], [168, 148, 114]]
/** A água da cheia traz barro e luz: mais clara e leitosa que a do rio. */
const LEITOSA = [150, 200, 206]
const ESPUMA = [240, 243, 236]
/** O que boia: uma coisa em cada casa desta malha, quando o sorteio manda. */
const [MALHA_DO_QUE_BOIA, BOIAM] = [8, 0.3]

export function criarPintorDoNivel({ cor, prof, parada, escurecer }) {
  let contas = null
  let agua = null
  return { trocarCena, recuo: () => (contas && contas.seca ? contas.recuo : null), pintarLeito, alagar }

  function trocarCena(cena) {
    agua = cena.agua || null
    contas = cena.nivel ? contasDoNivel(cena.nivel, Boolean(agua)) : null
  }

  function pintarLeito(T) {
    if (!contas || !contas.seca || !agua) return
    const { passo } = T
    const fina = entre(1.5 - passo * 3.5, 0, 1)
    const daPoca = CORES_DA_AGUA.find((v) => v.id === agua.cor).tom.map((v, k) => v * 0.8 + [22, 14, 4][k])
    for (let py = 0, q = 0; py < S; py += 1) {
      const y = T.y0 + (py + 0.5) * passo
      for (let px = 0; px < S; px += 1, q += 1) {
        const x = T.x0 + (px + 0.5) * passo
        const d0 = aguaEm(agua.campo, x, y)
        if (d0 < -0.5) continue
        const acima = -prof[q]
        if (acima < -0.1 || contas.recuo(x, y) < 0.05) continue
        const c = q * 3
        const largo = ruido(x * 0.24 + 3, y * 0.24)
        const cobre = suave(-0.5, 0.5, d0 + largo) * suave(-0.1, 0.35, acima)
        if (cobre <= 0) continue
        // Poça nos fundos, lama rachada em volta, seixo e areia seca nas beiras.
        const poca = suave(0.17, 0.25, ruido(x * 0.13 + 31, y * 0.13) + entre(d0 / 40, 0, 0.12) - suave(3, 12, acima) * 0.03)
        const seco = suave(1.5, 7, acima + largo * 5)
        const rasga = Math.min(Math.abs(ruido(x * 0.95, y * 0.95)), Math.abs(ruido(x * 1.3 + 50, y * 1.3 + 7)))
        const racha = (1 - suave(0.012, 0.045, rasga)) * 0.34 * fina * (1 - seco * 0.6)
        const pedra = seixo(x, y)
        const luz = (0.94 + largo * 0.24 + ruido(x * 4, y * 4) * 0.12) * (1 - racha)
        for (let k = 0; k < 3; k += 1) {
          const chao = mistura(mistura(LAMA[k], SECO[k], seco) * luz, SEIXO[k] * pedra.luz, pedra.cobre * (0.4 + seco * 0.6))
          const molhado = chao * (1 - 0.22 * (1 - suave(0, 1.4, acima)))
          cor[c + k] = mistura(cor[c + k], mistura(molhado, daPoca[k], poca * 0.85), cobre)
          // Por cima do leito o véu das ondas não passa.
          parada[c + k] = -999
        }
      }
    }
  }

  /** Uma pedra redonda por casinha da malha, com a luz dela. */
  function seixo(x, y) {
    const [i, j] = [Math.floor(x / 0.8), Math.floor(y / 0.8)]
    const h = sorte(81, i, j)
    if (h > 0.62) return { cobre: 0, luz: 1 }
    const r = 0.14 + h * 0.36
    const [dx, dy] = [x - (i + 0.5) * 0.8 - (h * 7 % 1 - 0.5) * 0.24, y - (j + 0.5) * 0.8 - (h * 13 % 1 - 0.5) * 0.24]
    const d = comprimento(dx, dy * 1.2)
    return { cobre: 1 - suave(r - 0.07, r, d), luz: 0.9 + h * 0.3 - ((dx + dy) / r) * 0.16 }
  }

  /** Devolve se havia água por cima do chão neste azulejo. */
  function alagar(T) {
    if (!contas || !contas.cheia) return false
    const { passo } = T
    const fina = entre(1.5 - passo * 3.5, 0, 1)
    const { tom, ...demais } = CORES_DA_AGUA.find((v) => v.id === (agua ? agua.cor : 'rio')) || CORES_DA_AGUA[0]
    const raso = (demais.raso || tom.map((v) => v * 1.2)).map((v, k) => mistura(v, LEITOSA[k], 0.55))
    const fundo = (demais.fundo || tom).map((v, k) => mistura(v, LEITOSA[k] * 0.8, 0.42))
    let algo = false
    const funda = (x, y) => contas.fundura(x, y, agua ? aguaEm(agua.campo, x, y) : -20)
    // A linha de cima e o ponto da esquerda dizem quanto o chão desce ali: é o que dá a largura da espuma.
    const deCima = Float32Array.from({ length: S }, (_, px) => funda(T.x0 + (px + 0.5) * passo, T.y0 - 0.5 * passo))
    for (let py = 0, q = 0; py < S; py += 1) {
      const y = T.y0 + (py + 0.5) * passo
      let daEsquerda = funda(T.x0 - 0.5 * passo, y)
      for (let px = 0; px < S; px += 1, q += 1) {
        const x = T.x0 + (px + 0.5) * passo
        const f = funda(x, y)
        const desce = comprimento(f - daEsquerda, f - deCima[px]) / passo
        daEsquerda = deCima[px] = f
        if (f < -0.03) continue
        algo = true
        const c = q * 3
        const encharca = suave(-0.03, 0, f)
        if (f <= 0) {
          escurecer(c, encharca * 0.2)
          continue
        }
        const cobre = mistura(0.46, 0.93, suave(0, 0.42, f)) * suave(0, 0.006 + passo * 0.004, f)
        const t = suave(0.06, 0.8, f + ruido(x * 0.09, y * 0.09) * 0.3)
        // A correnteza escorre em fios compridos; a beira tem espuma e lixo miúdo.
        const torce = ruido(x * 0.16, y * 0.16) * 3
        const fio = suave(0.86, 1, 1 - Math.abs(ruido(x * 0.34 + torce, y * 0.9 + torce)) * 2) * suave(-0.12, 0.2, ruido(x * 0.12, y * 0.12)) * fina
        const beira = (1 - suave(0.2, 0.75 + passo * 0.8, Math.abs(f - 0.008 - ruido(x * 0.8, y * 0.8) * 0.01) / Math.max(desce, 0.005))) * suave(-0.2, 0.15, ruido(x * 0.6, y * 0.6))
        const luz = 1 + ruido(x * 0.07 + 5, y * 0.07) * 0.12 + ruido(x * 0.5, y * 0.8) * 0.05 + fio * 0.1
        for (let k = 0; k < 3; k += 1) {
          cor[c + k] = mistura(mistura(cor[c + k], mistura(raso[k], fundo[k], t) * luz, cobre), ESPUMA[k], beira * 0.75)
          parada[c + k] = cor[c + k]
        }
        prof[q] = Math.max(prof[q], f * 14)
      }
    }
    if (!algo) return false
    aoRedorDasCasas(T)
    if (passo < 0.3) boiar(T)
    return true
  }

  /** A água bate na parede: um fio claro em volta de cada casa. */
  function aoRedorDasCasas(T) {
    for (const t of T.telhados) {
      const [x, y] = [(t.cantos[0][0] + t.cantos[2][0]) / 2, (t.cantos[0][1] + t.cantos[2][1]) / 2]
      if (contas.fundura(x, y, -4) < 0.03) continue
      const xs = t.cantos.map((p) => p[0])
      const ys = t.cantos.map((p) => p[1])
      cadaPixel(T, [Math.min(...xs) - 0.8, Math.min(...ys) - 0.8, Math.max(...xs) + 0.8, Math.max(...ys) + 0.8], (q, px, py) => {
        const d = -distanciaAoConvexo(t.cantos, px, py)
        if (d < 0 || d > 0.75) return
        const f = (1 - suave(0.08, 0.3 + ruido(px * 1.3, py * 1.3) * 0.5, d)) * suave(-0.3, 0.1, ruido(px * 0.9, py * 0.9)) * 0.7
        for (let k = 0; k < 3; k += 1) {
          cor[q * 3 + k] = mistura(cor[q * 3 + k], ESPUMA[k], f)
          parada[q * 3 + k] = cor[q * 3 + k]
        }
      })
    }
  }

  function boiar(T) {
    const l = MALHA_DO_QUE_BOIA
    for (let i = Math.floor(T.caixa[0] / l); i <= Math.floor(T.caixa[2] / l); i += 1) for (let j = Math.floor(T.caixa[1] / l); j <= Math.floor(T.caixa[3] / l); j += 1) {
      const h = sorte(82, i, j)
      if (h > BOIAM) continue
      const [x, y] = [(i + 0.2 + ((h * 41) % 1) * 0.6) * l, (j + 0.2 + ((h * 97) % 1) * 0.6) * l]
      if (contas.fundura(x, y, agua ? aguaEm(agua.campo, x, y) : -20) < 0.12) continue
      const giro = h * 60
      const barril = h < BOIAM * 0.35
      const [a, b] = barril ? [0.4, 0.3] : [0.5 + ((h * 17) % 1) * 0.7, 0.13 + ((h * 29) % 1) * 0.1]
      const [co, si] = [Math.cos(giro), Math.sin(giro)]
      cadaPixel(T, [x - 1.6, y - 1.6, x + 1.6, y + 1.6], (q, px, py) => {
        const [u, v] = [(px - x) * co + (py - y) * si, (py - y) * co - (px - x) * si]
        const d = Math.max(Math.abs(u) - a, Math.abs(v) - b)
        const c = q * 3
        const roda = (1 - suave(0.05, 0.3, d)) * suave(-0.02, 0.05, d) * 0.5
        const cobre = 1 - suave(-T.passo * 0.6, T.passo * 0.6, d)
        const luz = 1.05 - (v / b) * 0.2 - (barril && Math.abs(Math.abs(u) - 0.22) < 0.05 ? 0.4 : 0)
        for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(mistura(cor[c + k], ESPUMA[k], roda), [142, 108, 72][k] * luz, cobre)
      })
    }
  }
}
