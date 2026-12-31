/**
 * OS MATERIAIS DO CHÃO, ponto a ponto: cada um escreve em `P` a cor daquele lugar. Saem das coordenadas do mapa, então um
 * azulejo emenda no outro. O detalhe fino some antes de virar chuvisco: de longe fica só a mancha e o tom.
 */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { entre, mistura, ruido, sorte } from '../contas.js'
import { LADO_DO_AZULEJO as S } from '../cena.js'
import { suave } from '../pincel.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
/** O brilho do metal é o do céu: claro de dia, dourado à tarde, azul à noite, laranja com as ruas acesas. */
const CEU = { dia: [[232, 240, 246], 1], tarde: [[255, 214, 158], 1.25], noite: [[214, 230, 255], 1.5], acesa: [[255, 214, 170], 1.4] }

/** Pontos espalhados numa grade, um por casa: dizem de que pedra é cada lugar e quanto falta para a beira dela. */
function criarMosaico(lado, solta, sal) {
  let [i0, j0, L, A] = [0, 0, 0, 0]
  let [X, Y, H] = [new Float32Array(0), new Float32Array(0), new Float32Array(0)]
  const achado = { fenda: 0, h: 0, u: 0, v: 0, d: 0 }
  return { abrir, medir }

  function abrir(T, folga) {
    i0 = Math.floor((T.x0 + folga) / lado) - 2
    j0 = Math.floor((T.y0 + folga) / lado) - 2
    L = Math.ceil((S * T.passo) / lado) + 5
    A = L
    if (X.length < L * A) [X, Y, H] = [0, 1, 2].map(() => new Float32Array(L * A))
    for (let b = 0, q = 0; b < A; b += 1) for (let a = 0; a < L; a += 1, q += 1) {
      X[q] = (i0 + a + 0.5 + (sorte(sal, i0 + a, j0 + b) - 0.5) * solta) * lado
      Y[q] = (j0 + b + 0.5 + (sorte(sal + 1, i0 + a, j0 + b) - 0.5) * solta) * lado
      H[q] = sorte(sal + 2, i0 + a, j0 + b)
    }
  }
  /** `fenda`: até a divisa; `u, v`: do meio da pedra até aqui; `h`: o sorteio dela. */
  function medir(x, y) {
    const [i, j] = [entre(Math.floor(x / lado) - i0, 1, L - 2), entre(Math.floor(y / lado) - j0, 1, A - 2)]
    let [d1, d2, n] = [1e9, 1e9, 0]
    for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) {
      const q = (j + b) * L + i + a
      const [dx, dy] = [X[q] - x, Y[q] - y]
      const d = dx * dx + dy * dy
      if (d < d1) [d2, d1, n] = [d1, d, q]
      else if (d < d2) d2 = d
    }
    achado.d = Math.sqrt(d1)
    achado.fenda = Math.sqrt(d2) - achado.d
    achado.h = H[n]
    achado.u = x - X[n]
    achado.v = y - Y[n]
    return achado
  }
}

/** Uma fiada de peças de larguras diferentes: devolve a peça deste ponto e quanto falta para a junta. */
const daFiada = { junta: 0, h: 0, u: 0, v: 0, n: 0, largura: 0 }
function fiada(x, y, alto, largo, sal) {
  const j = Math.floor(y / alto)
  const desvio = sorte(sal, j) * largo
  let i = Math.floor((x + desvio) / largo)
  // A junta do meio anda: nenhuma peça tem a largura da vizinha.
  const borda = (k) => (k + (sorte(sal + 1, k, j) - 0.5) * 0.56) * largo - desvio
  if (x < borda(i)) i -= 1
  else if (x >= borda(i + 1)) i += 1
  const [a, b] = [borda(i), borda(i + 1)]
  daFiada.largura = b - a
  daFiada.u = (x - a) / (b - a)
  daFiada.v = y / alto - j
  daFiada.junta = Math.min(x - a, b - x, daFiada.v * alto, (1 - daFiada.v) * alto)
  daFiada.h = sorte(sal + 2, i, j)
  daFiada.n = j
  return daFiada
}

/**
 * O lajedo é feito de lances: a pedra desce em degraus largos, e cada degrau tem a quina no sol ou na sombra. É o que se
 * lê de longe; de perto aparecem as lajes rachadas, o musgo e o seixo.
 */
const lance = (x, y) => ruido(x * 0.017, y * 0.017) * 4.2 + ruido(x * 0.045 + 9, y * 0.045) * 1.7 + ruido(x * 0.16, y * 0.16) * 0.4 + ruido(x * 0.7, y * 0.7) * 0.07
/** O lado de cada painel do convés, em quadrados: altura e largura. */
const PAINEL = [19, 27]

export function criarMateriais({ pedaco }) {
  const [lajedo, seixo, crosta] = [criarMosaico(4.2, 0.95, 581), criarMosaico(0.46, 0.8, 584), criarMosaico(4.4, 1, 587)]
  const P = new Float32Array(3)
  const tinta = (r, g, b, f = 1) => { [P[0], P[1], P[2]] = [r * f, g * f, b * f] }
  const por = (c, a, f = 1) => { for (let k = 0; k < 3; k += 1) P[k] = mistura(P[k], c[k] * f, a) }
  let [T, onde, hora] = [null, 0, 'dia']
  /** O detalhe que ainda se vê: 1 de perto, 0 de longe. */
  let [fino, medio] = [1, 1]
  let [grama, terra] = [null, null]
  const PINTAR = [null, daGrama, daTerra, daAreia, doFerro, daPedra, daLaje, doMetal, daNeve, daCinza]
  /** O que este ponto tem de luz própria: a brasa continua acesa de noite. */
  const saiu = { brasa: 0 }
  return { P, saiu, abrir, pintar }

  /** `quais`: os números dos chãos que este azulejo usa; `lugar`: onde o desenho começa, para duas cidades não terem a mesma rachadura. */
  function abrir(azulejo, quais, lugar, aHora = 'dia') {
    [T, onde, hora] = [azulejo, lugar * 7.3, aHora]
    fino = 1 - suave(0.06, 0.24, T.passo)
    medio = 1 - suave(0.09, 0.42, T.passo)
    if (quais.has(1)) grama = pedaco('grama', T.nivel, T.i, T.j)
    if (quais.has(2)) terra = pedaco('terra-batida', T.nivel, T.i, T.j)
    if (quais.has(5)) {
      lajedo.abrir(T, onde)
      if (fino > 0) seixo.abrir(T, onde)
    }
    if (quais.has(9)) crosta.abrir(T, onde)
  }

  /** `q`: o pixel do azulejo; `pisada`: quanto a cidade pisa aqui; `m`: os controles deste chão. */
  function pintar(qual, q, x, y, pisada, m) {
    saiu.brasa = 0
    PINTAR[qual](q * 4, x + onde, y + onde, pisada, m)
    return P
  }

  function daGrama(o, x, y, pisada) {
    const [r, g, b] = [grama[o], grama[o + 1], grama[o + 2]]
    const cinza = r * 0.3 + g * 0.59 + b * 0.11
    const largo = ruido(x * 0.21, y * 0.21)
    const luz = 0.92 + largo * 0.08
    tinta(mistura(r, cinza, 0.3) * luz + 8, mistura(g, cinza, 0.25) * luz + 2, mistura(b, cinza, 0.3) * luz * 0.9)
    const seco = entre(pisada * 0.55 + (pisada > 0.02 ? largo * 0.7 + ruido(x * 0.8, y * 0.8) * 0.35 : 0) * Math.min(1, pisada * 2), 0, 0.72)
    if (seco > 0) por([150, 124, 88], seco, 0.94 + largo * 0.2 + ruido(x * 4, y * 4) * 0.12 * fino)
  }

  function daTerra(o, x, y, pisada) {
    const largo = ruido(x * 0.09, y * 0.09) + ruido(x * 0.37, y * 0.37) * 0.5
    const f = 0.98 + largo * 0.17
    tinta(terra[o] * f + 6, terra[o + 1] * f, terra[o + 2] * f - 6)
    // Onde se pisa todo dia o barro fica liso e claro; no canto junta folha e pedrisco.
    if (pisada > 0) por([186, 156, 118], pisada * 0.32)
    else por([104, 84, 58], suave(0.1, 0.5, largo) * 0.35)
    const pedrisco = ruido(x * 7, y * 7) * fino
    if (pedrisco > 0.3) por([198, 180, 152], (pedrisco - 0.3) * 2.2)
  }

  /** As ondas que o vento deixa: linhas quase paralelas que se abrem e se juntam. */
  function ondas(x, y, forca) {
    if (forca <= 0 || medio <= 0) return 0
    const torce = ruido(x * 0.13, y * 0.13) * 5 + ruido(x * 0.5, y * 0.5) * 1.1
    const falha = suave(-0.35, 0.15, ruido(x * 0.17 + 31, y * 0.17))
    return Math.sin((x * 0.62 + y * 0.78) * 7.2 + torce * 2.2) * falha * forca * (fino * 0.8 + medio * 0.2)
  }

  function daAreia(o, x, y, pisada, m) {
    const largo = ruido(x * 0.05, y * 0.05) * 0.8 + ruido(x * 0.23, y * 0.23) * 0.45
    const onda = ondas(x, y, m.ondas * 2 * (1 - pisada * 0.75))
    const f = 1 + largo * 0.13 + onda * 0.055 + ruido(x * 9, y * 9) * 0.07 * fino
    tinta(222, 190, 141, f)
    por([184, 146, 104], entre(0.24 - largo * 0.6, 0, 0.5))
    if (pisada > 0) por([198, 168, 128], pisada * 0.5, 0.98 + ruido(x * 1.4, y * 1.4) * 0.16)
    const concha = ruido(x * 5.2 + 7, y * 5.2) * fino
    if (concha > 0.36) por([150, 122, 92], (concha - 0.36) * 2.4)
  }

  function doFerro(o, x, y, pisada, m) {
    const largo = ruido(x * 0.05, y * 0.05) * 0.8 + ruido(x * 0.21, y * 0.21) * 0.5
    const onda = ondas(x, y, 1.1 * (1 - pisada * 0.7))
    tinta(72, 71, 78, 1 + largo * 0.3 + onda * 0.14 + ruido(x * 9, y * 9) * 0.16 * fino)
    const ferrugem = suave(0.12, 0.5, ruido(x * 0.12 + 17, y * 0.12) + ruido(x * 0.6, y * 0.6) * 0.3)
    if (ferrugem > 0) por([112, 76, 58], ferrugem * 0.4)
    if (pisada > 0) por([92, 86, 88], pisada * 0.45, 1 + ruido(x * 1.6, y * 1.6) * 0.2)
    const [ceu, forte] = CEU[hora]
    // O grão que reflete, e a crista da onda que pega o céu.
    const grao = ruido(x * 13, y * 13) * fino
    const lampejo = (grao > 0.32 ? (grao - 0.32) * 3.4 : 0) + suave(0.3, 1, onda) * 0.16 + suave(0.15, 0.6, largo) * 0.12
    por(ceu, entre(lampejo * m.brilho * forte, 0, 0.7))
  }

  function daPedra(o, x, y, pisada, m) {
    const largo = ruido(x * 0.045, y * 0.045) * 0.8 + ruido(x * 0.17, y * 0.17) * 0.4
    const alto = lance(x, y)
    const degrau = Math.floor(alto)
    const resto = alto - degrau
    const longe = 0.9 + T.passo * 1.6
    const acima = lance(x - SX * longe, y - SY * longe)
    const [tx, ty] = [ruido(x * 0.8, y * 0.8) * 0.7 * medio, ruido(x * 0.8 + 41, y * 0.8) * 0.7 * medio]
    const { h, u, v, fenda } = lajedo.medir(x + tx, y + ty)
    const [frio, quente] = [[139, 143, 147], [172, 160, 142]]
    const deQual = entre(0.45 + (h - 0.5) * 0.6 * medio + largo * 0.7 + ((degrau * 0.37) % 1) * 0.3, 0, 1)
    // Cada laje da rocha é um pouco tombada: um lado olha para o sol.
    const tombo = -(u * SX + v * SY) * (0.03 + h * 0.035)
    const f = 0.94 + entre(degrau, -3, 3) * 0.035 + (0.5 - resto) * 0.05 + (h - 0.5) * 0.13 * medio + largo * 0.12 + tombo * medio + (ruido(x * 2.7, y * 2.7) * 0.11 + ruido(x * 9, y * 9) * 0.1) * fino
    for (let k = 0; k < 3; k += 1) P[k] = mistura(frio[k], quente[k], deQual) * f
    // A quina do lance: quem vem do sol e desce deixa sombra; quem sobe pega luz.
    const quina = Math.floor(acima) - degrau
    const plano = 1 - pisada * 0.85
    if (quina > 0) por([54, 58, 68], 0.66 * plano * suave(-0.15, 0.85, (acima - degrau - 1) / (acima - alto)))
    else if (quina < 0) por([232, 224, 208], 0.6 * plano * suave(0.45, 0.95, (degrau - acima) / (alto - acima)))
    if (pisada > 0) por([170, 161, 147], pisada * 0.3)
    // No fundo de cada lance junta terra, e o musgo mora nela.
    const terra2 = suave(0.55, 0.95, resto + ruido(x * 0.6, y * 0.6) * 0.3) * suave(-0.1, 0.5, largo + 0.1)
    if (terra2 > 0) por([128, 110, 84], terra2 * 0.42 * plano)
    const musgo = m.musgo * 1.5 - 0.72 + largo * 0.8 + ruido(x * 0.5, y * 0.5) * 0.4 + ruido(x * 1.4, y * 1.4) * 0.3 + terra2 * 0.35 - pisada * 0.5
    if (medio > 0) {
      const abre = (0.05 + 0.16 * entre(m.rachado * 1.5 - 0.35 + ruido(x * 0.4 + 13, y * 0.4), 0, 1)) * (1 - pisada * 0.45)
      const nafenda = 1 - suave(abre * 0.45, abre + T.passo * 1.2, fenda)
      if (m.rachado > 0 && nafenda > 0) por([66, 66, 66], nafenda * 0.75 * medio)
      // A beira de cima da fenda pega sol.
      const beira = (1 - suave(abre, abre + 0.16, fenda)) * (u * SX + v * SY < 0 ? 1 : -0.6)
      if (fino > 0 && nafenda < 0.9) por([214, 209, 198], entre(beira * 0.28 * fino, 0, 1))
      // O fio de cabelo que corta a laje ao meio.
      const fio = Math.abs(ruido(x * 0.7 + h * 90, y * 0.7) + ruido(x * 2.6, y * 2.6) * 0.18)
      if (h < m.rachado * 0.8 && fino > 0) por([88, 86, 84], (1 - suave(0.008, 0.03, fio)) * 0.6 * fino)
      const verde = Math.max(suave(0, 0.5, musgo), nafenda * suave(-0.5, 0.1, musgo))
      if (m.musgo > 0 && verde > 0) por([98, 116, 66], verde * 0.66, 0.92 + ruido(x * 5, y * 5) * 0.34 * fino + largo * 0.2)
    } else if (m.musgo > 0) por([98, 116, 66], suave(0, 0.5, musgo) * 0.62)
    const monte = suave(0.5 - m.seixos * 0.6, 0.62 - m.seixos * 0.46, ruido(x * 0.05 + 71, y * 0.05) + ruido(x * 0.33 + 71, y * 0.33) * 0.4 + ruido(x * 1.7, y * 1.7) * 0.18 + 0.02 - pisada * 0.12)
    if (monte <= 0 || m.seixos <= 0) return
    por([152, 144, 130], monte * 0.5)
    if (fino <= 0) return
    const s = seixo.medir(x, y)
    if (s.h > monte * 0.95) return
    const r = 0.13 + s.h * 0.1
    const cobre = 1 - suave(r - T.passo, r + T.passo, s.d)
    const sombra = 1 - suave(r * 0.7, r * 1.35, Math.hypot(s.u - SX * 0.06, s.v - SY * 0.06))
    if (sombra > 0) por([52, 54, 58], sombra * 0.42 * fino)
    if (cobre > 0) por(s.h * 7 % 1 < 0.5 ? [172, 166, 156] : [140, 141, 143], cobre * fino, 1 - ((s.u * SX + s.v * SY) / r) * 0.24)
  }

  function daLaje(o, x, y, pisada, m) {
    const largo = ruido(x * 0.07, y * 0.07) * 0.8 + ruido(x * 0.3, y * 0.3) * 0.45
    const f = fiada(x + ruido(x * 0.9, y * 0.9) * 0.08, y + ruido(x * 0.9 + 33, y * 0.9) * 0.08, 1.24, 1.7, 591)
    const tomDaPeca = (f.h - 0.5) * 0.2 * medio
    const gasto = medio * suave(0, 0.34, f.junta) * 0.05
    tinta(181, 171, 153, 0.95 + tomDaPeca + gasto + largo * 0.12 + (ruido(x * 3.1, y * 3.1) * 0.09 + ruido(x * 10, y * 10) * 0.07) * fino)
    if (f.h > 0.72) por([160, 160, 158], 0.4 * medio)
    else if (f.h < 0.16) por([186, 156, 122], 0.35 * medio)
    if (medio <= 0) {
      por([112, 122, 78], m.mato * 0.3 * suave(-0.1, 0.5, largo))
      return
    }
    if (fino > 0) {
      const luz = 1 - suave(0.05, 0.13, f.junta)
      por([222, 214, 196], luz * (f.v < 0.5 || f.u < 0.1 ? 0.3 : 0) * fino)
      if (f.h > 0.86) por([96, 90, 80], (1 - suave(0.008, 0.028, Math.abs(ruido(x * 0.8 + f.h * 70, y * 0.8) + ruido(x * 3, y * 3) * 0.14))) * 0.6 * fino)
    }
    const junta = 1 - suave(0.025, 0.06 + T.passo, f.junta)
    const mato = suave(-0.35, 0.3, m.mato * 1.3 - 0.75 + largo + ruido(x * 1.3, y * 1.3) * 0.5 - pisada * 0.5)
    if (junta > 0) por(mato > 0.3 && m.mato > 0 ? [96, 112, 62] : [98, 91, 81], junta * 0.75 * medio)
    if (m.mato > 0 && mato > 0.4) por([106, 126, 66], (1 - suave(0.04, 0.05 + mato * 0.3, f.junta + ruido(x * 5, y * 5) * 0.14)) * (mato - 0.3) * medio)
  }

  /**
   * O chão de metal é um convés: painéis enormes com vala entre eles, e cada painel é de um jeito (chapas, aletas, chapa de
   * piso, um tanque redondo). De longe se leem os painéis, a ferrugem e o céu correndo por cima; de perto, a chapa e o rebite.
   */
  function doMetal(o, x, y, pisada, m) {
    const largo = ruido(x * 0.04, y * 0.04) * 0.8 + ruido(x * 0.19, y * 0.19) * 0.4
    const g = fiada(x, y, PAINEL[0], PAINEL[1], 621)
    const [painel, vala, pu, pv, largura] = [g.h, g.junta, g.u, g.v, g.largura]
    const jeito = Math.floor(painel * 5.999)
    const f = fiada(x, y, 2.6, 3.8, 601)
    const chapa = f.h
    const lisura = jeito === 3 ? 0.35 : 1
    tinta(119, 127, 135, 0.93 + (painel - 0.5) * 0.2 + (chapa - 0.5) * 0.16 * medio * lisura + largo * 0.1 + (ruido(x * 0.7, y * 17) * 0.07 + ruido(x * 6, y * 6) * 0.05) * fino)
    if (jeito === 1) por([134, 126, 112], 0.35)
    if (jeito === 2) {
      // Aletas: o painel inteiro em ripas, uma clara e uma escura.
      const ripa = Math.sin(((painel * 40) % 1 < 0.5 ? x : y) * 3.4)
      por(ripa > 0 ? [166, 174, 182] : [70, 76, 84], Math.abs(ripa) * (0.12 + 0.26 * medio) * suave(0.8, 1.2, vala))
    }
    // O tanque: tampa redonda com aro, no meio do painel.
    const raio = 5.2 + painel * 2
    const doMeio = jeito === 3 ? Math.hypot((pu - 0.5) * largura, (pv - 0.5) * PAINEL[0]) : 99
    const outra = (chapa * 13.7) % 1
    const eGrade = m.grades > 0 && doMeio > raio + 0.6 && (jeito === 4 ? outra < m.grades * 0.8 : outra < m.grades * 0.09)
    if (fino > 0 && !eGrade && (jeito === 5 || outra > 0.86) && f.junta > 0.22) {
      // Chapa de piso: losangos em relevo, uma fileira para cada lado.
      const [a, b] = [(x + y) * 2.1, (x - y) * 2.1]
      const par = (Math.floor(a) + Math.floor(b)) & 1
      const [p, r] = [(a - Math.floor(a) - 0.5), (b - Math.floor(b) - 0.5)]
      const gota = 1 - suave(0.13, 0.2, Math.hypot(par ? p : p * 2.6, par ? r * 2.6 : r))
      if (gota > 0) por([196, 203, 208], gota * 0.42 * fino, 1 - (p + r) * 0.5)
    }
    if (doMeio < raio + 0.5) {
      const dx = (pu - 0.5) * largura
      const dy = (pv - 0.5) * PAINEL[0]
      const abaula = -(dx * SX + dy * SY) / raio
      por([128, 138, 148], suave(raio + 0.1, raio - 0.1, doMeio), 1 + abaula * 0.2)
      por([52, 57, 64], (1 - suave(0.12, 0.3 + T.passo, Math.abs(doMeio - raio))) * 0.75)
      por([206, 213, 218], (1 - suave(0.08, 0.24 + T.passo, Math.abs(doMeio - raio + 0.5))) * (0.3 + abaula * 0.4))
      const gomo = Math.abs(((Math.atan2(dy, dx) / Math.PI) * 6 + 24) % 1 - 0.5)
      if (doMeio > 1.4) por([60, 66, 74], (1 - suave(0.02, 0.04 + T.passo * 0.3, (0.5 - gomo) * doMeio * 0.5)) * 0.5)
    }
    // O brilho corre em faixas inclinadas, quebradas de painel em painel: é o céu nelas.
    const [ceu, forte] = CEU[hora]
    const faixa = Math.sin((x * 0.76 + y * 0.42) * 0.17 + largo * 3 + painel * 5 + chapa * 0.9 * medio)
    por(ceu, entre(suave(0.1, 1, faixa) * 0.46 * m.brilho * forte * (1 - pisada * 0.3), 0, 0.85))
    if (eGrade && f.junta > 0.2 && medio > 0) {
      const vao = 1 - suave(0.2, 0.26, f.junta)
      por([34, 38, 44], (1 - vao) * 0.84 * medio)
      if (fino > 0) {
        const [a, b] = [Math.abs((x * 4.2) % 1 - 0.5), Math.abs((y * 2.1) % 1 - 0.5)]
        const barra = Math.max(suave(0.26, 0.36, a), suave(0.38, 0.44, b))
        por([128, 136, 144], barra * 0.9 * fino * (1 - vao))
      } else por([98, 106, 114], (1 - vao) * medio * 0.8)
    }
    if (medio > 0 && doMeio > raio + 0.4) {
      const emenda = 1 - suave(0.03, 0.05 + T.passo, f.junta)
      if (fino > 0) por([206, 213, 218], (1 - suave(0.05, 0.11, f.junta)) * (f.v < 0.5 ? 0.42 : 0.08) * fino)
      por([44, 48, 54], emenda * 0.7 * medio * lisura)
      if (fino > 0.55 && f.junta > 0.1 && f.junta < 0.24) {
        const [ru, rv] = [Math.abs(((f.u * 9) % 1) - 0.5) * 0.42, Math.abs(f.junta - 0.17)]
        const pertoDoLado = f.v * 2.6 < 0.26 || (1 - f.v) * 2.6 < 0.26
        const longeDoPino = pertoDoLado ? Math.hypot(ru, rv) : Math.hypot(Math.abs(((f.v * 5) % 1) - 0.5) * 0.52, rv)
        const pino = 1 - suave(0.045, 0.045 + T.passo * 1.2, longeDoPino)
        if (pino > 0) por([188, 195, 201], pino * 0.8)
        else por([50, 54, 60], (1 - suave(0.05, 0.1, longeDoPino)) * 0.4)
      }
    }
    // A vala entre os painéis: funda, com a quina de cima no sol.
    por([214, 220, 225], (1 - suave(0.3, 0.52 + T.passo, vala)) * (pv < 0.5 ? 0.4 : 0.12))
    por([38, 42, 49], (1 - suave(0.2, 0.3 + T.passo, vala)) * 0.85)
    // A ferrugem nasce na emenda e escorre; a chapa velha tem mais.
    const velha = m.ferrugem * 1.5 - 0.86 + largo * 0.9 + (painel - 0.5) * 0.4 + (chapa - 0.5) * 0.3 * medio + ruido(x * 0.9, y * 0.55) * 0.4 + ruido(x * 0.3, y * 0.3) * 0.4 + (1 - suave(0, 0.5, f.junta)) * 0.24 * medio
    const quanto = suave(0, 0.5, velha)
    if (m.ferrugem > 0 && quanto > 0) por(ruido(x * 1.9, y * 1.9) + quanto * 0.4 > 0.1 ? [158, 94, 58] : [108, 68, 48], quanto * 0.74, 0.96 + ruido(x * 7, y * 7) * 0.3 * fino)
    if (m.tubos > 0) tubos(x, y, m)
  }

  /** Tubos que correm pelo convés, deitados e em pé, com flange a cada tanto e a sombra ao lado: uns finos, uns grossos em feixe. */
  function tubos(x, y, m) {
    for (const [s, v, sal, cada] of [[x, y, 611, 23], [y, x, 617, 31]]) {
      const n = Math.round(v / cada)
      const trecho = Math.floor(s / 26 + sorte(sal, n))
      if (sorte(sal + 1, n, trecho) > m.tubos * 1.3) continue
      const aoLongo = (s / 26 + sorte(sal, n) - trecho) * 26
      const quantos = 1 + Math.floor(sorte(sal + 2, n, trecho) * 3)
      for (let k = 0; k < quantos; k += 1) {
        const r = k ? 0.34 : 0.55
        const d = v - n * cada - k * 1.1
        const ponta = Math.min(aoLongo - 0.4, 25.6 - aoLongo)
        if (ponta < -0.1 || d > r + 0.9 || d < -r - 0.14) continue
        const flange = Math.abs(((aoLongo / 5.2) % 1) - 0.5) > 0.465 || ponta < 0.3 ? 0.1 : 0
        const cobre = (1 - suave(r + flange - T.passo, r + flange + T.passo, Math.abs(d))) * suave(-0.05, 0.05, ponta)
        if (cobre < 1) por([26, 29, 36], (1 - suave(r * 0.8, r + 0.75, Math.abs(d - 0.26))) * 0.5)
        const volta = d / (r + flange)
        const cobreada = sorte(sal + 3, n, trecho, k) < 0.35
        const luz = 0.62 + 0.62 * (1 - suave(0, 1.1, Math.abs(volta + 0.32))) - Math.max(0, volta) * 0.25
        if (cobre > 0) por(cobreada ? [176, 116, 78] : [152, 160, 168], cobre, flange ? luz * 0.86 : luz)
      }
    }
  }

  function daNeve(o, x, y, pisada, m) {
    const largo = ruido(x * 0.045, y * 0.045)
    const meia = ruido(x * 0.21, y * 0.21)
    tinta(124, 116, 104, 0.98 + meia * 0.2 + ruido(x * 6, y * 6) * 0.14 * fino)
    const cobre = suave(-0.3, 0.14, m.camada * 1.7 - 0.72 + largo * 0.5 + meia * 0.4 + ruido(x * 1.4, y * 1.4) * 0.14 - pisada * (0.95 - m.camada * 0.6))
    if (cobre <= 0) return
    const monte = (meia - ruido(x * 0.21 + 0.16, y * 0.21 + 0.24)) * 1.7 + (ruido(x * 0.9, y * 0.9) - ruido(x * 0.9 + 0.2, y * 0.9 + 0.3)) * 0.5 * fino
    const sol = entre(0.74 - monte + ruido(x * 8, y * 8) * 0.1 * fino, 0, 1)
    por([mistura(176, 232, sol), mistura(192, 237, sol), mistura(216, 243, sol)], cobre * 0.97)
    if (pisada > 0) por([196, 202, 212], pisada * 0.3 * cobre)
  }

  function daCinza(o, x, y, pisada, m) {
    const largo = ruido(x * 0.05, y * 0.05) * 0.8 + ruido(x * 0.22, y * 0.22) * 0.5
    const onda = ondas(x, y, 0.6 * (1 - pisada))
    tinta(88, 84, 84, 1 + largo * 0.34 + onda * 0.07 + (ruido(x * 2.8, y * 2.8) * 0.12 + ruido(x * 10, y * 10) * 0.12) * fino)
    por([132, 127, 124], suave(0.05, 0.5, largo) * 0.4)
    if (pisada > 0) por([112, 105, 101], pisada * 0.4)
    const [tx, ty] = [ruido(x * 0.7, y * 0.7) * 1.1 * medio, ruido(x * 0.7 + 23, y * 0.7) * 1.1 * medio]
    const { fenda } = crosta.medir(x + tx, y + ty)
    const seca = suave(-0.12, 0.2, ruido(x * 0.1 + 51, y * 0.1) + 0.06 - pisada * 0.5)
    if (seca <= 0) return
    const risco = 1 - suave(0.05, 0.13 + T.passo, fenda)
    por([34, 31, 33], risco * seca * 0.85 * (0.35 + medio * 0.65))
    const viva = suave(0.32 - m.brasas * 0.75, 0.66 - m.brasas * 0.6, ruido(x * 0.19 + 5, y * 0.19) + ruido(x * 0.8, y * 0.8) * 0.3 + 0.12)
    if (m.brasas <= 0 || viva <= 0) return
    const [halo, miolo] = [(1 - suave(0, 0.62, fenda)) * viva * seca, (1 - suave(0.02, 0.09 + T.passo * 0.7, fenda)) * viva * seca]
    por([206, 76, 30], halo * 0.34)
    por([255, 158, 62], miolo * (0.3 + medio * 0.65))
    saiu.brasa = Math.max(halo * 0.5, miolo)
  }
}
