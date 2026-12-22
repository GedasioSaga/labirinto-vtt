/**
 * O ENTULHO dos carimbos, visto de cima (não é carimbo): como o caco, o bloco, a laje e a sujeira entram na cena. As
 * faces chapadas e o contorno vêm de `moveis/pedraPartida.ts`, os mesmos do desabamento de pedra.
 */
import { misturar, type Rgb } from '../../texturas/ruido'
import { cadeia, dentroDe, elipseGirada, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { chapa, faceCaindo, ladosDaPedra, paraALuz, tampo, texturaDeFaces, type Face, type LadoDaPedra, type TonsDaPedra } from '../../texturas/meioTermo/moveis/pedraPartida'
import { VOLTA } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

export const GRAU = Math.PI / 180

/** Um ponto escrito com o carimbo de pé, levado para o giro dele. */
export function girar(giro: number, x: number, y: number): Ponto {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return [x * co - y * si, x * si + y * co]
}

// ---------- o caco de pedra ----------

export interface Caco {
  readonly x: number
  readonly y: number
  /** O raio médio, em px. */
  readonly raio: number
  /** Para onde o lado comprido aponta, em radianos, já com o giro do carimbo. */
  readonly rumo: number
  /** De 0 (redondo) a 0,5 (lasca comprida). */
  readonly comprido: number
  /** O número dele no sorteio. */
  readonly numero: number
}

/** Abaixo deste raio o caco é um grão liso: as faces não cabem nele. */
const RAIO_DO_GRAO = 2.3

/** O contorno em pontos: quatro a seis cantos desiguais, e o lado comprido no rumo do caco. */
function pontosDoCaco(k: Caco, sorte: (i: number, s: number) => number): Ponto[] {
  const cantos = k.raio < RAIO_DO_GRAO ? 4 : 4 + Math.floor(sorte(k.numero, 1) * 2.999)
  return Array.from({ length: cantos }, (_, i): Ponto => {
    const aberto = ((i + (sorte(k.numero * 9 + i, 2) - 0.5) * 0.6) / cantos) * VOLTA
    const r = k.raio * (0.84 + 0.3 * sorte(k.numero * 9 + i, 3)) * (1 + k.comprido * Math.cos(2 * aberto))
    return [k.x + Math.cos(k.rumo + aberto) * r, k.y + Math.sin(k.rumo + aberto) * r]
  })
}

/**
 * As faces do caco: um tampo quase de nível e uma encosta para cada lado do contorno. A encosta que olha para a luz é
 * só um fio claro; a que olha para a sombra é larga e escura, e é ela que diz que o caco tem altura.
 */
function facesDoCaco(k: Caco, lados: readonly LadoDaPedra[], sorte: (i: number, s: number) => number): Face[] {
  const alto = k.raio * 0.6
  const pende = (s: number) => (sorte(k.numero, s) - 0.5) * 0.34
  const faces = [tampo(alto, pende(9), pende(10))]
  lados.forEach(({ rumo, beira }, i) => {
    const contraALuz = (1 - paraALuz(rumo)) / 2
    // Um lado em cada três cai quase a prumo: o caco mostra duas ou três faces, não uma coroa inteira.
    const aPrumo = sorte(k.numero * 5 + i, 7) < 0.34 ? 0.35 : 1
    const largura = k.raio * (0.08 + 0.52 * contraALuz * aPrumo * (0.75 + 0.5 * sorte(k.numero * 5 + i, 8)))
    const cx = Math.cos(rumo) * beira
    const cy = Math.sin(rumo) * beira
    faces.push(faceCaindo(cx, cy, 0, rumo, alto / largura))
  })
  return faces
}

export interface JeitoDoCaco {
  readonly tom?: number
  /** Px de altura da sombrinha pintada; ausente = só o contato do pé (a sombra é do programa). */
  readonly z?: number
}

/** Põe o caco na cena, por cima do que já está lá. */
export function porCaco(c: ContextoDoCarimbo, cena: Cena, k: Caco, tons: TonsDaPedra, sorte: (i: number, s: number) => number, o: JeitoDoCaco = {}): void {
  const pontos = pontosDoCaco(k, sorte)
  const forma = chapa(pontos, Math.min(0.8, k.raio * 0.14), k.raio > 5 ? 0.8 : 0, k.numero)
  const tom = o.tom ?? 0.92 + 0.14 * sorte(k.numero, 11)
  cena.sombras.push(contato(forma, 0.24))
  if (o.z !== undefined) cena.sombras.push({ forma, z: o.z, forca: 0.27, suave: 0.9 + k.raio * 0.08 })
  if (k.raio < RAIO_DO_GRAO) {
    const material: MaterialDaPeca = { classe: 'liso', rgb: misturar(tons[1], tons[sorte(k.numero, 12) > 0.45 ? 2 : 0], 0.6 * sorte(k.numero, 13)) }
    cena.partes.push(c.peca(forma, material, { bisel: k.raio * 0.42, contorno: 0.16, tom, semente: k.numero + 1 }))
    return
  }
  const material: MaterialDaPeca = { classe: 'pedra', pedra: 'granito', rgb: tons[1] }
  const textura = texturaDeFaces(k.x, k.y, facesDoCaco(k, ladosDaPedra(pontos, k.x, k.y), sorte), tons, Math.min(0.9, k.raio * 0.07))
  cena.partes.push(c.peca(forma, material, { bisel: Math.min(1.3, k.raio * 0.2), contorno: 0.16, tom, semente: k.numero + 1, textura, projeta: { dist: 1 + k.raio * 0.14, forca: 0.3, suave: 1.2 } }))
}

// ---------- o bloco cortado e a laje ----------

export interface JeitoDaChapa extends OpcoesDaPeca {
  /** A grossura que aparece embaixo à direita, em px: o risco escuro da beira. */
  readonly grossura: number
  /** Px de altura da sombrinha pintada; ausente = só o contato do pé. */
  readonly z?: number
}

/** Põe o bloco ou a laje na cena: a sombra, o risco escuro da grossura e o tampo. */
export function porChapa(c: ContextoDoCarimbo, cena: Cena, forma: Forma, x: number, y: number, faces: readonly Face[], tons: TonsDaPedra, o: JeitoDaChapa): void {
  const { grossura, z, ...resto } = o
  cena.sombras.push(contato(forma, 0.24))
  if (z !== undefined) cena.sombras.push({ forma, z, forca: 0.3, suave: 1.2 + z * 0.12 })
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: tons[0] }, { dx: grossura * 0.75, dy: grossura, bisel: 0, contorno: 0, semente: resto.semente }))
  cena.partes.push(c.peca(forma, { classe: 'pedra', pedra: 'granito', rgb: tons[1] }, { bisel: 1.5, contorno: 0.12, textura: texturaDeFaces(x, y, faces, tons, 0.9), ...resto }))
}

/** Em quantos pedaços a trinca quebra, e quanto cada quina dela sai da linha, em fração do pedaço. */
const QUEBRAS = 6
const DESVIO_DA_TRINCA = 0.42

/**
 * A trinca, de onde ela começa (na beira) até onde some: um risco quebrado que afina, com um galho, e do lado de baixo a
 * beira que pega luz. Escrita à mão com três pontos ela lia como um "7" desenhado na pedra.
 */
export function porTrinca(c: ContextoDoCarimbo, cena: Cena, de: Ponto, ate: Ponto, tons: TonsDaPedra, sorte: (i: number, s: number) => number, numero: number): void {
  const vx = (ate[0] - de[0]) / QUEBRAS
  const vy = (ate[1] - de[1]) / QUEBRAS
  const pontos = Array.from({ length: QUEBRAS + 1 }, (_, i): Ponto => {
    const fora = i === 0 ? 0 : (sorte(numero * 11 + i, 90) - 0.5) * 2 * DESVIO_DA_TRINCA * (i % 2 === 0 ? 1 : -1.2)
    return [de[0] + vx * i - vy * fora, de[1] + vy * i + vx * fora]
  })
  const [gx, gy] = pontos[3]
  const vira = sorte(numero, 91) > 0.5 ? 1 : -1
  const galho: Ponto[] = [[gx, gy], [gx + vx * 0.7 - vy * vira * 0.8, gy + vy * 0.7 + vx * vira * 0.8], [gx + vx * 1.1 - vy * vira * 1.7, gy + vy * 1.1 + vx * vira * 1.7]]
  const risco = (linha: readonly Ponto[], raio: number, k: number) =>
    cena.partes.push(c.peca(cadeia(linha, raio), { classe: 'liso', rgb: tons[0] }, { bisel: 0, contorno: 0, tom: 0.74, alfa: 0.82, suave: 0.5, semente: 300 + numero * 5 + k }))
  cena.partes.push(c.peca(cadeia(pontos.map(([x, y]): Ponto => [x + 0.65, y + 0.6]), 0.36), { classe: 'liso', rgb: tons[2] }, { bisel: 0, contorno: 0, alfa: 0.42, suave: 0.8, semente: 299 + numero * 5 }))
  risco(pontos, 0.24, 1)
  risco(galho, 0.22, 2)
  risco(pontos.slice(0, 5), 0.38, 3)
  risco(pontos.slice(0, 3), 0.56, 4)
}

// ---------- a terra e a poeira ----------

/**
 * Um montinho de terra por cima do que está embaixo: a massa de beira firme e os torrões dela, os maiores no meio. De
 * beira mole e transparente ele lia como fumaça.
 */
export function porTerra(c: ContextoDoCarimbo, cena: Cena, x: number, y: number, comprido: number, largo: number, rumo: number, terra: Rgb, sorte: (i: number, s: number) => number, numero: number): void {
  const naTerra = (a: number, r: number): Ponto => {
    const [dx, dy] = girar(rumo, Math.cos(a) * comprido * r, Math.sin(a) * largo * r)
    return [x + dx, y + dy]
  }
  const beira = Array.from({ length: 11 }, (_, i) => naTerra((i / 11) * VOLTA, 0.74 + 0.28 * sorte(numero * 13 + i, 92)))
  const forma = chapa(beira, 1.6, 1.8, numero)
  const textura: Textura = (_u, _v, px, py, p, s) => {
    s[3] += ruido(px * 0.24 + p.su, py * 0.24 + p.sv) * 0.3 + ruido(px * 0.8 + p.sv, py * 0.8 + p.su) * 0.22
  }
  cena.sombras.push(contato(forma, 0.24))
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: terra }, { bisel: 2.6, contorno: 0.06, tom: 0.9, semente: 230 + numero, textura, projeta: { dist: 1.8, forca: 0.3, suave: 1.6 } }))
  const torrao: TonsDaPedra = [misturar(terra, [0x3c, 0x30, 0x26], 0.42), terra, misturar(terra, [0xe2, 0xd4, 0xba], 0.3)]
  const quantos = Math.round(3 + comprido * 0.95)
  for (let i = 0; i < quantos; i += 1) {
    const longe = Math.sqrt(sorte(numero * 40 + i, 93)) * 1.02
    const [tx, ty] = naTerra(sorte(numero * 40 + i, 94) * VOLTA, longe)
    const raio = 0.9 + Math.max(2.5, comprido * 0.17) * sorte(numero * 40 + i, 95) ** 1.8 * (1.2 - 0.7 * longe)
    porCaco(c, cena, { x: tx, y: ty, raio, rumo: sorte(numero * 40 + i, 96) * VOLTA, comprido: 0.2, numero: 400 + numero * 40 + i }, torrao, sorte)
  }
}

/** O lado de cá de uma linha reta: a parede, no alto do quadro a `linha` px do meio, cortando o que passaria por baixo dela. */
export function doLadoDeCa(giro: number, linha: number): Forma {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return { b: [-1e4, -1e4, 1e4, 1e4], d: (x, y) => linha - (y * co - x * si) }
}

/**
 * O chão sujo de reboco em volta dos cacos: um pardo quase transparente, cheio na parede e roído na beira, que junta os
 * pedaços num monte só. Sem ele, cada caco ficava solto por si. `meio` e `fundo` em px, a partir da linha da parede.
 */
export function porPoeira(c: ContextoDoCarimbo, cena: Cena, linha: number, meio: number, fundo: number, cor: Rgb, cheia: number): void {
  const [x0, y0] = girar(c.giro, 0, linha)
  const mancha = elipseGirada(x0, y0, meio, fundo, c.giro)
  const daParede = doLadoDeCa(c.giro, linha)
  const textura: Textura = (_u, _v, x, y, p, s) => {
    const dentro = -mancha.d(x, y) / (fundo * 0.75)
    const nuvem = ruido(x * 0.13 + p.su, y * 0.13 + p.sv) * 0.9 + ruido(x * 0.42 + p.sv, y * 0.42 + p.su) * 0.55
    const naParede = Math.min(1, -daParede.d(x, y) / 3)
    s[5] = Math.max(0, Math.min(1, (dentro + nuvem) * 1.4)) * naParede * cheia
    s[3] += ruido(x * 0.9 + p.sv, y * 0.9 + p.su) * 0.1
  }
  cena.partes.push(c.peca(dentroDe(mancha, daParede), { classe: 'liso', rgb: cor }, { bisel: 0, contorno: 0, semente: 3, textura }))
}
