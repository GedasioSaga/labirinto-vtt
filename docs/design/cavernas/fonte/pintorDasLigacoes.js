/**
 * AS LIGAÇÕES: tábua torta, ponte de madeira, arco de pedra, escada e rampa, pintadas já no giro final. A sombra cai no
 * chão de baixo, mais longe quanto mais fundo ele está: é ela que conta a altura.
 */
import { ALT, FRIA, QUENTE } from './campo.js'
import { ALTURA, caixaDaLigacao, naLigacao } from './caverna.js'
import { LADO_DO_AZULEJO as S } from './cena.js'
import { TABELA, entre, mistura, ruido, suave } from './contas.js'
import { COR_FRIA, COR_QUENTE } from './cores.js'
import { N, fendaDoGomo, gomo, qualGomo } from './pintorDaRocha.js'

const [SX, SY] = [0.537, 0.844]
const MADEIRA = [142, 106, 74]
const MADEIRA_ESCURA = [70, 49, 36]
const PASSO_DA_TABUA = 0.36
const PASSO_DO_DEGRAU = 0.38
const PASSO_DO_POSTE = 1.7
/** Quanto sobe o corrimão, para a sombra dele. */
const CORRIMAO = 0.14

const acaso = (n, k) => TABELA[(n * 977 + k * 4099) & 65535] + 0.5

export function pintarLigacao(T, cor, claro, canais, l, tinta) {
  const { total, ux, uy } = naLigacao(l, 0, 0)
  // O jeito das tábuas sai do lugar, não do número: na tela da jogadora elas são as mesmas.
  const jeito = Math.round(l.a[0] * 37 + l.a[1] * 91 + l.b[0] * 53 + l.b[1] * 17)
  const [ha, hb] = [ALTURA[l.na], ALTURA[l.nb]]
  const w = l.largura / 2
  const pintar = { tabua: tabuas, madeira: ponte, arco, escada, rampa }[l.tipo]
  const P = { l, w, total, jeito, tinta, desce: ha > hb, px: T.px, fino: entre((T.px - 10) / 24, 0, 1) }
  const caixa = caixaDaLigacao(l, 2.6)
  const i0 = entre(Math.floor((caixa[0] - T.x0) / T.passo), 0, S)
  const i1 = entre(Math.ceil((caixa[2] - T.x0) / T.passo), 0, S)
  const j1 = entre(Math.ceil((caixa[3] - T.y0) / T.passo), 0, S)
  const O = { a: 0, r: 0, g: 0, b: 0 }
  const beira = T.passo * 0.75
  const estaSolta = l.tipo !== 'rampa'
  for (let j = entre(Math.floor((caixa[1] - T.y0) / T.passo), 0, S); j < j1; j += 1) {
    const y = T.y0 + (j + 0.5) * T.passo
    for (let i = i0; i < i1; i += 1) {
      const x = T.x0 + (i + 0.5) * T.passo
      const [dx, dy] = [x - l.a[0], y - l.a[1]]
      const t = dx * ux + dy * uy
      const lado = dy * ux - dx * uy
      const q = j * N + i
      const c = (j * S + i) * 3
      if (estaSolta) {
        const altura = mistura(ha, hb, entre(t / total, 0, 1)) + 0.12
        const cai = entre(altura - canais[ALT][q], 0.1, 3.2) * (l.tipo === 'escada' ? 0.4 : 0.62)
        const [sx, sy] = [dx - SX * cai, dy - SY * cai]
        const st = sx * ux + sy * uy
        const sl = Math.abs(sy * ux - sx * uy)
        const macio = 0.06 + cai * 0.14
        const s = suave(w + macio, w - macio, sl) * suave(-macio - 0.2, macio - 0.2, st) * suave(total + 0.2 + macio, total + 0.2 - macio, st)
        if (s) for (let k = 0; k < 3; k += 1) cor[c + k] *= 1 - s * 0.55
      }
      O.a = 0
      pintar(O, P, t, lado, beira, x, y)
      if (O.a <= 0) continue
      const luz = estaSolta ? Math.max(claro[q], 0.74) : claro[q]
      const [lq, lf] = [canais[QUENTE][q] * 0.85, canais[FRIA][q] * 0.85]
      const a = Math.min(1, O.a)
      cor[c] = mistura(cor[c], O.r * (luz + lq * COR_QUENTE[0] + lf * COR_FRIA[0]), a)
      cor[c + 1] = mistura(cor[c + 1], O.g * (luz + lq * COR_QUENTE[1] + lf * COR_FRIA[1]), a)
      cor[c + 2] = mistura(cor[c + 2], O.b * (luz + lq * COR_QUENTE[2] + lf * COR_FRIA[2]), a)
    }
  }
}

/** Escreve uma cor de madeira com a luz `luz`, por cima do que já está na saída. */
function madeira(O, a, tom, luz, veio) {
  if (a <= 0) return
  const k = entre(0.62 + tom * 0.55 + veio, 0, 1.25)
  const m = Math.min(1, a)
  O.r = mistura(O.a ? O.r : 0, mistura(MADEIRA_ESCURA[0], MADEIRA[0], k) * luz, O.a ? m : 1)
  O.g = mistura(O.a ? O.g : 0, mistura(MADEIRA_ESCURA[1], MADEIRA[1], k) * luz, O.a ? m : 1)
  O.b = mistura(O.a ? O.b : 0, mistura(MADEIRA_ESCURA[2], MADEIRA[2], k) * luz, O.a ? m : 1)
  O.a = O.a + m * (1 - O.a)
}

/** O veio corre ao longo da peça. */
const veioDe = (ao, de, n, fino) => (ruido(ao * 1.3 + n * 7, de * 17 + n) * 0.34 + ruido(ao * 5 + n, de * 40) * 0.2) * fino
/** Beira macia de meia largura `m`: 1 dentro, 0 fora. */
const dentroDe = (d, m, beira) => suave(m + beira, m - beira, d)

/** Duas ou três tábuas soltas, cada uma no seu rumo. */
function tabuas(O, P, t, lado, beira) {
  const { total, jeito, w, fino } = P
  const quantas = w > 0.55 ? 4 : 3
  for (let k = 0; k < quantas; k += 1) {
    const n = jeito + k * 13
    const giro = (acaso(n, 1) - 0.5) * 0.26
    const [ct, cl] = [t - total * (0.42 + acaso(n, 2) * 0.16), lado - (k - (quantas - 1) / 2) * ((w * 2) / quantas) - (acaso(n, 3) - 0.5) * 0.1]
    const ao = ct * Math.cos(giro) + cl * Math.sin(giro)
    const de = cl * Math.cos(giro) - ct * Math.sin(giro)
    const meio = total / 2 + 0.35 + acaso(n, 4) * 0.35
    const larga = 0.13 + acaso(n, 5) * 0.045
    // A sombra de uma tábua na outra.
    if (O.a > 0) {
      const s = dentroDe(Math.abs(de - 0.05), larga, 0.05) * dentroDe(Math.abs(ao - 0.03), meio, 0.05) * 0.4
      O.r *= 1 - s
      O.g *= 1 - s
      O.b *= 1 - s
    }
    const a = dentroDe(Math.abs(de), larga + ruido(ao * 2 + n, n) * 0.02, beira) * dentroDe(Math.abs(ao), meio + ruido(de * 20, n) * 0.08, beira)
    const quina = 1 - suave(larga * 0.55, larga, Math.abs(de)) * 0.28 + suave(larga * 0.9, larga * 0.5, Math.abs(de + larga * 0.6)) * 0.14
    madeira(O, a, acaso(n, 6) - 0.45, quina * (1 - suave(meio - 0.1, meio, Math.abs(ao)) * 0.2), veioDe(ao, de, n, fino))
  }
}

/** Os dois corrimãos com postes, por cima do tabuleiro, e a sombra deles nele. */
function corrimaos(O, P, t, lado, beira) {
  const { total, w, jeito, fino } = P
  if (t < -0.25 || t > total + 0.25) return
  for (const s of [-1, 1]) {
    const d = lado - s * (w + 0.02)
    if (O.a > 0) {
      const sombra = dentroDe(Math.abs(d - CORRIMAO), 0.05, 0.05) * 0.38
      O.r *= 1 - sombra
      O.g *= 1 - sombra
      O.b *= 1 - sombra
    }
    const torto = ruido(t * 0.7 + s * 9, jeito) * 0.07
    madeira(O, dentroDe(Math.abs(d + torto), 0.05, beira), 0.35, 1.12 - suave(0, 0.05, d + torto) * 0.35, veioDe(t, d, jeito + s, fino))
    const vao = total / Math.max(1, Math.round(total / PASSO_DO_POSTE))
    const p = Math.abs(t - Math.round(t / vao) * vao)
    const poste = Math.max(p, Math.abs(d))
    madeira(O, dentroDe(poste, 0.1, beira), 0.2, 1.18 - suave(0.03, 0.1, poste) * 0.5, 0)
  }
}

function ponte(O, P, t, lado, beira) {
  const { total, w, jeito, fino } = P
  if (t > -0.35 && t < total + 0.35) {
    // As longarinas aparecem pela fresta.
    for (const s of [-1, 1]) madeira(O, dentroDe(Math.abs(lado - s * (w - 0.24)), 0.07, beira), -0.4, 0.5, 0)
    const n = Math.floor((t + 0.35) / PASSO_DA_TABUA)
    const torta = (acaso(jeito + n, 1) - 0.5) * 0.09
    const de = t + 0.35 - (n + 0.5) * PASSO_DA_TABUA - lado * torta
    const meio = w + 0.02 + (acaso(jeito + n, 2) - 0.5) * 0.16
    const larga = PASSO_DA_TABUA / 2 - 0.022 - acaso(jeito + n, 3) * 0.012
    const quina = 1 - suave(larga * 0.5, larga, de) * 0.34 + suave(larga * 0.45, larga * 0.95, -de) * 0.14
    madeira(O, dentroDe(Math.abs(de), larga, beira) * dentroDe(Math.abs(lado), meio, beira), (acaso(jeito + n, 4) - 0.5) * 0.75, quina, veioDe(lado, de, jeito + n, fino))
  }
  corrimaos(O, P, t, lado, beira)
}

/** Degraus que descem: a quina de cada um pega luz e o seguinte começa na sombra. */
function escada(O, P, t, lado, beira) {
  const { total, w, jeito, fino, desce } = P
  if (t > -0.12 && t < total + 0.12) {
    const s = desce ? t : total - t
    const quantos = Math.max(2, Math.round(total / PASSO_DO_DEGRAU))
    const passo = total / quantos
    const n = entre(Math.floor(s / passo), 0, quantos - 1)
    const p = s / passo - n
    const fundo = mistura(1.12, 0.74, n / quantos)
    madeira(O, dentroDe(Math.abs(lado), w + (acaso(jeito + n, 2) - 0.5) * 0.06, beira), (acaso(jeito + n, 1) - 0.5) * 0.5, fundo * (1 - suave(0.3, 0, p) * 0.52 + suave(0.72, 0.9, p) * 0.2), veioDe(lado, s, jeito + n, fino))
  }
  corrimaos(O, P, t, lado, beira)
}

/** Toras meio enterradas atravessadas na rampa: seguram a terra e dizem que ali se sobe. */
function rampa(O, P, t, lado, beira) {
  const { total, w, jeito, fino } = P
  const quantas = Math.max(2, Math.round(total / 1.05))
  const passo = total / quantas
  const n = Math.round(t / passo - 0.5)
  if (n < 0 || n >= quantas) return
  const de = t - (n + 0.5) * passo + ruido(lado * 0.9 + n * 5, jeito) * 0.22
  const meio = w * (0.8 + (acaso(jeito + n, 2) - 0.5) * 0.2)
  const sombra = dentroDe(Math.abs(de - (P.desce ? 0.12 : -0.12)), 0.09, 0.07) * dentroDe(Math.abs(lado), meio, 0.06) * 0.45
  if (sombra > 0.02) Object.assign(O, { a: sombra, r: 14, g: 11, b: 10 })
  const tora = dentroDe(Math.abs(de), 0.065, beira) * dentroDe(Math.abs(lado), meio, beira)
  if (tora > 0.02) {
    O.a = 0
    madeira(O, tora, (acaso(jeito + n, 4) - 0.6) * 0.5, 1.08 - suave(-0.02, 0.065, P.desce ? de : -de) * 0.4, veioDe(lado, de, jeito + n, fino))
    O.a = tora
  }
}

/** Arco de pedra: piso de lajes tortas e duas muretas de pedra grande; o meio, mais alto, pega mais luz. */
function arco(O, P, t, lado, beira) {
  const { total, w, jeito, tinta, fino } = P
  const pontas = t < 0 ? -t : t > total ? t - total : 0
  if (pontas > 0.7) return
  // A beira é de pedra bruta: abre nas cabeceiras e nunca corre reta.
  const torta = ruido(t * 0.8 + jeito, lado > 0 ? 3 : 9) * 0.22 + ruido(t * 2.6, lado > 0 ? 13 : 19) * 0.12
  const meia = w + torta + suave(1.6, 0, Math.min(t, total - t)) * 0.3
  const a = dentroDe(Math.abs(lado), meia, beira) * dentroDe(pontas, 0.35 + ruido(lado * 1.7, jeito) * 0.5, beira + 0.04)
  if (a <= 0) return
  const sobe = 1 - (2 * entre(t / total, 0, 1) - 1) ** 2
  const daBeira = meia - Math.abs(lado)
  const mureta = suave(0.36, 0.3, daBeira + ruido(t * 3, lado) * 0.1)
  gomo(t * 1.25 + ruido(t, lado * 2) * 0.4, lado * 1.5 + 40, jeito & 63, 0.7)
  let [fenda, tom] = [fendaDoGomo(), TABELA[(qualGomo() * 31) & 65535]]
  if (mureta > 0.5) {
    const n = Math.floor(t / 0.62 + Math.sign(lado) * 0.3 + ruido(t * 0.7, jeito) * 0.3)
    const p = t / 0.62 + Math.sign(lado) * 0.3 + ruido(t * 0.7, jeito) * 0.3 - n
    fenda = Math.min(p, 1 - p, daBeira * 3, 0.5)
    tom = acaso(jeito + n * 7 + (lado > 0 ? 500 : 0), 3) - 0.5
  }
  const relevo = 0.42 + 0.58 * suave(0, 0.11, fenda)
  const gasto = 1 + tom * 0.34 + (ruido(t * 3, lado * 3 + jeito) * 0.24 + ruido(t * 11, lado * 11) * 0.16) * fino
  // A mureta do lado da luz faz sombra no piso.
  const pe = mureta < 0.5 && lado < 0 ? 1 - suave(0.72, 0.34, daBeira) * 0.42 : 1
  const luz = mistura(0.8 + sobe * 0.2, 1.06 + (lado < 0 ? 0.08 : -0.12), mureta) * gasto * relevo * pe
  O.a = a
  O.r = mistura(tinta.laje[0], tinta.pedra[0], mureta) * luz
  O.g = mistura(tinta.laje[1], tinta.pedra[1], mureta) * luz
  O.b = mistura(tinta.laje[2], tinta.pedra[2], mureta) * luz
}
