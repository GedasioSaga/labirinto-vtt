/**
 * O PINTOR DOS SÓLIDOS: a sombra e a cara de cada peça das obras grandes, da mais baixa à mais alta. A luz é a mesma do
 * resto da cidade (do alto, à esquerda); o desenho de cada material conta do lugar da peça, por isso emenda entre azulejos.
 */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { Blocos, comprimento, entre, mistura, ruido, sorte } from '../contas.js'
import { cadaPixel, suave } from '../pincel.js'
import { M, caixaComSombra, caixaDoSolido, medir, soDaqui } from './solidos.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
/** A cor de cada material quando a peça não traz a dela. */
export const TINTAS = {
  pedra: [172, 166, 153], pedraEscura: [126, 122, 116], laje: [188, 182, 168], madeira: [138, 104, 70], tabua: [156, 126, 90], metal: [128, 134, 140], ferro: [66, 66, 72],
  queda: [186, 214, 214], bronze: [168, 124, 66], verdete: [104, 142, 122], telha: [158, 84, 62], ardosia: [86, 94, 112], ouro: [206, 168, 84], terra: [132, 108, 78], grama: [112, 128, 70], rocha: [150, 140, 124], pano: [176, 52, 46], agua: [104, 134, 112], espuma: [240, 243, 236], pele: [206, 160, 124], marmore: [226, 220, 206],
}
/** Quanto brilha o lado que olha para a luz: o metal mais que a pedra. */
const BRILHO = { metal: 0.36, ferro: 0.5, bronze: 0.5, verdete: 0.36, ouro: 0.55 }

const S = 256
/** De quantos em quantos pixels se mede a beira de uma mancha: ela é larga e a conta dela é cara. */
const PASSO_DA_MANCHA = 4
const FERRUGEM = [142, 84, 48]
const folgada = ([x0, y0, x1, y1], f) => [x0 - f, y0 - f, x1 + f, y1 + f]

export function criarPintorDosSolidos({ cor, escurecer }) {
  let perto = null
  let estica = 1
  let malha = new Float32Array(4096)
  return { trocarCena, pintar }

  function trocarCena(cena, quanto = 1) {
    perto = null
    estica = quanto
    if (!cena.solidos || !cena.solidos.length) return
    perto = { chao: new Blocos(16), alto: new Blocos(16) }
    cena.solidos.forEach((o, ordem) => perto[o.chao ? 'chao' : 'alto'].por(caixaComSombra(o, estica), { o, ordem }))
  }

  /** `onde`: 'chao' vai por baixo das ruas e das casas; 'alto', por cima de tudo. */
  function pintar(T, onde) {
    if (!perto) return
    const daqui = perto[onde].perto(T.caixa)
    if (!daqui.length) return
    const aa = Math.max(0.025, T.passo * 0.6)
    const fina = entre(1.5 - T.passo * 3.5, 0, 1)
    for (const { o: inteira } of [...daqui].sort((a, b) => a.ordem - b.ordem)) {
      const o = soDaqui(inteira, T.caixa, (inteira.z1 || 0) * estica + 1)
      if (!o.semSombra && o.z1 > (o.z0 || 0)) sombra(T, o, caixaComSombra(inteira, estica))
      const caixa = folgada(caixaDoSolido(inteira), 0.1)
      if (o.f === 'mancha') {
        naMalha(T, caixa, PASSO_DA_MANCHA, 4, (x, y, em, q) => {
          medir(o, x, y)
          em[q] = M.d
          em[q + 1] = M.nx
          em[q + 2] = M.ny
        }, (q, x, y, d, nx, ny) => {
          M.d = d
          M.nx = nx
          M.ny = ny
          M.u = x
          M.v = y
          M.k = -d
          if (!(o.borda < -d)) pixel(o, q * 3, x, y, aa, fina)
        })
      } else cadaPixel(T, caixa, (q, x, y) => {
        medir(o, x, y)
        if (M.d < 0.1 && !(o.borda < -M.d)) pixel(o, q * 3, x, y, aa, fina)
      })
    }
  }

  /** A forma arrastada pelo chão no rumo da luz: comprida quanto a peça é alta, macia na ponta. */
  function sombra(T, o, caixa) {
    const comprida = (o.z1 - (o.z0 || 0)) * estica
    if (comprida < T.passo * 0.7) return
    const passos = entre(Math.ceil(comprida / Math.max(0.5, T.passo * 1.5)), 1, 7)
    const ponta = o.topo === 'cone' || o.aguas ? 0.55 : 0
    // A sombra é macia: medida de tantos em tantos pixels e emendada, sai igual e custa vinte vezes menos.
    const menor = o.f === 'caixa' ? Math.min(o.a, o.b) : o.f === 'faixa' ? (o.ate === undefined ? o.a : o.ate - o.de) : o.f === 'cano' ? o.b * 2 : o.f === 'ovo' ? Math.min(o.a, o.b) : o.f === 'mancha' ? 9 : o.furo ? o.a - o.furo : o.a
    const cada = entre(Math.floor(Math.min(comprida, menor) / T.passo / 2.5), 1, 7)
    const escura = o.sombra ?? 0.44
    naMalha(T, caixa, cada, 1, (x, y, em, q) => {
      let f = 0
      for (let k = passos; k > 0 && f < 1; k -= 1) {
        const t = k / passos
        const d = medir(o, x - SX * comprida * t, y - SY * comprida * t).d
        f = Math.max(f, 1 - suave(-0.05, 0.12 + t * 0.35, d + ponta * t * comprida * 0.4))
      }
      em[q] = f
    }, (q, x, y, f) => { if (f > 0.01) escurecer(q * 3, f * escura) })
  }

  /** Conta `mede` nos nós de uma malha de `cada` pixels e entrega a `usa` o valor emendado em cada pixel da caixa. */
  function naMalha(T, [cx0, cy0, cx1, cy1], cada, campos, mede, usa) {
    const { passo, x0, y0 } = T
    const [i0, j0] = [Math.max(0, Math.floor((cx0 - x0) / passo)), Math.max(0, Math.floor((cy0 - y0) / passo))]
    const [i1, j1] = [Math.min(S - 1, Math.ceil((cx1 - x0) / passo)), Math.min(S - 1, Math.ceil((cy1 - y0) / passo))]
    if (i1 < i0 || j1 < j0) return
    const [L, A] = [Math.floor((i1 - i0) / cada) + 2, Math.floor((j1 - j0) / cada) + 2]
    if (malha.length < L * A * campos) malha = new Float32Array(L * A * campos)
    for (let j = 0, q = 0; j < A; j += 1) for (let i = 0; i < L; i += 1, q += campos) mede(x0 + (i0 + i * cada + 0.5) * passo, y0 + (j0 + j * cada + 0.5) * passo, malha, q)
    for (let py = j0; py <= j1; py += 1) {
      const j = Math.floor((py - j0) / cada)
      const fy = (py - j0) / cada - j
      const y = y0 + (py + 0.5) * passo
      for (let px = i0; px <= i1; px += 1) {
        const i = Math.floor((px - i0) / cada)
        const fx = (px - i0) / cada - i
        const q = (j * L + i) * campos
        const [q1, q2, q3] = [q + campos, q + L * campos, q + (L + 1) * campos]
        const [p0, p1, p2, p3] = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy]
        const v0 = malha[q] * p0 + malha[q1] * p1 + malha[q2] * p2 + malha[q3] * p3
        if (campos === 1) usa(py * S + px, 0, 0, v0)
        else if (v0 < 0.6) usa(py * S + px, x0 + (px + 0.5) * passo, y, v0, malha[q + 1] * p0 + malha[q1 + 1] * p1 + malha[q2 + 1] * p2 + malha[q3 + 1] * p3, malha[q + 2] * p0 + malha[q1 + 2] * p1 + malha[q2 + 2] * p2 + malha[q3 + 2] * p3)
      }
    }
  }

  /** Pinta um pixel da peça já medida: a resposta está em `M`. */
  function pixel(o, c, x, y, aa, fina) {
    const { d, u, v, nx, ny, k } = M
    if (o.m === 'espuma') return espumar(o, c, x, y, d)
    const torta = o.m === 'rocha' || o.m === 'grama' || o.m === 'terra' ? ruido(x * 0.9, y * 0.9) * 0.9 + ruido(x * 2.7, y * 2.7) * 0.3 : 0
    const cobre = (1 - suave(-aa, aa, d + torta)) * (o.opaco ?? 1)
    if (cobre <= 0) return
    // A face que desce olha sempre para o pé dela, qualquer que seja a beira mais perto.
    const vira = o.rampa && (k < 0.5) !== (o.rampa < 0) ? -1 : 1
    const sol = -(nx * SX + ny * SY) * vira
    const fundo = -d - torta
    let luz = 1
    if (o.f === 'cano' || o.f === 'ovo') {
      // Abaulado: a luz corre de um lado ao outro, com um fio claro perto do alto.
      const brilho = BRILHO[o.m] || 0.24
      luz = 1.02 + sol * brilho * 0.9 - k * k * 0.16
      if (BRILHO[o.m]) luz += (1 - suave(0.1, 0.34, Math.abs(k - 0.42))) * suave(0.1, 0.6, sol) * brilho
    } else if (o.topo === 'cone' || o.topo === 'cupula' || o.aguas) {
      const abre = o.topo === 'cupula' ? Math.sqrt(entre(v / o.a, 0, 1)) : 1
      luz = 1 + sol * 0.3 * abre
      const fiada = k / 0.3
      const desce = fiada - Math.floor(fiada)
      if (o.topo !== 'cupula') luz += ((sorte(71, Math.floor(fiada), Math.floor((o.aguas && Math.abs(nx * Math.cos(o.g || 0) + ny * Math.sin(o.g || 0)) > 0.5 ? v : u) / 0.36)) - 0.5) * 0.16 - 0.16 * suave(0.72, 1, desce)) * fina
      else if (o.gomos) luz -= 0.2 * (1 - suave(0.04, 0.12, Math.abs(((u / o.a / (Math.PI * 2)) * o.gomos) % 1 + (u < 0 ? 1 : 0) - 0.5))) * suave(0.1, 0.5, v / o.a)
      luz += 0.22 * (1 - suave(0.02, 0.2, o.topo ? v : 9))
    } else if (o.rampa) {
      // A face que desce: fiadas de través, mais escura no pé, onde a água molha.
      luz = 1.02 + 0.24 * sol - 0.26 * (1 - k)
    } else {
      const chanfro = Math.min(0.2, (o.a || 1) * 0.14) + aa * 0.5
      luz = 1 + sol * (1 - suave(chanfro * 0.7, chanfro * 1.3, fundo)) * 0.24
    }
    if (o.talude) luz += sol * 0.26 * (1 - suave(o.talude * 0.6, o.talude, fundo))
    luz *= material(o, u, v, x, y, fundo, fina)
    luz *= 1 - 0.24 * (1 - suave(0, 0.1 + aa, fundo)) * (sol < 0.2 ? 1 : 0.3)
    const tinta = o.c || TINTAS[o.m]
    const suja = o.m === 'metal' || o.m === 'ferro' ? suave(0.12, 0.36, ruido(x * 0.8 + 3, y * 0.8) + ruido(x * 3, y * 3) * 0.4) * (o.gasto ?? 0.4) : 0
    for (let n = 0; n < 3; n += 1) cor[c + n] = mistura(cor[c + n], mistura(tinta[n], FERRUGEM[n], suja) * luz, cobre)
  }

  /** A espuma não tem beira: rasga em flocos e some na água. */
  function espumar(o, c, x, y, d) {
    const flocos = ruido(x * 0.9, y * 0.9) * 1.6 + ruido(x * 2.3 + y * 0.7, y * 2.3 - x * 0.7) * 0.9 + ruido(x * 5.1 - y * 2, y * 5.1 + x * 2) * 0.35
    const cobre = (1 - suave(-1.6, 0.4, d + flocos)) * (o.opaco ?? 1)
    if (cobre <= 0) return
    const luz = 0.96 + ruido(x * 1.4 + y * 0.5, y * 1.4 - x * 0.5) * 0.16
    for (let n = 0; n < 3; n += 1) cor[c + n] = mistura(cor[c + n], TINTAS.espuma[n] * luz, cobre)
  }

  /** O desenho do material, em luz: juntas de pedra, tábuas, chapas com rebites, espuma. */
  function material(o, u, v, x, y, fundo, fina) {
    const grao = 1 + ruido(x * 5, y * 5) * 0.12 + ruido(x * 0.8, y * 0.8) * 0.1
    switch (o.m) {
      case 'pedra': case 'laje': case 'pedraEscura': case 'marmore': {
        if (o.liso) return grao
        const alto = o.fiada || (o.m === 'laje' ? 1.1 : 0.7)
        const [aoLongo, atraves] = o.f === 'roda' ? [u, fundo] : [u, v]
        const linha = Math.floor(atraves / alto)
        const comprida = alto * 1.7
        const kk = aoLongo / comprida + (((linha % 2) + 2) % 2) * 0.5
        const [f, g] = [atraves / alto - linha, kk - Math.floor(kk)]
        const junta = Math.min(Math.min(f, 1 - f) * alto, Math.min(g, 1 - g) * comprida)
        return grao * (0.94 + (sorte(72, linha, Math.floor(kk)) * 0.14 - 0.02) * (0.4 + 0.6 * fina)) * (1 - 0.26 * (1 - suave(0.02, 0.08, junta)) * fina)
      }
      case 'madeira': case 'tabua': {
        const larga = o.fiada || 0.42
        const [aoLongo, atraves] = o.atraves ? [v, u] : [u, v]
        const n = Math.floor(atraves / larga)
        const f = atraves / larga - n
        return (0.88 + sorte(73, n) * 0.22 * (0.4 + 0.6 * fina)) * (1 - 0.36 * (1 - suave(0.03, 0.14, Math.min(f, 1 - f))) * fina) + ruido(aoLongo * 1.1 + n * 7, atraves * 9) * 0.2 * fina
      }
      case 'metal': {
        const [larga, alta] = [o.fiada ? o.fiada * 1.6 : 2.2, o.fiada || 1.4]
        const n = Math.floor(v / alta)
        const uu = u / larga + (((n % 2) + 2) % 2) * 0.5
        const [f, g] = [Math.min(uu - Math.floor(uu), Math.ceil(uu) - uu) * larga, Math.min(v / alta - n, n + 1 - v / alta) * alta]
        const rebite = Math.min(f, g) < 0.24 && Math.min(f, g) > 0.08 ? (1 - suave(0.04, 0.08, comprimento((Math.max(f, g) % 0.42) - 0.21, Math.min(f, g) - 0.16))) * 0.24 : 0
        return (0.95 + sorte(74, n, Math.floor(uu)) * 0.12) * (1 - 0.34 * (1 - suave(0.02, 0.07, Math.min(f, g))) * fina) + rebite * fina + ruido(x * 0.5, y * 2.4) * 0.12
      }
      case 'queda': return 0.84 + suave(-0.1, 0.24, ruido(v * 3.4 + 7, u * 0.5) + ruido(v * 7, u * 0.8) * 0.4) * 0.34 + ruido(x * 4, y * 4) * 0.1
      case 'rocha': return 0.96 + ruido(x * 1.3, y * 1.3) * 0.34 + ruido(x * 4.2, y * 4.2) * 0.2 - 0.2 * (1 - suave(0.02, 0.12, Math.abs(ruido(x * 0.9 + 9, y * 0.9)))) * fina
      case 'grama': case 'terra': return 0.97 + ruido(x * 0.5, y * 0.5) * 0.2 + ruido(x * 1.9 + y * 1.1, y * 1.9 - x * 1.1) * 0.12 + (ruido(x * 7.3 - y * 3.1, y * 7.3 + x * 3.1) * 0.16 + ruido(x * 17 + y * 9, y * 17 - x * 9) * 0.16) * (0.3 + 0.7 * fina)
      default: return 1 + ruido(x * 3, y * 3) * 0.08
    }
  }
}
