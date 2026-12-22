/**
 * As outras versões da MOCHILA DE COURO (a de partida, fechada, está em `mochilaDeCouro.ts`): a ABERTA, com um pano
 * saindo da boca; a BOLSA PEQUENA, de uma correia só, com a alça comprida largada em volta; e a REVIRADA, tombada, com
 * as coisas de quem viajava espalhadas.
 *
 * De longe quem as separa é o que quebra o oval de couro. Na aberta, o vão escuro com a echarpe colorida caindo por cima
 * do couro. Na pequena, a volta fina da alça, que é maior que a bolsa. Na revirada, o couro num canto só e o resto da casa
 * ocupado por cinco coisas de silhueta diferente (o rolo, a corda, o pão, a caneca, a echarpe): com mais do que isso, a
 * casa virava um punhado de confete.
 *
 * O PANO que sai é uma echarpe de propósito: a ponta reta, as listras de través e a franja. Um pano qualquer, vinho e de
 * beira mole, lia como carne.
 */
import { hash, misturar, type Rgb } from '../../../ruido'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { anel, capsula, elipse, menos, poligono, type Ponto } from '../formas'
import { contato, ruido, type Cena } from '../motor'
import { levada, porNoLugar, sombraNoChao, type Lugar } from '../apoioDosCaixotes'
import { claridade, liso, luzNaCoisa, noLugar, tingir, traco } from '../apoioDosLivrosEPapeis'
import { almofada, corda, fio, relevo, semEstourar, type Altura } from '../apoioDosFardosSacosEVasos'
import { avesso, corDaCoberta } from '../apoioDaCamaDesfeita'
import { formaGuardada } from '../apoioDosTapetes'
import { FERRO } from '../apoioDasMiudezasDeMesa'
import { aoLongo, AVESSO_DO_COURO, correia, costurar, COURO, curva, ESCURO_DO_COURO, fivelaDeCorreia, graoDoCouro, preso } from '../apoioDaPolvoraCaixaEMochila'
import { aba, ALTURA_DA_MOCHILA, bolsa, cobertaEnrolada, ESTOFO_DA_MOCHILA, naMochila, tirasDeOmbro, type BolsaPronta } from '../mochilaDeCouro'
import type { VersoesDesenhadas } from '.'

// ---------- a boca aberta ----------

/** A aba jogada para trás, do avesso, com as duas correias soltas na ponta (px, em volta do meio do corpo). */
const ABA_ABERTA: readonly Ponto[] = [[-12.2, -7], [-13.4, -12.4], [-10.4, -17.4], [0, -19], [10.6, -17.6], [13.6, -12.4], [12.2, -7], [0, -5.6]]

function abaDoAvesso(c: ContextoDoMovel, cena: Cena, lugar: Lugar, k: number, sem: number): void {
  const por = porNoLugar(c, cena, lugar)
  const pontos = ABA_ABERTA.map(([x, y]): Ponto => [x * k, y * k])
  const forma = poligono(curva(pontos, 4, true))
  const medir = aoLongo(curva(pontos.map(([x, y]): Ponto => [x * 0.86, (y + 12.4 * k) * 0.74 - 12.4 * k]), 4, true), true)
  const grao = graoDoCouro(sem)
  const luz = luzNaCoisa(c.giro, lugar.ang)
  cena.sombras.push(contato(levada(forma, lugar), 0.34), { forma: levada(forma, lugar), z: 4 })
  for (const x of [-5.6, 6]) correia(c, por, lugar, { pontos: curva([[x * k, -16.4 * k], [x * 1.14 * k, -19 * k], [x * 1.5 * k, -20.2 * k]], 4), m: 1.5 * k, sem: sem + 3 })
  por(forma, liso(AVESSO_DO_COURO), {
    tabua: 0,
    bisel: 0.8,
    contorno: 0.22,
    semente: sem,
    textura: noLugar(lugar, (px, py, s, escala) => {
      grao(px, py, s, escala)
      // A aba dobra para fora na raiz e assenta no chão: sobe perto da boca.
      s[3] += claridade(luz, 0, 0.1 + 0.5 * Math.max(0, (py + 11 * k) / (5 * k))) - 0.02
      costurar(s, medir(px, py), escala, [0x7a, 0x5a, 0x40], 0.7)
    }),
  })
}

/** O vão da mochila aberta: a beira de couro em volta e o escuro de dentro. */
function boca({ por }: BolsaPronta, y: number, rx: number, ry: number, sem: number): void {
  por(elipse(0, y, rx, ry), liso(COURO), { tabua: 0, bisel: 1.3, contorno: 0.26, tom: 1.12, semente: sem, projeta: { dist: 1, forca: 0.34, suave: 0.7 } })
  por(elipse(0, y + 0.2, rx - 1.7, ry - 1.5), liso(ESCURO_DO_COURO), { tabua: 0, bisel: 0, contorno: 0.1, tom: 0.92, semente: sem + 1, recesso: { k: 1.8, forca: 0.3 } })
}

// ---------- a echarpe ----------

interface Echarpe {
  /** Por onde corre o meio do pano, da bolsa para a ponta, e a meia largura numa e na outra (px). */
  readonly eixo: readonly Ponto[]
  readonly m0: number
  readonly m1: number
  readonly sem: number
}

const NO_CHAO: Lugar = { x: 0, y: 0, ang: 0 }
/** As listras de través, contadas da ponta para dentro: onde caem e a meia largura (px). */
const LISTRAS: readonly Ponto[] = [[2.4, 0.66], [4.7, 0.42]]
/** Quantas dobras correm ao comprido e o alto delas (px). */
const DOBRAS_DA_ECHARPE = 2.2
const ALTO_DA_DOBRA = 1.5
/** O quanto a franja sai da ponta (px) e o vão entre dois fios dela. */
const FRANJA = 2.3
const PASSO_DA_FRANJA = 1.35

/** A echarpe na cor do pano escolhido: dobras ao comprido, duas listras perto da ponta e a franja. */
function echarpe(c: ContextoDoMovel, cena: Cena, { eixo, m0, m1, sem }: Echarpe): void {
  const cor = corDaCoberta(c.m.pano, 0.14)
  const clara = avesso(cor)
  const por = porNoLugar(c, cena, NO_CHAO)
  const linha = curva(eixo, 6)
  const medir = aoLongo(linha)
  const passos = linha.map(([x, y], i) => (i === 0 ? 0 : Math.hypot(x - linha[i - 1][0], y - linha[i - 1][1])))
  const inteiro = passos.reduce((soma, l) => soma + l, 0)
  const meia = (ao: number): number => m0 + (m1 - m0) * preso(ao / inteiro, 0, 1)
  let andado = 0
  const beiras = linha.map((p, i) => {
    const [a, b] = [linha[Math.max(0, i - 1)], linha[Math.min(linha.length - 1, i + 1)]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    andado += passos[i]
    const lado = (s: 1 | -1): Ponto => {
      const m = s * meia(andado) * (1 + ruido(i * 0.4 + sem, s * 5) * 0.34)
      return [p[0] - ((b[1] - a[1]) / l) * m, p[1] + ((b[0] - a[0]) / l) * m]
    }
    return { esquerda: lado(1), direita: lado(-1) }
  })
  const forma = formaGuardada(poligono([...beiras.map((q) => q.esquerda), ...beiras.map((q) => q.direita).reverse()]), 0.4)
  cena.sombras.push(contato(forma, 0.3), { forma, z: 3 })
  // A franja nasce na ponta e segue o rumo do pano.
  const { esquerda: [ex, ey], direita: [dx, dy] } = beiras[beiras.length - 1]
  const larga = Math.hypot(dx - ex, dy - ey)
  const [ux, uy] = [-(dy - ey) / larga, (dx - ex) / larga]
  const n = Math.round(larga / PASSO_DA_FRANJA)
  for (let j = 0; j < n; j += 1) {
    const t = (j + 0.5) / n
    const [x, y] = [ex + (dx - ex) * t, ey + (dy - ey) * t]
    const [l, torto] = [FRANJA * (0.75 + 0.45 * hash(j, sem, 1061)), (hash(j, sem, 1062) - 0.5) * 0.9]
    // O rumo sai do lado de fora: a curva pode ter sido dada nos dois sentidos.
    por(capsula(x, y, x - ux * l + uy * torto, y - uy * l - ux * torto, 0.38), liso(misturar(cor, clara, 0.42)), { tabua: 0, bisel: 0.3, contorno: 0.16, semente: sem + j, projeta: { dist: 0.6, forca: 0.3, suave: 0.4 } })
  }
  const altura: Altura = (px, py) => {
    const { ao, d } = medir(px, py)
    const q = d / meia(ao)
    return ALTO_DA_DOBRA * (0.5 + 0.5 * Math.cos(Math.PI * DOBRAS_DA_ECHARPE * q + sem + ruido(ao * 0.16, sem) * 2.4)) * (1 - preso(Math.abs(q), 0, 1) ** 6)
  }
  const luz = relevo(luzNaCoisa(c.giro, 0), altura, { topo: ALTO_DA_DOBRA, alto: 0.14, teto: 0.22, piso: 0.44 })
  const trama = fio(sem)
  por(forma, liso(cor), {
    tabua: 0,
    bisel: 0,
    contorno: 0.2,
    semente: sem,
    projeta: { dist: 1.7, forca: 0.42, suave: 1 },
    textura: noLugar(NO_CHAO, (px, py, s, escala) => {
      trama(px, py, s, escala)
      const { ao } = medir(px, py)
      for (const [onde, m] of LISTRAS) tingir(s, clara, 0.8 * traco(inteiro - ao - onde, m, escala))
      // Junto da boca da bolsa ela ainda está na sombra.
      s[3] -= 0.34 * preso(1 - ao / 3.4, 0, 1)
      luz(px, py, s, escala)
      semEstourar(s)
    }),
  })
}

const aberta: MontarMovel = (c, cena) => {
  naMochila(c, cena, (alvo) => {
    const lugar: Lugar = { x: 0, y: -0.6, ang: 0 }
    tirasDeOmbro(c, alvo, { ...lugar, y: 0.8 }, 0.98)
    cobertaEnrolada(c, alvo, { x: 0.2, y: 15.9, ang: 0.02, a: 18.4, r: 5.6, topo: 9, listra: c.m.pano.rgb, amarras: [-9.4, 8.6], sem: 1810 })
    abaDoAvesso(c, alvo, { ...lugar, y: -0.2 }, 1, 1820)
    for (const lado of [-1, 1]) {
      const onde: Lugar = { x: lado * 14.1, y: 4.2, ang: lado * 0.05 }
      const bolso = bolsa(c, alvo, { ...onde, a: 4.2, b: 6.2, alto: 4.4, tom: lado < 0 ? 0.86 : 1, sem: 1830 + lado, projeta: { dist: 1.6, forca: 0.34, suave: 1 } })
      correia(c, bolso.por, onde, { pontos: [[-3.9, -1.8], [3.9, -1.8]], m: 0.8, sobre: bolso.cume, sem: 1832 })
    }
    const corpo: Lugar = { ...lugar, y: 1.4 }
    const cheia = bolsa(c, alvo, { ...corpo, a: 14.2, b: 12.6, alto: ESTOFO_DA_MOCHILA, tom: 0.98, sem: 1840, projeta: { dist: 2.6, forca: 0.42, suave: 1.5 } })
    sombraNoChao(alvo, levada(cheia.cheia.forma, corpo), c.g * ALTURA_DA_MOCHILA, true)
    const bolso = bolsa(c, alvo, { x: -1.6, y: corpo.y + 6.4, ang: 0, a: 8.6, b: 4.8, alto: 3.4, tom: 0.92, sem: 1850, projeta: { dist: 1.2, forca: 0.36, suave: 0.8 } })
    fivelaDeCorreia(bolso.por, -4.6, -0.6, 1.4, 1851)
    boca(cheia, -8.4, 12.2, 5, 1860)
    echarpe(c, alvo, { eixo: [[-3, -7.6], [3, -6.8], [8.8, -3.4], [12.4, 2.6], [13.6, 9.4]], m0: 4, m1: 4.7, sem: 1870 })
  })
}

// ---------- a bolsa pequena ----------

/** A aba da bolsa pequena (px, em volta do meio dela). */
const ABA_PEQUENA: readonly Ponto[] = [[-9.4, -7.6], [-6.4, -9.2], [0, -9.7], [6.4, -9.2], [9.4, -7.6], [10.2, -2.4], [9.2, 2.2], [5.6, 5], [0, 6], [-5.6, 5], [-9.2, 2.2], [-10.2, -2.4]]

const pequena: MontarMovel = (c, cena) => {
  naMochila(c, cena, (alvo) => {
    const lugar: Lugar = { x: -1.6, y: 9.4, ang: -0.14 }
    const solta = porNoLugar(c, alvo, NO_CHAO)
    const volta = curva([[-10, 4], [-16.4, -3.6], [-15.4, -13.6], [-6, -19.6], [4.4, -16.6], [12.4, -18.6], [17, -11], [14.6, -2.4], [7.2, 1.6]], 5)
    alvo.sombras.push({ forma: menos(poligono(volta), poligono(volta.map(([x, y]): Ponto => [x * 0.9, y * 0.86 - 0.6]))), z: 2, forca: 0.2, suave: 1.2 })
    correia(c, solta, NO_CHAO, { pontos: volta, m: 1.45, sem: 1910 })
    // A fivela de ajustar, no meio da alça.
    fivelaDeCorreia(porNoLugar(c, alvo, { x: 16.3, y: -7.4, ang: 0.16 }), 0, 0, 1.45, 1912)
    const cheia = bolsa(c, alvo, { ...lugar, a: 10.4, b: 9.8, alto: 7, tom: 0.86, sem: 1920 })
    sombraNoChao(alvo, levada(cheia.cheia.forma, lugar), c.g * 0.2, true)
    // A ponta da echarpe, presa debaixo da aba.
    echarpe(c, alvo, { eixo: [[3.6, 8], [8.8, 8.6], [12.8, 11.8], [14, 17.8]], m0: 3, m1: 3.5, sem: 1930 })
    aba(c, lugar, cheia, { pontos: ABA_PEQUENA, sem: 1940, lustre: [0, -3.6], tom: 1.02 })
    correia(c, cheia.por, lugar, { pontos: [[0.2, -3], [0, 3], [0, 8.6]], m: 1.7, sobre: cheia.cume, sem: 1950 })
    fivelaDeCorreia(cheia.por, 0, 6.6, 1.7, 1952)
  })
}

// ---------- a revirada ----------

const PAO: Rgb = [0xb8, 0x84, 0x4e]
const MIOLO_DO_PAO: Rgb = [0xdc, 0xbc, 0x84]
const LATA: Rgb = [0x9c, 0xa0, 0x9c]

/** O pão de viagem: a casca fofa com três talhos. */
function pao(c: ContextoDoMovel, cena: Cena, lugar: Lugar, sem: number): void {
  const por = porNoLugar(c, cena, lugar)
  const cheia = almofada(6.2, 3.7, { quina: 0.3, torta: 0.05, sem })
  sombraNoChao(cena, levada(cheia.forma, lugar), 5, true)
  const luz = relevo(luzNaCoisa(c.giro, lugar.ang), (x, y) => 3.6 * cheia.estofo(x, y), { topo: 3.6, teto: 0.16, piso: 0.46 })
  por(cheia.forma, liso(PAO), {
    tabua: 0,
    bisel: 0,
    contorno: 0.22,
    semente: sem,
    textura: noLugar(lugar, (px, py, s, escala) => {
      s[3] += ruido(px * 0.5 + sem, py * 0.5) * 0.18
      for (const x of [-2.9, 0.1, 3]) if (Math.abs(py) < 2.5) tingir(s, MIOLO_DO_PAO, 0.8 * traco(px - x - py * 0.45, 0.55 * (1 - Math.abs(py) / 2.9), escala))
      luz(px, py, s, escala)
    }),
  })
}

/** A caneca de lata, em pé: a beira virada, o fundo escuro e a asa. */
function caneca(c: ContextoDoMovel, cena: Cena, lugar: Lugar, sem: number): void {
  const por = porNoLugar(c, cena, lugar)
  const corpo = elipse(0, 0, 3.5, 3.5)
  sombraNoChao(cena, levada(corpo, lugar), 7, true)
  por(menos(elipse(4, 0, 2.2, 1.9), elipse(3.8, 0, 1.1, 0.9)), { classe: 'metal', rgb: LATA }, { tabua: 0, bisel: 0.5, contorno: 0.26, metal: 0.14, tom: 0.84, semente: sem })
  por(corpo, FERRO, { tabua: 0, bisel: 0, contorno: 0.2, tom: 0.86, semente: sem + 1, recesso: { k: 1.7, forca: 0.46 } })
  por(anel(0, 0, 3.5, 3.5, 2.6, 2.6), { classe: 'metal', rgb: LATA }, { tabua: 0, bisel: 0.45, contorno: 0.24, metal: 0.2, tom: 1.12, semente: sem + 2 })
}

/** A corda enrolada, com a ponta solta. */
function rolinhoDeCorda(c: ContextoDoMovel, cena: Cena, lugar: Lugar): void {
  const por = porNoLugar(c, cena, lugar)
  const roda = (r: number, de: number, ate: number, cx = 0): Ponto[] => Array.from({ length: 17 }, (_, i): Ponto => [cx + Math.cos(de + ((ate - de) * i) / 16) * r, Math.sin(de + ((ate - de) * i) / 16) * r * 0.94])
  sombraNoChao(cena, levada(anel(0, 0, 6, 5.7, 2.2, 2), lugar), 3, true)
  corda(c, por, lugar, roda(5, 0.3, 6.6), 1.05, { cor: [0xb8, 0x9a, 0x66] })
  corda(c, por, lugar, [...roda(3.4, 1.2, 6.9, 0.4), [5.4, 1.2], [6.8, 3.4]], 1.05, { cor: [0xc4, 0xa8, 0x74] })
}

const revirada: MontarMovel = (c, cena) => {
  naMochila(c, cena, (alvo) => {
    const lugar: Lugar = { x: -3.2, y: -7.2, ang: 2.3 }
    const k = 0.76
    tirasDeOmbro(c, alvo, { x: -2.7, y: -5.6, ang: 2.3 + Math.PI }, k * 0.9)
    cobertaEnrolada(c, alvo, { x: 9.9, y: -17, ang: 0.1, a: 8.8, r: 4.2, topo: 7, listra: c.m.pano.rgb, amarras: [0], sem: 2010 })
    abaDoAvesso(c, alvo, lugar, k, 2020)
    const cheia = bolsa(c, alvo, { ...lugar, a: 11.4, b: 11.2, alto: 6.6, tom: 1, sem: 2030, projeta: { dist: 2, forca: 0.4, suave: 1.3 } })
    sombraNoChao(alvo, levada(cheia.cheia.forma, lugar), c.g * 0.2, true)
    const bolso = bolsa(c, alvo, { x: lugar.x - 4, y: lugar.y - 3.8, ang: lugar.ang, a: 6.8, b: 4, alto: 2.8, tom: 0.92, sem: 2040, projeta: { dist: 1, forca: 0.34, suave: 0.7 } })
    fivelaDeCorreia(bolso.por, 0, -0.4, 1.3, 2041)
    boca(cheia, -7.6, 9.4, 4.2, 2050)
    echarpe(c, alvo, { eixo: [[1.8, -3], [5.2, 0.2], [7, 5.4], [4.2, 11], [2.8, 16.4]], m0: 3.4, m1: 3.9, sem: 2060 })
    rolinhoDeCorda(c, alvo, { x: 12.5, y: 15.3, ang: 0.4 })
    pao(c, alvo, { x: -10.8, y: 14.6, ang: -0.3 }, 2070)
    caneca(c, alvo, { x: 13.8, y: -2.4, ang: -0.6 }, 2080)
  })
}

export const versoesDaMochilaDeCouro: VersoesDesenhadas = { aberta, pequena, revirada }
