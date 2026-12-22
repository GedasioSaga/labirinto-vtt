/**
 * GEMA FACETADA GRANDE vista de cima (22/12/2026, item 16, família Tesouro): uma pedra lapidada só, do tamanho de gente. É
 * chave de enigma, coração de templo, prêmio no fim da sala. O diamante do catálogo é joia miúda, de se pôr na mão.
 *
 * Esta é a que FLUTUA: a pedra verde e comprida, dois aros finos de latão em volta dela, um cruzando o outro, e a sombra
 * solta, longe dela, que é o que diz que está no ar. As outras moram em `versoes/gemaFacetadaVersoes.ts`, cada uma de uma cor
 * e de uma silhueta: num enigma, o jogador as separa de longe.
 *
 * A 25% de zoom lê uma cor acesa num contorno de quinas, mais clara no meio, com o vão até a sombra.
 *
 * A pedra é uma malha de facetas de verdade, com altura: em cada ponto aparece uma faceta, e o tom dela sai da luz. Só com os
 * triângulos indo da beira ao meio ela lia como guarda-sol. O que a fez virar pedra foi a MESA (a face de cima, com o reflexo
 * atravessado), os triângulos em zigue-zague em volta dela e o fundo: as facetas de baixo, vistas por dentro e ao contrário.
 *
 * Materiais: `aros` (o metal) e, na versão do disco, `pedra`. A cor da gema é fixa, uma por versão.
 */
import { hash, misturar, rgb, type Rgb } from '../../ruido'
import { escuroDoCristal, VERDE, type EscadaDoCristal } from '../../../carimbos/pintados/_cristais'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { dentroDe, elipseGirada, menos, poligono, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type Textura } from './motor'
import { liso, luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'
import { clarao } from './apoioDoFogoEVela'
import { ferragem } from './apoioDoTesouro'
import type { Ponto3 } from './apoioDosMoveisGastos'

/** A medida de partida (px do protótipo): 1,2 x 1,4 casa. */
export const PEGADA_DA_GEMA: Ponto = [67.2, 78.4]

/** O ciano da ficha, na mesma escada das outras cores do cristal: do miolo no escuro ao reflexo da quina. */
export const CIANO_DA_GEMA: EscadaDoCristal = [rgb('#2a6475'), rgb('#3f93a8'), rgb('#74c0d0'), rgb('#a6e4ee'), rgb('#cdecf1'), rgb('#e9f5f6')]

// ---------- a malha ----------

/** Uma faceta pronta para a conta de cada pixel: os lados dela (para onde cada um olha e a que distância) e o tom. */
interface Faceta {
  readonly nx: Float64Array
  readonly ny: Float64Array
  readonly d: Float64Array
  readonly tom: number
  readonly luz: number
}

export interface Lapidacao {
  readonly contorno: readonly Ponto[]
  /** De onde vem a luz, no desenho da pedra. */
  readonly luz: Ponto
  readonly facetas: readonly Faceta[]
  /** O tamanho dela, do meio até a beira (px). */
  readonly meio: Ponto
}

const LUZ_Z = 0.62

/** Monta a malha das faces escritas em três medidas (px), cada uma convexa, em volta. */
export function lapidar(contorno: readonly Ponto[], faces: readonly (readonly Ponto3[])[], luz: Ponto, semente: number): Lapidacao {
  const facetas = faces.map((face, i): Faceta => {
    const [a, b, c] = face
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    if (n[2] < 0) n = [-n[0], -n[1], -n[2]]
    const l = Math.hypot(n[0], n[1], n[2]) || 1
    const daLuz = (n[0] * luz[0] + n[1] * luz[1] + n[2] * LUZ_Z) / l
    const [mx, my] = [0, 1].map((k) => face.reduce((s, p) => s + p[k], 0) / face.length)
    const lados = face.map(([x0, y0], k) => {
      const [x1, y1] = face[(k + 1) % face.length]
      const t = Math.hypot(x1 - x0, y1 - y0) || 1
      const [nx, ny] = [(y1 - y0) / t, -(x1 - x0) / t]
      const fora = nx * (mx - x0) + ny * (my - y0) > 0 ? -1 : 1
      return [nx * fora, ny * fora, (nx * x0 + ny * y0) * fora] as const
    })
    return {
      nx: Float64Array.from(lados, (q) => q[0]),
      ny: Float64Array.from(lados, (q) => q[1]),
      d: Float64Array.from(lados, (q) => q[2]),
      luz: daLuz,
      tom: 0.02 + 0.74 * Math.max(0, Math.min(1, (daLuz + 0.12) / 1.12)) + (hash(i, semente, 1621) - 0.5) * 0.13,
    }
  })
  const meio: Ponto = [Math.max(...contorno.map((p) => Math.abs(p[0]))), Math.max(...contorno.map((p) => Math.abs(p[1])))]
  return { contorno, luz, facetas, meio }
}

/**
 * A lapidação de coroa: do contorno sobem triângulos que apontam para a mesa e, entre eles, os que apontam para fora. `mesa` é o
 * tamanho dela em fração do contorno, `puxa` o quanto ela foge do meio (px) e `alta` a altura da coroa.
 */
export function coroa(contorno: readonly Ponto[], mesa: number, puxa: Ponto, alta: number): Ponto3[][] {
  const n = contorno.length
  const naBeira = contorno.map(([x, y]): Ponto3 => [x, y, 0])
  const naMesa = contorno.map(([x, y], i): Ponto3 => {
    const [p, q] = contorno[(i + 1) % n]
    return [((x + p) / 2) * mesa + puxa[0], ((y + q) / 2) * mesa + puxa[1], alta]
  })
  return [
    ...naBeira.map((p, i): Ponto3[] => [p, naBeira[(i + 1) % n], naMesa[i]]),
    ...naBeira.map((_, i): Ponto3[] => [naBeira[(i + 1) % n], naMesa[i], naMesa[(i + 1) % n]]),
    naMesa,
  ]
}

// ---------- a pintura ----------

/** O tom (0 a 1) em que cai cada degrau da escada da cor. */
const DEGRAUS = [0, 0.2, 0.45, 0.68, 0.88, 1] as const

/** Pinta em `s` a cor da escada no tom (0 a 1). */
export function corNoTom(escada: EscadaDoCristal, tom: number, s: Float32Array): void {
  let i = 0
  while (i < DEGRAUS.length - 2 && tom > DEGRAUS[i + 1]) i += 1
  const k = Math.max(0, Math.min(1, (tom - DEGRAUS[i]) / (DEGRAUS[i + 1] - DEGRAUS[i])))
  for (let j = 0; j < 3; j += 1) s[j] = escada[i][j] + (escada[i + 1][j] - escada[i][j]) * k
}

export interface PinturaDaGema {
  readonly escada: EscadaDoCristal
  /** Onde está o meio dela, na cena, e o quanto está virada (rad). */
  readonly x: number
  readonly y: number
  readonly ang?: number
  /** Quanto da cor não pega sombra: a luz que anda por dentro (0 a 1). */
  readonly acende?: number
  /** Um tanto somado ao tom dela inteira. */
  readonly tom?: number
  /** Sem o reflexo atravessado na mesa: o caco não tem mesa inteira. */
  readonly semReflexo?: boolean
  readonly semente: number
}

/** Meia largura (px) do fio de luz na quina, e a largura do chanfro da beira. */
const FIO = 0.85
const CHANFRO = 1.3
/** Quanto a pedra clareia da beira para o meio, e quanto pesam as facetas de baixo vistas por dentro. */
const PARA_O_MEIO = 0.24
const DE_DENTRO = 0.09
/** Em quantas facetas o fundo se divide. */
const FUNDOS = 7

/** A cara da pedra em cada ponto: a faceta, a quina com o fio claro, o meio mais claro, o fundo por dentro e o reflexo. */
export function caraDaGema(l: Lapidacao, o: PinturaDaGema): Textura {
  const { facetas, luz, meio } = l
  const { escada, semente } = o
  const [co, si] = [Math.cos(o.ang ?? 0), Math.sin(o.ang ?? 0)]
  const claros = Array.from({ length: FUNDOS }, (_, k) => hash(k, semente, 1627) - 0.5)
  // Um nada abaixo do branco: a quina acesa ainda recebe a luz do motor.
  const reflexo = misturar(escada[4], escada[5], 0.25)
  return (_u, _v, x, y, _p, s, escala) => {
    const [cx, cy] = [x - o.x, y - o.y]
    const [px, py] = [cx * co + cy * si, cy * co - cx * si]
    let [a, b, da, db] = [0, 0, -Infinity, -Infinity]
    for (let i = 0; i < facetas.length; i += 1) {
      const { nx, ny, d } = facetas[i]
      let dentro = Infinity
      for (let k = 0; k < nx.length; k += 1) {
        const longe = d[k] - nx[k] * px - ny[k] * py
        if (longe < dentro) dentro = longe
        if (dentro < db) break
      }
      if (dentro > da) {
        db = da
        b = a
        da = dentro
        a = i
      } else if (dentro > db) {
        db = dentro
        b = i
      }
    }
    const daQuina = Math.max(0, (da - db) / 2)
    let tom = facetas[a].tom
    const troca = 0.5 - daQuina * escala
    if (troca > 0) tom += (facetas[b].tom - tom) * troca
    const rho = Math.min(1, Math.hypot(px / meio[0], py / meio[1]))
    tom += (o.tom ?? 0) + PARA_O_MEIO * (0.62 - rho)
    // O fundo: as facetas de baixo aparecem ao contrário e menores, e cada uma clareia ou escurece um pedaço.
    const volta = (Math.atan2(-py / meio[1], -px / meio[0]) / (Math.PI * 2) + 1.07) * FUNDOS
    const qual = Math.floor(volta) % FUNDOS
    tom += DE_DENTRO * claros[qual] * 2 * Math.min(1, rho * 2.4) + 0.05 * ruido(px * 0.16 + semente, py * 0.16)
    let brilho = daQuina < FIO ? (1 - daQuina / FIO) * (0.16 + 0.6 * Math.max(0, facetas[a].luz, facetas[b].luz)) : 0
    if (o.semReflexo !== true && a === facetas.length - 1) {
      // O reflexo atravessado na mesa: uma faixa larga e um fio ao lado dela.
      const atravessa = px * 0.62 + py * 0.78
      const faixa = Math.max(0, Math.min(1, (meio[0] * 0.075 - Math.abs(atravessa + meio[0] * 0.04)) * escala + 0.5))
      const fio = Math.max(0, Math.min(1, (0.55 - Math.abs(atravessa - meio[0] * 0.13)) * escala + 0.5))
      brilho = Math.max(brilho, 0.55 * faixa, 0.4 * fio)
    }
    // A beira: acesa do lado da luz e funda do outro, como um chanfro.
    const naBeira = da < CHANFRO && daQuina > da ? 1 - Math.max(0, da) / CHANFRO : 0
    if (naBeira > 0) tom = Math.min(0.9, tom) + naBeira * 0.16 * Math.max(-1, Math.min(1, (px * luz[0] + py * luz[1]) / (0.784 * Math.hypot(px, py) || 1)))
    corNoTom(escada, tom, s)
    if (brilho > 0) for (let j = 0; j < 3; j += 1) s[j] += (reflexo[j] - s[j]) * brilho
    s[4] = o.acende ?? 0
  }
}

/** O contorno da pedra no lugar dela. */
export function formaDaGema(l: Lapidacao, x: number, y: number, ang = 0): Forma {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  return poligono(l.contorno.map(([u, v]): Ponto => [x + u * co - v * si, y + u * si + v * co]))
}

export function porGema(c: ContextoDoMovel, cena: Cena, l: Lapidacao, o: PinturaDaGema): void {
  cena.partes.push(c.peca(formaDaGema(l, o.x, o.y, o.ang), liso(o.escada[2]), { bisel: 0, contorno: 0.14, semente: o.semente, projeta: { dist: 2, forca: 0.4, suave: 1.1 }, textura: caraDaGema(l, o) }))
}

// ---------- a que flutua ----------

/** O contorno da verde (px): comprida, de oito lados desiguais. A partida em cacos é ela mesma. */
const COMPRIDA: readonly Ponto[] = [[-6.5, -27.5], [7.5, -26], [18, -11.5], [19, 9], [8, 26.5], [-5, 28], [-18, 12.5], [-19, -9.5]]

export function gemaComprida(luz: Ponto): Lapidacao {
  return lapidar(COMPRIDA, coroa(COMPRIDA, 0.46, [-0.8, -1.6], 13), luz, 3)
}

/** Os dois aros: os meios eixos, o giro e qual metade passa por cima da pedra (1 = a de baixo no desenho). */
const AROS: readonly { readonly rx: number; readonly ry: number; readonly ang: number; readonly cima: 1 | -1 }[] = [
  { rx: 32.2, ry: 12.5, ang: -0.3, cima: 1 },
  { rx: 31, ry: 13.5, ang: 0.92, cima: -1 },
]
const GROSSURA_DO_ARO = 1.75
/** A que altura do chão ela flutua (px): uma casa. Mais baixo, a sombra se escondia embaixo dela. */
const NO_AR = 56
const MEIO_DA_GEMA: Ponto = [-2, -5]

function porAro(c: ContextoDoMovel, cena: Cena, i: number, porCima: boolean): void {
  const { rx, ry, ang, cima } = AROS[i]
  const [x, y] = MEIO_DA_GEMA
  const inteiro = menos(elipseGirada(x, y, rx, ry, ang), elipseGirada(x, y, rx - GROSSURA_DO_ARO, ry - GROSSURA_DO_ARO, ang))
  if (!porCima) cena.sombras.push({ forma: inteiro, z: NO_AR, solta: true, suave: 1.6, forca: 0.3 })
  const lado = cima * (porCima ? 1 : -1)
  const [nx, ny] = [-Math.sin(ang) * lado, Math.cos(ang) * lado]
  const metade: Forma = { b: inteiro.b, d: (px, py) => -((px - x) * nx + (py - y) * ny) - 0.4 }
  cena.partes.push(c.peca(dentroDe(inteiro, metade), { ...ferragem(c.m.aros), classe: 'metal' }, { tabua: 0, bisel: 0.7, contorno: 0.2, metal: 0.1, tom: porCima ? 0.98 : 0.78, eixo: ang, semente: 21 + i, projeta: porCima ? { dist: 2.4, forca: 0.42, suave: 0.9 } : undefined }))
}

export const montarGemaFacetada: MontarMovel = (c, cena) => {
  const cor: Rgb = escuroDoCristal(VERDE)
  cena.corDoPiso = cor
  noTamanho(c, cena, PEGADA_DA_GEMA, (alvo) => {
    const [x, y] = MEIO_DA_GEMA
    const pedra = gemaComprida(luzNaCoisa(c.giro, 0))
    alvo.sombras.push({ forma: formaDaGema(pedra, x, y), z: NO_AR, solta: true, suave: 2.4, forca: 0.4 })
    clarao(c, alvo, [x + 6, y + 6], 30, 31, 0.15, 17, VERDE[3])
    porAro(c, alvo, 0, false)
    porAro(c, alvo, 1, false)
    porGema(c, alvo, pedra, { escada: VERDE, x, y, acende: 0.3, semente: 11 })
    porAro(c, alvo, 1, true)
    porAro(c, alvo, 0, true)
  })
}
