/**
 * O PINTOR DA ROCHA: do campo para a massa de pedra. A altura de cada pixel é a do campo mais as dobras; a luz sai da
 * inclinação, e por isso a parede é um volume e não uma linha. Tudo em bytes, sem canvas.
 */
import { ALT, AMOSTRAS, BOCA, CANAIS, SOMBRA } from './campo.js'
import { LADO_DO_AZULEJO as S } from './cena.js'
import { TABELA, entre, ruido, suave } from './contas.js'

/** Um pixel a mais de cada lado de baixo: a inclinação se mede contra o vizinho. */
export const N = S + 1

const G = { fenda: 0, qual: 0 }
/** Gomos de pedra: em cada ponto, a calota mais alta entre as vizinhas. `G.fenda` diz quão longe está da emenda. */
export function gomo(x, y, s, curva) {
  const xf = Math.floor(x)
  const yf = Math.floor(y)
  let m = -9
  let m2 = -9
  let qual = 0
  for (let j = -1; j <= 1; j += 1) {
    for (let i = -1; i <= 1; i += 1) {
      const h = (((yf + j + s) & 255) << 8) | ((xf + i) & 255)
      const a = TABELA[h]
      const c = TABELA[(h + 40961) & 65535]
      const dx = x - xf - i - 0.5 - a * 0.75
      const dy = y - yf - j - 0.5 - TABELA[(h + 7919) & 65535] * 0.75
      const v = c * 0.5 + dx * a * 0.9 + dy * TABELA[(h + 5003) & 65535] * 0.9 - (dx * dx + dy * dy) * curva
      if (v > m) {
        m2 = m
        m = v
        qual = h
      } else if (v > m2) m2 = v
    }
  }
  G.fenda = m - m2
  G.qual = qual
  return m
}
export const fendaDoGomo = () => G.fenda
export const qualGomo = () => G.qual

/** Os canais do campo num azulejo, lisos (B-spline quadrática: a bilinear deixava ladrilhos à vista na rocha). */
export function lerCampo(campo, T, canais) {
  const { dados, L, A } = campo
  const { x0, y0, passo } = T
  const col = new Int32Array(N)
  const pesos = new Float32Array(N * 3)
  for (let i = 0; i < N; i += 1) {
    const u = entre((x0 + i * passo) * AMOSTRAS, 1, L - 1.01)
    const c = Math.floor(u)
    const a = u - c - 0.5
    col[i] = c - 1
    pesos[i * 3] = 0.5 * (0.5 - a) ** 2
    pesos[i * 3 + 1] = 0.75 - a * a
    pesos[i * 3 + 2] = 0.5 * (0.5 + a) ** 2
  }
  const c0 = col[0]
  const quantas = col[N - 1] - c0 + 3
  const linha = new Float32Array(quantas * CANAIS)
  for (let j = 0, q = 0; j < N; j += 1) {
    const v = entre((y0 + j * passo) * AMOSTRAS, 1, A - 1.01)
    const c = Math.floor(v)
    const b = v - c - 0.5
    const [w0, w1, w2] = [0.5 * (0.5 - b) ** 2, 0.75 - b * b, 0.5 * (0.5 + b) ** 2]
    const [o0, o1, o2] = [((c - 1) * L + c0) * CANAIS, (c * L + c0) * CANAIS, (Math.min(A - 1, c + 1) * L + c0) * CANAIS]
    for (let k = 0; k < quantas * CANAIS; k += 1) linha[k] = dados[o0 + k] * w0 + dados[o1 + k] * w1 + dados[o2 + k] * w2
    for (let i = 0; i < N; i += 1, q += 1) {
      const o = (col[i] - c0) * CANAIS
      const p0 = pesos[i * 3]
      const p1 = pesos[i * 3 + 1]
      const p2 = pesos[i * 3 + 2]
      for (let k = 0; k < CANAIS; k += 1) canais[k][q] = linha[o + k] * p0 + linha[o + CANAIS + k] * p1 + linha[o + CANAIS * 2 + k] * p2
    }
  }
}

/**
 * As dobras: soma à altura do campo o enrugado da pedra. Escreve em `R`:
 *   h     a altura final
 *   massa quanto o pixel é pedra (parede ou degrau), 0 a 1
 *   topo  quanto é o topo plano da rocha
 *   fenda 0 na emenda de duas dobras, 1 longe dela
 *   tom   o tom desta camada de pedra, -0,5 a 0,5
 */
export function enrugar(T, canais, R, { enrugada, s }) {
  const [alt, dentro, degrau] = canais
  const boca = canais[BOCA]
  const { x0, y0, passo, px } = T
  // De longe as dobras pequenas viram chuvisco: somem aos poucos.
  const media = entre((px - 5) / 12, 0, 1)
  const fina = entre((px - 14) / 30, 0, 1)
  const forca = 0.35 + enrugada * 1.0
  for (let j = 0, q = 0; j < N; j += 1) {
    const y = y0 + j * passo
    for (let i = 0; i < N; i += 1, q += 1) {
      const x = x0 + i * passo
      const d = dentro[q]
      const a = alt[q]
      const rocha = suave(-0.05, 0.08, d)
      const topo = rocha && suave(3.25, 3.86, a)
      // As dobras seguem rocha adentro, mais rasas: parar de repente na borda daria cara de massinha.
      const face = rocha * (1 - topo * 0.66)
      const b = boca[q]
      const poco = b < 0.2 ? suave(0.12, -0.12, b) : 0
      const queda = poco && poco * suave(0.12, 0.6, degrau[q])
      const f = Math.max(face, degrau[q] * 0.75)
      // Rocha adentro só a forma grande: o detalhe fino some aos poucos ali, onde não se vê e é a maior parte do mapa.
      const perto = suave(0.9, 0.5, topo)
      let h = a * 0.5
      let fenda = 1
      let tom = 0
      if (f > 0.01) {
        const n1 = ruido(x * 0.7 + s, y * 0.7 + 40)
        const n2 = ruido(x * 0.7 + 70, y * 0.7 + s)
        const n3 = ruido(x * 1.9 + 9, y * 1.9 + s)
        const wx = x + n1 * 1.3 + n3 * 0.35
        const wy = y + n2 * 1.3 - n3 * 0.35
        const g1 = gomo(wx * 0.8, wy * 0.8, s, 0.9)
        const f1 = G.fenda
        const b1 = TABELA[(G.qual * 31 + 77) & 65535]
        // As camadas seguem a altura, mas cada bloco tem as suas: a pedra parece quebrada e dobrada, nunca uma curva de nível.
        const c = a * 1.5 + b1 * 3.2 + n1 * 1.6 + n3 * 1.1 + g1 * 1.4
        const camada = Math.floor(c)
        const p = c - camada
        const quina = p < 0.22 ? (p / 0.22) * (p / 0.22) * (3 - (2 * p) / 0.22) : 1
        tom = TABELA[(camada * 7919 + G.qual * 13) & 65535]
        let g2 = 0
        let f2 = 1
        let vinco = 0
        if (media > 0) {
          g2 = gomo(wx * 2.3 + g1 * 1.2 + tom * 5, wy * 2.3 + n2, s + 91, 0.8)
          f2 = G.fenda
          if (perto) vinco = Math.abs(ruido(wx * 3.1 + tom * 7, wy * 3.1 + g2)) * 0.3 + (fina ? Math.abs(ruido(wx * 7.3 + g2 * 2, wy * 7.3)) * 0.12 * fina : 0)
          vinco *= perto
        }
        const grao = fina && perto ? (ruido(x * 13, y * 13) * 0.022 + ruido(x * 27 + 5, y * 27) * 0.012) * perto : 0
        h += (g1 * 0.42 + (quina - p) * 0.24 + g2 * 0.3 * media + vinco * media + grao * fina) * f * forca
        fenda = Math.min(1, f1 * 3 + 0.62, f2 * 2.6 + 0.3 + (1 - media))
        if (queda > 0) {
          // Cada queda do poço é riscada de cima a baixo: o risco nasce num ponto da boca e desce reto. O patamar fica liso.
          const gx = (boca[i < N - 1 ? q + 1 : q] - boca[i < N - 1 ? q : q - 1]) / passo
          const gy = (boca[j < N - 1 ? q + N : q] - boca[j < N - 1 ? q : q - N]) / passo
          // No meio de um buraco estreito as duas beiras empatam e não há um "para baixo" só: ali o risco se apaga.
          const cai = Math.sqrt(gx * gx + gy * gy) || 1
          const anda = Math.max(b, -1.1) / cai
          const [bx, by] = [x - gx * anda, y - gy * anda]
          const risco = (ruido(bx * 2.1 + 11, by * 2.1) * 0.55 + ruido(bx * 5.2, by * 5.2 + 23) * 0.5) * suave(0.5, 0.95, cai)
          h += risco * (0.5 + 0.35 * suave(-2.4, -3, a)) * queda * media
          fenda = Math.min(fenda, 0.74 + risco * 1.5 + (1 - queda))
        }
      }
      if (topo > 0) {
        // O topo é laje gasta: quase lisa, com uma trinca aqui e outra ali.
        const longo = ruido(x * 0.3 + s, y * 0.3 + 70)
        let trinca = 0
        if (longo > 0.02) {
          gomo(x * 0.34 + ruido(x * 0.8, y * 0.8) * 0.5, y * 0.34 + ruido(x * 0.8 + 50, y * 0.8) * 0.5, s + 7, 0.6)
          trinca = suave(0.035, 0, G.fenda) * suave(0.02, 0.2, longo)
        }
        h += (ruido(x * 0.9, y * 0.9 + s) * 0.16 + ruido(x * 3.1, y * 3.1) * 0.035 * media - trinca * 0.1 * media) * topo
        fenda = Math.min(fenda, 1 - trinca * 0.6)
      }
      R.h[q] = h
      R.massa[q] = Math.max(f, rocha)
      R.topo[q] = topo
      R.fenda[q] = fenda
      R.tom[q] = tom
    }
  }
}

/** Quantas quinas tem uma pedra solta. */
const QUINAS = 7
const planos = new Float32Array(QUINAS * 4)

/**
 * Uma pedra solta, lapidada no próprio relevo: a altura dela entra em `R.h`, e a mesma luz da parede a pinta. Antes,
 * a sombra dela cai no que já está ali.
 */
export function porPedra(T, canais, R, { x, y, r, jeito }) {
  const { x0, y0, passo, px } = T
  const sombra = canais[SOMBRA]
  const alt = canais[ALT]
  const [cx, cy, raio] = [(x - x0) * px, (y - y0) * px, r * px]
  const longe = raio * 1.9 + 1
  if (cx + longe < 0 || cy + longe < 0 || cx - longe > N || cy - longe > N) return
  const acaso = (k) => TABELA[(jeito * 31 + k * 977) & 65535] + 0.5
  const giro = acaso(1) * 3.14
  const [ex, ey] = [Math.cos(giro), Math.sin(giro)]
  const achata = 0.66 + acaso(2) * 0.34
  for (let k = 0; k < QUINAS; k += 1) {
    const a = ((k + (acaso(10 + k) - 0.5) * 0.7) / QUINAS) * Math.PI * 2
    planos[k * 4] = Math.cos(a)
    planos[k * 4 + 1] = Math.sin(a)
    planos[k * 4 + 2] = r * (0.8 + acaso(20 + k) * 0.22)
    planos[k * 4 + 3] = 0.7 + acaso(30 + k) * 1.5
  }
  const [tx, ty] = [(acaso(3) - 0.5) * 0.5, (acaso(4) - 0.5) * 0.5]
  const teto = r * (0.5 + acaso(5) * 0.25)
  const tom = acaso(6) - 0.5
  const grande = raio > 10
  const [desce, passa] = [r * 0.42 * 0.537 * px, r * 0.42 * 0.844 * px]
  const j1 = Math.min(N, Math.ceil(cy + longe))
  const i1 = Math.min(N, Math.ceil(cx + longe))
  for (let j = Math.max(0, Math.floor(cy - longe)); j < j1; j += 1) {
    for (let i = Math.max(0, Math.floor(cx - longe)); i < i1; i += 1) {
      const q = j * N + i
      const s = suave(1.3, 0.62, Math.sqrt((i - cx - desce) ** 2 + (j - cy - passa) ** 2) / raio) * 0.92
      const [dx, dy] = [(i - cx) / px, (j - cy) / px]
      const u = dx * ex + dy * ey
      const v = (dy * ex - dx * ey) / achata
      let alto = teto + u * tx + v * ty
      let beira = 9
      for (let k = 0; k < QUINAS; k += 1) {
        const e = planos[k * 4 + 2] - u * planos[k * 4] - v * planos[k * 4 + 1]
        if (e < beira) beira = e
        if (e * planos[k * 4 + 3] < alto) alto = e * planos[k * 4 + 3]
      }
      if (beira <= 0) {
        if (s > sombra[q]) sombra[q] = s
        continue
      }
      if (grande) {
        const [wx, wy] = [x0 + i * passo, y0 + j * passo]
        alto += (Math.abs(ruido(wx * 4.1, wy * 4.1 + jeito)) * 0.22 + ruido(wx * 12, wy * 12) * 0.06) * r
      }
      R.h[q] = alt[q] * 0.5 + alto
      R.massa[q] = 1
      R.topo[q] = 0
      R.fenda[q] = suave(-0.02, 0.09 * r + 0.02, beira)
      R.tom[q] = tom
      R.solta[q] = 1
      sombra[q] = Math.min(sombra[q], 0.35)
    }
  }
}
