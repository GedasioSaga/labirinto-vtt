/**
 * As VERSÕES da gema facetada (22/12/2026, item 16, família Tesouro): a 1ª, a verde que flutua, é o desenho de
 * `../gemaFacetada.ts`. Cada uma tem a cor e a silhueta dela, para o enigma as separar de longe.
 *
 * - `noDisco`: a ciano, redonda de oito lados, encaixada no disco de pedra com friso; o disco é o apoio do pedestal ou o buraco da chave.
 * - `ovo`: a âmbar, de ovo, com as facetas em duas voltas.
 * - `prisma`: a vermelha, um prisma comprido de duas pontas, com três faces inteiras no comprimento.
 * - `partida`: a verde da 1ª versão, caída no chão em três cacos que se encaixam, com a face da quebra à vista.
 */
import { hash } from '../../../ruido'
import { AMBAR, escuroDoCristal, VERDE, VERMELHO, type EscadaDoCristal } from '../../../../carimbos/pintados/_cristais'
import type { ContextoDoMovel } from '../contexto'
import { dentroDe, elipse, poligono, type Forma, type Ponto } from '../formas'
import { contato, ruido, type Cena, type Textura } from '../motor'
import { liso, luzNaCoisa, noTamanho, tingir, traco } from '../apoioDosLivrosEPapeis'
import { clarao } from '../apoioDoFogoEVela'
import { ESCURO_DA_PEDRA } from '../apoioDasReferencias'
import { porTom, TOM_DO_TAMPO, tomDoPlano, tonsDaRuina } from '../apoioDaRuinaDePedra'
import type { Ponto3 } from '../apoioDosMoveisGastos'
import { caraDaGema, CIANO_DA_GEMA, corNoTom, coroa, formaDaGema, gemaComprida, lapidar, PEGADA_DA_GEMA, porGema, type Lapidacao } from '../gemaFacetada'
import type { VersoesDesenhadas } from '.'

/** A sombra da pedra pousada: o pé dela e a altura (px). */
function pousada(cena: Cena, forma: Forma, altura: number): void {
  cena.sombras.push(contato(forma, 0.34), { forma, z: altura })
}

// ---------- no disco de pedra ----------

const RAIO_DO_DISCO = 32.6
/** Do meio para fora, em raios do disco: o encaixe da gema, o friso entre dois sulcos e a beira chanfrada. */
const ENCAIXE = 0.64
const FRISO: Ponto = [0.7, 0.9]
const DENTES = 12

/** O disco: a pedra lavrada, com o friso de losangos entre dois sulcos, e a cor da gema derramada em volta do encaixe. */
function porDisco(c: ContextoDoMovel, cena: Cena, y0: number, cor: EscadaDoCristal): void {
  const tons = tonsDaRuina(c.m.pedra)
  const luz = luzNaCoisa(c.giro, 0)
  const R = RAIO_DO_DISCO
  const forma = elipse(0, y0, R, R)
  cena.sombras.push(contato(forma), { forma, z: 7 })
  const sulco = (longe: number, em: number, meia: number, dx: number, dy: number): number => {
    const d = longe - em
    if (d < -meia || d > meia) return 0
    // Um lado do sulco desce olhando para fora e o outro sobe olhando para dentro.
    const k = d < 0 ? 1 : -1
    return tomDoPlano(luz, (k * dx) / longe, (k * dy) / longe) * 0.8 - TOM_DO_TAMPO * 0.8 - 0.3
  }
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    const [dx, dy] = [x, y - y0]
    const longe = Math.hypot(dx, dy) || 1
    let t = TOM_DO_TAMPO + 0.36 * ruido(x * 0.08, y * 0.08 + 3) + 0.22 * ruido(x * 0.34 + 7, y * 0.34)
    const naBeira = Math.max(0, Math.min(1, (longe - R * 0.945) * escala * 0.7 + 0.5))
    t += (tomDoPlano(luz, (-0.7 * dx) / longe, (-0.7 * dy) / longe) - t) * naBeira
    t += sulco(longe, FRISO[0] * R, 0.8, dx, dy) + sulco(longe, FRISO[1] * R, 0.8, dx, dy)
    // O friso: um losango cavado, um risquinho, um losango.
    const volta = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) * DENTES
    const k = Math.round(volta)
    const ao = ((volta - k) / DENTES) * Math.PI * 2 * longe
    const fora = longe - ((FRISO[0] + FRISO[1]) / 2) * R
    if (k % 2 === 0) {
      const d = Math.abs(ao) / 4.4 + Math.abs(fora) / 2.5 - 1
      // Cavado: a parede que olha para a luz é a de lá, e clareia.
      if (d < 0) t += (ao * luz[0] + fora * luz[1] > 0 ? -1.15 : 0.1) * Math.min(1, -d * 4)
    } else t -= 0.8 * traco(ao, 0.45, escala) * Math.max(0, Math.min(1, (2 - Math.abs(fora)) * escala + 0.5))
    if (longe < ENCAIXE * R) t -= 0.42 * Math.max(0, Math.min(1, (ENCAIXE * R - longe) * escala)) - 0.12
    porTom(s, tons, t, 1)
    tingir(s, cor[3], 0.34 * Math.max(0, 1 - Math.max(0, longe - 12) / 19))
  }
  cena.partes.push(c.peca(forma, c.m.pedra, { tabua: 0, bisel: 0.8, contorno: 0.16, semente: 31, textura }))
}

/** A ciano: redonda, de oito lados. De seis lados, com os triângulos em volta, ela lia como dado de vinte faces. */
const REDONDA: readonly Ponto[] = Array.from({ length: 8 }, (_, i): Ponto => { const a = ((i + 0.5) * Math.PI) / 4; return [Math.cos(a) * 18.6, Math.sin(a) * 18.6] })

function montarNoDisco(c: ContextoDoMovel, cena: Cena): void {
  const luz = luzNaCoisa(c.giro, 0)
  const y0 = -2
  porDisco(c, cena, y0, CIANO_DA_GEMA)
  const pedra = lapidar(REDONDA, coroa(REDONDA, 0.6, [-0.6, -0.8], 8.5), luz, 7)
  // A gema no encaixe escurece a pedra do lado da sombra.
  cena.partes.push(c.peca(formaDaGema(pedra, 0, y0), liso(CIANO_DA_GEMA[0]), { bisel: 0, contorno: 0, alfa: 0, projeta: { dist: 4.6, forca: 0.44, suave: 1.6 } }))
  porGema(c, cena, pedra, { escada: CIANO_DA_GEMA, x: 0, y: y0, acende: 0.3, semente: 23 })
}

// ---------- o ovo ----------

/** Quantos lados o ovo tem em volta. */
const GOMOS_DO_OVO = 10

/** O ovo: fino em cima, largo embaixo. `k` = o tamanho da volta (1 = a beira). */
function voltaDoOvo(k: number, meiaVolta: number): Ponto[] {
  return Array.from({ length: GOMOS_DO_OVO }, (_, i): Ponto => {
    const a = ((i + meiaVolta) / GOMOS_DO_OVO) * Math.PI * 2 - Math.PI / 2
    const alto = -Math.sin(a)
    // Em cima o ovo afina: a largura cai com a altura.
    return [Math.cos(a) * 20.5 * k * (1 - 0.2 * alto), -alto * 26 * k * (1 + 0.07 * alto) + 1.2]
  })
}

function malhaDoOvo(luz: Ponto): Lapidacao {
  const n = GOMOS_DO_OVO
  const [fora, meio] = [voltaDoOvo(1, 0), voltaDoOvo(0.64, 0.5)]
  const mesa = voltaDoOvo(0.26, 0)
  const em = (pontos: readonly Ponto[], z: number) => (i: number): Ponto3 => [...pontos[(i + n) % n], z]
  const [f, m, t] = [em(fora, 0), em(meio, 11), em(mesa, 16)]
  const faces: Ponto3[][] = []
  for (let i = 0; i < n; i += 1) {
    faces.push([f(i), f(i + 1), m(i)], [f(i + 1), m(i), m(i + 1)], [m(i), m(i + 1), t(i + 1)], [t(i), t(i + 1), m(i)])
  }
  faces.push(Array.from({ length: n }, (_, i) => t(i)))
  return lapidar(fora, faces, luz, 13)
}

function montarOvo(c: ContextoDoMovel, cena: Cena): void {
  const pedra = malhaDoOvo(luzNaCoisa(c.giro, 0))
  clarao(c, cena, [4, 7], 31, 34, 0.13, 19, AMBAR[3])
  pousada(cena, formaDaGema(pedra, 0, -1), 26)
  porGema(c, cena, pedra, { escada: AMBAR, x: 0, y: -1, acende: 0.26, semente: 29 })
}

// ---------- o prisma ----------

/** Meia largura, até onde vão os ombros e as duas pontas (px). */
const PRISMA = { largo: 13.6, ombro: 21.5, ponta: 37.5 } as const
/** Um nada tombado: a prumo, ele lia como peça de jogo. */
const TOMBO_DO_PRISMA = 0.2

function malhaDoPrisma(luz: Ponto): Lapidacao {
  const { largo, ombro, ponta } = PRISMA
  const quinas = [-largo, -largo * 0.36, largo * 0.5, largo]
  const alturas = [0, 12, 11, 0]
  const emCima = quinas.map((x, i): Ponto3 => [x, -ombro + (i % 2 === 0 ? 2 : -1.6), alturas[i]])
  const embaixo = quinas.map((x, i): Ponto3 => [x, ombro + (i % 2 === 0 ? -2.4 : 1.8), alturas[i]])
  const [norte, sul]: readonly Ponto3[] = [[-2.2, -ponta, 4], [2.6, ponta, 4]]
  const faces: Ponto3[][] = []
  for (let i = 0; i < 3; i += 1) faces.push([emCima[i], emCima[i + 1], embaixo[i + 1], embaixo[i]], [emCima[i], emCima[i + 1], norte], [embaixo[i], embaixo[i + 1], sul])
  const xy = ([x, y]: Ponto3): Ponto => [x, y]
  return lapidar([xy(norte), xy(emCima[3]), xy(embaixo[3]), xy(sul), xy(embaixo[0]), xy(emCima[0])], faces, luz, 19)
}

function montarPrisma(c: ContextoDoMovel, cena: Cena): void {
  const luz = luzNaCoisa(c.giro, TOMBO_DO_PRISMA)
  const pedra = malhaDoPrisma(luz)
  clarao(c, cena, [4, 5], 30, 37, 0.13, 23, VERMELHO[3])
  pousada(cena, formaDaGema(pedra, 0, 0, TOMBO_DO_PRISMA), 20)
  porGema(c, cena, pedra, { escada: VERMELHO, x: 0, y: 0, ang: TOMBO_DO_PRISMA, acende: 0.26, tom: -0.08, semente: 37, semReflexo: true })
}

// ---------- partida ----------

/** Um caco: o pedaço da pedra que ele leva (px, na pedra inteira), para onde foi e quanto girou. */
interface CacoDaGema {
  readonly corte: readonly Ponto[]
  readonly vai: Ponto
  readonly gira: number
}

/** As duas quebras, de lado a lado: cristal racha em planos compridos, e não em dentes; em serrilha, ele lia como papel rasgado. */
const QUEBRA_DE_CIMA: readonly Ponto[] = [[-30, -13], [-9, -4], [2, -10], [13, -3], [30, -9]]
const QUEBRA_DE_BAIXO: readonly Ponto[] = [[2, -10], [-3, 6], [5, 15], [1, 40]]
const CACOS_DA_GEMA: readonly CacoDaGema[] = [
  { corte: [[-30, -40], [30, -40], ...[...QUEBRA_DE_CIMA].reverse()], vai: [2.6, -6], gira: 0.16 },
  { corte: [[-30, -13], [-9, -4], ...QUEBRA_DE_BAIXO, [-30, 40]], vai: [-5.4, 2.8], gira: -0.14 },
  { corte: [[2, -10], [13, -3], [30, -9], [30, 40], ...[...QUEBRA_DE_BAIXO].reverse()], vai: [6.6, 4.4], gira: 0.2 },
]
/** A largura (px) da face da quebra que se vê de cima, e o quanto ela varia de um plano para o outro. */
const FACE_DA_QUEBRA = 2.7
const VARIA_NA_QUEBRA = 1.5
const LASCAS = 9

function montarPartida(c: ContextoDoMovel, cena: Cena): void {
  CACOS_DA_GEMA.forEach(({ corte, vai: [x, y], gira }, i) => {
    const pedra = gemaComprida(luzNaCoisa(c.giro, gira))
    const [co, si] = [Math.cos(gira), Math.sin(gira)]
    const noLugar = poligono(corte.map(([u, v]): Ponto => [x + u * co - v * si, y + u * si + v * co]))
    const forma = dentroDe(formaDaGema(pedra, x, y, gira), noLugar)
    pousada(cena, forma, 9)
    const lisa = caraDaGema(pedra, { escada: VERDE, x, y, ang: gira, acende: 0.12, tom: -0.05, semReflexo: i !== 1, semente: 11 })
    const luz = luzNaCoisa(c.giro, 0)
    const textura: Textura = (u, v, px, py, p, s, escala) => {
      lisa(u, v, px, py, p, s, escala)
      const daQuebra = -noLugar.d(px, py)
      if (daQuebra > FACE_DA_QUEBRA + VARIA_NA_QUEBRA) return
      // A face da quebra desce para fora: ela pega luz ou sombra conforme o lado para onde o caco se abriu.
      const [gx, gy] = [noLugar.d(px + 0.5, py) - noLugar.d(px - 0.5, py), noLugar.d(px, py + 0.5) - noLugar.d(px, py - 0.5)]
      const larga = FACE_DA_QUEBRA + VARIA_NA_QUEBRA * ruido(px * 0.17 + i * 9, py * 0.17) * 1.6
      const k = Math.max(0, Math.min(1, (larga - daQuebra) * escala + 0.5))
      if (k > 0) {
        const [r, g, b] = [s[0], s[1], s[2]]
        corNoTom(VERDE, 0.4 + 0.42 * (gx * luz[0] + gy * luz[1]) + 0.2 * ruido(px * 0.34 + 3, py * 0.34), s)
        ;[r, g, b].forEach((antes, j) => (s[j] = antes + (s[j] - antes) * k))
      }
      // O fio claro onde a face da quebra encontra a de cima.
      tingir(s, VERDE[4], 0.45 * traco(daQuebra - larga, 0.45, escala))
    }
    cena.partes.push(c.peca(forma, liso(VERDE[2]), { bisel: 0, contorno: 0.16, semente: 41 + i, projeta: { dist: 1.8, forca: 0.4, suave: 1 }, textura }))
  })
  // As lascas que saltaram, no vão das quebras: miúdas e cheias; compridas, liam como espinho do caco.
  for (let i = 0; i < LASCAS; i += 1) {
    const s = (k: number): number => hash(i, k, 1663)
    const [x, y] = i % 2 === 0 ? [(s(1) - 0.5) * 34, -10 + (s(2) - 0.5) * 6] : [3 + (s(1) - 0.5) * 7, 6 + (s(2) - 0.5) * 40]
    const r = 1 + 1.1 * s(3)
    const lasca = poligono([0, 1, 2].map((k): Ponto => { const a = s(4) * 6.28 + k * 2.1 + (s(5 + k) - 0.5) * 0.7; return [x + Math.cos(a) * r, y + Math.sin(a) * r] }))
    cena.sombras.push(contato(lasca, 0.24), { forma: lasca, z: 1.6 })
    cena.partes.push(c.peca(lasca, liso(VERDE[i % 3 === 0 ? 3 : i % 3 === 1 ? 2 : 1]), { bisel: 0.3, contorno: 0.14, semente: 61 + i, projeta: { dist: 0.7, forca: 0.36, suave: 0.4 } }))
  }
}

// ---------- as versões ----------

const noMolde = (montar: (c: ContextoDoMovel, cena: Cena) => void, escuro: Cena['corDoPiso']) => (c: ContextoDoMovel, cena: Cena): void => {
  cena.corDoPiso = escuro
  noTamanho(c, cena, PEGADA_DA_GEMA, (alvo) => montar(c, alvo))
}

export const versoesDaGemaFacetada: VersoesDesenhadas = {
  noDisco: noMolde(montarNoDisco, ESCURO_DA_PEDRA),
  ovo: noMolde(montarOvo, escuroDoCristal(AMBAR)),
  prisma: noMolde(montarPrisma, escuroDoCristal(VERMELHO)),
  partida: noMolde(montarPartida, escuroDoCristal(VERDE)),
}
