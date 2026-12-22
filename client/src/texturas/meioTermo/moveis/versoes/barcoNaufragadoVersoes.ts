/**
 * As VERSÕES do BARCO NAUFRAGADO (22/12/2026, item 16 do goal): partido no meio, só a popa, só a quilha com as costelas e
 * o pedaço de casco boiando. A versão de partida (a proa) é o `montarBarcoNaufragado` de `../barcoNaufragado.ts`.
 *
 * A popa é a outra metade do mesmo barco da proa, na mesma escala: postas de frente uma para a outra, fazem um naufrágio
 * de oito casas. O pedaço boiando é o único visto por FORA: a casca é bojuda, então a luz cai em cima e o lado de baixo
 * escurece, e nele ficam a tinta velha e o limo.
 */
import { hash, passoSuave, rgb } from '../../../ruido'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { caixa, elipse, poligono, type Caixa, type Forma, type Ponto } from '../formas'
import { contato, ruido, type Cena } from '../motor'
import { levada, type Lugar } from '../apoioDosCaixotes'
import { luzNaCoisa, tingir } from '../apoioDosLivrosEPapeis'
import { curvaPor, degrauDoPlano, deitadoNaPegada, dentro, emGrade, ESCURO_DO_MAR, FERRUGEM, levarPonto, LIMO, limitar, liso, madeiraDeMar, paraSombra, pintarNoLugar, pontaLascada, porCorda, porQuebra, porRemo, porTabua, porTom, veio, type TonsDaMadeira } from '../apoioDoBarcoENavio'
import { ALTURA_DO_BARCO_NAUFRAGADO, aparece, costelasEm, FOLGA_DO_CASCO, LUGAR_DA_BOCA, novoCasco, porAmurada, porCasca, porConvesDaProa, porCostelas, porLascas, porQuilha, porRodaDeProa, porSombras, porTravessa, praiaNaQuebra, yNoCasco, type Casco } from '../barcoNaufragado'
import type { VersoesDesenhadas } from '.'

/** `n` lugares, do primeiro ao último, no mesmo passo. */
const emFila = (n: number, de: number, ate: number): number[] => Array.from({ length: n }, (_, i) => de + ((ate - de) * i) / (n - 1))

// ---------- a popa ----------

/** O painel de popa: a face de dentro, inclinada e na sombra, o topo claro e os dois joelhos que o prendem à amurada. */
function porPainelDePopa(c: ContextoDoMovel, cena: Cena, k: Casco): void {
  const { popa, sem } = k
  const { escada } = k.tons
  const [ya, yb] = [yNoCasco(k, popa, -1, 1), yNoCasco(k, popa, 1, 1)]
  const por = (forma: Forma, tom: number, aoLongoDeY: boolean, bisel: number, dist: number, s0: number): void => {
    cena.partes.push(
      c.peca(levada(forma, k), liso(escada[3]), {
        bisel,
        contorno: 0.2,
        semente: 7 + sem + s0,
        projeta: { dist, forca: 0.36, suave: 1.1 },
        textura: pintarNoLugar(k, (x, y, s) => {
          let t = tom + 0.85 * veio(aoLongoDeY ? y : x, aoLongoDeY ? x : y, sem + s0)
          // As duas tábuas da face de dentro.
          if (tom < 2 && Math.abs(x - popa - 10.5) < 0.8) t -= 0.9
          porTom(s, escada, t)
        }),
      }),
    )
  }
  por(caixa(popa + 3, ya + 5, popa + 16, yb - 5), 1.35, true, 0.6, 3, 1)
  por(poligono([[popa + 3, ya + 5], [popa + 25, ya + 4], [popa + 14, ya + 11], [popa + 3, ya + 22]]), 3.4, false, 1.1, 3, 2)
  por(poligono([[popa + 3, yb - 5], [popa + 25, yb - 4], [popa + 14, yb - 11], [popa + 3, yb - 22]]), 3.7, false, 1.1, 3, 3)
  const topo = caixa(popa - 2, ya, popa + 5.5, yb, 1.2)
  k.altas.push(topo)
  por(topo, 4.15, true, 1.4, 6, 4)
}

/** O leme preso atrás do painel, com a cana deitada para dentro do barco. */
function porLeme(c: ContextoDoMovel, cena: Cena, k: Casco, vira: number): void {
  const { popa, tons, sem, alto } = k
  const [lx, ly] = levarPonto(k, popa - 3, 0)
  const lugar: Lugar = { x: lx, y: ly, ang: k.ang + vira }
  const [px, py] = levarPonto(lugar, -4.5, 0)
  porTabua(c, cena, tons, { x: px, y: py, ang: lugar.ang, a: 7, b: 3, sem: sem + 81, tom: 3.2, alto, projeta: { dist: 2, forca: 0.3 } })
  const [cx, cy] = levarPonto(lugar, 25, 0)
  porTabua(c, cena, tons, { x: cx, y: cy, ang: lugar.ang, a: 31, b: 2.5, sem: sem + 82, tom: 4.35, alto: 0, projeta: { dist: 7, forca: 0.4, suave: 1.4 }, pregos: [[-28, 0]] })
}

const montarPopa: MontarMovel = (c, cena) => {
  const l = deitadoNaPegada(c)
  const { hw, hh } = l
  cena.corDoPiso = ESCURO_DO_MAR
  const popa = -hw + 15.5
  const quebra = hw * 0.68
  const em = (t: number): number => popa + (quebra - popa) * t
  const k = novoCasco(c, { ...l, popa, proa: popa + (quebra - popa) / LUGAR_DA_BOCA, boca: hh - FOLGA_DO_CASCO, alto: ALTURA_DO_BARCO_NAUFRAGADO * c.g, tomba: -0.1, praia: praiaNaQuebra(em(0.56), em(1.08), 0.74), sem: 23 })
  const deLa = [0.8, 0.9, 0.76, 0.95, 0.84, 1.02]
  const deCa = [0.84, 0.72, 0.92, 0.8, 0.96, 0.86]
  porCasca(c, cena, k, { rumo: -1, quebra: (lado, j) => em((lado < 0 ? deLa : deCa)[Math.min(5, j)]), rombos: [{ lado: 1, fiada: 1, de: em(0.2), ate: em(0.4) }] })
  const xs = emFila(Math.max(4, Math.round((quebra - popa) / 27)), em(0.17), em(1.05))
  const n = xs.length
  porCostelas(c, cena, k, costelasEm(k, xs, 5, (i) => (i === n - 1 ? [0.99, 0.7] : i === n - 3 ? [0.99, 0.86] : [0.99, 0.99])))
  porQuilha(c, cena, k, { de: em(0.06), ate: em(0.8), quebra: [0, 0], cavilhas: xs })
  porTravessa(c, cena, k, em(0.62), [0.93, 0.05], 21)
  porTravessa(c, cena, k, em(0.42), [0.93, 0.93], 22)
  porPainelDePopa(c, cena, k)
  porTravessa(c, cena, k, em(0.13), [0.95, 0.95], 23, 6.4)
  porTravessa(c, cena, k, em(0.2), [0.95, 0.95], 24, 4.6)
  porAmurada(c, cena, k, { lado: -1, de: popa + 1, ate: em(1.09), quebra: [0, 18] })
  porAmurada(c, cena, k, { lado: 1, de: popa + 1, ate: em(0.93), quebra: [0, 18] })
  porLeme(c, cena, k, -0.2)
  porSombras(cena, k)
  // O cabo de amarrar, solto por cima da amurada.
  const cabo: readonly Ponto[] = [[em(0.27), hh * 0.5], [em(0.25), hh * 0.78], [em(0.18), hh * 0.93], [em(0.08), hh * 0.88], [em(0.02), hh * 0.94], [em(-0.05), hh * 0.8]]
  porCorda(c, cena, curvaPor(cabo.map(([x, y]) => levarPonto(l, x, y))), 1.5, { sem: 5, alto: 4, projeta: { dist: 1.6, forca: 0.4, suave: 0.8 } })
  porLascas(c, cena, k.tons, k.sem, l, [[0.9, -0.5, 25, 6.2, 2.5], [0.98, -0.2, 14, 4.2, 0.7], [0.8, 0.3, 21, 5.4, -1.1], [0.94, 0.42, 13, 3.8, 0.2], [0.74, 0.96, 23, 5.4, 0.2], [0.86, 0.78, 12, 3.6, -0.6]])
}

// ---------- partido no meio ----------

const montarPartido: MontarMovel = (c, cena) => {
  const l = deitadoNaPegada(c)
  const { hw, hh } = l
  cena.corDoPiso = ESCURO_DO_MAR
  const boca = hh * 0.71
  const alto = ALTURA_DO_BARCO_NAUFRAGADO * c.g * 0.75
  // A metade de ré: tombada para cá.
  {
    const [popa, quebra] = [-hw * 0.4, hw * 0.36]
    const em = (t: number): number => popa + (quebra - popa) * t
    const k = novoCasco(c, { ...dentro(l, -hw * 0.51, hh * 0.18, 0.2), popa, proa: popa + (quebra - popa) * 2, boca, alto, tomba: -0.2, praia: praiaNaQuebra(em(0.62), em(1.1), 0.62), sem: 37 })
    porCasca(c, cena, k, { rumo: -1, quebra: (lado, j) => em((lado < 0 ? [0.86, 0.98, 0.8, 1.02, 0.9] : [0.94, 0.8, 1, 0.84, 1.04])[Math.min(4, j)]) })
    const xs = emFila(4, em(0.24), em(1.03))
    porCostelas(c, cena, k, costelasEm(k, xs, 5, (i) => (i === 3 ? [0.6, 0.99] : [0.99, 0.99])))
    porQuilha(c, cena, k, { de: em(0.06), ate: em(1.22), quebra: [0, 14], meia: 3.4, cavilhas: xs })
    porPainelDePopa(c, cena, k)
    porTravessa(c, cena, k, em(0.17), [0.95, 0.95], 22, 5.6)
    porTravessa(c, cena, k, em(0.58), [0.93, 0.93], 21, 5.6)
    porAmurada(c, cena, k, { lado: -1, de: popa + 1, ate: em(0.98), quebra: [0, 15] })
    porAmurada(c, cena, k, { lado: 1, de: popa + 1, ate: em(1.16), quebra: [0, 15] })
    porSombras(cena, k)
  }
  // A metade de vante: rolou para lá e girou.
  const [proa, quebra] = [hw * 0.47, -hw * 0.35]
  const em = (t: number): number => quebra + (proa - quebra) * t
  const k = novoCasco(c, { ...dentro(l, hw * 0.49, -hh * 0.16, -0.24), popa: proa - (proa - quebra) * 2, proa, boca, alto, tomba: 0.16, praia: praiaNaQuebra(em(0.2), em(-0.16), 0.56), sem: 41 })
  porCasca(c, cena, k, { rumo: 1, quebra: (lado, j) => em((lado < 0 ? [0.1, 0.02, 0.14, -0.04, 0.06] : [0, 0.12, -0.04, 0.06, 0.14])[Math.min(4, j)]), rombos: [{ lado: -1, fiada: 2, de: em(0.4), ate: em(0.66) }] })
  const xs = emFila(4, em(0), em(0.74))
  porCostelas(c, cena, k, costelasEm(k, xs, 5, (i) => (i === 0 ? [0.99, 0.62] : [0.99, 0.99])))
  porQuilha(c, cena, k, { de: em(-0.08), ate: em(0.9), quebra: [12, 0], meia: 3.4, cavilhas: xs })
  porTravessa(c, cena, k, em(0.4), [0.93, 0.93], 21, 5.6)
  porTravessa(c, cena, k, em(0.7) + 2, [0.95, 0.95], 22, 3.2)
  porConvesDaProa(c, cena, k, em(0.7), [])
  porAmurada(c, cena, k, { lado: -1, de: em(-0.05), ate: proa, quebra: [15, 0] })
  porAmurada(c, cena, k, { lado: 1, de: em(0.08), ate: proa, quebra: [15, 0] })
  porRodaDeProa(c, cena, k, 20)
  porSombras(cena, k)
  const remo = dentro(l, hw * 0.02, hh * 0.42, 0.3)
  porRemo(c, cena, k.tons, remo, Math.min(hw * 0.92, hh * 1.5), 9, 6, { dist: 3, forca: 0.36, suave: 1.2 })
  porLascas(c, cena, k.tons, k.sem, l, [[-0.17, -0.74, 25, 6.4, 0.8], [0.06, -0.88, 15, 4.4, -0.2], [-0.32, -0.92, 13, 3.8, 0.2], [0.18, 0.84, 22, 5.6, -0.4], [0.6, 0.86, 13, 3.8, 0.4], [0.02, 0.98, 14, 4, 0.1]])
}

// ---------- só a quilha, com as costelas ----------

/** O esqueleto: a espinha deitada, os pares de costelas e um resto de costado preso nelas. */
const montarQuilha: MontarMovel = (c, cena) => {
  const l = deitadoNaPegada(c)
  const { hw, hh } = l
  cena.corDoPiso = ESCURO_DO_MAR
  const [popa, proa] = [-hw + 8, hw - 8]
  const em = (t: number): number => popa + (proa - popa) * t
  // A ré está enterrada: a linha da areia corta o esqueleto de viés.
  const k = novoCasco(c, { ...l, popa, proa, boca: hh - FOLGA_DO_CASCO - 2, alto: ALTURA_DO_BARCO_NAUFRAGADO * c.g * 0.8, tomba: 0.06, praia: (_k, x, y) => (x - em(0.04)) * 0.9 - y * 0.2, sem: 53 })
  // Do costado sobraram pedaços de três fiadas, duas do lado de cá.
  const sobrou = (lado: number, j: number): Ponto => (lado > 0 && j === 3 ? [0.26, 0.64] : lado > 0 && j === 4 ? [0.36, 0.8] : lado < 0 && j === 3 ? [0.58, 0.86] : [2, 2])
  porCasca(c, cena, k, { rumo: 1, quebra: (lado, j) => em(sobrou(lado, j)[0]), acaba: (lado, j) => em(sobrou(lado, j)[1]) })
  const xs = emFila(Math.max(6, Math.round((proa - popa) / 18.5)), em(0.1), em(0.84))
  const alturas: readonly Ponto[] = [[0.7, 0.9], [0.99, 0.99], [0.62, 0.99], [0.99, 0.8], [0.99, 0.99], [0.45, 0.99], [0.99, 0.99], [0.99, 0.66], [0.86, 0.99], [0.99, 0.99], [0.99, 0.99]]
  porCostelas(c, cena, k, costelasEm(k, xs, 15, (i) => alturas[i % alturas.length]))
  porQuilha(c, cena, k, { de: popa, ate: proa - 25, quebra: [0, 0], meia: 4.6, cavilhas: xs })
  porAmurada(c, cena, k, { lado: 1, de: em(0.4), ate: em(0.86), quebra: [16, 13] })
  porRodaDeProa(c, cena, k, 34)
  porSombras(cena, k)
  porLascas(c, cena, k.tons, k.sem, l, [[-0.93, -0.62, 25, 6.2, 0.4], [-0.84, -0.86, 14, 4.2, -0.5], [0.36, 0.97, 24, 5.8, -0.12], [0.86, 0.6, 20, 5.2, -0.9], [0.94, 0.4, 12, 3.6, 0.3], [-0.9, 0.7, 16, 4.6, 1.1]])
}

// ---------- o pedaço de casco boiando ----------

/** A tinta velha do casco, lascada. */
const TINTA_VELHA = rgb('#8d5342')
const FIADAS_DO_PEDACO = 6
/** Quanto uma fiada entra embaixo da outra. */
const JUNTA_DO_PEDACO = 1.6
/** A meia volta que o casco faz de uma beira à outra (rad): quanto maior, mais bojudo. */
const BOJO = 1.02

interface Pedaco extends Lugar {
  readonly a: number
  readonly b: number
  readonly tons: TonsDaMadeira
  readonly sem: number
}

const montarBoiando: MontarMovel = (c, cena) => {
  const l = deitadoNaPegada(c)
  cena.corDoPiso = ESCURO_DO_MAR
  const p: Pedaco = { ...dentro(l, -2, 0, -0.15), a: l.hw * 0.86, b: l.hh * 0.66, tons: madeiraDeMar(c.m.madeira), sem: 67 }
  const { a, b, tons, sem } = p
  const N = FIADAS_DO_PEDACO
  const luz = luzNaCoisa(c.giro, p.ang)
  /** As linhas do casco: ele afina para a direita, e as fiadas se curvam juntas. */
  const meio = (x: number): number => -b * 0.16 * (1 - (x / a) ** 2)
  const meiaVolta = (x: number): number => (b * (1 - 0.3 * passoSuave(-0.6 * a, 1.25 * a, x))) / Math.sin(BOJO)
  /** O y da beira de cima da fiada `j`, de px em px: na volta do casco as do meio são largas e as das beiras, estreitas. */
  const nx = Math.ceil(2 * a) + 12
  const beiras = Float32Array.from({ length: nx * (N + 1) }, (_, o) => {
    const x = (o % nx) - a - 5
    return meio(x) + meiaVolta(x) * Math.sin(((2 * Math.floor(o / nx)) / N - 1) * BOJO)
  })
  const beira = (x: number, j: number): number => {
    const f = limitar(x + a + 5, 0, nx - 1.001)
    const i = Math.floor(f)
    const o = j * nx + i
    return beiras[o] + (beiras[o + 1] - beiras[o]) * (f - i)
  }
  const fiadaDe = (x: number, y: number): number => {
    let j = 0
    while (j < N - 1 && y > beira(x, j + 1)) j += 1
    return j
  }
  /** Onde cada fiada começa e acaba, de -1 a 1. */
  const comeca = [-0.72, -0.98, -0.84, -0.96, -0.7, -0.5]
  const acaba = [0.96, 0.8, 0.94, 0.66, 0.84, 0.5]
  const pontas = Array.from({ length: 2 * N }, (_, i) => pontaLascada(sem + i * 11, 3))
  const LASCA = 15
  /** O rombo nas duas fiadas do meio, por onde se veem as costelas. */
  const rombo: Readonly<Record<number, Ponto>> = { 2: [-0.16, 0.24], 3: [-0.3, 0.12] }
  const foraDaTabua = (x: number, y: number, j: number): number => {
    const ya = beira(x, j)
    const meia = (beira(x, j + 1) - ya) / 2
    const v = (y - ya) / meia - 1
    let d = Math.max((Math.abs(v) - 1) * meia - JUNTA_DO_PEDACO, -pontas[j].dentro(x - comeca[j] * a, v, meia, LASCA), -pontas[N + j].dentro(acaba[j] * a - x, v, meia, LASCA))
    const r = rombo[j]
    if (r !== undefined) d = Math.max(d, -Math.max(pontas[(j + 2) % N].dentro(r[0] * a + 9 - x, v, meia, 9), pontas[(j + 3) % N].dentro(x - r[1] * a + 9, v, meia, 9)))
    return d
  }
  const caixaToda: Caixa = [-a, -b * 1.2, a, b]
  const forma = emGrade(caixaToda, 0.75, (x, y) => {
    const j = fiadaDe(x, y)
    let d = foraDaTabua(x, y, j)
    if (d > -2 && j > 0) d = Math.min(d, foraDaTabua(x, y, j - 1))
    if (d > -2 && j < N - 1) d = Math.min(d, foraDaTabua(x, y, j + 1))
    return d
  })
  /** A fiada é um plano só: a luz é a do meio dela, e a de baixo não chega ao preto. */
  const tomDaFiada = Array.from({ length: N }, (_, j) => {
    const daLuz = degrauDoPlano(luz, 0, -Math.tan(((2 * (j + 0.5)) / N - 1) * BOJO))
    return 3.1 + (daLuz < 0 ? 0.6 : 0.9) * daLuz + 0.5 * (hash(j, sem, 2152) - 0.5)
  })
  // O canto de baixo à direita já afundou.
  const seco = (x: number, y: number): number => (0.95 * a - x) * 0.55 + (0.62 * b - y) * 0.9 + ruido(x * 0.08 + sem, y * 0.08) * 12 + ruido(x * 0.3, y * 0.3) * 3.6
  const levado = levada(paraSombra([{ b: caixaToda, d: (x, y) => Math.max(forma.d(x, y), 2 - seco(x, y)) }]), p)
  cena.sombras.push(contato(levado, 0.34), { forma: levado, z: 0.2 * c.g })
  // As costelas, por baixo: aparecem no rombo e nas pontas das fiadas.
  ;[-0.62, -0.31, 0, 0.31, 0.6].forEach((fx, i) => {
    const x = fx * a
    const [y0, y1] = [beira(x, 0) + 3, beira(x, N) - 2 + 4 * hash(i, sem, 2151)]
    const [px, py] = levarPonto(p, x, (y0 + y1) / 2)
    porTabua(c, cena, tons, { x: px, y: py, ang: p.ang + QUARTO, a: (y1 - y0) / 2, b: 3.2, sem: sem + 40 + i, tom: 2.5, quebra: [0, 9], alto: 0.12 * c.g, projeta: { dist: 1.4, forca: 0.3 } })
  })
  cena.partes.push(
    c.peca(levada(forma, p), liso(tons.escada[3]), {
      bisel: 1.2,
      contorno: 0.18,
      semente: 8 + sem,
      projeta: { dist: 4, forca: 0.42, suave: 1.3 },
      textura: pintarNoLugar(p, (x, y, s) => {
        const j = fiadaDe(x, y)
        const [deCima, deBaixo] = [y - beira(x, j), beira(x, j + 1) - y]
        const larga = deCima + deBaixo
        let t = tomDaFiada[j] + 0.85 * veio(x, deCima, sem + j * 3)
        // O casco é trincado: a fiada de cima passa por cima da de baixo, com a quina clara e a sombra dela.
        if (deBaixo < 1.5) t += 0.45
        if (deCima < 2.2 && j > 0) t -= 1.3 * (1 - deCima / 2.2)
        porTom(s, tons.escada, t)
        // A faixa de tinta, comida pelo sol: sai primeiro das quinas.
        if (j === 1 || j === 2) tingir(s, TINTA_VELHA, 0.74 * passoSuave(-0.2, 0.05, ruido(x * 0.05 + sem, y * 0.4) + 0.12 * Math.min(1, deCima / 3)))
        if (j >= N - 3) tingir(s, LIMO, (0.34 * (j - N + 4)) / 3 * passoSuave(-0.15, 0.2, ruido(x * 0.07, y * 0.1 + sem)))
        // Os pregos, aos pares, onde há costela por baixo.
        const daCostela = Math.abs(((((x / a + 0.62) / 0.305) % 1) + 1) % 1) * 0.305 * a
        const perto = Math.min(daCostela, 0.305 * a - daCostela)
        if (larga > 6) tingir(s, FERRUGEM, 0.75 * passoSuave(1.25, 0.5, Math.hypot(perto, Math.abs(deCima - larga / 2) - larga * 0.22)))
        const ate = Math.min(x - comeca[j] * a - LASCA * pontas[j].em((deCima - deBaixo) / larga), acaba[j] * a - x - LASCA * pontas[N + j].em((deCima - deBaixo) / larga))
        porQuebra(s, tons, Math.max(0, ate), y, sem + j, 12)
        const molhado = seco(x, y)
        if (molhado < 14) s[3] -= 0.14 * passoSuave(14, 0, molhado)
        s[5] = aparece(molhado)
      }),
    }),
  )
  // O cabo passa pelo furo da tábua de cima.
  const furo = levarPonto(l, -0.5 * l.hw * 0.95, -0.42 * l.hh * 0.95)
  cena.partes.push(c.peca(elipse(furo[0], furo[1], 2.9, 2.6), liso(tons.escada[0]), { bisel: 0.5, contorno: 0.2 }))
  const cabo: readonly Ponto[] = [[-0.5, -0.42], [-0.62, -0.72], [-0.8, -0.86], [-0.93, -0.62], [-0.88, -0.4], [-1, -0.2]]
  porCorda(c, cena, curvaPor(cabo.map(([fx, fy]) => levarPonto(l, fx * l.hw * 0.95, fy * l.hh * 0.95))), 1.6, { sem: 6, alto: 4, projeta: { dist: 1.8, forca: 0.4, suave: 0.8 } })
  porLascas(c, cena, tons, sem, l, [[0.5, -0.92, 24, 6, 0.1], [0.68, -0.8, 13, 3.8, -0.6], [-0.7, 0.86, 21, 5.4, 0.3], [-0.5, 0.96, 12, 3.6, -0.3], [0.36, 0.95, 16, 4.6, 0.15]])
}

export const versoesDoBarcoNaufragado: VersoesDesenhadas = { partido: montarPartido, popa: montarPopa, quilha: montarQuilha, boiando: montarBoiando }
