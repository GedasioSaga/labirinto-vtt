/**
 * O PINTOR BRANCO E AZUL: as casas cúbicas com terraço, as cúpulas, os cones, as abóbadas e os armazéns, mais o que só
 * existe neste estilo (laje clara da rua, escadaria, arco, toldo, guarda-sol, farolete) e o moinho, que vale nos dois.
 *
 * O telhado sai como imagem no nível pedido, do mesmo jeito do telhado de telha: níveis, sombra e carimbo do `pintor.js`
 * seguem sem saber a diferença. Tudo é distância até uma forma, por isso fica nítido em qualquer zoom. A luz vem de cima,
 * à esquerda; a sombra é azul, que é o que faz o branco parecer branco.
 */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { caixaDosPontos, comprimento, distanciaAoTrecho, entre, mistura, ruido, sorte } from '../contas.js'
import { PX } from '../cena.js'
import { cadaPixel, suave } from '../pincel.js'
import { DEITADAS, DE_PEDRA, MOINHO, QUEDA_DAS_PAS, imagemDoRotor } from './rotor.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
export const SOMBRA_AZUL = [58, 82, 128]
const OURO = [206, 168, 84]
/** Os pisos do terraço: cal, barro lavado, pedra, areia e lajota rosada. */
const PISOS = [[238, 234, 224], [230, 219, 199], [222, 219, 211], [234, 224, 205], [226, 205, 185]]
const PARAPEITO = 0.24
/** A madeira escura da varanda do moinho. */
const VARANDA = [128, 94, 64]
/** Meia largura de cada andar da torre do sino, e até onde vai a sombra dela, em quadrados. */
const TORRE_DO_SINO = { corpo: 2.4, sino: 1.85, cupula: 1.5, alto: 8.4 }
/**
 * Distância até a sombra de um bloco quadrado que cai entre `de` e `ate` quadrados. Ao longo da sombra a conta só desce e
 * depois só sobe: basta ir fechando o cerco em volta do menor valor.
 */
function sombraDoBloco(dx, dy, meia, de, ate) {
  const f = (t) => Math.max(Math.abs(dx - SX * t), Math.abs(dy - SY * t)) - meia
  let [a, b] = [de, ate]
  for (let k = 0; k < 9; k += 1) {
    const [m, n] = [a + (b - a) / 3, b - (b - a) / 3]
    if (f(m) < f(n)) b = n
    else a = m
  }
  return f((a + b) / 2)
}
const AGUA_DA_PISCINA = [92, 190, 200]
const FOLHA = [92, 124, 78]
const FLORES = [[204, 74, 118], [196, 58, 62], [224, 122, 158]]
const LARGURA_DA_ABOBADA = 3

// ---------------------------------------------------------------- o desenho de uma casa

/** Volumes, redondos e coisas do terraço, em quadrados a partir do canto A (u ao longo da frente, v para dentro). */
function desenhoDaCasa(veste, w, d) {
  const q = (k) => sorte(141, veste.h, k)
  const menor = Math.min(w, d)
  const { forma } = veste
  const base = { u0: 0, v0: 0, u1: w, v1: d, z: 0, faixa: veste.faixa, piso: PISOS[Math.floor(q(0) * 5)], ladrilho: q(1) < 0.45 }
  const desenho = { volumes: [base], redondo: null, abobada: null, coisas: [] }
  if (forma === 'armazem') {
    desenho.abobada = { ao: 'v', quantas: Math.max(2, Math.round(w / LARGURA_DA_ABOBADA)), azul: true }
    return desenho
  }
  if (forma === 'abobada') {
    const ao = w >= d ? 'u' : 'v'
    desenho.abobada = { ao, quantas: Math.max(1, Math.round((ao === 'u' ? d : w) / LARGURA_DA_ABOBADA)), azul: q(2) < 0.22 }
    return desenho
  }
  if (forma === 'cone' || forma === 'cupula') {
    const r = forma === 'cone' ? menor / 2 - 0.12 : menor * 0.35
    const folga = forma === 'cone' ? r + 0.1 : r + 0.55
    // Na planta comprida o redondo fica numa ponta e o resto é um corpo baixo.
    const sobra = [w - folga * 2, d - folga * 2].map((v) => Math.max(0, v))
    const [u, v] = [folga + sobra[0] * (q(3) < 0.5 ? 0 : 1), folga + sobra[1] * (q(4) < 0.5 ? 0 : 1)]
    desenho.redondo = { forma, u: forma === 'cupula' && sobra[0] < 1 ? w / 2 : u, v: forma === 'cupula' && sobra[1] < 1 ? d / 2 : v, r, so: forma === 'cone' && Math.max(...sobra) < 1.4 }
    return desenho
  }
  // O andar de cima ocupa uma ponta da casa; o que sobra é o terraço.
  let livre = [0, 0, w, d]
  if (menor >= 3.4) {
    const parte = 0.34 + q(5) * 0.22
    const naFrente = q(6) < 0.5
    const deitado = w >= d ? q(7) < 0.75 : q(7) < 0.25
    const recuo = q(8) < 0.4 ? 1 + q(9) : 0
    const alto = { z: 0.75 + q(10) * 0.7, faixa: q(11) < 0.4, piso: PISOS[Math.floor(q(12) * 5)], ladrilho: q(13) < 0.3 }
    if (deitado) {
      const corte = w * parte
      desenho.volumes.push({ ...alto, u0: naFrente ? 0 : w - corte, u1: naFrente ? corte : w, v0: q(14) < 0.5 ? recuo : 0, v1: d - (q(14) < 0.5 ? 0 : recuo) })
      livre = naFrente ? [corte, 0, w, d] : [0, 0, w - corte, d]
    } else {
      const corte = d * parte
      desenho.volumes.push({ ...alto, v0: naFrente ? 0 : d - corte, v1: naFrente ? corte : d, u0: q(14) < 0.5 ? recuo : 0, u1: w - (q(14) < 0.5 ? 0 : recuo) })
      livre = naFrente ? [0, corte, w, d] : [0, 0, w, d - corte]
    }
    // A casinha da escada, por cima do andar de cima.
    if (q(15) < 0.5 && menor >= 4.6) {
      const c = desenho.volumes[1]
      const [cu, cv] = [mistura(c.u0 + 0.9, c.u1 - 0.9, q(16)), mistura(c.v0 + 0.9, c.v1 - 0.9, q(17))]
      desenho.volumes.push({ u0: cu - 0.62, u1: cu + 0.62, v0: cv - 0.62, v1: cv + 0.62, z: c.z + 0.6, faixa: q(18) < 0.3, piso: PISOS[0], cupulinha: q(19) < 0.4 })
    }
  }
  porNoTerraco(desenho, livre, veste.terraco, q)
  return desenho
}

function porNoTerraco({ coisas }, [u0, v0, u1, v1], cheio, q) {
  const [a, b, c, e] = [u0 + PARAPEITO + 0.2, v0 + PARAPEITO + 0.2, u1 - PARAPEITO - 0.2, v1 - PARAPEITO - 0.2]
  const [w, d] = [c - a, e - b]
  if (Math.min(w, d) < 0.7) return
  const deitado = w >= d
  /** `t` ao comprido do terraço, `s` de través, de 0 a 1. */
  const em = (t, s) => (deitado ? [a + w * t, b + d * s] : [a + w * s, b + d * t])
  const giro = deitado ? 0 : Math.PI / 2
  const [longo, curto] = [Math.max(w, d), Math.min(w, d)]
  const vaso = (t, s, k) => coisas.push({ tipo: 'vaso', p: em(t, s), r: 0.2 + q(k) * 0.12, flor: Math.floor(q(k + 1) * 4) })
  if (q(30) < 0.8) vaso(0.05, 0.08, 31)
  if (q(33) < 0.55) vaso(0.95, 0.92, 34)
  if (!cheio) {
    if (longo > 2 && q(36) < 0.5) coisas.push({ tipo: 'varal', p: em(0.5, 0.5), giro, comp: Math.min(3, longo * 0.8), sorte: q(37) })
    return
  }
  const virado = q(38) < 0.5
  const ponta = (t) => (virado ? 1 - t : t)
  if (longo >= 3 && curto >= 1.7 && q(39) < 0.6) {
    const [pw, pd] = [Math.min(2.6, longo * 0.46), Math.min(1.7, curto * 0.66)]
    coisas.push({ tipo: 'piscina', p: em(ponta(0.28), 0.5), giro, meia: [pw / 2, pd / 2] })
    for (const k of [0, 1]) if (longo * 0.44 > 0.8 + k * 0.85) coisas.push({ tipo: 'cadeira', p: em(ponta(0.64 + (k * 0.85) / longo), 0.42), giro: giro + Math.PI / 2 })
    if (longo > 4) coisas.push({ tipo: 'sol', p: em(ponta(0.93), 0.6), r: 0.72, listra: q(40) < 0.5, giro: q(41) * 3 })
    return
  }
  if (longo > 2.6 && curto > 1.2 && q(42) < 0.4) coisas.push({ tipo: 'latada', p: em(ponta(0.24), 0.5), giro, meia: [Math.min(1.1, longo * 0.22), curto / 2] })
  coisas.push({ tipo: 'sol', p: em(ponta(longo > 2.6 ? 0.68 : 0.5), 0.5), r: Math.min(0.95, curto * 0.46), listra: q(43) < 0.5, giro: q(44) * 3 })
  if (longo > 3.4) coisas.push({ tipo: 'cadeira', p: em(ponta(0.93), 0.45), giro: giro + Math.PI / 2 })
}

// ---------------------------------------------------------------- a imagem

const TOM = [0, 0, 0]
const pinta = (c, luz, a) => { for (let k = 0; k < 3; k += 1) TOM[k] = mistura(TOM[k], c[k] * luz, a) }
const naSombra = (f) => pinta(SOMBRA_AZUL, 1, f)
/** Distância até um retângulo de cantos redondos: negativa dentro. */
const quadro = (x, y, mx, my, r) => {
  const [dx, dy] = [Math.abs(x) - mx + r, Math.abs(y) - my + r]
  return Math.max(Math.min(Math.max(dx, dy), 0) + comprimento(Math.max(dx, 0), Math.max(dy, 0)) - r, -9)
}

/** O telhado deste jeito num nível: `{ L, A, x, y, px }`, com a cor já vezes a opacidade, como os de telha. */
export function pintarTelhadoBranco(t, nivel, { parede, tinta }) {
  const u = 2 ** nivel / PX
  const [A, B, , D] = t.cantos
  const [w, d] = [comprimento(B[0] - A[0], B[1] - A[1]), comprimento(D[0] - A[0], D[1] - A[1])]
  const [ux, uy, vx, vy] = [(B[0] - A[0]) / w, (B[1] - A[1]) / w, (D[0] - A[0]) / d, (D[1] - A[1]) / d]
  const desenho = desenhoDaCasa(t.veste, w, d)
  // O sol no lado de dentro da casa: o desenho é girado, a luz não.
  const casa = { w, d, desenho, tinta, parede, u, sx: SX * ux + SY * uy, sy: SX * vx + SY * vy, claro: parede.map((v) => v * (0.965 + sorte(142, t.veste.h) * 0.07)) }
  // Cada tinta desbotou do seu jeito: o azul igual em toda porta parece plástico.
  const [sol, cinza] = [0.94 + sorte(149, t.veste.h) * 0.18, 0.08 + sorte(150, t.veste.h) * 0.2]
  casa.tinta = tinta.map((v) => mistura(v * sol, (tinta[0] + tinta[1] + tinta[2]) / 3 + 26, cinza))
  const caixa = caixaDosPontos(t.cantos, 0.1)
  const [x, y] = [Math.floor(caixa[0] / u), Math.floor(caixa[1] / u)]
  const [L, H] = [Math.ceil(caixa[2] / u) - x, Math.ceil(caixa[3] / u) - y]
  const px = new Float32Array(L * H * 4)
  for (let j = 0; j < H; j += 1) {
    for (let i = 0; i < L; i += 1) {
      const [X, Y] = [(x + i + 0.5) * u - A[0], (y + j + 0.5) * u - A[1]]
      const [pu, pv] = [X * ux + Y * uy, X * vx + Y * vy]
      const daBeira = beiraDaCasa(casa, pu, pv)
      const a = entre(daBeira / u + 0.5, 0, 1)
      if (a <= 0) continue
      pixelDaCasa(casa, pu, pv, daBeira)
      const o = (j * L + i) * 4
      for (let k = 0; k < 3; k += 1) px[o + k] = TOM[k] * a
      px[o + 3] = a
    }
  }
  return { L, A: H, x, y, px }
}

/** Quanto o ponto está para dentro da casa; na casa redonda, do círculo. */
function beiraDaCasa({ w, d, desenho: { redondo } }, u, v) {
  if (redondo && redondo.so) return redondo.r + 0.1 - comprimento(u - redondo.u, v - redondo.v)
  return Math.min(u, v, w - u, d - v)
}

function pixelDaCasa(casa, u, v, daBeira) {
  const { desenho } = casa
  if (desenho.abobada) abobadas(casa, desenho.abobada, u, v)
  else if (!desenho.redondo || !desenho.redondo.so) blocos(casa, desenho.volumes, u, v)
  for (const c of desenho.coisas) coisaDoTerraco(casa, c, u, v)
  if (desenho.redondo) (desenho.redondo.forma === 'cone' ? cone : cupula)(casa, desenho.redondo, u, v)
  // O traço é um tom escuro e azulado do próprio branco, nunca preto.
  pinta([112, 118, 138], 1, (1 - suave(0.02, 0.05 + casa.u, daBeira)) * 0.5)
}

/** Os cubos da casa: parapeito claro (ou azul), o piso mais baixo dentro dele e a sombra do que é mais alto. */
function blocos(casa, volumes, u, v) {
  const { sx, sy, tinta, claro } = casa
  const passo = casa.u
  const dentroDe = (b, x, y) => Math.min(x - b.u0, y - b.v0, b.u1 - x, b.v1 - y)
  let topo = volumes[0]
  for (const b of volumes) if (b.z > topo.z && dentroDe(b, u, v) > 0) topo = b
  const e = dentroDe(topo, u, v)
  const largo = ruido(u * 0.7 + topo.z * 9, v * 0.7)
  if (topo.cupulinha) {
    pinta(claro, 1.02, 1)
    bola(casa, (topo.u0 + topo.u1) / 2, (topo.v0 + topo.v1) / 2, 0.5, u, v)
  } else if (e < PARAPEITO) {
    // O lado do parapeito que olha para o sol brilha; o de costas esfria.
    const deQue = Math.abs(e - (u - topo.u0)) < 1e-6 ? -sx : Math.abs(e - (topo.u1 - u)) < 1e-6 ? sx : Math.abs(e - (v - topo.v0)) < 1e-6 ? -sy : sy
    const luz = 1.03 + deQue * 0.05
    pinta(topo.faixa ? tinta : claro, topo.faixa ? luz * (1.02 + ruido(u * 3, v * 3) * 0.12) : luz, 1)
    pinta([255, 252, 244], 1, (1 - suave(0, 0.07 + passo, Math.abs(e - 0.06))) * (topo.faixa ? 0.16 : 0.5))
  } else {
    const junta = topo.ladrilho ? Math.min(...[u, v].map((k) => Math.abs((k / 0.62) % 1 - 0.5))) : 1
    const ladrilho = topo.ladrilho ? (sorte(143, Math.floor(u / 0.62), Math.floor(v / 0.62)) - 0.5) * 0.05 : 0
    pinta(topo.piso, 0.985 + largo * 0.09 + ladrilho + ruido(u * 6, v * 6) * 0.035, 1)
    if (topo.ladrilho) pinta([150, 142, 130], 1, (1 - suave(0.02, 0.05 + passo, junta * 0.62)) * 0.2 * entre(1.4 - passo * 9, 0, 1))
    // O parapeito joga sombra para dentro, do lado da luz.
    const alcance = 0.5
    const recuado = Math.min(dentroDe(topo, u - sx * alcance, v - sy * alcance), dentroDe(topo, u - sx * alcance * 0.5, v - sy * alcance * 0.5)) - PARAPEITO
    naSombra((1 - suave(-0.05, 0.05 + passo, recuado)) * 0.44)
    pinta(claro, 0.9, (1 - suave(0, 0.05 + passo, e - PARAPEITO)) * 0.4)
  }
  for (const b of volumes) {
    if (b.z <= topo.z) continue
    const alto = (b.z - topo.z) * 0.95
    const f = Math.max(dentroDe(b, u - sx * alto, v - sy * alto), dentroDe(b, u - sx * alto * 0.6, v - sy * alto * 0.6), dentroDe(b, u - sx * alto * 0.25, v - sy * alto * 0.25))
    naSombra(suave(-0.05, 0.05 + passo, f) * 0.5)
  }
}

/** Arcos deitados lado a lado: a curva dá a luz. O branco esfria do lado da sombra, o azul do armazém tem as nervuras. */
function abobadas(casa, { ao, quantas, azul }, u, v) {
  const { w, d, sx, sy, tinta, claro } = casa
  const passo = casa.u
  const [s, t, comp, larg, sol] = ao === 'u' ? [u, v, w, d, sy] : [v, u, d, w, sx]
  const cada = larg / quantas
  const c = ((t / cada) % 1) * 2 - 1
  const naPonta = Math.min(s, comp - s)
  const cor = azul ? tinta : claro
  const curva = Math.sqrt(Math.max(0, 1 - c * c * 0.92))
  const luz = (azul ? 0.74 : 0.8) + curva * (azul ? 0.36 : 0.23) - c * sol * (azul ? 0.36 : 0.16)
  pinta(cor, luz * (1 + ruido(s * 1.1, t * 3) * 0.08), 1)
  naSombra(entre(c * sol - 0.1, 0, 1) * (azul ? 0.22 : 0.42))
  if (azul) pinta([236, 238, 236], 1, (1 - suave(0.02, 0.05 + passo, Math.abs((s / 1.1) % 1 - 0.5) * 1.1)) * 0.2 * entre(1.3 - passo * 6, 0, 1))
  // A calha funda entre dois arcos e a empena branca nas pontas.
  naSombra((1 - suave(0.03, 0.16 + passo, (1 - Math.abs(c)) * cada * 0.5)) * 0.5)
  pinta([255, 252, 242], 1, (1 - suave(0.05, 0.3, Math.abs(c + sol * 0.42))) * (azul ? 0.2 : 0.3))
  const empena = 1 - suave(0.3, 0.3 + passo, naPonta)
  if (empena > 0) pinta(claro, 1.04, empena)
  else {
    const solDaPonta = ao === 'u' ? sx : sy
    const daSombra = solDaPonta > 0 ? s : comp - s
    naSombra((1 - suave(0.3, 0.72, daSombra)) * 0.34 * Math.abs(solDaPonta))
  }
}

/** Meia esfera com friso dourado e luz de cima à esquerda. */
function bola(casa, cu, cv, r, u, v) {
  const { sx, sy, tinta } = casa
  const passo = casa.u
  const [x, y] = [(u - cu) / r, (v - cv) / r]
  const f = comprimento(x, y)
  if (f > 1 + passo / r) return
  const z = Math.sqrt(Math.max(0, 1 - f * f))
  const luz = 0.62 + entre(-(x * sx + y * sy) * 0.52 + z * 0.48, -0.2, 0.8) * 0.82
  const cobre = 1 - suave(-passo / r, passo / r, f - 1)
  const a = (Math.atan2(y, x) / (Math.PI * 2)) * 12
  const gomo = Math.abs(a - Math.floor(a) - 0.5) * 2
  pinta(tinta, luz * (1 - 0.1 * suave(0.82, 1, gomo) * entre(f * 2 - 0.3, 0, 1)), cobre)
  const brilho = comprimento(x + sx * 0.42, y + sy * 0.42)
  pinta([255, 252, 244], 1, (1 - suave(0.02, 0.4, brilho)) * 0.5 * cobre)
}

function cupula(casa, { u: cu, v: cv, r }, u, v) {
  const { sx, sy, claro } = casa
  const passo = casa.u
  const f = comprimento(u - cu, v - cv)
  const tambor = r + 0.3
  const daSombra = Math.min(...[0.45, 0.85, 1.25].map((k) => comprimento(u - cu - sx * k, v - cv - sy * k) - tambor + k * 0.12))
  if (f > tambor) naSombra((1 - suave(-0.06, 0.06 + passo, daSombra)) * 0.5)
  pinta(claro, 1.03 - ((u - cu) * sx + (v - cv) * sy) * (0.12 / r), 1 - suave(tambor - passo, tambor + passo * 0.5, f))
  pinta(OURO, 1.06 - ((u - cu) * sx + (v - cv) * sy) * (0.3 / r), (1 - suave(r + 0.1 - passo * 0.5, r + 0.1 + passo * 0.5, f)) * 0.95)
  bola(casa, cu, cv, r, u, v)
  lanternim(casa, cu, cv, Math.min(0.34, r * 0.2), u, v)
}

/** O bloquinho branco com a ponta dourada, no alto de cúpula e de cone. */
function lanternim(casa, cu, cv, r, u, v) {
  const { sx, sy } = casa
  const f = comprimento(u - cu, v - cv)
  naSombra((1 - suave(r * 0.7, r * 1.3 + casa.u, Math.min(comprimento(u - cu - sx * r * 1.6, v - cv - sy * r * 1.6), comprimento(u - cu - sx * r * 0.8, v - cv - sy * r * 0.8)))) * 0.42)
  pinta([246, 243, 234], 1.02 - ((u - cu) * sx + (v - cv) * sy) * (0.2 / r), 1 - suave(r - casa.u * 0.5, r + casa.u * 0.5, f))
  pinta(OURO, 1.12, 1 - suave(r * 0.42, r * 0.5 + casa.u * 0.5, f))
}

/** O cone de doze águas, com o beiral para fora da torre branca e o friso dourado. */
function cone(casa, { u: cu, v: cv, r, so }, u, v) {
  const { sx, sy, tinta } = casa
  const passo = casa.u
  const [x, y] = [u - cu, v - cv]
  const f = comprimento(x, y)
  if (!so && f > r) {
    const daSombra = Math.min(...[0.5, 1, 1.5].map((k) => comprimento(x - sx * k, y - sy * k) - r + k * 0.2))
    naSombra((1 - suave(-0.06, 0.06 + passo, daSombra)) * 0.5)
  }
  const cobre = 1 - suave(r - passo * 0.6, r + passo * 0.6, f)
  if (cobre <= 0 && !so) return
  if (so) pinta(casa.claro, 1, 1)
  const fatia = Math.floor((Math.atan2(y, x) / (Math.PI * 2)) * 12)
  const eixo = ((fatia + 0.5) / 12) * Math.PI * 2
  const sol = -(Math.cos(eixo) * sx + Math.sin(eixo) * sy)
  const fiada = f / 0.34
  const luz = 0.98 + sol * 0.34 + (sorte(144, fatia + 20, Math.floor(fiada)) - 0.5) * 0.07 - 0.14 * suave(0.78, 1, fiada - Math.floor(fiada)) * entre(1.3 - passo * 8, 0, 1)
  pinta(tinta, luz, cobre)
  pinta([255, 252, 244], 1, (1 - suave(0, 0.5, Math.abs(f - r * 0.5) / r)) * Math.max(0, sol - 0.55) * 0.5 * cobre)
  pinta(OURO, 1.02 + sol * 0.22, (1 - suave(0.05, 0.08 + passo * 0.5, Math.abs(f - r + 0.12))) * 0.9)
  lanternim(casa, cu, cv, Math.min(0.36, r * 0.15), u, v)
}

function coisaDoTerraco(casa, c, u, v) {
  const { sx, sy, tinta } = casa
  const aa = Math.max(0.03, casa.u * 0.7)
  const [dx, dy] = [u - c.p[0], v - c.p[1]]
  if (Math.abs(dx) > 2.4 || Math.abs(dy) > 2.4) return
  if (c.tipo === 'vaso') {
    const f = comprimento(dx, dy)
    if (f > c.r * 2 + 0.4) return
    naSombra((1 - suave(c.r * 0.7, c.r * 1.1 + aa, comprimento(dx - sx * 0.2, dy - sy * 0.2))) * 0.4)
    const folha = c.r * (0.86 + ruido(dx * 9, dy * 9 + c.r * 50) * 0.5)
    pinta(FOLHA, 0.95 + ruido(dx * 14, dy * 14) * 0.7 - (dx * sx + dy * sy) * 0.7, 1 - suave(folha - aa, folha + aa, f))
    if (c.flor < 3) pinta(FLORES[c.flor], 1.05, (1 - suave(folha - aa, folha, f)) * suave(0.02, 0.16, ruido(dx * 11 + 5, dy * 11)))
    return
  }
  const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
  const [x, y] = [dx * co + dy * si, dy * co - dx * si]
  const [lx, ly] = [sx * co + sy * si, sy * co - sx * si]
  if (c.tipo === 'piscina') {
    const f = quadro(x, y, c.meia[0], c.meia[1], 0.22)
    pinta([240, 236, 224], 1.03, 1 - suave(0.16 - aa, 0.16 + aa, f))
    const agua = 1 - suave(-aa, aa, f)
    if (agua <= 0) return
    pinta(AGUA_DA_PISCINA, 0.98 + ruido(x * 2.2, y * 3.1) * 0.24 - f * 0.05, agua)
    naSombra((1 - suave(-0.02, 0.06, -quadro(x - lx * 0.2, y - ly * 0.2, c.meia[0], c.meia[1], 0.22))) * 0.34 * agua)
    pinta([246, 250, 248], 1, (1 - suave(0.02, 0.06, Math.abs(ruido(x * 1.8 + 7, y * 2.4)))) * 0.24 * agua)
    return
  }
  if (c.tipo === 'cadeira') {
    naSombra((1 - suave(0, 0.08 + aa, quadro(x - lx * 0.14, y - ly * 0.14, 0.6, 0.26, 0.06))) * 0.36)
    const cama = quadro(x, y, 0.6, 0.26, 0.06)
    pinta([244, 241, 232], 1.02, 1 - suave(-aa, aa, cama))
    pinta(tinta, 1.12, (1 - suave(-aa, aa, quadro(x + 0.06, y, 0.46, 0.18, 0.05))) * (x > 0.24 ? 0.55 : 0.9))
    return
  }
  if (c.tipo === 'varal') {
    if (Math.abs(x) > c.comp / 2 + 0.1 || Math.abs(y) > 0.6) return
    const peca = Math.floor((x + c.comp / 2) / 0.46)
    const m = (x + c.comp / 2) / 0.46 - peca - 0.5
    const h = sorte(145, Math.floor(c.sorte * 9999), peca)
    if (h < 0.75 && Math.abs(x) < c.comp / 2) {
      const pano = Math.max(Math.abs(m) * 0.46 - 0.18, Math.abs(y - 0.02) - 0.11 - h * 0.12)
      naSombra((1 - suave(0, 0.08, Math.max(Math.abs(m) * 0.46 - 0.18, Math.abs(y - 0.24) - 0.14))) * 0.3)
      pinta([[246, 243, 236], tinta, [214, 122, 104], [240, 214, 150]][Math.floor(h * 5.3)], 1.02 + m * 0.12, 1 - suave(-aa, aa, pano))
    }
    pinta([120, 112, 104], 1, (1 - suave(0.012, 0.03 + aa * 0.5, Math.abs(y))) * 0.7)
    return
  }
  if (c.tipo === 'latada') {
    const f = quadro(x, y, c.meia[0], c.meia[1], 0.02)
    if (f > 0.5) return
    naSombra((1 - suave(0, 0.12, quadro(x - lx * 0.35, y - ly * 0.35, c.meia[0], c.meia[1], 0.02))) * 0.3)
    const ripa = Math.abs((x / 0.3) % 1 - (x < 0 ? -0.5 : 0.5)) * 0.3
    pinta(tinta, 1.08, (1 - suave(0.05, 0.07 + aa * 0.6, ripa)) * (1 - suave(-aa, aa, f)))
    pinta(tinta, 0.92, (1 - suave(0.05, 0.05 + aa, Math.abs(Math.abs(y) - c.meia[1] + 0.08))) * (1 - suave(-aa, aa, f)))
    pinta(FOLHA, 0.92 + ruido(x * 8, y * 8) * 0.6, (1 - suave(0, 0.3, f + 0.5)) * suave(0.06, 0.2, ruido(x * 2.4 + 3, y * 2.4)) * 0.95)
    return
  }
  guardaSol(casa, c, x, y, lx, ly, aa)
}

function guardaSol({ tinta }, { r, listra }, x, y, lx, ly, aa) {
  const f = comprimento(x, y)
  if (f > r + 1) return
  naSombra((1 - suave(r - 0.1, r + 0.06 + aa, comprimento(x - lx * 0.42, y - ly * 0.42))) * 0.42)
  const gomo = Math.floor((Math.atan2(y, x) / (Math.PI * 2) + 1) * 8)
  const eixo = ((gomo + 0.5) / 8) * Math.PI * 2
  const beira = r * (0.94 + 0.06 * Math.cos((Math.atan2(y, x) - eixo) * 8))
  const luz = 1.04 - (Math.cos(eixo) * lx + Math.sin(eixo) * ly) * 0.2
  const cobre = 1 - suave(beira - aa, beira + aa, f)
  pinta(listra && gomo % 2 ? [244, 241, 232] : tinta, luz * 1.08, cobre)
  pinta([246, 243, 234], luz, (1 - suave(0.04, 0.06 + aa, Math.abs(f - r * 0.86))) * 0.6 * cobre)
  pinta([246, 243, 234], 1.05, 1 - suave(0.07, 0.08 + aa, f))
}

// ---------------------------------------------------------------- de longe e a sombra

/** Os contornos que fazem sombra no chão: a casa redonda não joga sombra quadrada. */
export function contornoDaSombra(t) {
  const [A, B, C, D] = t.cantos
  const [w, d] = [comprimento(B[0] - A[0], B[1] - A[1]), comprimento(D[0] - A[0], D[1] - A[1])]
  const { redondo } = desenhoDaCasa(t.veste, w, d)
  if (!redondo || !redondo.so) return [A, B, C, D]
  const [x, y] = [A[0] + ((B[0] - A[0]) * redondo.u) / w + ((D[0] - A[0]) * redondo.v) / d, A[1] + ((B[1] - A[1]) * redondo.u) / w + ((D[1] - A[1]) * redondo.v) / d]
  return Array.from({ length: 14 }, (_, k) => [x + Math.cos((k / 14) * Math.PI * 2) * redondo.r, y + Math.sin((k / 14) * Math.PI * 2) * redondo.r])
}

/** A cor da casa vista da cidade inteira: a do piso, com um miolo azul onde há cúpula, cone ou armazém. */
export function corDeLonge(t, { parede, tinta }) {
  const { forma, faixa, h } = t.veste
  const branco = parede.map((v, k) => mistura(v, PISOS[h % 5][k], 0.4) * (0.94 + (h % 7) / 70))
  if (forma === 'armazem' || forma === 'cone') return { fora: tinta.map((v) => v * (0.98 + (h % 9) / 60) + 8), miolo: tinta }
  return { fora: faixa ? branco.map((v, k) => mistura(v, tinta[k], 0.16)) : branco, miolo: forma === 'cupula' ? tinta : null }
}

// ---------------------------------------------------------------- a rua e o que fica nela

/** Laje clara irregular: cada pedra é um lugar, com a junta entre ela e a vizinha. `grande`: as da praça. */
export function laje(x, y, passo, grande, sai) {
  const lado = grande ? 1.25 : 0.86
  const largo = ruido(x * 0.35, y * 0.35)
  let tom = 1
  if (passo < 0.45) {
    const [cx, cy] = [Math.floor(x / lado), Math.floor(y / lado)]
    let [perto, segundo, qual] = [99, 99, 0]
    for (let j = -1; j <= 1; j += 1) {
      for (let i = -1; i <= 1; i += 1) {
        const h = sorte(146, cx + i, cy + j)
        const [dx, dy] = [x / lado - cx - i - 0.18 - h * 0.64, y / lado - cy - j - 0.18 - ((h * 91) % 1) * 0.64]
        const f = dx * dx + dy * dy
        if (f < perto) [segundo, perto, qual] = [perto, f, h]
        else if (f < segundo) segundo = f
      }
    }
    const junta = 1 - suave(0.03, 0.13 + passo * 0.8, Math.sqrt(segundo) - Math.sqrt(perto))
    tom = (0.955 + qual * 0.09) * (1 - junta * 0.19 * entre(1.5 - passo * 3.4, 0, 1))
  }
  const luz = tom * (1 + largo * 0.1 + ruido(x * 4.5, y * 4.5) * 0.05)
  sai[0] = 221 * luz
  sai[1] = 212 * luz
  sai[2] = (grande ? 194 : 196) * luz
}

export function criarEnfeitesBrancos({ cor, escurecer }) {
  const por = (c, tinta, luz, a) => { for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], tinta[k] * luz, a) }
  /** Cada pixel perto do eixo a-b, com a distância ao longo dele e de través. */
  const noEixo = (T, a, b, folga, faz) => {
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    cadaPixel(T, caixaDosPontos([a, b], folga), (q, x, y) => faz(q * 3, (x - a[0]) * ux + (y - a[1]) * uy, (y - a[1]) * ux - (x - a[0]) * uy, l, x, y))
    return [ux, uy]
  }

  /** Degraus de través no beco que desce. */
  function escada(T, e, estilo) {
    noEixo(T, e.a, e.b, e.larga / 2 + 0.5, (c, s, v, l, x, y) => {
      const f = Math.max(-s, s - l, Math.abs(v) - e.larga / 2)
      const a = 1 - suave(-0.05, 0.05 + T.passo, f)
      if (a <= 0) return
      const degrau = s / 0.44 - Math.floor(s / 0.44)
      por(c, estilo.parede, 0.93 + sorte(147, Math.floor(s / 0.44), Math.round(e.x)) * 0.07 + ruido(x * 5, y * 5) * 0.06, a)
      const f2 = 1 - suave(0.1, 0.34 + T.passo, degrau)
      escurecer(c, f2 * 0.36 * a * entre(1.5 - T.passo * 4, 0, 1))
    })
  }

  /** O arco que passa por cima do beco, de uma casa à outra. */
  function arco(T, e, estilo) {
    const [ax, bx] = [e.a, e.b]
    cadaPixel(T, caixaDosPontos([ax, bx], e.larga + 1.6), (q, x, y) => {
      const f = Math.min(distanciaAoTrecho(x - SX * 1.1, y - SY * 1.1, ...ax, ...bx), distanciaAoTrecho(x - SX * 0.6, y - SY * 0.6, ...ax, ...bx)) - e.larga / 2
      const a = (1 - suave(-0.1, 0.12, f)) * 0.42
      if (a > 0) escurecer(q * 3, a)
    })
    noEixo(T, ax, bx, e.larga / 2 + 0.3, (c, s, v, l, x, y) => {
      const f = Math.max(-s, s - l, Math.abs(v) - e.larga / 2)
      const a = 1 - suave(-T.passo * 0.6, T.passo * 0.6, f)
      if (a <= 0) return
      const borda = e.larga / 2 - Math.abs(v)
      por(c, estilo.parede, (borda < 0.2 ? 1.04 : 0.93) + ruido(x * 4, y * 4) * 0.05, a)
    })
  }

  /** Toldo de listras na praça e no cais. */
  function toldo(T, e, estilo) {
    const [co, si] = [Math.cos(e.giro), Math.sin(e.giro)]
    const [mx, my] = [e.larga / 2, e.funda / 2]
    cadaPixel(T, [e.x - 2.6, e.y - 2.6, e.x + 2.6, e.y + 2.6], (q, x, y) => {
      const no = (X, Y) => quadro(X * co + Y * si, Y * co - X * si, mx, my, 0.05)
      const c = q * 3
      const sombra = (1 - suave(-0.05, 0.16, Math.min(no(x - e.x - SX * 0.55, y - e.y - SY * 0.55), no(x - e.x - SX * 0.28, y - e.y - SY * 0.28)))) * 0.4
      if (sombra > 0) escurecer(c, sombra)
      const a = 1 - suave(-T.passo * 0.6, T.passo * 0.6, no(x - e.x, y - e.y))
      if (a <= 0) return
      const [u, v] = [(x - e.x) * co + (y - e.y) * si, (y - e.y) * co - (x - e.x) * si]
      const listra = Math.floor((u + mx) / 0.36) % 2
      por(c, listra ? [246, 243, 234] : estilo.tinta, 1.06 - (v / my) * (si * -SX + co * SY) * 0.12 + ruido(u * 2, v * 7) * 0.08, a)
      por(c, [246, 243, 234], 0.96, a * (1 - suave(0.03, 0.06 + T.passo, Math.abs(v))) * 0.4)
    })
  }

  /** Guarda-sol e cadeira na areia. */
  function guardaSolDaPraia(T, e, estilo) {
    const casa = { tinta: estilo.tinta, sx: SX, sy: SY, u: T.passo }
    cadaPixel(T, [e.x - 2.4, e.y - 2.4, e.x + 2.4, e.y + 2.4], (q, x, y) => {
      for (let k = 0; k < 3; k += 1) TOM[k] = cor[q * 3 + k]
      coisaDoTerraco(casa, { tipo: 'cadeira', p: [e.x + 1.15, e.y + 0.35], giro: e.giro }, x, y)
      coisaDoTerraco(casa, { tipo: 'sol', p: [e.x, e.y], r: 1, listra: e.listra, giro: e.giro }, x, y)
      for (let k = 0; k < 3; k += 1) cor[q * 3 + k] = TOM[k]
    })
  }

  /** O farolete branco da ponta do píer, com a tampa na cor dos detalhes. */
  function farolete(T, e, estilo) {
    const casa = { ...estilo, claro: estilo.parede, sx: SX, sy: SY, u: T.passo }
    cadaPixel(T, [e.x - 1.6, e.y - 1.6, e.x + 3.4, e.y + 3.8], (q, x, y) => {
      const f = Math.min(distanciaAoTrecho(x, y, e.x, e.y, e.x + SX * 2.2, e.y + SY * 2.2) - 0.75, 9)
      if (f < 0.1) escurecer(q * 3, (1 - suave(-0.1, 0.1, f)) * 0.42)
      for (let k = 0; k < 3; k += 1) TOM[k] = cor[q * 3 + k]
      const [dx, dy] = [x - e.x, y - e.y]
      const r = comprimento(dx, dy)
      pinta(estilo.parede, 1.02 - (dx * SX + dy * SY) * 0.12, 1 - suave(1.1 - T.passo, 1.1 + T.passo, r))
      pinta(estilo.tinta, 1, (1 - suave(0.05, 0.07 + T.passo, Math.abs(r - 0.98))) * 0.9)
      bola(casa, e.x, e.y, 0.62, x, y)
      lanternim(casa, e.x, e.y, 0.16, x, y)
      for (let k = 0; k < 3; k += 1) cor[q * 3 + k] = TOM[k]
    })
  }

  /**
   * O moinho, visto de cima: a varanda de madeira escura em volta da cintura da torre, a torre branca com janelas e duas
   * cintas douradas, e a tampa de doze águas. `parado`: as pás entram no desenho.
   */
  function moinho(T, e, estilo, parado) {
    const { parede, tinta } = estilo || DE_PEDRA
    const [torre, varanda] = [MOINHO.torre * e.tam, MOINHO.varanda * e.tam]
    const [alto, meiaAltura] = [7.2 * e.tam, 2.4 * e.tam]
    cadaPixel(T, [e.x - varanda - 1, e.y - varanda - 1, e.x + varanda + alto, e.y + varanda + alto], (q, x, y) => {
      const c = q * 3
      const longe = distanciaAoTrecho(x, y, e.x, e.y, e.x + SX * alto, e.y + SY * alto)
      const naTorre = longe - torre * 0.95
      const naVaranda = comprimento(x - e.x - SX * meiaAltura, y - e.y - SY * meiaAltura) - varanda
      const f = Math.max(1 - suave(-0.15, 0.2, naTorre), 1 - suave(-0.1, 0.16, naVaranda)) * 0.44
      if (f > 0) escurecer(c, f)
    })
    const casa = { tinta, claro: parede, sx: SX, sy: SY, u: T.passo }
    const postes = Math.max(10, Math.round(16 * e.tam))
    const chapeu = torre * 0.72
    // De longe as tábuas, os postes e as janelas são menores que o pixel: virariam chuvisco.
    const dePerto = entre(1.4 - T.passo * 8, 0, 1)
    cadaPixel(T, [e.x - varanda - 0.3, e.y - varanda - 0.3, e.x + varanda + 0.3, e.y + varanda + 0.3], (q, x, y) => {
      const c = q * 3
      for (let k = 0; k < 3; k += 1) TOM[k] = cor[c + k]
      const [dx, dy] = [x - e.x, y - e.y]
      const r = comprimento(dx, dy)
      const volta = Math.atan2(dy, dx) / (Math.PI * 2)
      const aa = Math.max(0.03, T.passo * 0.6)
      const sol = -(dx * SX + dy * SY) / Math.max(r, 0.01)
      const chao = 1 - suave(varanda - aa, varanda + aa, r)
      if (chao > 0) {
        const tabua = volta * postes * 4
        const junta = suave(0.8, 1, Math.abs(tabua - Math.floor(tabua) - 0.5) * 2)
        pinta(VARANDA, 0.94 + (sorte(148, Math.floor(tabua) + 90) - 0.5) * 0.2 * dePerto - 0.26 * junta * dePerto, chao)
        naSombra((1 - suave(torre * 0.94, torre * 1.04, comprimento(dx - SX * e.tam, dy - SY * e.tam))) * 0.5)
        // O corrimão claro por cima e os postes nele, um a cada arco da varanda.
        const naBeira = Math.abs(r - varanda + 0.17)
        const arcada = volta * postes
        const poste = Math.abs(arcada - Math.floor(arcada) - 0.5) * ((Math.PI * 2 * r) / postes)
        pinta(VARANDA, 0.62, (1 - suave(0.2, 0.24 + aa, Math.abs(r - varanda + 0.3))) * 0.8)
        pinta(VARANDA, 1.3 + sol * 0.18, 1 - suave(0.1, 0.12 + aa, naBeira))
        pinta([246, 240, 226], 1, (1 - suave(0.13, 0.15 + aa, Math.max(naBeira, poste))) * dePerto)
      }
      const naTorre = 1 - suave(torre - aa, torre + aa, r)
      if (naTorre > 0) {
        pinta(parede, 1 + sol * 0.13 * suave(chapeu, torre, r), naTorre)
        pinta(OURO, 1 + sol * 0.24, (1 - suave(0.09, 0.11 + aa, Math.abs(r - torre + 0.16))) * 0.9)
        const oitavo = volta * 8
        const naJanela = quadro(r - (torre + chapeu) / 2 - 0.02, (oitavo - Math.floor(oitavo) - 0.5) * ((Math.PI * 2 * r) / 8), 0.2 * e.tam, 0.3 * e.tam, 0.06)
        pinta([64, 78, 104], 1, (1 - suave(-aa, aa, naJanela)) * 0.86 * dePerto * naTorre)
        naSombra((1 - suave(chapeu, chapeu * 1.12, comprimento(dx - SX * 0.42 * e.tam, dy - SY * 0.42 * e.tam))) * 0.36 * naTorre)
      }
      cone(casa, { u: e.x, v: e.y, r: chapeu, so: false }, x, y)
      for (let k = 0; k < 3; k += 1) cor[c + k] = TOM[k]
    })
    if (parado) rotor(T, e, tinta)
  }

  /** A torre do sino da praça: o corpo branco, o andar do sino aberto nos quatro lados e a cúpula com a ponta dourada. */
  function campanario(T, e, estilo) {
    const { corpo, sino, cupula: r, alto } = TORRE_DO_SINO
    const casa = { ...estilo, claro: estilo.parede, sx: SX, sy: SY, u: T.passo }
    const aa = Math.max(0.03, T.passo * 0.6)
    cadaPixel(T, [e.x - corpo - 0.4, e.y - corpo - 0.4, e.x + corpo + SX * alto + 0.6, e.y + corpo + SY * alto + 0.6], (q, x, y) => {
      const [dx, dy] = [x - e.x, y - e.y]
      const f = Math.min(sombraDoBloco(dx, dy, corpo, 0, alto * 0.55), sombraDoBloco(dx, dy, sino, 0, alto * 0.8), distanciaAoTrecho(dx, dy, 0, 0, SX * alto, SY * alto) - r)
      if (f < 0.2) escurecer(q * 3, (1 - suave(-0.12, 0.2, f)) * 0.46)
    })
    cadaPixel(T, [e.x - corpo - 0.2, e.y - corpo - 0.2, e.x + corpo + 0.2, e.y + corpo + 0.2], (q, x, y) => {
      const c = q * 3
      const [dx, dy] = [x - e.x, y - e.y]
      const [ax, ay] = [Math.abs(dx), Math.abs(dy)]
      const fora = Math.max(ax, ay)
      const cobre = 1 - suave(-aa, aa, quadro(dx, dy, corpo, corpo, 0.12))
      if (cobre <= 0) return
      for (let k = 0; k < 3; k += 1) TOM[k] = cor[c + k]
      const [nx, ny] = ax > ay ? [Math.sign(dx), 0] : [0, Math.sign(dy)]
      const sol = -(nx * SX + ny * SY)
      pinta(estilo.parede, 0.98 + sol * 0.1 + ruido(x * 4, y * 4) * 0.04, cobre)
      pinta(estilo.tinta, 1.04 + sol * 0.12, (1 - suave(0.07, 0.09 + aa, Math.abs(fora - corpo + 0.2))) * 0.9 * cobre)
      naSombra((1 - suave(-0.05, 0.14, quadro(dx - SX * 0.5, dy - SY * 0.5, sino, sino, 0.08))) * 0.46)
      const noSino = 1 - suave(-aa, aa, quadro(dx, dy, sino, sino, 0.08))
      pinta(estilo.parede, 1.05 + sol * 0.08, noSino)
      // A abertura de cada lado, entre dois pilares: dali se vê o escuro de dentro e o bronze do sino.
      const vao = quadro(Math.min(ax, ay), fora - sino + 0.2, 0.62, 0.3, 0.12)
      pinta([72, 78, 98], 1, (1 - suave(-aa, aa, vao)) * 0.9 * noSino)
      pinta([176, 132, 62], 1.05 + sol * 0.2, (1 - suave(0.2, 0.22 + aa, comprimento(Math.min(ax, ay), fora - sino + 0.24))) * noSino)
      cupula(casa, { u: e.x, v: e.y, r: r - 0.3 }, x, y)
      for (let k = 0; k < 3; k += 1) cor[c + k] = TOM[k]
    })
  }

  function rotor(T, e, tinta) {
    const { lado, pixels } = imagemDoRotor(tinta)
    const R = MOINHO.pas * e.tam
    const [cx, cy] = [e.x, e.y + MOINHO.frente * e.tam]
    const [co, si] = [Math.cos(e.vira), Math.sin(e.vira)]
    /** A cobertura das pás no ponto, e a cor delas em `sai`. */
    const ler = (x, y, sai) => {
      const [dx, dy] = [(x - cx) / R, (y - cy) / (R * DEITADAS)]
      const [i, j] = [Math.floor(((dx * co + dy * si + 1) / 2) * lado), Math.floor(((dy * co - dx * si + 1) / 2) * lado)]
      if (i < 0 || j < 0 || i >= lado || j >= lado) return 0
      const o = (j * lado + i) * 4
      if (sai) for (let k = 0; k < 3; k += 1) sai[k] = pixels[o + k]
      return pixels[o + 3] / 255
    }
    const tom = [0, 0, 0]
    // De longe um ponto só por pixel cintilaria: soma quatro.
    const pontos = T.passo > 0.12 ? [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]] : [[0.5, 0.5]]
    const caixa = [cx - R, cy - R * DEITADAS, cx + R, cy + R * DEITADAS]
    const [cai, desce] = [SX * QUEDA_DAS_PAS * e.tam, SY * QUEDA_DAS_PAS * e.tam]
    cadaPixel(T, [caixa[0] + cai, caixa[1] + desce, caixa[2] + cai, caixa[3] + desce], (q, x, y) => {
      const f = ler(x - cai, y - desce)
      if (f > 0) escurecer(q * 3, f * 0.3)
    })
    cadaPixel(T, caixa, (q, x, y) => {
      for (const [a, b] of pontos) {
        const f = ler(x + (a - 0.5) * T.passo, y + (b - 0.5) * T.passo, tom) / pontos.length
        if (f > 0) por(q * 3, tom, 1, f)
      }
    })
  }

  return { escada, arco, toldo, sol: guardaSolDaPraia, farolete, moinho, campanario }
}
