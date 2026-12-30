/**
 * AS PONTES, ESCADAS E RAMPAS DA CAVERNA, pintadas já no giro final, dentro do mesmo azulejo da rocha. A sombra cai no chão de baixo,
 * mais longe quanto mais fundo ele está: é ela que conta a altura. Tábua, degrau e poste contam a partir do mapa, e não da ponta:
 * a jogadora descobre a ponte aos pedaços, e o que ela já via não pode pular. Pura.
 */
import { entre, mistura, sorte, suave } from '../../regras/cidade/contas'
import { TABELA, ruido } from '../../regras/caverna/ruido'
import { SOL } from '../../regras/relevo/campo'
import { naFaixa } from '../../regras/relevo/medidas'
import type { TipoDeLigacao } from '../../types/mapa/caverna'
import type { TrechoDePassagem } from '../../types/mapa/relevo'
import { alturaDesenhada, caixaDaPassagem } from './campoDaRocha'
import { lerCor, tingir, type Rgb, type TintaDaRocha } from './cores'
import { G, LADO_DO_AZULEJO as S, N, gomo, type Azulejo } from './pintorDaRocha'

const MADEIRA: Rgb = [142, 106, 74]
const MADEIRA_ESCURA: Rgb = [70, 49, 36]
const TABUA_DE_CORDA: Rgb = [152, 116, 78]
const CORDA: Rgb = [206, 172, 122]
const ESTACA: Rgb = [112, 81, 54]
const PASSO_DA_TABUA = 0.36
const PASSO_DA_CORDA = 0.42
const PASSO_DO_DEGRAU = 0.38
const PASSO_DO_POSTE = 1.7
const PASSO_DA_TORA = 1.05
/** Quanto sobe o corrimão, para a sombra dele. */
const CORRIMAO = 0.14
/** Quanto a madeira passa da ponta, chão adentro. */
const PONTA = 0.35
/** O tabuleiro nunca fica no preto: ele está perto da luz. */
const LUZ_DO_TABULEIRO = 0.74
/** Quanto a peça e a sombra dela podem passar da linha, em quadrados. */
export const FOLGA_DA_PASSAGEM = 2.6

const acaso = (n: number, k: number): number => TABELA[(n * 977 + k * 4099) & 65535] + 0.5
/** Beira macia de meia largura `m`: 1 dentro, 0 fora. */
const dentroDe = (d: number, m: number, beira: number): number => suave(m + beira, m - beira, d)
/** O veio corre ao longo da peça. */
const veioDe = (ao: number, de: number, n: number, fino: number): number => (ruido(ao * 1.3 + n * 7, de * 17 + n) * 0.34 + ruido(ao * 5 + n, de * 40) * 0.2) * fino

/** O que se sabe de uma passagem antes do primeiro pixel. */
interface Passagem {
  readonly l: TrechoDePassagem
  readonly total: number
  readonly ux: number
  readonly uy: number
  /** A meia largura. */
  readonly w: number
  /** O eixo do mapa em que ela mais anda, e quantos quadrados dela cabem em um dele. */
  readonly emX: boolean
  readonly estica: number
  readonly rumo: number
  readonly madeira: readonly [clara: Rgb, escura: Rgb]
  readonly tabua: Rgb
  readonly laje: Rgb
  readonly pedra: Rgb
  /** Quanto do detalhe fino este tamanho mostra, e meio pixel e pouco, em quadrados. */
  readonly fino: number
  readonly beira: number
}

/** O pixel que se pinta: a opacidade e a cor, ainda sem a luz do lugar. */
const o = { a: 0, r: 0, g: 0, b: 0 }

function preparar(l: TrechoDePassagem, tinta: Pick<TintaDaRocha, 'laje' | 'pedra'>, px: number): Passagem {
  const total = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) || 1e-6
  const [ux, uy] = [(l.b[0] - l.a[0]) / total, (l.b[1] - l.a[1]) / total]
  const emX = Math.abs(ux) >= Math.abs(uy)
  const cor = l.cor === undefined ? null : lerCor(l.cor)
  return {
    l, total, ux, uy, w: l.largura / 2, emX, estica: 1 / Math.abs(emX ? ux : uy), rumo: Math.sign(emX ? ux : uy),
    madeira: cor === null ? [MADEIRA, MADEIRA_ESCURA] : [cor, tingir(MADEIRA_ESCURA, MADEIRA, cor)],
    tabua: cor ?? TABUA_DE_CORDA,
    laje: cor === null ? tinta.laje : tingir(tinta.laje, tinta.pedra, cor),
    pedra: cor ?? tinta.pedra,
    fino: entre((px - 10) / 24, 0, 1),
    beira: 0.75 / px,
  }
}

/** A cor que o material tem sem ninguém escolher, para o seletor de cor começar dela. */
export function corDoMaterial(que: TipoDeLigacao, { pedra }: Pick<TintaDaRocha, 'pedra'>): Rgb {
  return que === 'pedra' ? pedra : que === 'corda' ? TABUA_DE_CORDA : MADEIRA
}

/** Põe uma cor por cima do que já está no pixel. */
function cobrir(a: number, r: number, g: number, b: number): void {
  if (a <= 0) return
  const m = o.a > 0 ? Math.min(1, a) : 1
  o.r = mistura(o.r, r, m)
  o.g = mistura(o.g, g, m)
  o.b = mistura(o.b, b, m)
  o.a += Math.min(1, a) * (1 - o.a)
}

function madeira({ madeira: [clara, escura] }: Passagem, a: number, tom: number, luz: number, veio: number): void {
  const k = entre(0.62 + tom * 0.55 + veio, 0, 1.25)
  cobrir(a, mistura(escura[0], clara[0], k) * luz, mistura(escura[1], clara[1], k) * luz, mistura(escura[2], clara[2], k) * luz)
}

/** A sombra de uma peça na outra. */
function escurecer(quanto: number): void {
  o.r *= 1 - quanto
  o.g *= 1 - quanto
  o.b *= 1 - quanto
}

/** Em que tábua, degrau ou tora se está, contando do mapa em passos de `passo`, e a distância até o meio dela, ao longo da passagem. */
function vez(p: Passagem, aoLongo: number, passo: number): readonly [n: number, de: number] {
  const n = Math.floor(aoLongo / passo)
  return [n, (aoLongo - (n + 0.5) * passo) * p.estica * p.rumo]
}

/** Tábuas soltas, cada uma no seu rumo. */
function tabuas(p: Passagem, t: number, lado: number, u: number): void {
  const { w, total, beira, fino, l } = p
  const quantas = Math.max(3, Math.round(w * 6.5))
  for (let k = 0; k < quantas; k += 1) {
    const n = 40 + k * 13
    const de = lado - (k - (quantas - 1) / 2) * ((w * 2) / quantas) - (acaso(n, 3) - 0.5) * 0.1 - ruido(u * 0.11 + n * 0.37, n * 0.71) * 0.42
    const [antes, depois] = [l.comeca ? -PONTA - acaso(n, 4) * 0.35 : 0, l.acaba ? total + PONTA + acaso(n, 2) * 0.35 : total]
    const ao = Math.max(antes - t, t - depois)
    const larga = w / quantas - 0.02 + acaso(n, 5) * 0.045
    if (o.a > 0) escurecer(dentroDe(Math.abs(de - 0.05), larga, 0.05) * dentroDe(ao, 0, 0.05) * 0.4)
    const a = dentroDe(Math.abs(de), larga + ruido(u * 2 + n, n) * 0.02, beira) * dentroDe(ao + ruido(de * 20, n) * 0.08, 0, beira)
    const quina = 1 - suave(larga * 0.55, larga, Math.abs(de)) * 0.28 + suave(larga * 0.9, larga * 0.5, Math.abs(de + larga * 0.6)) * 0.14
    madeira(p, a, acaso(n, 6) - 0.45, quina * (1 - suave(-0.1, 0, ao) * 0.2), veioDe(u, de, n, fino))
  }
}

/** Quanto falta até o poste mais perto: um em cada ponta de verdade, e os outros de tanto em tanto. */
function atePoste(p: Passagem, t: number, u: number, passo: number): number {
  const { l, total } = p
  const [, de] = vez(p, u, passo)
  const centro = t - de
  const dasPontas = Math.min(l.comeca ? Math.abs(t) : Infinity, l.acaba ? Math.abs(t - total) : Infinity)
  return Math.min(dasPontas, centro > passo * 0.35 && centro < total - passo * 0.35 ? Math.abs(de) : Infinity)
}

/** Os dois corrimãos com postes, por cima do tabuleiro, e a sombra deles nele. */
function corrimaos(p: Passagem, t: number, lado: number, u: number): void {
  const { total, w, beira, fino } = p
  if (t < -0.25 || t > total + 0.25) return
  const ate = atePoste(p, t, u, PASSO_DO_POSTE)
  for (const s of [-1, 1]) {
    const d = lado - s * (w + 0.02)
    if (o.a > 0) escurecer(dentroDe(Math.abs(d - CORRIMAO), 0.05, 0.05) * 0.38)
    const torto = ruido(u * 0.7 + s * 9, 5) * 0.07
    madeira(p, dentroDe(Math.abs(d + torto), 0.05, beira), 0.35, 1.12 - suave(0, 0.05, d + torto) * 0.35, veioDe(u, d, s, fino))
    const poste = Math.max(ate, Math.abs(d))
    madeira(p, dentroDe(poste, 0.1, beira), 0.2, 1.18 - suave(0.03, 0.1, poste) * 0.5, 0)
  }
}

function ponte(p: Passagem, t: number, lado: number, u: number): void {
  const { total, w, beira, fino, estica } = p
  if (t > -PONTA && t < total + PONTA) {
    // As longarinas aparecem pela fresta.
    for (const s of [-1, 1]) madeira(p, dentroDe(Math.abs(lado - s * (w - 0.24)), 0.07, beira), -0.4, 0.5, 0)
    const [n, deMeio] = vez(p, u, PASSO_DA_TABUA)
    const de = deMeio - lado * (acaso(n, 1) - 0.5) * 0.09
    const meio = w + 0.02 + (acaso(n, 2) - 0.5) * 0.16
    const larga = (PASSO_DA_TABUA * estica) / 2 - 0.022 - acaso(n, 3) * 0.012
    const quina = 1 - suave(larga * 0.5, larga, de) * 0.34 + suave(larga * 0.45, larga * 0.95, -de) * 0.14
    madeira(p, dentroDe(Math.abs(de), larga, beira) * dentroDe(Math.abs(lado), meio, beira), (acaso(n, 4) - 0.5) * 0.75, quina, veioDe(lado, de, n, fino))
  }
  corrimaos(p, t, lado, u)
}

/** Tábuas com vão entre elas, por onde se vê o fundo, e duas cordas presas em estacas. */
function corda(p: Passagem, t: number, lado: number, u: number): void {
  const { total, w, beira, estica, fino, tabua } = p
  if (t > -PONTA && t < total + PONTA) {
    const [n, de] = vez(p, u, PASSO_DA_CORDA)
    const larga = (PASSO_DA_CORDA * estica) / 2
    const a = dentroDe(Math.abs(de + (sorte(31, n) - 0.5) * 0.024 * lado), larga - 0.035, beira) * dentroDe(Math.abs(lado), w * (0.82 + sorte(32, n) * 0.16), beira)
    const naTabua = de / larga
    const tom = 0.82 + sorte(33, n) * 0.3 + ruido(lado * 1.6 + n * 7, naTabua * 3) * 0.22 * fino + (naTabua < -0.6 ? 0.1 : 0) - (naTabua > 0.64 ? 0.2 : 0)
    cobrir(a, tabua[0] * tom, tabua[1] * tom, tabua[2] * tom)
  }
  if (t < -0.5 || t > total + 0.5) return
  const daCorda = Math.abs(lado) - w * 0.96
  if (o.a > 0) escurecer(dentroDe(Math.abs(daCorda + 0.1), 0.05, 0.05) * 0.3)
  const trama = 0.85 + 0.25 * Math.sin(u * 34) * fino
  if (t > -0.12 && t < total + 0.12) cobrir(dentroDe(Math.abs(daCorda), 0.045, beira), CORDA[0] * trama, CORDA[1] * trama, CORDA[2] * trama)
  const naEstaca = Math.min(p.l.comeca ? Math.abs(t + 0.1) : Infinity, p.l.acaba ? Math.abs(t - total - 0.1) : Infinity)
  const estaca = Math.hypot(Math.min(9, naEstaca), daCorda)
  const luz = 1.15 - suave(0.04, 0.15, estaca) * 0.4
  cobrir(dentroDe(estaca, 0.15, beira), ESTACA[0] * luz, ESTACA[1] * luz, ESTACA[2] * luz)
}

/** Degraus que descem: a quina de cada um pega luz e o seguinte começa na sombra. */
function escada(p: Passagem, t: number, lado: number, u: number): void {
  const { total, w, beira, fino, estica, l } = p
  if (t > -0.12 && t < total + 0.12) {
    const [n, de] = vez(p, u, PASSO_DO_DEGRAU)
    const passo = PASSO_DO_DEGRAU * estica
    const noDegrau = entre(0.5 + (l.za > l.zb ? de : -de) / passo, 0, 1)
    const fundo = 1 + 0.13 * alturaDesenhada(mistura(l.za, l.zb, entre(t / total, 0, 1)))
    madeira(p, dentroDe(Math.abs(lado), w + (acaso(n, 2) - 0.5) * 0.06, beira), (acaso(n, 1) - 0.5) * 0.5, fundo * (1 - suave(0.3, 0, noDegrau) * 0.52 + suave(0.72, 0.9, noDegrau) * 0.2), veioDe(lado, de, n, fino))
  }
  corrimaos(p, t, lado, u)
}

/** Toras meio enterradas atravessadas na rampa: seguram a terra e dizem que ali se sobe. */
function rampa(p: Passagem, t: number, lado: number, u: number): void {
  const { total, w, beira, fino, l } = p
  const [n, deMeio] = vez(p, u, PASSO_DA_TORA)
  const centro = t - deMeio
  if (centro < 0.3 || centro > total - 0.3) return
  const desce = l.za > l.zb ? 1 : -1
  const de = deMeio + ruido(lado * 0.9 + n * 5, 3) * 0.22
  const meio = w * (0.8 + (acaso(n, 2) - 0.5) * 0.2)
  cobrir(dentroDe(Math.abs(de - desce * 0.12), 0.09, 0.07) * dentroDe(Math.abs(lado), meio, 0.06) * 0.45, 14, 11, 10)
  madeira(p, dentroDe(Math.abs(de), 0.065, beira) * dentroDe(Math.abs(lado), meio, beira), (acaso(n, 4) - 0.6) * 0.5, 1.08 - suave(-0.02, 0.065, de * desce) * 0.4, veioDe(lado, de, n, fino))
}

/** Arco de pedra: piso de lajes tortas e duas muretas de pedra grande. */
function arco(p: Passagem, t: number, lado: number, u: number): void {
  const { total, w, beira, fino, laje, pedra, l } = p
  const pontas = Math.max(0, -t, t - total)
  if (pontas > 0.7) return
  // A beira é de pedra bruta: abre nas cabeceiras e nunca corre reta.
  const torta = ruido(u * 0.8, lado > 0 ? 3 : 9) * 0.22 + ruido(u * 2.6, lado > 0 ? 13 : 19) * 0.12
  const daCabeceira = Math.min(l.comeca ? t : Infinity, l.acaba ? total - t : Infinity)
  const meia = w + torta + suave(1.6, 0, Math.min(9, daCabeceira)) * 0.3
  const a = dentroDe(Math.abs(lado), meia, beira) * dentroDe(pontas, 0.35 + ruido(lado * 1.7, u * 0.05) * 0.5, beira + 0.04)
  if (a <= 0) return
  const daBeira = meia - Math.abs(lado)
  const mureta = suave(0.36, 0.3, daBeira + ruido(u * 3, lado) * 0.1)
  gomo(u * 1.25 + ruido(u, lado * 2) * 0.4, lado * 1.5 + 40, 21, 0.7)
  let [fenda, tom] = [G.fenda, TABELA[(G.qual * 31) & 65535]]
  if (mureta > 0.5) {
    const pedras = u / 0.62 + Math.sign(lado) * 0.3 + ruido(u * 0.7, 21) * 0.3
    const n = Math.floor(pedras)
    fenda = Math.min(pedras - n, n + 1 - pedras, daBeira * 3, 0.5)
    tom = acaso(n * 7 + (lado > 0 ? 500 : 0), 3) - 0.5
  }
  const gasto = (1 + tom * 0.34 + (ruido(u * 3, lado * 3) * 0.24 + ruido(u * 11, lado * 11) * 0.16) * fino) * (0.42 + 0.58 * suave(0, 0.11, fenda))
  // A mureta do lado da luz faz sombra no piso.
  const pe = mureta < 0.5 && lado < 0 ? 1 - suave(0.72, 0.34, daBeira) * 0.42 : 1
  const luz = mistura(0.95, 1.06 + (lado < 0 ? 0.08 : -0.12), mureta) * gasto * pe
  cobrir(a, mistura(laje[0], pedra[0], mureta) * luz, mistura(laje[1], pedra[1], mureta) * luz, mistura(laje[2], pedra[2], mureta) * luz)
}

const PINTAR: Readonly<Record<TrechoDePassagem['que'], (p: Passagem, t: number, lado: number, u: number) => void>> = { tabua: tabuas, madeira: ponte, corda, pedra: arco, escada, rampa }

/** Pinta em `o` o ponto `t`, `lado` da passagem. Onde o pedaço que se conhece acaba sem ser a ponta, ele acaba reto. */
function pintarPonto(p: Passagem, t: number, lado: number, x: number, y: number): void {
  o.a = o.r = o.g = o.b = 0
  if ((!p.l.comeca && t < 0) || (!p.l.acaba && t > p.total)) return
  // O ponto da linha do meio, no eixo do mapa: a tábua fica a esquadro da ponte.
  PINTAR[p.l.que](p, t, lado, p.emX ? x + lado * p.uy : y - lado * p.ux)
}

/** Quanto de sombra a peça faz num chão `cai` quadrados abaixo dela. */
function sombraDela({ l, w, total }: Passagem, t: number, lado: number, cai: number): number {
  const macio = 0.06 + cai * 0.14
  const [antes, depois] = [l.comeca ? 0.2 : 0, l.acaba ? 0.2 : 0]
  return suave(w + macio, w - macio, Math.abs(lado)) * suave(-macio - antes, macio - antes, t) * suave(total + depois + macio, total + depois - macio, t)
}

/** Os rascunhos do azulejo: a pintura de baixo (N por linha a altura e a claridade; S por linha a cor), e a peça, já vezes a opacidade. */
export interface FolhaDaPassagem {
  readonly cor: Float32Array
  readonly claro: Float32Array
  readonly alt: Float32Array
  readonly peca: Float32Array
}

/** A sombra vai no chão, e a peça na folha dela, que fica por cima da água e dos trilhos. */
export function pintarPassagem(T: Azulejo, { cor, claro, alt, peca }: FolhaDaPassagem, l: TrechoDePassagem, tinta: TintaDaRocha): void {
  const p = preparar(l, tinta, T.px)
  const [x0, y0, x1, y1] = caixaDaPassagem(l, FOLGA_DA_PASSAGEM)
  const noAzulejo = (v: number, comeco: number): number => entre(Math.round((v - comeco) * T.px), 0, S)
  const [i0, i1, j0, j1] = [noAzulejo(x0, T.x0), noAzulejo(x1, T.x0), noAzulejo(y0, T.y0), noAzulejo(y1, T.y0)]
  const solta = l.que !== 'rampa'
  const [ha, hb] = [alturaDesenhada(l.za), alturaDesenhada(l.zb)]
  for (let j = j0; j < j1; j += 1) {
    const y = T.y0 + (j + 0.5) * T.passo
    for (let i = i0; i < i1; i += 1) {
      const x = T.x0 + (i + 0.5) * T.passo
      const [t, lado] = naFaixa(l.a, l.b, x, y)
      const [q, c, k] = [j * N + i, (j * S + i) * 3, (j * S + i) * 4]
      if (solta) {
        const cai = entre(mistura(ha, hb, entre(t / p.total, 0, 1)) + 0.12 - alt[q], 0.1, 3.2) * (l.que === 'escada' ? 0.4 : 0.62)
        const [st, sl] = naFaixa(l.a, l.b, x - SOL[0] * cai, y - SOL[1] * cai)
        const s = sombraDela(p, st, sl, cai) * (l.que === 'corda' ? 0.42 : 0.55)
        if (s > 0) for (let n = 0; n < 3; n += 1) cor[c + n] *= 1 - s
      }
      pintarPonto(p, t, lado, x, y)
      if (o.a <= 0) continue
      const a = Math.min(1, o.a)
      const luz = (solta ? Math.max(claro[q], LUZ_DO_TABULEIRO) : claro[q]) * a
      peca[k] = peca[k] * (1 - a) + o.r * luz
      peca[k + 1] = peca[k + 1] * (1 - a) + o.g * luz
      peca[k + 2] = peca[k + 2] * (1 - a) + o.b * luz
      peca[k + 3] = peca[k + 3] * (1 - a) + a
    }
  }
}

/** Uma peça sozinha, sem chão nem sombra. RGBA já vezes a opacidade; `x, y` = o canto e `passo` = quadrados por pixel. */
export interface PassagemAvulsa {
  readonly x: number
  readonly y: number
  readonly passo: number
  readonly L: number
  readonly A: number
  readonly px: Uint8Array
}

/** O pedaço da ponte em volta de um ponto: é o que cobre a ficha que passa por baixo. */
export function pintarPassagemAvulsa(l: TrechoDePassagem, tinta: TintaDaRocha, [cx, cy]: readonly [number, number], raio: number, porQuadrado: number): PassagemAvulsa {
  const p = preparar(l, tinta, porQuadrado)
  const lado = Math.ceil(raio * 2 * porQuadrado)
  const passo = 1 / porQuadrado
  // Na mesma grade de pixels da pintura do mapa: a cópia não treme em cima dela.
  const [x0, y0] = [Math.round((cx - raio) * porQuadrado) * passo, Math.round((cy - raio) * porQuadrado) * passo]
  const px = new Uint8Array(lado * lado * 4)
  for (let j = 0; j < lado; j += 1) {
    for (let i = 0; i < lado; i += 1) {
      const [x, y] = [x0 + (i + 0.5) * passo, y0 + (j + 0.5) * passo]
      const [t, deLado] = naFaixa(l.a, l.b, x, y)
      pintarPonto(p, t, deLado, x, y)
      if (o.a <= 0) continue
      const a = Math.min(1, o.a)
      const k = (j * lado + i) * 4
      px[k] = Math.min(255, o.r * LUZ_DO_TABULEIRO) * a
      px[k + 1] = Math.min(255, o.g * LUZ_DO_TABULEIRO) * a
      px[k + 2] = Math.min(255, o.b * LUZ_DO_TABULEIRO) * a
      px[k + 3] = Math.round(a * 255)
    }
  }
  return { x: x0, y: y0, passo, L: lado, A: lado, px }
}
