/**
 * O PINTOR DA ÁGUA: a margem (areia, falésia, água parada) e o que se constrói nela (ponte, píer, cais, quebra-mar). A
 * água sai completa e parada: sem o véu que a mexe (`veuDaAgua.js`), o mapa continua inteiro. A luz vem do alto, à
 * esquerda, como em tudo.
 */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { CAIS, CORES_DA_AGUA, FALESIA, LARGURA_DA_AREIA, aguaEm, beiraEm } from './agua.js'
import { Blocos, caixaDosPontos, comprimento, distanciaAoTrecho, entre, mistura, ruido, sorte } from './contas.js'
import { LADO_DO_AZULEJO as S } from './cena.js'
import { cadaPixel, suave } from './pincel.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
const ESPUMA = [240, 243, 236]
const TABUA = [152, 124, 90]
const VIGA = [110, 84, 58]
const PEDRA = [172, 166, 153]
/** Da menor para a maior: onde duas obras se cruzam, a de pedra passa por cima da de tábua. */
const ORDEM = ['quebramar', 'pier', 'madeira', 'pedra', 'casas', 'castelo', 'cais']
/** Altura de cada obra acima da água, em quadrados de sombra. */
const ALTURA = { quebramar: 0.6, pier: 0.75, madeira: 1.1, pedra: 1.3, casas: 1.5, castelo: 1.7, cais: 0.9 }
const CADA_PEGAO = 7
/** A pedra das obras no estilo branco, e o que cada areia e cada rocha faz com a cor de sempre. */
const PEDRA_CLARA = [226, 218, 201]
/** A praia da areia de ferro é preta. */
const AREIA_DE_FERRO = [0.4, 0.39, 0.45]
const TINTAS_DA_AREIA = { dourada: [1.05, 0.96, 0.78], rosada: [1.05, 0.91, 0.84] }
const TINTAS_DA_ROCHA = { rosada: [182, 142, 122] }
const CLAREIA = [1.2, 1.17, 1.1]
const CLAREIA_A_PONTE = [1.5, 1.45, 1.36]
const ROCHA_CINZA = [158, 147, 128]
/** Até onde o mar escurece. */
const FUNDO_DO_MAR = 13
const LADO_DA_MASCARA = 128

export function criarPintorDaAgua({ cor, sombra, pedaco, escurecer }) {
  const prof = new Float32Array(S * S)
  const parada = new Float32Array(S * S * 3)
  const borda = new Float32Array(S * S)
  const aoLongo = new Float32Array(S * S)
  const aoLado = new Float32Array(S * S)
  const rumoX = new Float32Array(S * S)
  const rumoY = new Float32Array(S * S)
  let agua = null
  let obras = null
  let rocha = null
  let doCais = null
  let temAgua = false
  let deFerro = false
  let branco = false
  let pierClaro = false

  /** `prof` e `parada` vão para o pintor do nível, que muda a água deste azulejo; `molhar` liga a máscara no mapa seco. */
  return { trocarCena, pintarMargem, pintarObras, mascara, prof, parada, molhar: () => { temAgua = true } }

  function trocarCena(cena) {
    agua = cena.agua || null
    branco = Boolean(cena.estilo)
    deFerro = Boolean(cena.terreno && cena.terreno.qual === 'ferro')
    pierClaro = branco && cena.estilo.pier === 'pedra'
    if (!agua) return
    rocha = pesoDaBeira(agua.campo, FALESIA)
    doCais = pesoDaBeira(agua.campo, CAIS)
    obras = new Blocos(16)
    for (const o of cena.obras) {
      const r = o.largura / 2
      const mar = o.tipo === 'cais' ? ladoDoMar(o) : 0
      o.linha.forEach((b, i) => {
        if (!i) return
        const a = o.linha[i - 1]
        const l = comprimento(b[0] - a[0], b[1] - a[1])
        if (l < 0.01) return
        const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
        // As tábuas contam do lugar no mapa: a ponte vista aos pedaços emenda certo.
        obras.por(caixaDosPontos([a, b], r + 3), { a, b, l, ux, uy, r, s: a[0] * ux + a[1] * uy, tipo: o.tipo, mar, comeca: i === 1 && (!o.pontas || o.pontas[0]), acaba: i === o.linha.length - 1 && (!o.pontas || o.pontas[1]) })
      })
    }
  }

  /** De que lado do cais está a água: 1 à esquerda de quem anda na linha, -1 à direita. */
  function ladoDoMar(o) {
    let votos = 0
    for (let i = 1; i < o.linha.length; i += 1) {
      const [a, b] = [o.linha[i - 1], o.linha[i]]
      const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
      const f = o.largura / 2 + 1
      const em = (lado) => aguaEm(agua.campo, (a[0] + b[0]) / 2 - ((b[1] - a[1]) / l) * f * lado, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / l) * f * lado)
      votos += em(1) - em(-1)
    }
    return votos >= 0 ? 1 : -1
  }

  /** `recuo(x, y)`: quanto a água encolheu ali, na seca ou na frente da barragem. */
  function pintarMargem(T, recuo) {
    temAgua = false
    if (!agua || !encosta(T)) return
    temAgua = true
    const { campo } = agua
    const areia = pedaco('areia', T.nivel, T.i, T.j)
    const { tom, ...deMais } = CORES_DA_AGUA.find((c) => c.id === agua.cor) || CORES_DA_AGUA[0]
    const raso = deMais.raso || tom.map((v, k) => v * 1.17 + [6, 9, 8][k])
    const fundo = deMais.fundo || tom.map((v) => v * 0.7)
    const daAreia = deFerro ? AREIA_DE_FERRO : TINTAS_DA_AREIA[agua.areia] || [1, 1, 1]
    const daRocha = TINTAS_DA_ROCHA[agua.rocha] || ROCHA_CINZA
    const { passo } = T
    const fina = entre(1.5 - passo * 3, 0, 1)
    for (let py = 0, q = 0; py < S; py += 1) {
      const y = T.y0 + (py + 0.5) * passo
      for (let px = 0; px < S; px += 1, q += 1) {
        const x = T.x0 + (px + 0.5) * passo
        const d1 = aguaEm(campo, x, y)
        const d0 = recuo && d1 > -1 ? d1 - recuo(x, y) * entre(d1 + 1, 0, 1) : d1
        if (d0 < -LARGURA_DA_AREIA - 2.6) {
          prof[q] = d0
          continue
        }
        const obra = beiraEm(campo, x, y) === CAIS ? 1 : suave(0.1, 0.8, pesoEm(doCais, x, y))
        const pedra = pesoEm(rocha, x, y) * (1 - obra)
        const d = d0 + (ruido(x * 1.9, y * 1.9) * (0.2 + pedra * 0.5) + ruido(x * 5.3, y * 5.3) * 0.08) * (1 - obra)
        prof[q] = d
        const c = q * 3
        const o = q * 4
        const largo = ruido(x * 0.23, y * 0.23)
        if (d < 0.5 && obra < 0.98 && pedra < 0.98) {
          const come = largo * 2.2 + ruido(x * 0.9, y * 0.9) * 1.1 + ruido(x * 6, y * 6) * 0.5 * fina
          const cobre = suave(-LARGURA_DA_AREIA - 0.5, -LARGURA_DA_AREIA + 0.8, d + come - obra * 5) * (1 - suave(0.35, 0.65, pedra))
          if (cobre > 0) {
            const beira = -1.15 + largo * 1.1 + ruido(x * 1.3, y * 1.3) * 0.5
            const molhada = suave(beira - 0.12, beira + 0.55, d)
            // O fio claro que a última onda deixou na areia.
            const fio = (1 - suave(0.03, 0.1 + passo, Math.abs(d - beira + 0.12))) * 0.3
            const luz = (1 - 0.24 * molhada) * (0.99 + largo * 0.1) + fio * 0.3
            for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], (areia[o + k] * 0.9 + [22, 19, 14][k]) * daAreia[k] * luz * [1, 1, 1 + molhada * 0.1][k], cobre)
          }
        }
        const molha = suave(-passo * 0.7 - 0.04, passo * 0.7 + 0.04, d)
        if (molha > 0) pintarFundo(c, o, x, y, d, molha, pedra, areia)
        if (pedra > 0.35) pintarFalesia(c, x, y, d, pedra)
      }
    }
    parada.set(cor)

    function pintarFundo(c, o, x, y, d, molha, pedra, chao) {
      // Bancos de areia e valas: a cor não segue a margem como curva de nível.
      const p = Math.max(0, d + ruido(x * 0.11, y * 0.11) * 5 * entre(d / 5, 0, 1) + ruido(x * 0.37, y * 0.37) * 1.4 * entre(d / 3, 0, 1)) / FUNDO_DO_MAR
      const t = suave(0.04, 0.34, p) * 0.52 + suave(0.42, 1, p) * 0.48
      const longe = 1 - 0.13 * suave(10, 34, d)
      const luz = longe * (1 + ruido(x * 0.06 + 11, y * 0.06) * 0.09 + ruido(x * 0.5, y * 0.8) * 0.045)
      const ve = Math.exp(-Math.max(0, d) / 0.95) * 0.86
      // A malha clara que a luz faz no fundo raso e as cristas finas no mar aberto.
      const torce = ruido(x * 0.31, y * 0.31) * 2.4
      const malha = 1 - Math.abs(ruido(x * 0.62 + torce, y * 1.02 + torce * 0.6)) * 2
      const crista = suave(0.87, 1, malha) * (0.34 + 0.66 * suave(-0.1, 0.25, ruido(x * 0.13, y * 0.17))) * fina * (14 - 5 * t)
      const f = (1 - suave(0.1, 0.24, Math.abs(d - 0.2 - ruido(x * 0.8, y * 0.8) * 0.3))) * suave(-0.3, 0.12, ruido(x * 0.55 + 5, y * 0.55)) * 0.8
      const g = (1 - suave(0.04, 0.12 + passo * 0.5, Math.abs(d - 1.25 - ruido(x * 0.4, y * 0.4) * 1.3))) * suave(0, 0.22, ruido(x * 0.7, y * 0.7 + 9)) * 0.42
      const espuma = Math.max(f, g) * entre(1.25 - passo * 0.55, 0.35, 1)
      const daPedra = suave(0.35, 0.65, pedra)
      for (let k = 0; k < 3; k += 1) {
        const mar = mistura(raso[k], fundo[k], t) * luz + crista
        const embaixo = mistura((chao[o + k] * 0.9 + 14) * daAreia[k] * [0.8, 0.93, 0.92][k], [74, 88, 86][k], daPedra)
        cor[c + k] = mistura(cor[c + k], mistura(mistura(mar, embaixo, ve), ESPUMA[k], espuma), molha)
      }
    }

    /** A pedra que cai na água: três degraus, cada um com a beira na luz, e a sombra dela no mar. */
    function pintarFalesia(c, x, y, d, pedra) {
      const peso = suave(0.35, 0.65, pedra)
      const [gx, gy] = [aguaEm(campo, x + 0.6, y) - aguaEm(campo, x - 0.6, y), aguaEm(campo, x, y + 0.6) - aguaEm(campo, x, y - 0.6)]
      const l = comprimento(gx, gy) || 1
      const contra = (gx * SX + gy * SY) / l
      if (d > 0.1) {
        const alto = aguaEm(campo, x - SX * 1.9, y - SY * 1.9)
        const f = (1 - suave(-0.5, 0.35, alto)) * 0.36 * peso
        if (f > 0) escurecer(c, f)
      }
      const larga = 1.9 * peso
      const h = (0.25 - d + ruido(x * 1.1, y * 1.1) * 0.7) / larga
      const cobre = suave(-0.08, 0.06, h) * (1 - suave(1, 1.12, h)) * peso
      if (cobre <= 0) return
      const degrau = h * 3 + ruido(x * 0.7, y * 0.7) * 1.1
      const f = degrau - Math.floor(degrau)
      const fenda = 1 - Math.abs(ruido(x * 1.7, y * 1.7)) * 2
      const luz = (1 - contra * 0.24) * (0.82 + 0.2 * suave(0, 1, h)) * (1 + (sorte(41, Math.floor(degrau) + 9) - 0.5) * 0.14)
        * (1 + 0.16 * suave(0.68, 0.94, f) - 0.26 * (1 - suave(0, 0.2, f))) * (1 - 0.24 * suave(0.93, 1, fenda) * suave(-0.05, 0.2, ruido(x * 0.6 + 3, y * 0.6)) * fina) + ruido(x * 4.4, y * 4.4) * 0.16
      const molhada = 1 - 0.34 * (1 - suave(0, 0.26, h))
      for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], daRocha[k] * luz * molhada, cobre)
    }
  }

  function pesoEm(peso, x, y) {
    const { L, A, passo } = agua.campo
    const [u, v] = [entre(x / passo - 0.5, 0, L - 1.001), entre(y / passo - 0.5, 0, A - 1.001)]
    const [i, j] = [Math.floor(u), Math.floor(v)]
    const q = j * L + i
    return mistura(mistura(peso[q], peso[q + 1], u - i), mistura(peso[q + L], peso[q + L + 1], u - i), v - j) + ruido(x * 1.3, y * 1.3) * 0.2
  }

  /** Há água ou areia neste azulejo? */
  function encosta(T) {
    const { campo } = agua
    const passo = Math.max(T.passo * 8, campo.passo * 2)
    for (let y = T.caixa[1]; y <= T.caixa[3] + passo; y += passo) for (let x = T.caixa[0]; x <= T.caixa[2] + passo; x += passo) if (aguaEm(campo, x, y) > -LARGURA_DA_AREIA - 2.6 - passo * 1.5) return true
    return false
  }

  // -------------------------------------------------------------- as obras

  function pintarObras(T) {
    if (!agua) return
    const segs = obras.perto(T.caixa)
    if (!segs.length) return
    // Fora da faixa pintada a fundura não foi medida: a obra pergunta por ela em qualquer pixel.
    if (!temAgua) prof.fill(-9)
    sombra.fill(0)
    for (const s of segs) {
      const alto = ALTURA[s.tipo]
      cadaPixel(T, caixaDosPontos([s.a, s.b], s.r + alto + 0.4), (q, x, y) => {
        if (prof[q] < -0.6) return
        const d = Math.min(distanciaAoTrecho(x - SX * alto, y - SY * alto, ...s.a, ...s.b), distanciaAoTrecho(x - SX * alto * 0.5, y - SY * alto * 0.5, ...s.a, ...s.b)) - s.r
        const f = (1 - suave(-0.2, 0.25, d)) * 0.42
        if (f > sombra[q]) sombra[q] = f
      })
    }
    for (let q = 0; q < S * S; q += 1) if (sombra[q] > 0.004) escurecer(q * 3, sombra[q])
    for (const tipo of ORDEM) {
      const daqui = segs.filter((s) => s.tipo === tipo)
      if (daqui.length) pintarObra(T, tipo, daqui)
    }
  }

  function pintarObra(T, tipo, segs) {
    const { r, mar } = segs[0]
    borda.fill(99)
    for (const s of segs) {
      cadaPixel(T, caixaDosPontos([s.a, s.b], s.r + 2.4), (q, x, y) => {
        const [dx, dy] = [x - s.a[0], y - s.a[1]]
        const t = dx * s.ux + dy * s.uy
        const v = dy * s.ux - dx * s.uy
        // Ponta reta onde a obra acaba, redonda onde ela só dobra.
        const fora = t < 0 ? -t : t - s.l
        const d = fora <= 0 ? Math.abs(v) - s.r : (t < 0 ? s.comeca : s.acaba) && tipo !== 'quebramar' ? Math.max(Math.abs(v) - s.r, fora) : comprimento(fora, v) - s.r
        // Por fora da quina os dois trechos empatam: fica o primeiro, senão cada pixel sorteava um.
        if (d >= borda[q] - 0.001) return
        borda[q] = d
        aoLongo[q] = s.s + t
        aoLado[q] = v * (s.mar || 1)
        rumoX[q] = -s.uy * (s.mar || 1)
        rumoY[q] = s.ux * (s.mar || 1)
      })
    }
    const pintar = { pier: pierClaro ? pierDePedra : tabuas, madeira: tabuas, pedra: ponteDePedra, casas: ponteDePedra, castelo: ponteDePedra, cais: caisDePedra, quebramar: pedras }[tipo]
    const chao = tipo === 'cais' ? pedaco('lajotas', T.nivel, T.i, T.j) : tipo === 'pedra' || tipo === 'casas' || tipo === 'castelo' ? pedaco('paralelepipedo', T.nivel, T.i, T.j) : null
    const aa = Math.max(0.03, T.passo * 0.6)
    const fina = entre(1.5 - T.passo * 3.5, 0, 1)
    for (let py = 0, q = 0; py < S; py += 1) {
      for (let px = 0; px < S; px += 1, q += 1) {
        if (borda[q] < 2.2) pintar({ q, c: q * 3, x: T.x0 + (px + 0.5) * T.passo, y: T.y0 + (py + 0.5) * T.passo, d: borda[q], s: aoLongo[q], v: aoLado[q], r, mar, aa, fina, chao, tipo })
      }
    }
  }

  function por(c, tinta, luz, cobre) {
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], tinta[k] * luz, cobre)
  }
  /** Quanto o lado do pixel está virado para a luz, de -1 a 1. */
  function naLuz(q, v) {
    return -(rumoX[q] * SX + rumoY[q] * SY) * Math.sign(v)
  }

  /** Tábuas de través, com a viga de cada lado; no píer, as estacas. */
  function tabuas({ q, c, d, s, v, r, aa, fina, tipo }) {
    const k = Math.floor(s / 0.46)
    const f = s / 0.46 - k
    const solta = d + (sorte(51, k) - 0.5) * 0.14 * fina
    const cobre = 1 - suave(-aa, aa, solta)
    if (cobre > 0) {
      const fresta = 1 - 0.42 * (1 - suave(0.02, 0.12, Math.min(f, 1 - f))) * fina
      const veio = ruido(s * 9, v * 1.1 + k * 3) * 0.24 * fina
      por(c, TABUA, (0.86 + sorte(52, k) * 0.24 * (0.35 + 0.65 * fina)) * fresta + veio, cobre)
    }
    const viga = Math.abs(Math.abs(v) - (r - 0.14)) - 0.15
    if (tipo === 'madeira' && d < 0.2) {
      const sombraDaViga = (1 - suave(0, 0.32, viga)) * 0.24
      if (sombraDaViga > 0 && viga > 0 && d < 0) escurecer(c, sombraDaViga)
      por(c, VIGA, 1.06 + naLuz(q, v) * 0.18 + ruido(s * 1.4, v * 9) * 0.2, 1 - suave(-aa, aa, viga))
    }
    const cada = tipo === 'madeira' ? 2.4 : 3
    const estaca = comprimento(s - Math.round(s / cada) * cada, Math.abs(v) - r + (tipo === 'madeira' ? 0.14 : 0.02))
    const cobreEstaca = 1 - suave(0.23 - aa, 0.23 + aa, estaca)
    if (cobreEstaca > 0) por(c, VIGA, 1.28 - estaca * 1.9 + naLuz(q, v) * 0.1, cobreEstaca)
  }

  /** O píer de pedra clara: blocos de través, a beira levantada dos dois lados e a escada que desce na água. */
  function pierDePedra({ q, c, x, y, d, s, v, r, aa, fina }) {
    // A escadinha, de um lado só, a cada tantos quadrados.
    const daEscada = Math.abs(((s / 9) % 1 + 1) % 1 - 0.5) * 9
    const fora = v - r
    if (fora > 0 && fora < 0.95 && daEscada < 1.5 && d - fora < 0.02) {
      const degrau = Math.floor(fora / 0.32)
      por(c, PEDRA_CLARA, 0.9 - degrau * 0.13 - 0.12 * (1 - suave(0, 0.1, fora - degrau * 0.32)) * fina, (1 - suave(0.95 - aa, 0.95, fora)) * (1 - suave(1.5 - aa, 1.5, daEscada)) * (0.92 - degrau * 0.16))
    }
    const cobre = 1 - suave(-aa, aa, d)
    if (cobre <= 0) return
    const fiada = Math.floor(s / 1.5)
    const [f, g] = [s / 1.5 - fiada, Math.abs(((v / r + (fiada % 2 ? 0.34 : 0)) * 1.5) % 1)]
    const junta = Math.min(Math.min(f, 1 - f) * 1.5, Math.min(g, 1 - g) * r * 0.66)
    const pedra = 0.9 + sorte(57, fiada, Math.floor((v / r + (fiada % 2 ? 0.34 : 0)) * 1.5)) * 0.1
    por(c, PEDRA_CLARA, pedra * (1 - 0.2 * (1 - suave(0.02, 0.07 + aa * 0.5, junta)) * fina) + ruido(x * 5, y * 5) * 0.07 + ruido(x * 0.7, y * 0.7) * 0.08, cobre)
    const beirada = 1 - suave(0.3 - aa, 0.3 + aa, -d)
    por(c, [244, 239, 226], (0.98 + naLuz(q, v) * 0.05) * (1 - 0.26 * (1 - suave(0, 0.08, -d))), beirada * cobre)
    const fio = Math.abs(-d - 0.34)
    if (fio < 0.1 && naLuz(q, v) > 0) escurecer(c, (1 - suave(0.02, 0.1, fio)) * 0.3 * cobre)
  }

  /** Laje no meio, a fiada de blocos claros na beira da água e os cabeços de amarrar barco. */
  function caisDePedra({ q, c, x, y, d, s, v, r, aa, fina, chao }) {
    const o = q * 4
    if (branco && v > r && d - (v - r) < 0.02) degrausNaAgua(c, s, v - r, aa, fina)
    const cobre = 1 - suave(-aa, aa, d)
    if (cobre <= 0) return
    const suja = 1 + ruido(x * 0.6, y * 0.6) * 0.16 + ruido(x * 3.1, y * 3.1) * 0.06
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], (chao[o + k] * 0.8 + [2, 0, -4][k]) * (branco ? CLAREIA[k] : 1) * suja, cobre)
    const daBeira = r - v
    const bloco = Math.floor(s / 1.35)
    const f = s / 1.35 - bloco
    const junta = 1 - 0.3 * (1 - suave(0.015, 0.05, Math.min(f, 1 - f))) * fina
    const beirada = 1 - suave(0.72 - aa, 0.72 + aa, daBeira)
    if (beirada > 0) por(c, branco ? [240, 234, 220] : [190, 184, 170], (0.93 + sorte(53, bloco) * 0.14) * junta * (1 - 0.34 * (1 - suave(0, 0.13, daBeira))) + ruido(x * 5, y * 5) * 0.09, beirada * cobre)
    const fio = Math.abs(daBeira - 0.76)
    if (fio < 0.1) escurecer(c, (1 - suave(0.02, 0.1, fio)) * 0.26 * fina)
    const cabeco = comprimento(s - (Math.round(s / 4.6 - 0.5) + 0.5) * 4.6, daBeira - 0.36)
    const redondo = 1 - suave(0.2 - aa, 0.2 + aa, cabeco)
    if (redondo > 0) por(c, [70, 68, 70], 1.5 - cabeco * 3.2, redondo)
  }

  /** O cais branco desce na água em degraus largos, em trechos. */
  function degrausNaAgua(c, s, fora, aa, fina) {
    const trecho = Math.abs(((s / 13) % 1 + 1) % 1 - 0.5) * 13
    if (fora > 1.5 || trecho > 3.2) return
    const degrau = Math.floor(fora / 0.38)
    const cobre = (1 - suave(3.2 - aa, 3.2, trecho)) * (0.94 - degrau * 0.2)
    por(c, PEDRA_CLARA, 0.92 - degrau * 0.1 - 0.16 * (1 - suave(0, 0.12, fora - degrau * 0.38)) * fina, cobre)
  }

  /** Calçamento entre dois parapeitos; os pegões aparecem dos lados, em ponta contra a corrente. */
  function ponteDePedra({ q, c, x, y, d, s, v, r, aa, fina, chao }) {
    const sol = naLuz(q, v)
    const pegao = Math.abs(s - Math.round(s / CADA_PEGAO) * CADA_PEGAO)
    const bico = Math.max(d - 1.35 * (1 - pegao / 1.25), pegao - 1.25)
    if (d > -0.1 && prof[q] > 0.2) {
      const cobre = 1 - suave(-aa, aa, bico)
      if (cobre > 0) por(c, branco ? PEDRA_CLARA : PEDRA, (0.86 + sol * 0.14 + (s > Math.round(s / CADA_PEGAO) * CADA_PEGAO ? -0.07 : 0.07)) * (1 - 0.24 * (1 - suave(0, 0.12, -bico))) + ruido(x * 4, y * 4) * 0.14, cobre)
    }
    const cobre = 1 - suave(-aa, aa, d)
    if (cobre <= 0) return
    const o = q * 4
    const gasta = 1 + 0.06 * suave(0.4, 1.6, -d) + ruido(x * 0.6, y * 0.6) * 0.1
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], chao[o + k] * (branco ? CLAREIA_A_PONTE[k] : 1.08) * gasta, cobre)
    const dentro = -d
    if (Math.abs(Math.abs(v) - r - d) > 0.02) return
    if (sol > 0) {
      const f = (1 - suave(0.4, 0.95, dentro)) * 0.3 * sol
      if (dentro > 0.4 && f > 0) escurecer(c, f)
    }
    const parapeito = 1 - suave(0.42 - aa, 0.42 + aa, dentro)
    if (parapeito <= 0) return
    const bloco = Math.floor(s / 0.95)
    const f = s / 0.95 - bloco
    por(c, branco ? [240, 234, 220] : [184, 178, 164], (0.95 + sorte(54, bloco) * 0.12) * (1 - 0.26 * (1 - suave(0.02, 0.08, Math.min(f, 1 - f))) * fina) * (1 - 0.3 * (1 - suave(0, 0.1, dentro))) + ruido(x * 5, y * 5) * 0.1, parapeito * cobre)
  }

  /** Blocos soltos, cada um com a sua luz, e no alto um passeio de laje. */
  function pedras({ c, x, y, d, s, v, r, aa, fina }) {
    const cobre = 1 - suave(-aa, aa * 1.6 + 0.05, d + ruido(x * 1.3, y * 1.3) * 1.3)
    if (cobre <= 0) return
    const [cx, cy] = [Math.floor(x / 0.82), Math.floor(y / 0.82)]
    let [perto, segundo, qual, lx, ly] = [9, 9, 0, 0, 0]
    for (let j = -1; j <= 1; j += 1) {
      for (let i = -1; i <= 1; i += 1) {
        const h = sorte(55, cx + i, cy + j)
        const [px, py] = [(cx + i + 0.2 + h * 0.6) * 0.82, (cy + j + 0.2 + ((h * 91) % 1) * 0.6) * 0.82]
        const dd = comprimento(x - px, y - py)
        if (dd < perto) [segundo, perto, qual, lx, ly] = [perto, dd, h, x - px, y - py]
        else if (dd < segundo) segundo = dd
      }
    }
    const vao = 1 - suave(0.02, 0.16, segundo - perto)
    const baixo = suave(0, 0.9, -d)
    const luz = (0.72 + qual * 0.3 - (lx * SX + ly * SY) * 0.55) * (0.8 + baixo * 0.22) * (1 - vao * 0.5 * (0.4 + 0.6 * fina)) + ruido(x * 6, y * 6) * 0.12
    por(c, branco ? [206, 194, 176] : [160, 154, 143], luz, cobre)
    const passeio = 1 - suave(0.62 - aa, 0.66 + aa, Math.abs(v) + ruido(x * 2, y * 2) * 0.16)
    if (passeio <= 0 || d > -r * 0.4) return
    const laje = Math.floor(s / 1.1)
    const f = s / 1.1 - laje
    por(c, [182, 175, 160], (0.92 + sorte(56, laje) * 0.14) * (1 - 0.3 * (1 - suave(0.02, 0.07, Math.min(f, 1 - f))) * fina) + ruido(x * 5, y * 5) * 0.08, passeio * cobre)
  }

  /** Onde o véu não pode passar: tudo o que o azulejo pronto tem por cima da água parada. `null` quando nada cobre. */
  function mascara() {
    if (!temAgua) return null
    const m = new Uint8Array(LADO_DA_MASCARA * LADO_DA_MASCARA)
    let algo = false
    for (let j = 0; j < LADO_DA_MASCARA; j += 1) {
      for (let i = 0; i < LADO_DA_MASCARA; i += 1) {
        const q = j * 2 * S + i * 2
        if (prof[q] < -1.8) continue
        let soma = 0
        for (const o of [q, q + 1, q + S, q + S + 1]) soma += Math.abs(cor[o * 3] - parada[o * 3]) + Math.abs(cor[o * 3 + 1] - parada[o * 3 + 1]) + Math.abs(cor[o * 3 + 2] - parada[o * 3 + 2])
        const v = entre((soma / 4 - 5) / 60, 0, 1) * 255
        if (v < 1) continue
        m[j * LADO_DA_MASCARA + i] = v
        algo = true
      }
    }
    return algo ? m : null
  }
}

const pesos = new WeakMap()

/** Quanto de cada ponto é falésia (ou cais), borrado em 6 quadrados: praia e pedra se misturam, em vez de trocar numa linha. */
function pesoDaBeira(campo, qual) {
  if (!pesos.has(campo.beira)) pesos.set(campo.beira, new Map())
  const prontos = pesos.get(campo.beira)
  if (prontos.has(qual)) return prontos.get(qual)
  const { L, A, beira } = campo
  const r = Math.round(3 / campo.passo)
  const deitado = new Float32Array(L * A)
  const peso = new Float32Array(L * A)
  if (beira.includes(qual)) {
    for (let j = 0; j < A; j += 1) {
      let soma = 0
      const v = (i) => (beira[j * L + entre(i, 0, L - 1)] === qual ? 1 : 0)
      for (let i = -r; i <= r; i += 1) soma += v(i)
      for (let i = 0; i < L; i += 1) {
        deitado[j * L + i] = soma / (2 * r + 1)
        soma += v(i + r + 1) - v(i - r)
      }
    }
    for (let i = 0; i < L; i += 1) {
      let soma = 0
      const v = (j) => deitado[entre(j, 0, A - 1) * L + i]
      for (let j = -r; j <= r; j += 1) soma += v(j)
      for (let j = 0; j < A; j += 1) {
        peso[j * L + i] = soma / (2 * r + 1)
        soma += v(j + r + 1) - v(j - r)
      }
    }
  }
  prontos.set(qual, peso)
  return peso
}
