/**
 * O CLIMA: temperatura pela latitude e pela altura, e chuva pelo vento. O vento bebe no mar, chove ao subir a serra e chega
 * seco do outro lado; é daí que saem o deserto atrás da cordilheira e a selva na costa de frente para o vento.
 */
import type { EscolhasDoMundo, GestoDoMundo, IdDoBioma } from '../../types/mapa/mundo'
import type { Ruido, Sorte } from './base'
import type { ChaoPreso, Clima, Lembranca } from './tipos'
import { ALT, GROSSA, LARG, amostra, entre, misto, noTraco, sorte, suave } from './base'
import { climaDasMatas } from './pedacos'

/** `t` e `u`: a temperatura e a umidade que o clima pintado à mão põe no chão. O mar não se pinta. */
export const BIOMAS: readonly { id: IdDoBioma; nome: string; t: number; u: number }[] = [
  { id: 'mar', nome: 'Mar', t: 0, u: 0 }, { id: 'gelo', nome: 'Gelo', t: -16, u: 0.4 }, { id: 'tundra', nome: 'Tundra', t: -3, u: 0.4 }, { id: 'taiga', nome: 'Taiga', t: 4, u: 0.6 },
  { id: 'mata', nome: 'Mata', t: 13, u: 0.65 }, { id: 'pradaria', nome: 'Pradaria', t: 14, u: 0.35 }, { id: 'savana', nome: 'Savana', t: 25, u: 0.35 }, { id: 'deserto', nome: 'Deserto', t: 29, u: 0.08 },
  { id: 'selva', nome: 'Selva', t: 27, u: 0.9 }, { id: 'pantano', nome: 'Pântano', t: 19, u: 0.95 }, { id: 'magica', nome: 'Floresta mágica', t: 14, u: 0.7 }, { id: 'cinzas', nome: 'Terra de cinzas', t: 26, u: 0.2 },
]
/** O número de cada bioma: a posição dele em `BIOMAS`. */
export const N: Record<IdDoBioma, number> = { mar: 0, gelo: 1, tundra: 2, taiga: 3, mata: 4, pradaria: 5, savana: 6, deserto: 7, selva: 8, pantano: 9, magica: 10, cinzas: 11 }

export function latitudes(e: EscolhasDoMundo): [number, number] {
  if (e.tamanho === 'mundi') return [86, -82]
  const c = (e.calor - 0.5) * 34
  return [66 - c, 9 - c]
}
export const latitudeEm = (e: EscolhasDoMundo, y: number): number => { const [a, b] = latitudes(e); return misto(a, b, y / ALT) }

export function fazerClima(semente: number, e: EscolhasDoMundo, terra: Float32Array, altura: Float32Array, ruido: Ruido, gestos: readonly GestoDoMundo[], limpo: Lembranca | null = null, antes: Lembranca | null = null, preso: Omit<ChaoPreso, 'dono'> | null = null): Clima {
  const { w, h, passo } = GROSSA
  const s = sorte(semente ^ 0x51f3)
  const T = new Float32Array(w * h), U = new Float32Array(w * h), bioma = new Uint8Array(w * h)

  // O vento numa malha de 18 u: o ar anda, bebe no mar e chove na terra, mais forte onde o chão sobe.
  const M = { passo: 18, w: LARG / 18, h: ALT / 18 }
  const agua = new Float32Array(M.w * M.h), alto = new Float32Array(M.w * M.h), chuva = new Float32Array(M.w * M.h)
  for (let y = 0; y < M.h; y += 1) for (let x = 0; x < M.w; x += 1) {
    const k = (y * 3 + 1) * w + x * 3 + 1
    agua[y * M.w + x] = terra[k] === 0 ? 1 : 0; alto[y * M.w + x] = terra[k] ? altura[k] : 0
  }
  let q = new Float32Array(M.w * M.h).fill(0.6), q2 = new Float32Array(M.w * M.h)
  const vx = new Float32Array(M.h), vy = new Float32Array(M.h)
  for (let y = 0; y < M.h; y += 1) {
    const lat = latitudeEm(e, (y + 0.5) * M.passo), a = Math.abs(lat)
    vx[y] = a < 30 ? -1 : a < 62 ? 1 : -0.8
    vy[y] = (a < 30 ? 0.45 : -0.35) * Math.sign(lat || 1)
  }
  for (let v = 0; v < 90; v += 1) {
    for (let y = 0; y < M.h; y += 1) for (let x = 0; x < M.w; x += 1) {
      const k = y * M.w + x, fx = entre(x - vx[y], 0, M.w - 1), fy = entre(y - vy[y], 0, M.h - 1)
      const i = Math.floor(fx), j = Math.floor(fy), i1 = Math.min(M.w - 1, i + 1), j1 = Math.min(M.h - 1, j + 1), u = fx - i, t = fy - j
      let ar = (q[j * M.w + i] * (1 - u) + q[j * M.w + i1] * u) * (1 - t) + (q[j1 * M.w + i] * (1 - u) + q[j1 * M.w + i1] * u) * t
      if (agua[k]) ar += (1 - ar) * 0.22
      else { const sobe = Math.max(0, alto[k] - alto[j * M.w + i]) / 1000, cai = Math.min(ar, ar * (0.045 + sobe * 0.34)); ar -= cai * 0.62; if (v > 60) chuva[k] += cai / 29 }
      q2[k] = ar
    }
    const troca = q; q = q2; q2 = troca
  }

  const deserto = e.grandeDeserto ? pontoQuente(s, e, terra, altura) : null
  for (let y = 0; y < h; y += 1) {
    const py = (y + 0.5) * passo, lat = latitudeEm(e, py), a = Math.abs(lat)
    for (let x = 0; x < w; x += 1) {
      const k = y * w + x, px = (x + 0.5) * passo
      const r = ruido.fbm(px / 190 + 7, py / 190, 4), r2 = ruido.fbm(px / 120, py / 120 + 60, 4)
      T[k] = 31 - 56 * (a / 90) ** 1.3 + (e.calor - 0.5) * (e.tamanho === 'mundi' ? 18 : 6) + r * 7 - Math.max(0, altura[k] - 300) * 0.0052
      let u = amostra(chuva, M, px, py) * 17 + 0.05
      u = u / (1 + u * 0.5) + 0.13 + r2 * 0.4 + (e.umidade - 0.5) * 0.62 - 0.17 * Math.exp(-(((a - 26) / 11) ** 2)) + 0.2 * Math.exp(-((a / 12) ** 2))
      if (deserto) { const d = Math.hypot((px - deserto.x) / deserto.rx, (py - deserto.y) / deserto.ry) + r2 * 0.5; if (d < 1.15) { const q3 = suave(1.15, 0.75, d); u = misto(u, 0.02, q3); T[k] = Math.max(T[k], misto(T[k], 26, q3)) } }
      U[k] = entre(u, 0, 1)
    }
  }
  const magica = e.florestaMagica ? pontoMagico(s, terra, altura, T) : null
  for (let k = 0; k < bioma.length; k += 1) {
    if (!terra[k]) continue
    bioma[k] = classificar(T[k], U[k])
    if (magica) { const px = (k % w) * passo, py = Math.floor(k / w) * passo; if (Math.hypot(px - magica.x, (py - magica.y) * 1.2) < magica.r * (1 + ruido.fbm(px / 60, py / 60, 3) * 0.9)) bioma[k] = N.magica }
  }
  if (preso) for (let k = 0; k < bioma.length; k += 1) { const era = preso.de[k]; if (era >= 0 && terra[k] > 0 === preso.bioma[era] > 0) { T[k] = preso.T[era]; U[k] = preso.U[era]; bioma[k] = preso.bioma[era] } }
  const vestir = (k: number, alvo: number): void => { const b = BIOMAS[alvo]; bioma[k] = alvo; T[k] = b.t - Math.max(0, altura[k] - 300) * 0.0052 * (b.t > -10 ? 1 : 0); U[k] = b.u }
  climaDasMatas(gestos, limpo, antes, terra, bioma, (id) => N[id])?.forEach((alvo, k) => { if (alvo >= 0 && alvo !== bioma[k]) vestir(k, alvo) })
  // O clima pintado à mão manda no da conta, com a beira esgarçada pelo mesmo ruído.
  for (const g of gestos) if (g.tipo === 'clima') {
    const alvo = N[g.bioma]
    noTraco(g.pts, g.raio * 1.4, GROSSA, (k, d) => {
      if (!terra[k]) return
      const px = (k % w) * passo, py = Math.floor(k / w) * passo
      if (d < g.raio * (1 + ruido.fbm(px / 48, py / 48, 3) * 0.8)) vestir(k, alvo)
    })
  }
  return { T, U, bioma }
}

function classificar(t: number, u: number): number {
  if (t < -6.5) return N.gelo
  if (t < -1.5) return N.tundra
  if (t < 5.5) return u > 0.3 ? N.taiga : t < 2 ? N.tundra : N.pradaria
  if (t < 19.5) return u < 0.15 ? N.deserto : u < 0.4 ? N.pradaria : N.mata
  return u < 0.21 ? N.deserto : u < 0.44 ? N.savana : u < 0.62 ? N.mata : N.selva
}

/** O chão plano mais longe do mar na faixa quente: é onde um grande deserto se explica sozinho. */
function pontoQuente(s: Sorte, e: EscolhasDoMundo, terra: Float32Array, altura: Float32Array) {
  const { w, h, passo } = GROSSA
  let melhor: { nota: number; x: number; y: number } | null = null
  for (let i = 0; i < 260; i += 1) {
    const x = s.inteiro(8, w - 9), y = s.inteiro(8, h - 9), k = y * w + x
    if (!terra[k] || altura[k] > 1500) continue
    const lat = Math.abs(latitudeEm(e, y * passo)), nota = terra[k] * 0.9 - Math.abs(lat - 27) * 5
    if (!melhor || nota > melhor.nota) melhor = { nota, x: x * passo, y: y * passo }
  }
  return melhor && { x: melhor.x, y: melhor.y, rx: s.entre(220, 300), ry: s.entre(130, 180) }
}
function pontoMagico(s: Sorte, terra: Float32Array, altura: Float32Array, T: Float32Array) {
  const { w, h, passo } = GROSSA
  for (let i = 0; i < 300; i += 1) {
    const x = s.inteiro(8, w - 9), y = s.inteiro(8, h - 9), k = y * w + x
    if (terra[k] > 40 && altura[k] < 900 && T[k] > 5 && T[k] < 22) return { x: x * passo, y: y * passo, r: s.entre(62, 92) }
  }
  return null
}
