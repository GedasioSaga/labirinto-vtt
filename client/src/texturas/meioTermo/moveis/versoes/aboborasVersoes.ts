/**
 * As versões das ABÓBORAS (22/12/2026, item 16 do goal, família "Horta e quintal"). A 1ª, uma só, é `montarAboboras`; aqui
 * ficam as outras cinco:
 *
 * - O PAR ENCOSTADO: uma grande e uma pequena, cada uma pendendo para um lado;
 * - O MONTE DE SETE: cinco embaixo e duas em cima, mais claras, uma delas deitada de lado; os vãos são quase pretos, e é o
 *   escuro deles que faz o monte;
 * - NA RAMA: duas ainda presas no pé, com as folhas de cinco lobos por cima e as gavinhas;
 * - ACESA, DE LAMPIÃO: a tampa cortada em dentes ao lado, a vela dentro e a luz vazando pelos sulcos;
 * - ACESA, COM CARETA: pende para trás, então os dois olhos e a boca aparecem achatados na beira da frente, e a luz deles cai
 *   no chão.
 *
 * As duas acesas EMITEM (o miolo, os sulcos e o rasgado não pegam sombra): quem acende o mapa é o programa. Todas são
 * desenhadas na pegada de partida e crescem por igual: trocar a versão não mexe no lugar.
 */
import type { VersoesDesenhadas } from '.'
import { limitar01, misturar, passoSuave, type Rgb } from '../../../ruido'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { elipse, type Forma, type Ponto } from '../formas'
import { contato, ruido, type Cena, type Projecao, type Textura } from '../motor'
import { curvaMole, porTalo, type Escada } from '../apoioDaHortaEQuintal'
import { porDegrau } from '../apoioDasCercas'
import { clarao, linguas } from '../apoioDoFogoEVela'
import { liso, luzNaCoisa, noTamanho } from '../apoioDosLivrosEPapeis'
import { ALTURA, cascaDa, ESCURO_DA_ABOBORA, LARANJA, PARTIDA, porAbobora, type Abobora, type PorCima } from '../aboboras'

const VOLTA = Math.PI * 2

/** Desenha na pegada de partida, com o escuro da abóbora. */
const naPartida = (desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel => (c, cena) => {
  noTamanho(c, cena, PARTIDA, (nela) => {
    nela.corDoPiso = ESCURO_DA_ABOBORA
    desenhar(c, nela)
  })
}

/** A sombra de uma abóbora na vizinha do mesmo chão, e na de baixo. */
const NA_VIZINHA: Projecao = { dist: 3, forca: 0.42, suave: 1.6 }
const NO_MONTE: Projecao = { dist: 3.4, forca: 0.58, suave: 1.5 }
const NA_DE_BAIXO: Projecao = { dist: 6.6, forca: 0.7, suave: 1.8 }

// ---------- o par ----------

/** A segunda, mais madura: puxa um nada para o ocre. */
const MADURA: Escada = LARANJA.map((cor) => misturar(cor, [0xb8, 0x90, 0x50], 0.24))

const par = naPartida((c, cena) => {
  porAbobora(c, cena, { x: 21, y: 9.5, r: 15, gomos: 8, tomba: 0.42, rumo: 0.5, caboPara: 0.9, cabo: 0.5, casca: MADURA, claro: 0.25, sem: 44 }, { alto: 13 })
  porAbobora(c, cena, { x: -14, y: -3.5, r: 21.5, gomos: 11, tomba: 0.2, rumo: 3.5, caboPara: 3.9, sem: 57 }, { alto: ALTURA * c.g, projeta: NA_VIZINHA })
})

// ---------- o monte ----------

/** O vão entre elas: quase preto. */
const VAO: Rgb = [0x33, 0x24, 0x1c]

/** Uma grande, uma pequena, nenhuma no mesmo passo: cinco iguais em roda liam como pétalas. */
const AS_DE_BAIXO: readonly Abobora[] = [
  { x: 1.5, y: -19, r: 11.4, gomos: 9, tomba: 0.5, rumo: -1.4, cabo: 0.4, claro: -0.75, sem: 61 },
  { x: -23, y: -9, r: 15.4, gomos: 10, tomba: 0.4, rumo: 3.3, cabo: 0.42, claro: -0.45, sem: 62 },
  { x: 24.6, y: -14.2, r: 13.8, gomos: 8, tomba: 0.45, rumo: -0.6, casca: MADURA, claro: -0.7, sem: 63 },
  { x: -16, y: 17, r: 12.8, gomos: 9, tomba: 0.5, rumo: 2.2, caboPara: 2.6, claro: -0.55, sem: 64 },
  { x: 12, y: 13.8, r: 16.2, gomos: 11, tomba: 0.36, rumo: 1.3, caboPara: 0.8, claro: -0.5, sem: 65 },
]

const monte = naPartida((c, cena) => {
  // O escuro enche as reentrâncias entre as de baixo, sem passar da beira delas.
  const vao = elipse(0.5, 0, 31.5, 23.5)
  cena.partes.push(c.peca(vao, liso(VAO), { bisel: 0, contorno: 0, suave: 1.6, semente: 3 }))
  for (const q of AS_DE_BAIXO) porAbobora(c, cena, q, { alto: 14, projeta: NO_MONTE })
  porAbobora(c, cena, { x: 21.4, y: 1.4, r: 11.8, gomos: 9, tomba: 1.1, rumo: 0.5, caboPara: 1.3, cabo: 0.44, claro: 0.45, casca: MADURA, sem: 66 }, { alto: 24, noAlto: true, projeta: NA_DE_BAIXO })
  porAbobora(c, cena, { x: -4, y: -2, r: 13.8, gomos: 10, tomba: 0.16, rumo: -2.4, caboPara: -2.7, claro: 0.7, sem: 67 }, { alto: 28, noAlto: true, projeta: NA_DE_BAIXO })
})

// ---------- na rama ----------

/** A folha áspera, da sombra ao sol, e a nervura clara. */
const FOLHA: Escada = [[0x33, 0x4c, 0x2e], [0x44, 0x62, 0x34], [0x58, 0x7c, 0x3a], [0x6e, 0x91, 0x48], [0x88, 0xa7, 0x5e], [0xa4, 0xbc, 0x7c]]
const NERVURA: Rgb = [0xa9, 0xbd, 0x84]
const RAMA: Escada = [[0x43, 0x51, 0x2d], [0x5b, 0x6e, 0x3a], [0x76, 0x8a, 0x4c], [0x94, 0xa4, 0x66], [0xad, 0xb8, 0x82]]

/** A que ainda não amadureceu: verde no fundo, laranja só no alto. */
const VERDOLENGA: Escada = [[0x3f, 0x42, 0x28], [0x5c, 0x5a, 0x30], [0x7c, 0x72, 0x3a], [0x9c, 0x88, 0x48], [0xb6, 0xa0, 0x5c], [0xcb, 0xb6, 0x78], [0xdd, 0xcc, 0x9a]]

/** Os lobos da folha: o rumo de cada um a partir da ponta (rad) e o alcance; entre eles, o recorte. */
const LOBOS: readonly (readonly [rumo: number, alcance: number])[] = [[0, 1], [0.56, 0.85], [1.08, 0.98], [1.62, 0.83], [2.16, 0.92], [2.78, 0.68], [Math.PI, 0.24]]
/** As nervuras vão do talo à ponta de cada lobo. */
const NERVURAS = [0, 1.08, -1.08, 2.16, -2.16]
/** O talo entra atrás do meio da folha, em raios. */
const PE_DA_FOLHA = -0.24

interface FolhaDaRama {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly rumo: number
  readonly claro?: number
  readonly sem: number
}

function formaDaFolha({ x: x0, y: y0, r, rumo, sem }: FolhaDaRama): Forma {
  const PASSOS = 120
  const beira = Float32Array.from({ length: PASSOS + 1 }, (_v, i) => {
    const a = (i / PASSOS) * VOLTA - Math.PI
    const longe = Math.abs(a)
    const k = Math.max(1, LOBOS.findIndex(([rumoDoLobo]) => rumoDoLobo >= longe - 1e-6))
    const [[de, alcanceDe], [ate, alcanceAte]] = [LOBOS[k - 1], LOBOS[k]]
    const t = (longe - de) / (ate - de)
    // Redondo no lobo e fechado no recorte.
    const f = alcanceDe > alcanceAte ? t * t * (2 - t) : 1 - (1 - t) * (1 - t) * (1 + t)
    return r * (alcanceDe + (alcanceAte - alcanceDe) * f) * (1 + 0.16 * ruido(a * 2.1 + sem, sem * 1.3) + 0.05 * Math.sin(a * 17 + sem))
  })
  return {
    b: [x0 - r * 1.1, y0 - r * 1.1, x0 + r * 1.1, y0 + r * 1.1],
    d(x, y) {
      const [dx, dy] = [x - x0, y - y0]
      const a = Math.atan2(dy, dx) - rumo
      const t = (a / VOLTA - Math.floor(a / VOLTA + 0.5) + 0.5) * PASSOS
      const i = Math.min(PASSOS - 1, Math.max(0, Math.floor(t)))
      return (Math.sqrt(dx * dx + dy * dy) - beira[i] - (beira[i + 1] - beira[i]) * (t - i)) * 0.86
    },
  }
}

/** Uma folha de abóbora: cada lobo dobrado na nervura dele, com a mancha clara da casca áspera. */
function porFolha(c: ContextoDoMovel, cena: Cena, f: FolhaDaRama, alta = 5): void {
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const [co, si] = [Math.cos(f.rumo), Math.sin(f.rumo)]
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    const [dx, dy] = [x - f.x, y - f.y]
    const u = (dx * co + dy * si) / f.r - PE_DA_FOLHA
    const v = (dy * co - dx * si) / f.r
    let [perto, lado, ao, rumo] = [Infinity, 0, 0, 0]
    for (const n of NERVURAS) {
      const [cn, sn] = [Math.cos(n), Math.sin(n)]
      const longe = u * cn + v * sn
      const fora = v * cn - u * sn
      const d = longe > 0 ? Math.abs(fora) : Math.hypot(longe, fora)
      if (d >= perto) continue
      ;[perto, lado, ao, rumo] = [d, fora, longe, n + f.rumo]
    }
    // De um lado da nervura a lâmina olha para a luz; do outro, foge dela.
    const paraALuz = (-Math.sin(rumo) * lx + Math.cos(rumo) * ly) * (lado > 0 ? 1 : -1)
    let tom = 2.1 + (f.claro ?? 0) + 1.15 * paraALuz * Math.min(1, perto * 9) + 1.5 * ruido(x * 0.17 + f.sem, y * 0.17) + 0.9 * ruido(x * 0.6, y * 0.6 + f.sem)
    tom -= 0.9 * passoSuave(0.24, 0, ao)
    porDegrau(s, FOLHA, tom)
    const meia = (0.62 - 0.36 * Math.min(1, ao)) / f.r
    const naNervura = limitar01((meia - perto) * f.r * escala + 0.5) * passoSuave(1.05, 0.7, ao)
    for (let q = 0; q < 3; q += 1) s[q] += (NERVURA[q] - s[q]) * 0.7 * naNervura
  }
  const forma = formaDaFolha(f)
  cena.sombras.push({ forma, z: alta, forca: 0.32, suave: 1 })
  cena.partes.push(c.peca(forma, { classe: 'folha', rgb: FOLHA[2] }, { bisel: 0, contorno: 0.12, projeta: { dist: 2.4, forca: 0.46, suave: 1.1 }, semente: f.sem % 97, textura }))
}

/** A gavinha: o fio que se enrola em caracol. */
function porGavinha(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, rumo: number, comprida: number, enrola: number, sem: number): void {
  const pontos: Ponto[] = [[x, y]]
  let [px, py, a] = [x, y, rumo]
  const PASSOS = 22
  for (let i = 1; i <= PASSOS; i += 1) {
    const t = i / PASSOS
    a += enrola * (0.06 + 0.5 * t * t)
    const passo = (comprida / PASSOS) * (1.25 - 0.75 * t)
    px += Math.cos(a) * passo
    py += Math.sin(a) * passo
    pontos.push([px, py])
  }
  const forma = porTalo(c, cena, { pontos, r: 0.72, rDaPonta: 0.5, escada: RAMA, tom: 2.7, sem })
  cena.sombras.push({ forma, z: 1.6, forca: 0.26, suave: 0.7 })
}

const rama = naPartida((c, cena) => {
  const caminho = curvaMole([[-37.3, -20.5], [-27, -15], [-12, -17.5], [3, -11], [16, -14.5], [27, -8.5], [37, -12]], 5)
  const forma = porTalo(c, cena, { pontos: caminho, r: 1.7, rDaPonta: 0.9, escada: RAMA, tom: 2.1, sulcos: 3, sem: 71 }, { projeta: { dist: 1, forca: 0.4, suave: 0.7 } })
  cena.sombras.push(contato(forma, 0.28), { forma, z: 2.4, forca: 0.28, suave: 0.9 })
  porGavinha(c, cena, [29, -9], 0.9, 24, 1, 72)
  porGavinha(c, cena, [-29, -15.5], 2.3, 19, -1, 73)
  porFolha(c, cena, { x: -2.6, y: -20.6, r: 9.6, rumo: -1.2, claro: -0.6, sem: 81 })
  porFolha(c, cena, { x: 18.6, y: -20, r: 10.6, rumo: -1.8, claro: -0.35, sem: 82 })
  porAbobora(c, cena, { x: -11, y: 6.5, r: 18.6, gomos: 10, tomba: 0.46, rumo: -1.25, caboPara: -1.1, cabo: 0.72, sem: 74 }, { alto: 15, projeta: NA_VIZINHA })
  porAbobora(c, cena, { x: 21.5, y: 10, r: 12.6, gomos: 9, tomba: 0.55, rumo: -1.8, caboPara: -1.7, cabo: 0.86, casca: VERDOLENGA, claro: 0.1, sem: 75 }, { alto: 10, projeta: NA_VIZINHA })
  porFolha(c, cena, { x: -28.4, y: -3, r: 11.4, rumo: 2.5, claro: -0.1, sem: 83 }, 8)
  porFolha(c, cena, { x: -19.4, y: -18.6, r: 12, rumo: -2.2, claro: 0.35, sem: 84 }, 9)
  porFolha(c, cena, { x: 8.4, y: -6, r: 12.6, rumo: 0.7, claro: 0.5, sem: 85 }, 9)
  porFolha(c, cena, { x: 29.4, y: -12.6, r: 9.6, rumo: -0.5, claro: 0.1, sem: 86 }, 7)
  porFolha(c, cena, { x: 31.8, y: 22, r: 7.2, rumo: 0.9, claro: 0.15, sem: 87 }, 5)
})

// ---------- acesas ----------

/** A luz de dentro, da parede ao miolo, e a casca que ela atravessa. */
const MIOLO: Escada = [[0xa6, 0x56, 0x2e], [0xd0, 0x7c, 0x3c], [0xe6, 0xa6, 0x54], [0xf0, 0xc6, 0x72], [0xf3, 0xdc, 0x9c]]
const LUZ_NO_SULCO: Rgb = [0xf0, 0xb8, 0x62]
const POLPA: Rgb = [0xe8, 0xb4, 0x66]

/** A cor `cor`, acesa, na força `k`: quanto mais acesa, menos ela pega luz e sombra. */
function acender(s: Float32Array, cor: Rgb, k: number): void {
  if (k <= 0) return
  for (let q = 0; q < 3; q += 1) s[q] += (cor[q] - s[q]) * k
  s[4] = Math.max(s[4], k)
}

/** A luz vazando pelos sulcos: forte perto do corte da tampa, some para a beira. */
function vazar(p: Parameters<PorCima>[0], s: Float32Array, forca: number): void {
  const perto = passoSuave(1.5, 0.5, p.ateOCabo)
  const d = p.doSulco / 0.8
  if (d < 2.4) acender(s, LUZ_NO_SULCO, forca * (0.3 + 0.7 * perto) * Math.exp(-d * d))
}

/** O corte da tampa em dentes: a que ângulo do cabo ele passa em cada volta (rad). */
const corteDaTampa = (volta: number, meio: number, dente: number, sem: number): number => {
  const t = (volta / VOLTA) * 8 + 0.3 * ruido(volta * 1.3 + sem, sem)
  return meio + dente * (Math.abs(t - Math.floor(t) - 0.5) * 4 - 1)
}

const CORTE = { meio: 0.72, dente: 0.075, polpa: 0.13 } as const

const lampiao = naPartida((c, cena) => {
  const corpo: Abobora = { x: -10, y: -2.5, r: 21.8, gomos: 10, cabo: 0, claro: -0.15, sem: 91 }
  clarao(c, cena, [corpo.x + 2, corpo.y + 2], 37, 33, 0.5, 5)
  porAbobora(c, cena, corpo, {
    alto: ALTURA * c.g,
    projeta: NA_VIZINHA,
    porCima: (p, s) => {
      const corte = corteDaTampa(p.volta, CORTE.meio, CORTE.dente, 3)
      if (p.ateOCabo > corte) {
        vazar(p, s, 0.95)
        // A casca acesa por dentro, junto do corte.
        acender(s, MIOLO[1], 0.6 * passoSuave(corte + 0.26, corte, p.ateOCabo))
        return
      }
      const parede = corte - CORTE.polpa
      if (p.ateOCabo > parede) {
        acender(s, POLPA, 0.86)
        return
      }
      porDegrau(s, MIOLO, 4 * (1 - p.ateOCabo / parede) ** 0.7 + 0.7 * ruido(p.volta * 2 + 5, p.ateOCabo * 6))
      s[4] = 1
    },
  })
  linguas(c, cena, [{ x: corpo.x + 0.3, y: corpo.y + 3.2, alta: 9.4, larga: 3, torta: 0.25 }], 6)
  porTampa(c, cena, 21, 14.6)
})

/** A tampa tirada, escorada na abóbora (longe dela, lia como uma flor): a rodela de casca em dentes, com a polpa clara aparecendo na beira de cá. */
function porTampa(c: ContextoDoMovel, cena: Cena, x: number, y: number): void {
  const q: Abobora = { x, y, r: 12.6, gomos: 10, tomba: 0.3, rumo: 0.9, caboPara: 0.5, cabo: 0.8, claro: 0.2, sem: 91 }
  const casca = cascaDa(q)
  const dentes: Forma = {
    b: casca.forma.b,
    d: (px, py) => {
      const t = (Math.atan2(py - y, px - x) / VOLTA) * 8 + 0.2
      return casca.forma.d(px, py) + 1.9 * Math.abs(t - Math.floor(t) - 0.5) * 2
    },
  }
  const polpa: Forma = { b: [dentes.b[0] - 1, dentes.b[1] - 1, dentes.b[2] + 1, dentes.b[3] + 1], d: (px, py) => dentes.d(px + 1.7, py + 2) }
  cena.sombras.push(contato(dentes, 0.36), { forma: dentes, z: 7, suave: 1.2 })
  cena.partes.push(c.peca(polpa, liso(POLPA), { bisel: 0.6, contorno: 0.2, tom: 0.9, projeta: NA_VIZINHA, semente: 8 }))
  const antes = cena.partes.length
  porAbobora(c, cena, q, { alto: 0, noAlto: true })
  // A mesma casca, cortada em dentes.
  cena.partes[antes] = { ...cena.partes[antes], forma: dentes }
}

/** A careta, na casca: X = para o lado (raios), Y = o ângulo desde o cabo (rad). A volta PI é a frente. */
const OLHO = { x: 0.43, y0: 0.88, y1: 1.29, meia: 0.29 } as const
const BOCA = { y: 1.7, meia: 0.76, alta: 0.2, sobe: 0.2, dentes: 5 } as const

/** Quanto o ponto está dentro do rasgado (px, positivo dentro). */
function noRasgado(x: number, y: number): number {
  const lado = Math.abs(x)
  // Os olhos: dois triângulos com a ponta de dentro caída (zangados).
  const t = (y - OLHO.y0) / (OLHO.y1 - OLHO.y0)
  const doOlho = lado - OLHO.x
  const teto = OLHO.y0 + 0.24 * (1 - (doOlho / OLHO.meia + 1) / 2)
  const olho = Math.min(OLHO.y1 - y, y - teto, OLHO.meia * (0.35 + 0.65 * t) - Math.abs(doOlho))
  // A boca: um riso com dentes, que sobe nos cantos.
  const u = x / BOCA.meia
  const eixo = BOCA.y - BOCA.sobe * u * u
  const fase = (u * 0.5 + 0.5) * BOCA.dentes
  const dente = Math.abs(fase - Math.floor(fase) - 0.5) < 0.24 ? 0.085 : 0
  const alta = BOCA.alta * Math.sqrt(Math.max(0, 1 - u * u))
  const boca = Math.min(y - eixo + alta * 0.7 - (Math.floor(fase) % 2 === 0 ? dente : 0), eixo + alta - y - (Math.floor(fase) % 2 === 0 ? 0 : dente), BOCA.meia - lado)
  return Math.max(olho, boca)
}

const careta = naPartida((c, cena) => {
  const q: Abobora = { x: 0, y: -4.6, r: 22, gomos: 10, tomba: 0.52, rumo: -Math.PI / 2, caboPara: -0.9, cabo: 0.36, claro: -0.1, sem: 103 }
  // A luz da careta cai na frente dela: larga, porque os olhos jogam longe.
  clarao(c, cena, [q.x, q.y + 27], 30, 15, 0.72, 7)
  clarao(c, cena, [q.x, q.y + 4], 34, 31, 0.3, 8)
  porAbobora(c, cena, q, {
    alto: ALTURA * c.g,
    porCima: (p, s, escala) => {
      vazar(p, s, 0.42)
      // O risco da tampa, fechada: escuro, com o fio de luz.
      const daTampa = (p.ateOCabo - corteDaTampa(p.volta, 0.6, 0.06, 5)) * q.r
      if (Math.abs(daTampa) < 2) {
        const k = Math.exp(-daTampa * daTampa * 2.2)
        porDegrau(s, LARANJA, 0.8 * k + (1 - k) * 3.2)
        acender(s, LUZ_NO_SULCO, 0.62 * k)
      }
      const daFrente = p.volta > 0 ? p.volta - Math.PI : p.volta + Math.PI
      if (Math.abs(daFrente) > 1.3) return
      const dentro = noRasgado(daFrente * Math.sin(p.ateOCabo), p.ateOCabo) * q.r
      if (dentro < -1.6) return
      // A beira do corte: a polpa clara em volta e o miolo aceso dentro.
      const cobre = limitar01(dentro * escala + 0.5)
      if (cobre < 1) acender(s, MIOLO[0], 0.55 * limitar01(1 + dentro / 1.6) * (1 - cobre))
      if (cobre > 0) {
        const cor = misturar(MIOLO[2], MIOLO[4], limitar01(dentro / 2.4))
        acender(s, cor, cobre)
      }
    },
  })
})

export const versoesDasAboboras: VersoesDesenhadas = { par, monte, rama, lampiao, careta }
