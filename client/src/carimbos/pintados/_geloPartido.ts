/**
 * O GELO PARTIDO (não é carimbo): a casca fina de gelo, vista de cima.
 *
 * Uma chapa só é cortada por rachas retas, uma de cada vez, até cada placa ficar do tamanho que o lugar pede: graúda no
 * miolo, miúda na beira e em volta do rombo. Por isso os dentes da beira, os rombos e os cacos soltos casam entre si:
 * saíram da mesma quebra. O que faz dela gelo, e não laje: é uma chapa só (o chanfro e a parede azul ficam na beira de
 * fora, e a racha de dentro é um fio branco), a beira é geada clara e o meio é azul e deixa ver o chão, e o reflexo do céu
 * quebra de uma placa para a outra. Com chanfro e sombra em cada placa, ela lia como piso de ardósia.
 */
import { lerp, limitar01, misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, VOLTA } from './_folha'
import { campoVazio, celulaEm, emVolta, ler, luzDoRelevo, medirAteABeira, novaGrade, rolo, type Sorte } from './_neveSolta'
import type { ContextoDoCarimbo } from './pintura'

/** O gelo fundo, o liso, a geada, o claro da beira na luz, o fio da sombra e a parede do rombo. */
const FUNDO: Rgb = rgb('#7898b0')
const LISO: Rgb = rgb('#a9b9cb')
const GEADA: Rgb = rgb('#c8d5e1')
const CLARO: Rgb = rgb('#e6eef4')
const FIO: Rgb = rgb('#6a8296')
const PAREDE: Rgb = rgb('#5084a0')
/** O gelo visto pela água, e o fio claro onde ela encosta: o mesmo fio da madeira que boia. */
const AFUNDADO: Rgb = rgb('#a9d2d8')
const FIO_DA_AGUA: Rgb = rgb('#d3e2de')
export const TONS_DO_GELO: readonly Rgb[] = [FUNDO, LISO, GEADA, CLARO, FIO, PAREDE, AFUNDADO, FIO_DA_AGUA]

// ---------- a quebra ----------

/** Os cantos de uma placa, em ordem. Toda placa é convexa. */
export type Cantos = readonly Ponto[]

export interface Medida {
  readonly area: number
  readonly x: number
  readonly y: number
}

export function medirPlaca(cantos: Cantos): Medida {
  let [soma, x, y] = [0, 0, 0]
  cantos.forEach(([x0, y0], i) => {
    const [x1, y1] = cantos[(i + 1) % cantos.length]
    const fatia = x0 * y1 - x1 * y0
    soma += fatia
    x += (x0 + x1) * fatia
    y += (y0 + y1) * fatia
  })
  return { area: Math.abs(soma) / 2, x: x / (3 * soma), y: y / (3 * soma) }
}

/** Corta a placa pela reta que passa em (x, y) no rumo dado, e devolve os dois lados. */
function cortar(cantos: Cantos, x: number, y: number, rumo: number): [Ponto[], Ponto[]] {
  const nx = -Math.sin(rumo)
  const ny = Math.cos(rumo)
  const lado = ([px, py]: Ponto): number => (px - x) * nx + (py - y) * ny
  const antes: Ponto[] = []
  const depois: Ponto[] = []
  cantos.forEach((p, i) => {
    const q = cantos[(i + 1) % cantos.length]
    const a = lado(p)
    const b = lado(q)
    if (a <= 0) antes.push(p)
    if (a >= 0) depois.push(p)
    if (a * b >= 0) return
    const t = a / (a - b)
    const meio: Ponto = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
    antes.push(meio)
    depois.push(meio)
  })
  return [antes, depois]
}

/** Uma placa inteira de `lados` lados, dentro da elipse de meios eixos `a` e `b`: nenhuma sai regular. */
export function placaInteira(x: number, y: number, a: number, b: number, lados: number, sorte: Sorte, k: number): Ponto[] {
  let cantos: Ponto[] = [[x - a * 2, y - b * 2], [x + a * 2, y - b * 2], [x + a * 2, y + b * 2], [x - a * 2, y + b * 2]]
  const comeco = sorte(k, 31) * VOLTA
  for (let i = 0; i < lados; i += 1) {
    const rumo = comeco + ((i + 0.62 * (sorte(k * 17 + i, 32) - 0.5)) / lados) * VOLTA
    const longe = Math.hypot(a * Math.cos(rumo), b * Math.sin(rumo)) * (0.8 + 0.2 * sorte(k * 17 + i, 33))
    // O segundo lado do corte é o de dentro: o rumo corre com o meio da placa à direita.
    cantos = cortar(cantos, x + Math.cos(rumo) * longe, y + Math.sin(rumo) * longe, rumo + Math.PI / 2)[1]
  }
  return cantos
}

/** A maior diagonal da placa: para que rumo corre e quanto mede. A racha nova a atravessa, como no gelo de verdade. */
function eixoLongo(cantos: Cantos): readonly [rumo: number, comprimento: number] {
  let [rumo, longe] = [0, 0]
  for (let i = 0; i < cantos.length; i += 1) {
    for (let j = i + 1; j < cantos.length; j += 1) {
      const dx = cantos[j][0] - cantos[i][0]
      const dy = cantos[j][1] - cantos[i][1]
      const d = Math.hypot(dx, dy)
      if (d > longe) [rumo, longe] = [Math.atan2(dy, dx), d]
    }
  }
  return [rumo, longe]
}

/** Racha a chapa até cada placa caber na área que `alvo` pede para ela (px²). */
export function partir(chapa: Cantos, alvo: (cantos: Cantos, medida: Medida) => number, sorte: Sorte): Ponto[][] {
  const prontas: Ponto[][] = []
  const fila: Ponto[][] = [[...chapa]]
  for (let k = 0; fila.length > 0; k += 1) {
    const placa = fila.pop()
    if (placa === undefined) break
    const medida = medirPlaca(placa)
    if (medida.area <= alvo(placa, medida) * (0.55 + 0.9 * sorte(k, 41))) {
      prontas.push(placa)
      continue
    }
    const [rumo, comprimento] = eixoLongo(placa)
    const fora = (sorte(k, 42) - 0.5) * 0.34 * comprimento
    fila.push(...cortar(placa, medida.x + Math.cos(rumo) * fora, medida.y + Math.sin(rumo) * fora, rumo + Math.PI / 2 + (sorte(k, 43) - 0.5) * 0.8))
  }
  return prontas
}

/** Leva a placa para outro lugar, girada e encolhida em torno do meio dela. */
export function mover(cantos: Cantos, dx: number, dy: number, giro: number, escala = 1): Ponto[] {
  const { x, y } = medirPlaca(cantos)
  const co = Math.cos(giro) * escala
  const si = Math.sin(giro) * escala
  return cantos.map(([px, py]): Ponto => [x + dx + (px - x) * co - (py - y) * si, y + dy + (px - x) * si + (py - y) * co])
}

// ---------- a pintura ----------

export interface PlacaDeGelo {
  readonly cantos: Cantos
  /** De 0 (fina e molhada, azul fundo) a 1 (coberta de geada). */
  readonly geada: number
  /** Saiu do lugar: tem beira própria em toda a volta. As outras se encostam e são uma chapa só. */
  readonly solta: boolean
  /** Um risco fino que entra na placa sem chegar do outro lado. */
  readonly racha?: readonly [Ponto, Ponto, Ponto]
}

interface Lado {
  readonly nx: number
  readonly ny: number
  readonly c: number
}

function ladosDe(cantos: Cantos): Lado[] {
  const { x, y } = medirPlaca(cantos)
  return cantos.flatMap(([x0, y0], i): Lado[] => {
    const [x1, y1] = cantos[(i + 1) % cantos.length]
    const l = Math.hypot(x1 - x0, y1 - y0)
    if (l < 0.25) return []
    const [nx, ny] = [(y1 - y0) / l, (x0 - x1) / l]
    const paraFora = nx * (x0 - x) + ny * (y0 - y) > 0 ? 1 : -1
    return [{ nx: nx * paraFora, ny: ny * paraFora, c: (nx * x0 + ny * y0) * paraFora }]
  })
}

/** A distância até a beira da placa (negativa = dentro), com o canto gasto: afiado, ele lia como vidro cortado a régua. */
function ateABeira(lados: readonly Lado[], gasto: number, x: number, y: number): number {
  let perto = -1e9
  let segundo = -1e9
  for (const { nx, ny, c } of lados) {
    const d = nx * x + ny * y - c
    if (d > perto) {
      segundo = perto
      perto = d
    } else if (d > segundo) segundo = d
  }
  const quina = Math.max(gasto - (perto - segundo), 0)
  return perto + (quina * quina) / (4 * gasto)
}

function distanciaAoTraco(x: number, y: number, [ax, ay]: Ponto, [bx, by]: Ponto): number {
  const dx = bx - ax
  const dy = by - ay
  const t = limitar01(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))
  return Math.hypot(x - ax - dx * t, y - ay - dy * t)
}

/** O que a pintura precisa saber de cada placa, já calculado. */
interface PlacaPronta {
  readonly placa: PlacaDeGelo
  /** Onde o reflexo do céu corta esta placa, no eixo da luz, e a meia largura dele (0 = miúda demais para ter um). */
  readonly reflexo: number
  readonly largo: number
}

/** A partir desta área (px²) a placa mostra o reflexo do céu; na miúda ele virava listra. */
const AREA_COM_REFLEXO = 120

function aprontar(placa: PlacaDeGelo, k: number): PlacaPronta {
  const { area, x, y } = medirPlaca(placa.cantos)
  const lado = Math.sqrt(area)
  // O reflexo corre atravessado à luz, igual em todas, e em cada placa cai num lugar.
  return { placa, reflexo: x * LUZ_X + y * LUZ_Y + (((k * 0.618) % 1) - 0.5) * lado * 0.8, largo: area < AREA_COM_REFLEXO ? 0 : Math.min(4.5, lado * 0.15) }
}

export interface JeitoDoGelo {
  readonly raio: number
  /** Quanto a parede da casca aparece do lado da sombra (px): é a grossura dela. */
  readonly grossura: number
  /** Quanto o meio da chapa deixa ver o chão (1 = nada). */
  readonly alfa: number
  readonly sombra: number
  /** Boiando: a parte debaixo da água aparece em volta, e a água encosta na beira. */
  readonly naAgua?: boolean
}

/** O que está debaixo da água: a saia do gelo, mais larga que a placa e andada para a sombra, e o fio de água aos pedaços. */
function porNaAgua(c: ContextoDoCarimbo, cena: Cena, tudo: Forma): void {
  const saia: Forma = { b: tudo.b, d: (x, y) => tudo.d(x - 1.4, y - 1.8) - 3 + ruido(x * 0.16, y * 0.16) * 2.4 }
  const fio: Forma = { b: tudo.b, d: (x, y) => Math.abs(tudo.d(x, y) - 1.5) - 0.4 }
  const aosPedacos: Textura = (_u, _v, x, y, p, s) => {
    s[5] = 0.55 * passoSuave(-0.05, 0.25, ruido(x * 0.07 + p.su, y * 0.07 + p.sv))
  }
  cena.partes.push(c.peca(saia, { classe: 'liso', rgb: AFUNDADO }, { bisel: 0, contorno: 0, suave: 2.6, alfa: 0.4, semente: 5 }))
  cena.partes.push(c.peca(fio, { classe: 'liso', rgb: FIO_DA_AGUA }, { bisel: 0, contorno: 0, textura: aosPedacos, semente: 6 }))
}

/** Quanto a chapa engorda para as rachas de dentro fecharem no campo dela (px). */
const FECHA = 0.7

/** Pinta as placas: a sombra curta, a parede azul que dá a grossura e a chapa, com as rachas e o reflexo. */
export function porGelo(c: ContextoDoCarimbo, cena: Cena, placas: readonly PlacaDeGelo[], j: JeitoDoGelo): void {
  const g = novaGrade(j.raio)
  const campo = campoVazio(g)
  // A distância até a racha mais perto, e de quem é cada célula (0 = de ninguém).
  const ateARacha = new Float32Array(campo.length)
  const dono = new Uint8Array(campo.length)
  const prontas = placas.map(aprontar)
  placas.forEach(({ cantos, solta }, k) => {
    const lados = ladosDe(cantos)
    const gasto = Math.min(2.2, 0.5 + Math.sqrt(medirPlaca(cantos).area) * 0.12)
    const xs = cantos.map(([x]) => x)
    const ys = cantos.map(([, y]) => y)
    emVolta(g, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], 3, (o, x, y) => {
      const d = ateABeira(lados, gasto, x, y) + ruido(x * 0.3, y * 0.3) * 0.7
      campo[o] = Math.min(campo[o], solta ? d + 0.2 : d - FECHA)
      if (dono[o] !== 0 && -d <= ateARacha[o]) return
      dono[o] = k + 1
      ateARacha[o] = -d
    })
  })
  const distancia = medirAteABeira(g, campo)
  const relevo = campo.map((_, o) => rolo(distancia[o], 1.7) * 1.15 + rolo(-ateARacha[o], 1.1) * 0.3)
  const luz = luzDoRelevo(g, relevo, distancia)
  const tudo: Forma = { b: [-j.raio, -j.raio, j.raio, j.raio], d: (x, y) => ler(g, distancia, x, y) }

  // A parede: a chapa andada para o lado da sombra. Só a beira dela se pinta, para o meio deixar ver o chão.
  const [px, py] = [j.grossura * 0.62, j.grossura * 0.78]
  const parede: Forma = { b: tudo.b, d: (x, y) => Math.min(tudo.d(x - px, y - py), tudo.d(x - px * 0.4, y - py * 0.4)) }
  cena.sombras.push({ forma: parede, z: 0, suave: 1.3, forca: 0.18 }, { forma: tudo, z: j.grossura * 2.4, suave: 1.4, forca: j.sombra })
  const texturaDaParede: Textura = (_u, _v, x, y, _p, s) => {
    s[5] = passoSuave(-4, -2.5, tudo.d(x, y))
  }
  if (j.naAgua === true) porNaAgua(c, cena, tudo)
  cena.partes.push(c.peca(parede, { classe: 'liso', rgb: PAREDE }, { bisel: 0, contorno: 0, textura: texturaDaParede, semente: 2 }))

  const textura: Textura = (_u, _v, x, y, p, s) => {
    const d = tudo.d(x, y)
    const pronta = prontas[Math.max(0, dono[celulaEm(g, x, y)] - 1)]
    const fundo = passoSuave(-1.5, -11, d)
    const mancha = ruido(x * 0.075 + p.su, y * 0.075 + p.sv) + ruido(x * 0.29 + p.sv, y * 0.29 + p.su) * 0.35
    const geada = limitar01(0.86 - 0.62 * fundo + (pronta.placa.geada - 0.5) * 0.6 + mancha * 0.85)
    let cor = geada < 0.5 ? misturar(FUNDO, LISO, geada * 2) : misturar(LISO, GEADA, geada * 2 - 1)
    if (pronta.largo > 0) {
      const e = x * LUZ_X + y * LUZ_Y - pronta.reflexo + ruido(x * 0.09, y * 0.09) * 2
      const grosso = 1 - passoSuave(pronta.largo - 0.5, pronta.largo + 0.5, Math.abs(e))
      const fino = 1 - passoSuave(0.2, 0.9, Math.abs(e + pronta.largo + 2.2))
      cor = misturar(cor, CLARO, 0.5 * Math.max(grosso, fino))
    }
    const { racha } = pronta.placa
    const doRisco = racha === undefined ? 9 : Math.min(distanciaAoTraco(x, y, racha[0], racha[1]), distanciaAoTraco(x, y, racha[1], racha[2]))
    // A racha espalha a luz: um fio branco, com o azul da parede no meio.
    const daRacha = ler(g, ateARacha, x, y)
    const longeDaBeira = passoSuave(-1.1, -2.1, d)
    cor = misturar(cor, CLARO, 0.75 * longeDaBeira * Math.max(1 - passoSuave(0.45, 1.35, daRacha), 1 - passoSuave(0.2, 0.75, doRisco)))
    cor = misturar(cor, PAREDE, 0.72 * longeDaBeira * (1 - passoSuave(0.05, 0.45, daRacha)))
    const l = ler(g, luz, x, y)
    cor = l > 0.62 ? misturar(cor, CLARO, passoSuave(0.66, 0.84, l) * 0.92) : misturar(cor, FIO, passoSuave(0.55, 0.12, l) * 0.62)
    s[0] = cor[0]
    s[1] = cor[1]
    s[2] = cor[2]
    s[5] = lerp(0.98, j.alfa, fundo * (1 - 0.6 * geada))
  }
  cena.partes.push(c.peca(tudo, { classe: 'liso', rgb: LISO }, { bisel: 0, contorno: 0, textura, semente: 3 }))
}

// ---------- o raspão ----------

/** Um sulco no gelo, medido ao longo do rumo da marca (px): de onde a onde ele corre, e a linha dele, que faz arco. */
export interface Sulco {
  readonly de: number
  readonly ate: number
  /** A que distância do eixo da marca ele passa, quanto se abre para um lado e quanto arqueia. */
  readonly lugar: number
  readonly abre: number
  readonly arco: number
  /** Meia largura no meio dele; afina para as duas pontas. */
  readonly meia: number
}

function formaDoSulco({ de, ate, lugar, abre, arco, meia }: Sulco, giro: number, ladoDaSombra: number): Forma {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  const linha = (u: number): number => lugar + abre * u + arco * u * u
  // A caixa cobre as pontas e o meio do arco, já giradas.
  const folga = meia + 2 + Math.abs(ladoDaSombra) + Math.abs(arco) * 300
  const cantos = [de, (de + ate) / 2, ate].map((u): Ponto => [u * co - linha(u) * si, u * si + linha(u) * co])
  const xs = cantos.map(([x]) => x)
  const ys = cantos.map(([, y]) => y)
  return {
    b: [Math.min(...xs) - folga, Math.min(...ys) - folga, Math.max(...xs) + folga, Math.max(...ys) + folga],
    d: (px, py) => {
      const [x, y] = [px - ladoDaSombra, py - ladoDaSombra]
      const u = x * co + y * si
      const t = (u - de) / (ate - de)
      if (t <= 0 || t >= 1) return Math.max(de - u, u - ate, 0) + 0.6
      const v = Math.abs(y * co - x * si - linha(u))
      return v - meia * Math.min(1, Math.sin(Math.PI * t) * 2.4) + 0.12 - ruido(x * 0.24, y * 0.24) * 0.6
    },
  }
}

/** A raspa que cada sulco levanta: mais larga que ele, fraca, e aos pedaços. Cheia e de beira dura, lia como tinta branca. */
const RASPA = { meia: 3, ladoDaSombra: 1.2, forca: 0.85 }

/**
 * Pinta o raspão: o gelo fosco da esfregada, a raspa branca, e por cima os sulcos azuis com a borda clara do lado da
 * sombra (é a parede do sulco que olha para a luz).
 */
export function porRaspao(c: ContextoDoCarimbo, cena: Cena, sulcos: readonly Sulco[]): void {
  const aosPedacos: Textura = (_u, _v, x, y, p, s) => {
    s[5] = RASPA.forca * passoSuave(-0.2, 0.22, ruido(x * 0.09 + p.su, y * 0.09 + p.sv) + ruido(x * 0.4 + p.sv, y * 0.4) * 0.5)
  }
  const nada = { bisel: 0, contorno: 0 } as const
  const por = (sulco: Sulco, ladoDaSombra: number, rgb: Rgb, resto: Parameters<ContextoDoCarimbo['peca']>[2]): void => {
    cena.partes.push(c.peca(formaDoSulco(sulco, c.giro, ladoDaSombra), { classe: 'liso', rgb }, { ...nada, ...resto }))
  }
  sulcos.forEach((sulco, k) => por({ ...sulco, meia: 5 }, 0, GEADA, { suave: 5, alfa: 0.24, semente: 100 + k }))
  sulcos.forEach((sulco, k) => por({ ...sulco, meia: sulco.meia + RASPA.meia }, RASPA.ladoDaSombra, CLARO, { suave: 1.8, textura: aosPedacos, semente: 70 + k }))
  sulcos.forEach((sulco, k) => por(sulco, 0.8, CLARO, { alfa: 0.9, semente: 10 + k }))
  sulcos.forEach((sulco, k) => por(sulco, 0, FIO, { alfa: 0.82, semente: 40 + k }))
}
