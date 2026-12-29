/**
 * A CAVERNA: a massa de rocha que fecha o mapa e os pilares, com as dobras do protótipo das cavernas; o chão de pedra
 * gasta, os patamares com muro, o abismo, o lago ou a lava, e as fachadas das casas escavadas. A folha da luz sai junto.
 */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { enrugar, fendaDoGomo, gomo, qualGomo } from '../../../cavernas/fonte/pintorDaRocha.js'
import { LADO_DO_AZULEJO as S } from '../cena.js'
import { Blocos, comprimento, entre, mistura, ruido, sorte } from '../contas.js'
import { cadaPixel, suave } from '../pincel.js'
import { ABISMO, ROCHA, larguraDaFace, liquidoEm } from './andares.js'
import { acenderFolha } from './folhaDaLuz.js'
import { fiosDaQueda, pintarBocaDaMina, pintarCapa, pintarMuro } from './muroDeArrimo.js'
import { N } from './pintorDoAlto.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
const NENHUM = 255
const CHAO = [138, 126, 113]
const CHAO_ESCURO = [112, 104, 99]
const ROCHA_CLARA = [142, 129, 117]
const ROCHA_FUNDA = [52, 46, 48]
const TOPO = [78, 71, 70]
const BREU = [30, 27, 32]
/** Rocha adentro, a partir daqui, não há mais o que ver: o azulejo todo assim nem se enruga. */
const MIOLO = 9

/** O miolo da rocha quase não varia: a mancha é larga e torta, para não se ver a grade do ruído. */
const luzDoBreu = (x, y) => 1 + ruido(x * 0.11 + ruido(x * 0.31, y * 0.31) * 1.4, y * 0.11 + ruido(x * 0.31 + 9, y * 0.31) * 1.4) * 0.26

export function criarPintorDaCaverna({ cor, pedaco, escurecer, P, rumo }) {
  let cena = null
  let campo = null
  let fachadas = null
  let luzes = null
  let folha = null
  const vazio = () => new Float32Array(N * N)
  /** Os canais do protótipo das cavernas que as dobras leem: 0 a altura, 1 quanto se está dentro da rocha, 2 os degraus, 9 a boca do poço. */
  const canais = Array.from({ length: 11 }, vazio)
  canais[9].fill(9)
  const R = { h: vazio(), massa: vazio(), topo: vazio(), fenda: vazio(), tom: vazio(), solta: vazio(), claro: vazio() }
  const fora = [0, 0]

  return { trocarCena, pintarChao, vestirTelhado: () => null, pecaVestida: (e) => e.peca, pintarMarco, pintarFachadas, acender: (T) => { folha = acenderFolha(T, { cor, campo, luzes, lava: cena.relevo.fundo === 'lava' }) }, luz: () => folha }

  function trocarCena(nova) {
    cena = nova
    campo = cena.relevo.campo
    fachadas = new Blocos(16)
    for (const f of cena.relevo.fachadas) fachadas.por([f.x - f.w - 3, f.y - f.w - 3, f.x + f.w + 3, f.y + f.w + 3], f)
    luzes = new Blocos(24)
    for (const l of cena.relevo.luzes) luzes.por([l.x - l.r, l.y - l.r, l.x + l.r, l.y + l.r], l)
  }

  function pintarChao(T) {
    const { x0, y0, passo } = T
    const temLiquido = Boolean(campo.liquido)
    const lava = cena.relevo.fundo === 'lava'
    let [temRocha, soMiolo] = [false, true]
    for (let q = 0; q < N * N; q += 1) {
      if (P.nivel[q] === ROCHA || P.acima[q] === ROCHA) temRocha = true
      if (P.nivel[q] !== ROCHA || P.desce[q] < MIOLO) soMiolo = false
    }
    if (soMiolo) {
      pintarMiolo(T)
      return
    }
    if (temRocha) levantarRocha(T)
    const terra = pedaco('terra-batida', T.nivel, T.i, T.j)
    const laje = pedaco('cascalho', T.nivel, T.i, T.j)
    const fino = entre(1.4 - passo * 5, 0, 1)
    for (let j = 0; j < S; j += 1) {
      const y = y0 + (j + 0.5) * passo
      for (let i = 0; i < S; i += 1) {
        const x = x0 + (i + 0.5) * passo
        const k = j * N + i
        const q = j * S + i
        const c = q * 3
        const nivel = P.nivel[k]
        const acima = P.acima[k]
        const queda = acima === NENHUM ? 0 : campo.alturas[acima] - campo.alturas[nivel]
        const w = queda ? larguraDaFace(queda) : 0
        const daParede = P.sobe[k] - w
        if (temRocha && (nivel === ROCHA || (acima === ROCHA && daParede < 0.1))) {
          pintarRocha(c, k, x, y, passo)
          if (nivel === ROCHA || daParede < 0) continue
        }
        if (queda && acima !== ROCHA && daParede < 0) {
          rumo(x, y, acima, fora)
          pintarMuro(cor, c, x, y, P.sobe[k], w, fora, passo, nivel === ABISMO ? 0.5 : 0.64)
          if (temLiquido) pintarQueda(c, x, y, P.sobe[k], P.sobe[k] / w, passo, lava)
          continue
        }
        if (nivel === ABISMO) pintarAbismo(c, x, y, daParede, lava)
        else {
          const o = q * 4
          const largo = ruido(x * 0.19, y * 0.19 + 60)
          const manchas = entre(0.5 + largo * 1.2 + ruido(x * 0.9 + 12, y * 0.9) * 0.5, 0, 1)
          const qual = suave(-0.08, 0.1, largo + ruido(x * 0.7, y * 0.7 + 9) * 0.4)
          const grao = mistura((terra[o] * 0.3 + terra[o + 1] * 0.59 + terra[o + 2] * 0.11) / 138, (laje[o] * 0.3 + laje[o + 1] * 0.59 + laje[o + 2] * 0.11) / 138, qual)
          const luz = (0.42 + grao * 0.58) * (0.94 + (nivel - 1) * 0.07) * (1 + ruido(x * 3.1, y * 3.1) * 0.08 * fino)
          for (let e = 0; e < 3; e += 1) cor[c + e] = mistura(CHAO_ESCURO[e], CHAO[e], manchas) * luz
        }
        if (temLiquido) {
          const d = liquidoEm(campo, x, y)
          if (d > -1.1 && nivel !== ABISMO) (lava ? pintarLava : pintarLago)(c, x, y, d, fino)
        }
        const abaixo = P.abaixo[k]
        if (nivel !== ABISMO && abaixo !== NENHUM && P.desce[k] < 1.1 && !(temLiquido && liquidoEm(campo, x, y) > -0.2)) {
          rumo(x, y, nivel, fora)
          pintarCapa(cor, c, x, y, P.desce[k], fora, passo, escurecer, suave(0.07, 0.24, passo))
        }
        if (queda && daParede < 2.6) escurecer(c, 0.5 * (1 - suave(0, 2.6, daParede)) ** 1.5)
      }
    }
    pintarFachadas(T)
  }

  function pintarMiolo(T) {
    for (let j = 0, q = 0; j < S; j += 1) {
      for (let i = 0; i < S; i += 1, q += 3) {
        const [x, y] = [T.x0 + (i + 0.5) * T.passo, T.y0 + (j + 0.5) * T.passo]
        const luz = luzDoBreu(x, y)
        for (let e = 0; e < 3; e += 1) cor[q + e] = BREU[e] * luz
      }
    }
  }

  // -------------------------------------------------------------- a rocha

  function levantarRocha(T) {
    const [alt, dentro] = canais
    for (let q = 0; q < N * N; q += 1) {
      let d = -3
      let w = 3
      if (P.nivel[q] === ROCHA) {
        w = P.abaixo[q] === NENHUM ? 4 : larguraDaFace(campo.alturas[ROCHA] - campo.alturas[P.abaixo[q]])
        d = P.desce[q] + w
      } else if (P.acima[q] === ROCHA) {
        w = larguraDaFace(campo.alturas[ROCHA] - campo.alturas[P.nivel[q]])
        d = w - P.sobe[q]
      }
      dentro[q] = d
      const t = entre(d / (w + 1.1), 0, 1)
      alt[q] = 4 * (1 - (1 - t) ** 1.9)
    }
    enrugar({ x0: T.x0, y0: T.y0, passo: T.passo, px: 1 / T.passo }, canais, R, { enrugada: 0.62, s: 41 })
  }

  function pintarRocha(c, k, x, y, passo) {
    const px = 1 / passo
    const nx = (R.h[k] - R.h[k + 1]) * px
    const ny = (R.h[k] - R.h[k + N]) * px
    // A inclinação satura: pedra virada para a sombra fica escura, nunca preta.
    const quanto = 1 / (1 + 0.28 * Math.sqrt(nx * nx + ny * ny))
    const [ux, uy] = [nx * quanto, ny * quanto]
    const sol = (0.8 - (ux * SX + uy * SY) * 0.6) / Math.sqrt(ux * ux + uy * uy + 1)
    const t = R.topo[k]
    const largo = ruido(x * 0.23, y * 0.23 + 60)
    const tom = 1 + R.tom[k] * 0.34 + largo * 0.22
    const f = 0.2 + 0.8 * R.fenda[k]
    // Rocha adentro ela se apaga: o olho fica na cidade.
    const some = suave(1.5, MIOLO, P.nivel[k] === ROCHA ? P.desce[k] : 0)
    const luz = 0.3 + 0.98 * sol
    const breu = some > 0 ? luzDoBreu(x, y) : 1
    for (let e = 0; e < 3; e += 1) {
      const face = mistura(ROCHA_FUNDA[e], ROCHA_CLARA[e], f) * tom
      cor[c + e] = mistura(mistura(face, TOPO[e] * (1 + largo * 0.3), t) * luz, BREU[e] * breu, some)
    }
  }

  // -------------------------------------------------------------- abismo, lago e lava

  function pintarAbismo(c, x, y, daParede, lava) {
    const L = 0.8 + ruido(x * 0.5, y * 0.5) * 0.5 + ruido(x * 1.9, y * 1.9 + 3) * 0.4
    const beira = suave(3.2, 0, daParede)
    const base = lava ? [48, 26, 24] : [22, 24, 32]
    for (let e = 0; e < 3; e += 1) cor[c + e] = base[e] * L + beira * [16, 15, 17][e]
  }

  /** O rio que chega ao abismo cai pela parede e se perde no escuro lá embaixo; a lava cai em brasa. */
  function pintarQueda(c, x, y, desceu, u, passo, lava) {
    const queda = cena.relevo.quedas.find((v) => Math.abs(v.x - x) + Math.abs(v.y - y) < 9)
    // A parede do outro lado do abismo olha contra a corrente: ali não cai nada.
    if (!queda || fora[0] * queda.rx + fora[1] * queda.ry < 0.1) return
    const [cobre, branca] = fiosDaQueda(queda, x, y, desceu, u, passo)
    if (cobre <= 0) return
    const [funda, viva] = lava ? [[168, 74, 42], [244, 190, 112]] : [[44, 78, 92], [176, 206, 212]]
    for (let e = 0; e < 3; e += 1) cor[c + e] = mistura(cor[c + e], mistura(funda[e], viva[e], branca) * mistura(1, 0.5, u * u), cobre * 0.95)
  }

  function pintarLago(c, x, y, d, fino) {
    // A margem molhada escurece antes de a água começar.
    if (d <= 0) {
      escurecer(c, suave(-1, 0, d) * 0.34)
      return
    }
    const n = ruido(x * 1.1 + ruido(x * 0.6, y * 0.6) * 2, y * 1.7) + ruido(x * 3.7, y * 5.1) * 0.35 * fino
    const fundo = suave(0.05, 3.4, d + n * 0.4)
    const fio = suave(0.2, 0.06, Math.abs(d - 0.14)) * 0.26 + suave(0.36, 0.46, n) * 0.14 * fino
    for (let e = 0; e < 3; e += 1) cor[c + e] = mistura(cor[c + e], mistura([74, 104, 108][e], [30, 56, 70][e], fundo) * (1 + n * 0.16) + fio * [150, 182, 190][e], suave(0, 0.12, d))
  }

  /** Placas de casca escura com a brasa nos vãos, como no protótipo das cavernas. */
  function pintarLava(c, x, y, d, fino) {
    const torrado = suave(-1.1, -0.05, d) * (d > 0 ? 0 : 1)
    if (d <= 0) {
      for (let e = 0; e < 3; e += 1) cor[c + e] = cor[c + e] * (1 - torrado * 0.5) + torrado * torrado * [104, 46, 22][e] * 0.6
      return
    }
    const [tx, ty] = [ruido(x * 0.5, y * 0.5 + 9) * 1.6, ruido(x * 0.5 + 33, y * 0.5) * 1.6]
    gomo((x + tx) * 0.62, (y + ty) * 0.62, 17, 0.8)
    const placa = (qualGomo() % 97) / 97
    const corre = suave(-0.22, 0.34, ruido(x * 0.17 + 5, y * 0.17 + 40) + ruido(x * 0.6, y * 0.6 + 21) * 0.25)
    const veio = (1 - suave(0.02, 0.1 + corre * 0.2 + placa * 0.05, fendaDoGomo() + ruido(x * 4, y * 4) * 0.05 * fino)) * (0.55 + corre * 0.45)
    const quente = Math.max(veio, suave(0.5, 0.02, d) * 0.85, corre * corre * (0.5 + placa * 0.2)) * (0.9 + ruido(x * 1.7, y * 1.7 + 8) * 0.28)
    const luz = 0.8 + placa * 0.5 + ruido(x * 5, y * 5) * 0.3 * fino
    for (let e = 0; e < 3; e += 1) {
      const casca = [70, 44, 39][e] * luz
      const brasa = quente < 0.6 ? mistura(casca, [182, 92, 56][e], quente / 0.6) : mistura([182, 92, 56][e], [240, 194, 124][e], Math.min(1, (quente - 0.6) / 0.4))
      cor[c + e] = mistura(cor[c + e], brasa, suave(-0.02, 0.1, d))
    }
  }

  // -------------------------------------------------------------- as fachadas escavadas

  /**
   * A frente da casa talhada na parede: moldura de pedra lavrada, porta no pé da rocha, janelas e o batente do alto. `t`
   * vai de 0, no pé, até 1, em cima; `u` corre de lado.
   */
  function pintarFachadas(T) {
    const nitido = Math.max(T.passo * 0.7, 0.03)
    for (const f of fachadas.perto(T.caixa)) {
      const alto = f.face + 0.35
      const r = comprimento(f.w / 2 + 0.6, alto + 1.6)
      const janelas = f.w > 4 ? [-0.31, 0.31] : [f.jeito % 2 ? 0.3 : -0.3]
      cadaPixel(T, [f.x - r, f.y - r, f.x + r, f.y + r], (q, x, y) => {
        const [dx, dy] = [x - f.x, y - f.y]
        const sai = dx * f.nx + dy * f.ny
        const u = dy * f.nx - dx * f.ny
        const t = -sai / alto
        const c = q * 3
        chamine(c, f, sai, u, nitido)
        if (Math.abs(u) > f.w / 2 + 0.25 || t < -0.16 || t > 1.08) return
        if (t < 0) {
          // O degrau da porta.
          const degrau = (1 - suave(0.72, 0.72 + nitido, Math.abs(u))) * (1 - suave(0.34, 0.34 + nitido, sai))
          for (let e = 0; e < 3; e += 1) cor[c + e] = mistura(cor[c + e], [168, 156, 140][e] * (1 - 0.3 * suave(0.2, 0.34, sai)), degrau)
          return
        }
        const cobre = (1 - suave(f.w / 2 - 0.02, f.w / 2 + nitido, Math.abs(u) + ruido(x * 2, y * 2) * 0.12)) * (1 - suave(0.99, 1 + nitido, t))
        if (cobre <= 0) return
        const fiada = Math.floor(t * alto / 0.42)
        const s = u / 0.8 + (fiada % 2) * 0.5
        const junta = Math.min(Math.min(s - Math.floor(s), 1 - s + Math.floor(s)) * 1.9, Math.min(t * alto / 0.42 - fiada, 1 - t * alto / 0.42 + fiada))
        const virada = -(f.nx * SX + f.ny * SY)
        let luz = mistura(0.66, 1.06, t) * (1 + virada * 0.14) * (1 + (sorte(231, fiada, Math.floor(s), f.jeito) - 0.5) * 0.14) * (1 - 0.2 * (1 - suave(0.02, 0.14 + T.passo, junta)))
        const cornija = suave(0.86, 0.88, t)
        luz *= 1 + cornija * 0.16 - 0.3 * (suave(0.76, 0.8, t) - suave(0.84, 0.87, t))
        const tinta = [164, 148, 128].map((v) => v * luz)
        const porta = (1 - suave(0.56, 0.56 + nitido, Math.abs(u))) * (1 - suave(0.52, 0.52 + nitido, t + (u * u) * 0.22))
        const batente = (1 - suave(0.76, 0.76 + nitido, Math.abs(u))) * (1 - suave(0.61, 0.61 + nitido, t + (u * u) * 0.2)) - porta
        for (let e = 0; e < 3; e += 1) {
          tinta[e] = mistura(tinta[e], [188, 176, 156][e] * (0.8 + t * 0.4), Math.max(0, batente))
          tinta[e] = mistura(tinta[e], [96, 66, 44][e] * (0.86 + 0.2 * Math.sin(u * 19)) * (1 - 0.35 * t), porta)
        }
        for (const onde of janelas) {
          const v = Math.abs(u - onde * f.w)
          const vao = (1 - suave(0.36, 0.36 + nitido, v)) * suave(0.32, 0.32 + nitido, t) * (1 - suave(0.68, 0.68 + nitido, t))
          const moldura = (1 - suave(0.5, 0.5 + nitido, v)) * suave(0.26, 0.26 + nitido, t) * (1 - suave(0.74, 0.74 + nitido, t)) - vao
          const cruz = Math.max(1 - suave(0.03, 0.03 + nitido, v), 1 - suave(0.025, 0.025 + nitido, Math.abs(t - 0.5)))
          for (let e = 0; e < 3; e += 1) tinta[e] = mistura(mistura(tinta[e], [192, 180, 160][e] * luz, Math.max(0, moldura)), mistura([236, 186, 112][e], [92, 62, 40][e], cruz * 0.8), vao)
        }
        for (let e = 0; e < 3; e += 1) cor[c + e] = mistura(cor[c + e], tinta[e], cobre)
      })
    }
  }

  /** A chaminé fura a rocha acima da casa: é o que diz, de longe, que ali mora gente. */
  function chamine(c, f, sai, u, nitido) {
    const [dv, du] = [sai + f.face + 1.5, u - (f.jeito % 3 - 1) * f.w * 0.22]
    const d = Math.max(Math.abs(dv), Math.abs(du))
    const naSombra = comprimento(dv - 0.24 * f.nx * SX, du) < 0.62 && d > 0.36
    if (naSombra) escurecer(c, 0.25)
    const cobre = 1 - suave(0.36, 0.36 + nitido, d)
    if (cobre <= 0) return
    const boca = 1 - suave(0.16, 0.16 + nitido, d)
    for (let e = 0; e < 3; e += 1) cor[c + e] = mistura(cor[c + e], mistura([158, 146, 130][e], [40, 34, 34][e], boca), cobre)
  }

  // -------------------------------------------------------------- marcos

  function pintarMarco(T, m) {
    if (m.tipo === 'mina') pintarBocaDaMina(cor, T, m)
    else if (m.tipo === 'fornalha') pintarFornalha(T, m)
    else if (m.tipo === 'claraboia') pintarClaraboia(T, m)
  }

  /** O forno redondo de tijolo, com a boca em brasa e o monte de carvão ao lado. */
  function pintarFornalha(T, m) {
    const giro = m.giro || 1.2
    const [co, si] = [Math.cos(giro), Math.sin(giro)]
    cadaPixel(T, [m.x - 3.4, m.y - 3.4, m.x + 3.4, m.y + 3.4], (q, x, y) => {
      const [dx, dy] = [x - m.x, y - m.y]
      const [u, v] = [dx * co + dy * si, dy * co - dx * si]
      const d = comprimento(dx, dy)
      const c = q * 3
      const daSombra = comprimento(dx - SX * 0.9, dy - SY * 0.9)
      if (d > 1.9) escurecer(c, (1 - suave(1.8, 2.3, daSombra)) * 0.4)
      const carvao = comprimento(u + 0.5, v - 2.3) + ruido(x * 5, y * 5) * 0.5
      if (carvao < 0.8) for (let e = 0; e < 3; e += 1) cor[c + e] = [48, 44, 46][e] * (0.9 + ruido(x * 9, y * 9) * 0.9)
      const cobre = 1 - suave(1.95 - T.passo * 0.6, 1.95 + T.passo * 0.6, d)
      if (cobre <= 0) return
      const a = Math.atan2(dy, dx)
      const fiada = Math.floor(d / 0.3)
      const s = (a * Math.max(d, 0.4)) / 0.55 + (fiada % 2) * 0.5
      const sol = -(dx * SX + dy * SY) / 1.95
      const junta = Math.min(d / 0.3 - fiada, 1 - d / 0.3 + fiada, (s - Math.floor(s)) * 1.6)
      const luz = (1 + sol * 0.4 + (sorte(232, fiada, Math.floor(s)) - 0.5) * 0.2) * (1 - 0.22 * (1 - suave(0.02, 0.18 + T.passo, junta))) * (1 - 0.25 * suave(1.75, 1.95, d))
      const chama = 1 - suave(0.42, 0.52, d)
      const boca = (1 - suave(0.5, 0.56, Math.abs(v))) * suave(1.15, 1.25, u)
      const brasa = Math.max(chama * (0.7 + ruido(x * 6, y * 6) * 0.6), boca)
      for (let e = 0; e < 3; e += 1) cor[c + e] = mistura(cor[c + e], mistura([148, 104, 84][e] * luz, [244, 170, 96][e], entre(brasa, 0, 1)), cobre)
    })
  }

  /** O dia que cai do buraco no teto: a mancha clara no chão e a poeira parada na luz. */
  function pintarClaraboia(T, m) {
    const r = 7
    cadaPixel(T, [m.x - r * 1.4, m.y - r * 1.4, m.x + r * 1.4, m.y + r * 1.4], (q, x, y) => {
      const a = Math.atan2(y - m.y, x - m.x)
      const d = comprimento(x - m.x, y - m.y) * (1 + 0.09 * Math.sin(a * 3 + m.x) + 0.06 * Math.sin(a * 7))
      const f = suave(r * 1.15, r * 0.6, d)
      const c = q * 3
      if (f > 0) for (let e = 0; e < 3; e += 1) cor[c + e] = cor[c + e] * (1 + f * [0.16, 0.18, 0.18][e]) + f * [8, 10, 12][e]
    })
  }
}
