/**
 * O QUE SE VÊ EM CIMA de cada corpo e em cada piso, ponto a ponto. Cada função escreve a cor em `P` (`P[3]` é quanto
 * cobre). `u` e `v` são o lugar dentro da peça, a partir do meio dela; `dentro`, quanto falta para a beira; `passo`,
 * quantos quadrados cabem num pixel: o detalhe que não cabe nele vira a média, para não cintilar de longe.
 */
import { entre, ruido, sorte } from '../contas.js'
import { suave } from '../pincel.js'

/** Quanto do pixel um risco de meia largura `meia` cobre, a `d` do eixo dele. */
export const risco = (d, meia, passo) => {
  const m = Math.max(meia, passo * 0.5)
  return entre((m - Math.abs(d)) / passo + 0.5, 0, 1) * (meia / m)
}
/** O mesmo, com o risco repetido a cada `periodo`. */
export const riscos = (v, periodo, meia, passo) => (passo > periodo * 0.45 ? (2 * meia) / periodo : risco((v / periodo - Math.round(v / periodo)) * periodo, meia, passo))
const tinta = (P, r, g, b, luz) => {
  P[0] = r * luz
  P[1] = g * luz
  P[2] = b * luz
  P[3] = 1
}
const por = (P, r, g, b, a) => {
  P[0] += (r - P[0]) * a
  P[1] += (g - P[1]) * a
  P[2] += (b - P[2]) * a
}
const vezes = (P, k) => {
  P[0] *= k
  P[1] *= k
  P[2] *= k
}
const suja = (x, y) => 1 + ruido(x * 0.7, y * 0.7) * 0.09 + ruido(x * 2.6, y * 2.6) * 0.06
const deJeito = (c, k) => sorte(c.jeito, k)

export const TOPOS = {
  laje(P, c, u, v, dentro, x, y, passo) {
    const [r, g, b] = c.tom
    tinta(P, r, g, b, suja(x, y))
    // As faixas da manta, uma mancha de água parada e um remendo por laje.
    vezes(P, 1 - 0.06 * riscos((c.jeito & 1 ? u : v) + 0.4, 1.5, 0.05, passo))
    const [mx, my] = [(deJeito(c, 1) - 0.5) * c.w * 0.6, (deJeito(c, 2) - 0.5) * c.d * 0.6]
    const poca = Math.hypot((u - mx) * 0.8, v - my) + ruido(x * 1.3, y * 1.3) * 0.9
    vezes(P, 1 - 0.1 * (1 - suave(0.5, 1.1, poca)))
  },
  crua(P, c, u, v, dentro, x, y, passo) {
    tinta(P, 178, 170, 156, suja(x, y))
    por(P, 120, 112, 100, 0.5 * Math.max(riscos(u, 2.6, 0.12, passo), riscos(v, 2.6, 0.12, passo)))
    // Os ferros de espera nas quinas da malha e o vão da escada.
    const ferro = Math.hypot(u - Math.round(u / 2.6) * 2.6, v - Math.round(v / 2.6) * 2.6)
    por(P, 118, 74, 56, 0.9 * risco(ferro, 0.16, passo))
    if (Math.abs(u) < 1.2 && Math.abs(v - c.d * 0.2) < 0.9) vezes(P, 0.42)
  },
  galpao(P, c, u, v, dentro, x, y, passo) {
    const [r, g, b] = c.tom
    const deitado = c.w >= c.d
    const [ao, at] = deitado ? [u, v] : [v, u]
    const meia = (deitado ? c.d : c.w) / 2
    // Duas águas baixas: a que olha para o sol é mais clara.
    tinta(P, r, g, b, suja(x, y) * (at < 0 ? 1.07 : 0.92) * (1 - 0.05 * Math.abs(at / meia)))
    vezes(P, 1 - 0.13 * riscos(ao, 0.42, 0.07, passo))
    por(P, 214, 210, 198, 0.6 * risco(at, 0.12, passo))
    // Telha translúcida a cada tanto e a ferrugem que escorre.
    if (Math.abs(Math.abs(at) - meia * 0.5) < meia * 0.24) por(P, 206, 212, 204, 0.62 * riscos(ao + 1.3, 4.4, 0.36, passo))
    por(P, 150, 98, 70, 0.28 * entre(ruido(ao * 1.7, at * 0.35) * 2.4 - 0.35, 0, 1))
  },
  zinco(P, c, u, v, dentro, x, y, passo) {
    TOPOS.galpao(P, c, u, v, dentro, x, y, passo)
  },
  serrote(P, c, u, v, dentro, x, y, passo) {
    const [r, g, b] = c.tom
    const dente = 2.45
    const f = (u + c.w / 2) / dente
    const s = f - Math.floor(f)
    // Cada dente: a telha que sobe e a fita de vidro de pé, virada para o mesmo lado.
    if (s > 0.74) {
      tinta(P, 104, 128, 138, 0.86 + 0.3 * (s - 0.74) + ruido(x * 3, y * 3) * 0.12)
      por(P, 60, 74, 82, 0.6 * riscos(v, 1.1, 0.05, passo))
    } else {
      tinta(P, r, g, b, (1.12 - s * 0.36) * suja(x, y))
      vezes(P, 1 - 0.1 * riscos(v, 0.45, 0.07, passo))
    }
    if (passo < 0.4) vezes(P, 1 - 0.3 * risco((s < 0.5 ? s : s - 1) * dente, 0.07, passo))
  },
  vidro(P, c, u, v, dentro, x, y, passo) {
    const [r, g, b] = c.tom
    const brilho = 1 + 0.22 * Math.sin((u * 0.8 + v * 1.1) * 0.9 + deJeito(c, 1) * 6) * 0.7 + ruido(x * 0.8, y * 0.8) * 0.12
    tinta(P, r, g, b, brilho)
    const caixilho = Math.max(riscos(u, 1.25, 0.05, passo), riscos(v, 1.25, 0.05, passo))
    por(P, 206, 212, 208, 0.55 * caixilho)
    if (dentro < 0.24) por(P, 196, 198, 192, 0.8)
  },
  solar(P, c, u, v, dentro, x, y, passo) {
    const [r, g, b] = c.tom
    tinta(P, r, g, b, 1 + (u * 0.03 - v * 0.05) + 0.1 * Math.sin(u * 1.1 + v))
    por(P, 146, 162, 180, 0.5 * Math.max(riscos(u, 0.75, 0.035, passo), riscos(v, 0.52, 0.035, passo)))
    if (dentro < 0.07) por(P, 190, 194, 194, 0.85)
  },
  ar(P, c, u, v, dentro, x, y, passo) {
    tinta(P, 178, 178, 172, suja(x, y))
    const r = Math.hypot(u, v)
    const meia = Math.min(c.w, c.d) * 0.36
    por(P, 86, 90, 92, 0.8 * entre((meia - r) / passo + 0.5, 0, 1))
    if (r < meia && passo < 0.12) por(P, 150, 152, 150, 0.7 * (Math.cos(Math.atan2(v, u) * 5 + c.jeito) > 0.3 ? 1 : 0))
  },
  ventoinha(P, c, u, v, dentro, x, y, passo) {
    tinta(P, c.tom[0], c.tom[1], c.tom[2], 1)
    const r = Math.hypot(u, v)
    if (r < c.w * 0.36) {
      tinta(P, 74, 76, 76, 1)
      if (passo < 0.12) por(P, 158, 156, 148, Math.cos(Math.atan2(v, u) * 6 + r) > 0.2 ? 0.75 : 0)
    }
  },
  marquise(P, c, u, v, dentro, x, y, passo) {
    const [r, g, b] = c.tom
    tinta(P, 214, 210, 200, suja(x, y))
    por(P, r, g, b, 0.95 * entre((0.62 - dentro) / passo + 0.5, 0, 1))
    if (c.cruz) por(P, 190, 70, 62, Math.max(risco(u, 0.24, passo) * (Math.abs(v) < 0.7 ? 1 : 0), risco(v, 0.24, passo) * (Math.abs(u) < 0.7 ? 1 : 0)))
    else vezes(P, 1 - 0.07 * riscos(u, 2.1, 0.05, passo))
  },
  cobertura(P, c, u, v, dentro, x, y, passo) {
    const [r, g, b] = c.tom
    tinta(P, r, g, b, suja(x, y) * (v < 0 ? 1.08 : 0.93))
    vezes(P, 1 - 0.12 * riscos(u, 0.6, 0.07, passo))
    por(P, 214, 208, 194, 0.7 * risco(v, 0.1, passo))
  },
  toldo(P, c, u, v, dentro, x, y, passo) {
    const [r, g, b] = c.tom
    tinta(P, r, g, b, 1.02 + v * 0.1)
    por(P, 226, 218, 200, 0.9 * riscos(u, 0.62, 0.155, passo))
  },
  lona(P, c, u, v, dentro, x, y, passo) {
    const [r, g, b] = c.tom
    tinta(P, r, g, b, 1 + 0.12 * Math.sin(u * 2.2 + deJeito(c, 1) * 5) * Math.cos(v * 1.7) - (u * 0.05 + v * 0.07) + ruido(x * 3, y * 3) * 0.12)
    if (c.jeito & 1) por(P, 220, 208, 184, 0.7 * riscos(u, 0.9, 0.15, passo))
    if (Math.abs(u + v) % 2.3 < 0.5 && ruido(x * 2, y * 2) > 0.22) vezes(P, 0.8)
  },
  letreiro(P, c, u, v, dentro, x, y, passo) {
    tinta(P, c.tom[0], c.tom[1], c.tom[2], 1)
    if (dentro > 0.12) por(P, 236, 226, 204, 0.75 * riscos(u, 0.42, 0.09, passo))
  },
  chamine(P, c, u, v) {
    const r = Math.hypot(u, v)
    const boca = c.w * 0.34
    if (r < boca) tinta(P, 46, 42, 42, 1)
    else tinta(P, c.tom[0], c.tom[1], c.tom[2], 1.04 - ((u + v * 1.5) / c.w) * 0.36 + (r < boca + 0.14 ? 0.16 : 0))
  },
  tanque(P, c, u, v, dentro, x, y, passo) {
    const [r, g, b] = c.tom
    const d = Math.hypot(u, v)
    const raio = c.w / 2
    // Tampa em cone baixo: o lado do sol clareia, o outro escurece.
    tinta(P, r, g, b, 1.02 - ((u * 0.54 + v * 0.84) / raio) * 0.2 + ruido(x * 1.4, y * 1.4) * 0.08)
    if (raio > 1) {
      vezes(P, 1 - 0.1 * riscos(Math.atan2(v, u) * raio, raio * 0.785, 0.05, passo) * entre(d / raio, 0, 1))
      por(P, 226, 222, 210, 0.5 * risco(d - raio * 0.86, 0.06, passo))
      por(P, 120, 104, 88, 0.7 * risco(d - raio * 0.16, 0.08, passo))
      // A escada em caracol encostada no lado do sol.
      const a = Math.atan2(v, u)
      if (d > raio * 0.9 && a < -0.6 && a > -2.2) por(P, 96, 92, 86, 0.6 * riscos(a * raio, 0.36, 0.1, passo))
    }
  },
  cano(P, c, u, v) {
    const [r, g, b] = c.tom
    const at = c.w > c.d ? v / c.d : u / c.w
    tinta(P, r, g, b, 1.12 - Math.abs(at + 0.16) * 0.7)
    if (Math.abs((c.w > c.d ? u : v) % 3) < 0.14) vezes(P, 0.78)
  },
  heliponto(P, c, u, v, dentro, x, y, passo) {
    if (c.f !== 1) TOPOS.laje(P, c, u, v, dentro, x, y, passo)
    const raio = Math.min(c.w, c.d) * 0.42
    const d = Math.hypot(u, v)
    por(P, 116, 120, 122, entre((raio - d) / passo + 0.5, 0, 1) * (c.f === 1 ? 1 : 0.9))
    if (c.f === 1 && d >= raio) tinta(P, c.tom[0], c.tom[1], c.tom[2], suja(x, y))
    por(P, 232, 224, 204, 0.92 * risco(d - raio * 0.84, 0.09, passo))
    const h = Math.max(risco(Math.abs(u) - raio * 0.28, 0.13, passo) * (Math.abs(v) < raio * 0.48 ? 1 : 0), risco(v, 0.13, passo) * (Math.abs(u) < raio * 0.3 ? 1 : 0))
    por(P, 232, 196, 96, 0.95 * h)
  },
  jardim(P, c, u, v, dentro, x, y, passo) {
    const [r, g, b] = c.tom
    tinta(P, r, g, b, 0.98 + ruido(x * 1.8, y * 1.8) * 0.3 + ruido(x * 6, y * 6) * 0.18)
    por(P, 178, 150, 118, 0.85 * risco(v - c.d * 0.12 + Math.sin(u * 0.9) * 0.3, 0.3, passo))
    if (dentro < 0.16) por(P, 188, 180, 164, 0.85)
  },
  ceramica(P, c, u, v, dentro, x, y, passo) {
    const [r, g, b] = c.tom
    const d = Math.hypot(u, v)
    tinta(P, r, g, b, 1.02 + ruido(x * 0.6, y * 0.6) * 0.05 - (u * 0.54 + v * 0.84) * (0.09 / Math.max(1, c.w * 0.5)))
    // Painéis: em roda e em raio nas redondas, em placa nas outras.
    const junta = c.f ? Math.max(riscos(d, 1.35, 0.035, passo), d > 0.5 ? riscos(Math.atan2(v, u) * 8, Math.PI * 2, 0.24 / Math.max(0.6, d), passo * 4) : 0) : Math.max(riscos(u, 1.7, 0.035, passo), riscos(v, 1.3, 0.035, passo))
    vezes(P, 1 - 0.16 * junta)
    // O fio de luz junto da beira: de dia é só um filete claro da cor.
    if (c.luz) por(P, c.luz[0] * 0.72 + 50, c.luz[1] * 0.72 + 50, c.luz[2] * 0.72 + 50, 0.75 * risco(dentro - 0.42, 0.075, passo))
    if (c.comprida) por(P, 74, 110, 122, 0.75 * risco(u, Math.min(0.42, c.w * 0.14), passo) * (Math.abs(v) < c.d * 0.36 ? 1 : 0))
  },
  cupula(P, c, u, v, dentro, x, y, passo) {
    const raio = Math.max(0.3, Math.min(c.w, c.d) / 2)
    const d = Math.min(1, Math.hypot(u, v) / raio)
    const alto = Math.sqrt(1 - d * d)
    if (c.mata) {
      const folha = ruido(x * 1.5, y * 1.5) + ruido(x * 4.2, y * 4.2) * 0.6
      tinta(P, 88 + folha * 34, 128 + folha * 44, 84 + folha * 22, 0.98)
      // Um caminho claro em cruz pelo jardim.
      por(P, 196, 184, 154, 0.7 * Math.max(risco(u + Math.sin(v) * 0.3, 0.26, passo), risco(v + Math.sin(u) * 0.3, 0.26, passo)))
      por(P, 150, 206, 200, 0.24 + 0.34 * d * d)
    } else tinta(P, c.tom[0], c.tom[1], c.tom[2], 0.96)
    // Bola de vidro: clara do lado do sol, escura do outro, com as nervuras e o reflexo.
    vezes(P, 0.8 + 0.3 * alto - ((u * 0.54 + v * 0.84) / raio) * 0.24)
    const nervura = Math.max(riscos(Math.atan2(v, u) * raio * d, (raio * d * Math.PI * 2) / 8 || 1, 0.04, passo), risco(d * raio - raio * 0.62, 0.045, passo))
    por(P, 220, 226, 220, 0.5 * nervura)
    const [rx, ry] = [u / raio + 0.4, v / raio + 0.52]
    por(P, 246, 250, 246, 0.72 * (1 - suave(0.06, 0.3, Math.hypot(rx * 0.8 + ry * 0.5, ry * 1.5 - rx))))
  },
  conteiner(P, c, u, v, dentro, x, y, passo) {
    const [r, g, b] = c.tom
    tinta(P, r, g, b, suja(x, y) * (1.03 - v * 0.05))
    vezes(P, 1 - 0.2 * riscos(u, 0.36, 0.07, passo))
    if (Math.abs(u) > c.w / 2 - 0.2 || Math.abs(v) > c.d / 2 - 0.14) vezes(P, 0.82)
    por(P, 118, 72, 50, 0.42 * entre(ruido(x * 1.5 + 5, y * 1.5) * 2.6 - 0.3, 0, 1))
  },
  chapa(P, c, u, v, dentro, x, y, passo) {
    const [r, g, b] = c.tom
    const remendo = sorte(c.jeito, Math.floor((u + 9) / 1.5), Math.floor((v + 9) / 1.9))
    tinta(P, r, g, b, suja(x, y) * (0.86 + remendo * 0.3))
    if (remendo > 0.8) por(P, 156, 150, 138, 0.55)
    vezes(P, 1 - 0.15 * riscos(remendo > 0.5 ? u : v, 0.34, 0.06, passo))
    por(P, 126, 76, 52, 0.5 * entre(ruido(x * 1.3, y * 1.3 + 4) * 2.4 - 0.25, 0, 1))
  },
  neon(P, c) {
    // De dia o tubo apagado ainda tem a cor, contida; aceso, quem brilha é a camada de luz.
    tinta(P, c.tom[0] * 0.62 + 66, c.tom[1] * 0.62 + 60, c.tom[2] * 0.62 + 60, 0.98)
  },
  duto(P, c, u, v) {
    tinta(P, c.tom[0], c.tom[1], c.tom[2], 1.2 - Math.abs(v / c.d + 0.14) * 0.9)
    if (Math.abs(u % 1.1) < 0.12) vezes(P, 0.72)
    if (Math.abs(v) < 0.12) por(P, c.luz[0], c.luz[1], c.luz[2], 0.5)
  },
  nucleo(P, c, u, v, dentro, x, y, passo) {
    const d = Math.hypot(u, v) / (c.w / 2)
    tinta(P, 126, 196, 210, 1)
    por(P, 236, 250, 248, 1 - suave(0.05, 0.62, d))
    por(P, 78, 118, 134, 0.8 * Math.max(risco((d - 0.66) * (c.w / 2), 0.11, passo), risco((d - 0.94) * (c.w / 2), 0.13, passo)))
    por(P, 86, 128, 142, 0.55 * (d > 0.3 && d < 0.64 && Math.cos(Math.atan2(v, u) * 6) > 0.86 ? 1 : 0))
  },
  resfria(P, c, u, v, dentro, x, y) {
    const d = Math.hypot(u, v) / (c.w / 2)
    if (d > 0.76) tinta(P, c.tom[0], c.tom[1], c.tom[2], 1.06 - ((u + v * 1.5) / c.w) * 0.3)
    // A boca: funda e escura do lado do sol, com a parede de dentro clara do outro.
    else tinta(P, 104, 108, 110, 0.66 + ((u * 0.54 + v * 0.84) / (c.w / 2)) * 0.44 + ruido(x, y) * 0.1)
  },
  pouso(P, c, u, v, dentro, x, y, passo) {
    const raio = Math.min(c.w, c.d) / 2
    const d = Math.hypot(u, v)
    tinta(P, c.tom[0], c.tom[1], c.tom[2], suja(x, y))
    vezes(P, 1 - 0.1 * Math.max(riscos(u, 2.2, 0.04, passo), riscos(v, 2.2, 0.04, passo)))
    por(P, 222, 214, 192, 0.9 * risco(d - raio * 0.82, 0.12, passo))
    if (d > raio * 0.5 && d < raio * 0.76) por(P, 214, 160, 78, 0.85 * (Math.abs(u) < 0.22 || Math.abs(v) < 0.22 ? 1 : 0))
    // A beira zebrada de aviso.
    if (dentro < 0.62) por(P, 206, 166, 84, 0.8 * (Math.sin(Math.atan2(v, u) * Math.round(raio * 5)) > 0 ? 1 : 0))
  },
  arco(P, c, u, v, dentro, x, y, passo) {
    // Abóbada ao comprido: clara em cima e do lado do sol.
    const t = v / (c.d / 2)
    tinta(P, c.tom[0], c.tom[1], c.tom[2], 1.08 - t * 0.2 - t * t * 0.26 + ruido(x, y) * 0.05)
    vezes(P, 1 - 0.18 * riscos(u, 1.6, 0.09, passo))
    por(P, 112, 148, 156, 0.8 * risco(t + 0.1, 0.09, passo / c.d) * (Math.abs(u) < c.w * 0.4 ? 1 : 0))
  },
  pilar(P, c, u, v, dentro, x, y, passo) {
    tinta(P, c.tom[0], c.tom[1], c.tom[2], 1.04)
    if (c.luz) por(P, c.luz[0] * 0.8 + 40, c.luz[1] * 0.8 + 40, c.luz[2] * 0.8 + 40, entre((dentro - 0.5) / passo + 0.5, 0, 1) * 0.9)
  },
  holo(P, c, u, v, dentro, x, y, passo) {
    const r = c.w / 2
    const d = Math.hypot(u, v) / r
    const a = Math.atan2(v, u)
    const linha = passo / r
    // Três figuras de luz: um planeta com anel, uma flor de seis pétalas e um cristal.
    let f = 0
    if (c.figura === 0) f = Math.max(d < 0.52 ? 0.5 + 0.5 * (1 - d) : 0, risco(Math.hypot(u / r, (v / r) * 2.4 + (u / r) * 0.7) - 0.84, 0.05, linha))
    else if (c.figura === 1) f = d < 0.3 + 0.5 * Math.abs(Math.cos(a * 3)) ? 0.85 - d * 0.4 : 0
    else f = Math.abs(u / r) * 0.9 + Math.abs(v / r) * 0.6 < 0.52 ? 0.55 + 0.4 * (Math.abs(u) < 0.1 || u * v > 0 ? 1 : 0) : 0
    tinta(P, c.tom[0] * 0.75 + 52, c.tom[1] * 0.75 + 52, c.tom[2] * 0.75 + 52, 1)
    P[3] = entre(f, 0, 1) * 0.72 * (1 - 0.35 * riscos(v, 0.32, 0.08, passo)) + 0.3 * risco((d - 0.97) * r, 0.05, passo)
  },
}

// ---------------------------------------------------------------- pisos

/** Quadra: `t` é a distância até o risco do campo mais perto. */
const campo = (u, v, w, d) => Math.min(Math.abs(Math.max(Math.abs(u) - w / 2, Math.abs(v) - d / 2)), Math.abs(v), Math.abs(Math.hypot(u, v) - 1.5))

export const PISOS = {
  calcada(P, c, u, v, dentro, x, y, passo) {
    tinta(P, 184, 176, 161, suja(x, y))
    vezes(P, 1 - 0.13 * Math.max(riscos(u, 1.2, 0.035, passo), riscos(v, 1.2, 0.035, passo)))
  },
  laje(P, c, u, v, dentro, x, y, passo) {
    tinta(P, 190, 183, 168, suja(x, y))
    vezes(P, 1 - 0.14 * Math.max(riscos(u, 0.95, 0.04, passo), riscos(v, 0.95, 0.04, passo)))
  },
  concreto(P, c, u, v, dentro, x, y, passo) {
    tinta(P, 164, 160, 151, suja(x, y))
    vezes(P, 1 - 0.13 * Math.max(riscos(u, 3.1, 0.05, passo), riscos(v, 3.1, 0.05, passo)))
    // Rastro de óleo e pneu.
    vezes(P, 1 - 0.18 * entre(ruido(x * 0.5 + 3, y * 0.5) * 2.4 - 0.3, 0, 1))
  },
  asfalto(P, c, u, v, dentro, x, y) {
    tinta(P, 122, 121, 120, 1 + ruido(x * 0.5, y * 0.5) * 0.12 + ruido(x * 7, y * 7) * 0.1)
  },
  vaga(P, c, u, v, dentro, x, y, passo) {
    PISOS.asfalto(P, c, u, v, dentro, x, y)
    // Três riscos: a boca da vaga fica aberta.
    const aberta = c.deitada ? Math.abs(Math.abs(u) - c.w / 2 + 0.06) : Math.abs(Math.abs(v) - c.d / 2 + 0.06)
    por(P, 220, 215, 200, 0.85 * risco(aberta, 0.055, passo))
  },
  canteiro(P, c, u, v, dentro, x, y) {
    tinta(P, 106, 134, 80, 1 + ruido(x * 3, y * 3) * 0.34)
    if (dentro < 0.13) tinta(P, 196, 190, 176, 1)
  },
  deque(P, c, u, v, dentro, x, y, passo) {
    tinta(P, 176, 142, 106, 1 + (sorte(c.jeito || 3, Math.floor(v / 0.34)) - 0.5) * 0.12 + ruido(x * 3, y * 3) * 0.08)
    vezes(P, 1 - 0.24 * riscos(v, 0.34, 0.03, passo))
  },
  piscina(P, c, u, v, dentro, x, y, passo) {
    if (dentro < 0.16) {
      tinta(P, 222, 216, 200, 1)
      return
    }
    // Água clara, funda de um lado, com a sombra da borda e o balanço da luz no fundo.
    const fundo = 0.5 + u / c.w
    tinta(P, 104 - fundo * 26, 176 - fundo * 22, 186 - fundo * 10, 1)
    const teia = Math.abs(ruido(x * 2.6, y * 2.6) + ruido(x * 5.1 + 9, y * 5.1) * 0.5)
    por(P, 226, 244, 240, 0.4 * (1 - suave(0, 0.07 + passo, teia)))
    if (u + c.w / 2 < 0.5 || v + c.d / 2 < 0.55) vezes(P, 0.8)
    if (c.w > 3 && Math.abs(Math.abs(v) - 0.0) < 0.05 && passo < 0.1) vezes(P, 0.92)
  },
  horta(P, c, u, v, dentro, x, y, passo) {
    tinta(P, 138, 110, 82, 1 + ruido(x * 4, y * 4) * 0.2)
    por(P, 106, 142, 78, riscos(v + 0.3, 0.72, 0.21, passo) * (0.75 + ruido(x * 5, y * 5) * 0.6))
  },
  quadra(P, c, u, v, dentro, x, y, passo) {
    // Terracota por fora, verde por dentro, riscos claros.
    if (dentro > 1.5) tinta(P, 104, 136, 112, 1 + ruido(x, y) * 0.07)
    else tinta(P, 176, 116, 88, 1 + ruido(x, y) * 0.07)
    if (dentro > 1.4) por(P, 230, 224, 206, 0.9 * risco(campo(u, v, c.w - 3.2, c.d - 3.2), 0.06, passo))
    // As duas cestas, com a sombra curta.
    if (Math.abs(u) < 0.6 && Math.abs(Math.abs(v) - c.d / 2 + 1.3) < 0.14) tinta(P, 232, 226, 210, 1)
  },
  parquinho(P, c, u, v, dentro, x, y) {
    tinta(P, 206, 184, 140, 1 + ruido(x * 2.4, y * 2.4) * 0.12)
    if (dentro < 0.18) tinta(P, 176, 128, 88, 1)
    if (Math.hypot(u - 1, v + 0.6) < 1.1) tinta(P, 186, 110, 86, 1)
  },
  portuguesa(P, c, u, v, dentro, x, y, passo) {
    tinta(P, 204, 196, 180, 1 + ruido(x * 5, y * 5) * 0.12)
    const r = c.redonda ? Math.hypot(u, v) * 1.6 : u + Math.sin(v * 1.35) * 0.75
    por(P, 134, 130, 124, 0.62 * riscos(r, 1.9, 0.4, passo))
  },
  placa(P, c, u, v, dentro, x, y, passo) {
    tinta(P, 164, 172, 175, 1 + (sorte(7, Math.floor(u / 1.6), Math.floor(v / 1.6)) - 0.5) * 0.08 + ruido(x * 0.8, y * 0.8) * 0.06)
    vezes(P, 1 - 0.17 * Math.max(riscos(u, 1.6, 0.04, passo), riscos(v, 1.6, 0.04, passo)))
  },
  espelho(P, c, u, v, dentro, x, y, passo) {
    if (dentro < 0.14) {
      tinta(P, 206, 208, 202, 1)
      return
    }
    tinta(P, 82, 132, 146, 1 + ruido(x * 0.9, y * 2.2) * 0.2)
    por(P, 214, 236, 234, 0.3 * (1 - suave(0, 0.05 + passo, Math.abs(ruido(x * 1.4, y * 4)))))
  },
  grade(P, c, u, v, dentro, x, y, passo) {
    tinta(P, 118, 112, 104, suja(x, y))
    vezes(P, 1 - 0.3 * Math.max(riscos(u, 0.45, 0.07, passo), riscos(v, 0.45, 0.07, passo)))
  },
  chapa(P, c, u, v, dentro, x, y, passo) {
    tinta(P, 146, 150, 150, (1 + (sorte(5, Math.floor(u / 2.4), Math.floor(v / 2.4)) - 0.5) * 0.1) * suja(x, y))
    vezes(P, 1 - 0.18 * Math.max(riscos(u, 2.4, 0.045, passo), riscos(v, 2.4, 0.045, passo)))
    if (dentro < 0.5) por(P, 204, 164, 84, 0.7 * ((((u + v) % 1.2) + 1.2) % 1.2 < 0.6 ? 1 : 0))
  },
  faixado(P, c, u, v, dentro, x, y, passo) {
    PISOS.concreto(P, c, u, v, dentro, x, y, passo)
    por(P, 214, 170, 82, 0.8 * ((((u + v) % 1.4) + 1.4) % 1.4 < 0.7 && dentro < 0.6 ? 1 : 0))
  },
  canalRedondo(P, c, u, v, dentro, x, y, passo) {
    PISOS.placa(P, c, u, v, dentro, x, y, passo)
    const d = Math.hypot(u, v)
    por(P, 124, 206, 210, 0.85 * Math.max(risco(d - c.w * 0.46, 0.1, passo), risco(d - c.w * 0.4, 0.05, passo)))
  },
}
