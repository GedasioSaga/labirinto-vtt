/**
 * O PAPEL LARGADO NO CHÃO, visto de cima (não é carimbo): a folha solta com a orelha, a ponta que levanta, o vinco e a
 * escrita; a folha amassada, a bola de papel e a folha molhada, colada no piso.
 *
 * A folha tem de 12 a 17 px do motor: na tela, a 64 px por casa, uns 15. Quem lê "papel" nesse tamanho é o retângulo
 * claro num giro qualquer, a SOMBRA que se afasta da beira só onde a ponta levanta (colada nela, a folha lia como
 * ladrilho) e a orelha clara com o fio escuro da dobra. A escrita é a mesma do papel de mesa (`apoioDosLivrosEPapeis.ts`,
 * da família irmã): linha partida em palavras, nunca letra.
 *
 * Tudo é escrito no referencial da folha e levado para o lugar dela; a luz é desfeita pelo giro, então ela vem sempre de
 * cima à esquerda.
 */
import { hash, misturar, type Rgb } from '../../texturas/ruido'
import { levada, type Lugar } from '../../texturas/meioTermo/moveis/apoioDosCaixotes'
import { claridade, escrita, ESCURO_DO_PAPEL, inclinacaoDoRolo, liso, luzNaCoisa, noLugar, risco, tingir, traco, type Risco } from '../../texturas/meioTermo/moveis/apoioDosLivrosEPapeis'
import { elipseGirada, poligono, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena, type Projecao } from '../../texturas/meioTermo/moveis/motor'
import { GRAU, girar } from './_entulho'
import { LUZ_X, LUZ_Y, VOLTA } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

// ---------- as cores ----------

/** Do papel novo ao pardo: a folha de cima é a mais clara, e a de baixo, a mais velha. */
export const PAPEIS = {
  novo: [0xe6, 0xdc, 0xc2],
  creme: [0xda, 0xd0, 0xb4],
  velho: [0xce, 0xc3, 0xa6],
  pardo: [0xc4, 0xae, 0x86],
} as const satisfies Readonly<Record<string, Rgb>>
export type CorDoPapel = keyof typeof PAPEIS

const ESCRITA: Rgb = [0x70, 0x62, 0x4e]
const IMPRESSA: Rgb = [0x64, 0x57, 0x47]
const LUZ_DO_VERSO: Rgb = [0xe8, 0xe2, 0xce]
const VERSO: Rgb = [0xa4, 0x9a, 0x84]
/** A letra capitular e o lacre: o único ponto de cor, apagado. */
const VERMELHO: Rgb = [0xa0, 0x56, 0x48]
export const CORES_DO_PAPEL: readonly Rgb[] = [...Object.values(PAPEIS), ESCRITA, IMPRESSA, LUZ_DO_VERSO, VERSO, VERMELHO, ESCURO_DO_PAPEL]

/**
 * O papel deitado fica um tom abaixo da cor dele: assim a ponta que levanta para a luz ainda clareia, sem estourar em
 * branco. O teto é o claro que o papel aguenta; o chão, o escuro em que ele já lia como pano.
 */
const TOM_DEITADO = -0.045
const LUZ_DO_PAPEL = 0.06
const SOMBRA_DO_PAPEL = -0.24
/** O tom para onde o papel vai na sombra: só escurecido, o creme virava cinza. */
const PAPEL_NA_SOMBRA: Rgb = [0xc6, 0xa8, 0x76]

/** A luz `l` no papel: presa entre o teto e o chão, e quente quando escurece. */
function iluminar(s: Float32Array, l: number): void {
  const luz = l > LUZ_DO_PAPEL ? LUZ_DO_PAPEL : l < SOMBRA_DO_PAPEL ? SOMBRA_DO_PAPEL : l
  if (luz < 0) tingir(s, PAPEL_NA_SOMBRA, -1.25 * luz)
  s[3] += luz
}

// ---------- o lugar ----------

/** O arranjo é escrito sem giro; o carimbo gira tudo em volta do meio. */
export function noArranjo(c: ContextoDoCarimbo, x: number, y: number, graus: number): Lugar {
  const [px, py] = girar(c.giro, x, y)
  return { x: px, y: py, ang: c.giro + graus * GRAU }
}

export function paraOMundo({ x: cx, y: cy, ang }: Lugar, x: number, y: number): Ponto {
  const co = Math.cos(ang)
  const si = Math.sin(ang)
  return [cx + x * co - y * si, cy + x * si + y * co]
}

// ---------- a folha ----------

/** As quinas da folha, do alto à esquerda, no sentido do relógio; o lado `i` vai da quina `i` à seguinte. */
export type Quina = 0 | 1 | 2 | 3
const QUINAS: readonly Ponto[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]

/** A quina dobrada e quanto a dobra come na largura e na altura (px). */
export type Orelha = readonly [quina: Quina, largo: number, alto: number]
/** Para onde a folha levanta do chão (graus, no referencial dela), quantos px a ponta sobe e onde começa (-1 a 1). */
export type Ergue = readonly [graus: number, sobe: number, desde?: number]
/** Um vinco: por onde passa (px), o rumo dele (graus) e a força; positivo = vale, negativo = crista. */
export type Vinco = readonly [x: number, y: number, graus: number, forca: number]

export interface Papel extends Lugar {
  /** Os meios lados (px). */
  readonly a: number
  readonly b: number
  readonly cor: Rgb
  readonly sem: number
  readonly riscos: readonly Risco[]
  readonly orelha?: Orelha
  readonly ergue?: readonly Ergue[]
  readonly vincos?: readonly Vinco[]
  /** Os lados arrancados, em bicos. */
  readonly rasgado?: readonly Quina[]
  /** O lado que ainda se enrola, de quando a folha era rolo. */
  readonly enrola?: Quina
}

interface Subida {
  readonly dx: number
  readonly dy: number
  readonly de: number
  readonly ate: number
  readonly sobe: number
}

function subidas(a: number, b: number, ergue: readonly Ergue[]): readonly Subida[] {
  return ergue.map(([graus, sobe, desde = 0]) => {
    const dx = Math.cos(graus * GRAU)
    const dy = Math.sin(graus * GRAU)
    const ate = Math.abs(dx) * a + Math.abs(dy) * b
    return { dx, dy, de: ate * desde, ate, sobe }
  })
}

/** A que altura (px) está o ponto da folha. */
function alturaNaFolha(quais: readonly Subida[], x: number, y: number): number {
  let alto = 0
  for (const s of quais) {
    const t = (x * s.dx + y * s.dy - s.de) / (s.ate - s.de)
    if (t > 0) alto += s.sobe * t * t
  }
  return alto
}

/** Quanto a orelha da quina `q` come do lado que chega nela ou sai dela. */
function corte(orelha: Orelha | undefined, q: number, deitado: boolean): number {
  if (orelha === undefined || orelha[0] !== q) return 0
  return deitado ? orelha[1] : orelha[2]
}

/** O contorno: quatro lados que não são bem retos, o canto que a orelha levou e a beira arrancada em bicos. */
function contornoDaFolha({ a, b, sem, orelha, rasgado }: Pick<Papel, 'a' | 'b' | 'sem' | 'orelha' | 'rasgado'>): Ponto[] {
  const pontos: Ponto[] = []
  for (let i = 0; i < 4; i += 1) {
    const [sx, sy] = QUINAS[i]
    const [tx, ty] = QUINAS[(i + 1) % 4]
    const deitado = i % 2 === 0
    const comprido = deitado ? 2 * a : 2 * b
    const sai = corte(orelha, i, deitado)
    const chega = corte(orelha, (i + 1) % 4, deitado)
    const emBicos = rasgado?.includes(i as Quina) === true
    const passos = emBicos ? Math.max(4, Math.round(comprido / 1.7)) : 3
    for (let j = 0; j <= passos; j += 1) {
      if (j === passos && chega === 0) continue
      const t = (sai + ((comprido - sai - chega) * j) / passos) / comprido
      const naPonta = j === 0 || j === passos
      const quanto = emBicos ? -1.5 * hash(i * 31 + j, sem, 523) - 0.1 : naPonta ? 0 : (hash(i * 31 + j, sem, 521) - 0.5) * 0.5
      const x = a * (sx + (tx - sx) * t)
      const y = b * (sy + (ty - sy) * t)
      // Para dentro é contra o lado: o rasgo só tira papel.
      pontos.push(deitado ? [x, y + sy * quanto] : [x + sx * quanto, y])
    }
  }
  return pontos
}

/** A sombra no chão: o contorno levado para longe da luz, mais longe onde a folha levanta. */
const PASSO_DA_SOMBRA = 1.15
const QUANTO_A_PONTA_AFASTA = 1.2

function sombraNoChao(cena: Cena, q: Papel, contorno: readonly Ponto[], quais: readonly Subida[], forca: number): void {
  const longe = contorno.map(([x, y]): Ponto => {
    const [X, Y] = paraOMundo(q, x, y)
    const d = PASSO_DA_SOMBRA + QUANTO_A_PONTA_AFASTA * alturaNaFolha(quais, x, y)
    return [X - LUZ_X * d, Y - LUZ_Y * d]
  })
  cena.sombras.push(contato(levada(poligono(contorno), q), forca), { forma: poligono(longe), z: 0, forca: forca * 0.95, suave: 0.95 })
}

/** A cara do papel: o grão, as ondas, as pontas que levantam, os vincos e a beira mais velha. */
function caraDaFolha(q: Papel, quais: readonly Subida[], luz: Ponto): Risco {
  const { a, b, sem } = q
  const [f1, f2] = [hash(1, sem, 531) * VOLTA, hash(2, sem, 531) * VOLTA]
  const vincos = (q.vincos ?? []).map(([x, y, graus, forca]) => ({ x, y, nx: -Math.sin(graus * GRAU), ny: Math.cos(graus * GRAU), forca }))
  return (px, py, s, escala) => {
    let gx = 0.07 * Math.cos(px * 0.34 + py * 0.12 + f1)
    let gy = 0.06 * Math.cos(py * 0.29 - px * 0.1 + f2)
    for (const e of quais) {
      const t = px * e.dx + py * e.dy - e.de
      if (t <= 0) continue
      const inc = (2 * e.sobe * t) / ((e.ate - e.de) * (e.ate - e.de))
      gx += e.dx * inc
      gy += e.dy * inc
    }
    let fio = 0
    for (const v of vincos) {
      const d = (px - v.x) * v.nx + (py - v.y) * v.ny
      const inc = (d < 0 ? -v.forca : v.forca) * Math.exp(-Math.abs(d) / 3.4)
      gx += v.nx * inc
      gy += v.ny * inc
      fio += (v.forca > 0 ? -0.2 : 0.05) * traco(d, 0.3, escala)
    }
    const [bx, by] = [a - Math.abs(px), b - Math.abs(py)]
    const manchas = ruido(px * 0.17 + sem * 3.1, py * 0.17) * 0.07 + ruido(px * 0.8 + sem, py * 0.8) * 0.03
    iluminar(s, TOM_DEITADO + manchas + fio + claridade(luz, gx, gy))
    const borda = Math.min(bx, by) + ruido(px * 0.4 + sem, py * 0.4) * 1.6
    if (borda < 1.5) tingir(s, VERSO, 0.24 * Math.min(1, 1 - borda / 1.5))
  }
}

/** A sombra de uma folha na outra: curta e firme, é ela que separa as duas. */
const NA_DE_BAIXO: Projecao = { dist: 1.15, forca: 0.36, suave: 0.75 }

/** Uma folha no lugar dela: a sombra no chão, o papel escrito e a orelha. */
export function porPapel(c: ContextoDoCarimbo, cena: Cena, q: Papel): void {
  const quais = subidas(q.a, q.b, q.ergue ?? [])
  const contorno = contornoDaFolha(q)
  const luz = luzNaCoisa(0, q.ang)
  const cara = caraDaFolha(q, quais, luz)
  sombraNoChao(cena, q, contorno, quais, 0.36)
  cena.partes.push(c.peca(levada(poligono(contorno), q), liso(q.cor), {
    tabua: 0,
    bisel: 0,
    contorno: 0.13,
    semente: q.sem,
    projeta: NA_DE_BAIXO,
    textura: noLugar(q, (px, py, s, escala) => {
      cara(px, py, s, escala)
      for (const r of q.riscos) r(px, py, s, escala)
    }),
  }))
  if (q.orelha !== undefined) porOrelha(c, cena, q, q.orelha, luz)
  if (q.enrola !== undefined) porBeiraEnrolada(c, cena, q, q.enrola, luz)
}

const RAIO_DO_ENROLADO = 1.55

/** A beira que se enrola: um tubo fino ao longo do lado, com a luz do cilindro, o verso claro e a sombra na folha. */
function porBeiraEnrolada(c: ContextoDoCarimbo, cena: Cena, q: Papel, lado: Quina, luz: Ponto): void {
  const r = RAIO_DO_ENROLADO
  const deitado = lado % 2 === 0
  const [sx, sy] = [lado === 1 ? 1 : lado === 3 ? -1 : 0, lado === 2 ? 1 : lado === 0 ? -1 : 0]
  // Uma ponta do tubo passa da folha e a outra fica aquém: enrolado torto.
  const torto = (hash(7, q.sem, 533) - 0.5) * 1.6
  const forma = deitado
    ? poligono([[-q.a - 0.3, sy * q.b - r + torto * 0.4], [q.a + 0.3, sy * q.b - r - torto * 0.4], [q.a + 0.3, sy * q.b + r - torto * 0.4], [-q.a - 0.3, sy * q.b + r + torto * 0.4]])
    : poligono([[sx * q.a - r + torto * 0.4, -q.b - 0.3], [sx * q.a + r + torto * 0.4, -q.b - 0.3], [sx * q.a + r - torto * 0.4, q.b + 0.3], [sx * q.a - r - torto * 0.4, q.b + 0.3]])
  cena.sombras.push({ forma: levada(forma, q), z: r * 3, forca: 0.3, suave: 1 })
  cena.partes.push(c.peca(levada(forma, q), liso(misturar(q.cor, LUZ_DO_VERSO, 0.6)), {
    tabua: 0,
    bisel: 0,
    contorno: 0.16,
    semente: q.sem + 2,
    projeta: { dist: 1.5, forca: 0.42, suave: 0.8 },
    textura: noLugar(q, (px, py, s, escala) => {
      const ao = deitado ? px / q.a : py / q.b
      const v = ((deitado ? py - sy * q.b : px - sx * q.a) + torto * 0.4 * ao) / r
      const rampa = inclinacaoDoRolo(v) * 0.6
      iluminar(s, TOM_DEITADO + 0.9 * claridade(luz, deitado ? 0 : rampa, deitado ? rampa : 0))
      tingir(s, VERSO, 0.75 * traco((deitado ? -sy : -sx) * v * r - r * 0.35, 0.3, escala))
    }),
  }))
}

/** Quanto a ponta da orelha volta sobre a folha: 2 seria a dobra passada a ferro; a do chão fica meio aberta. */
const VOLTA_DA_ORELHA = 1.84
const INCLINACAO_DA_ORELHA = 0.3

/** A orelha: a quina refletida na linha da dobra, com o verso claro, o fio da dobra e a sombra dela na folha. */
function porOrelha(c: ContextoDoCarimbo, cena: Cena, q: Papel, [quina, largo, alto]: Orelha, luz: Ponto): void {
  const [sx, sy] = QUINAS[quina]
  const de: Ponto = [sx * (q.a - largo), sy * q.b]
  const ate: Ponto = [sx * q.a, sy * (q.b - alto)]
  const [dx, dy] = [ate[0] - de[0], ate[1] - de[1]]
  const L = Math.hypot(dx, dy)
  // A normal da dobra, virada para dentro da folha.
  const lado = dy * sx - dx * sy > 0 ? 1 : -1
  const [ix, iy] = [(-dy / L) * lado, (dx / L) * lado]
  const longe = (largo * alto) / L
  const quinaDeFora: Ponto = [sx * q.a, sy * q.b]
  const ponta: Ponto = [quinaDeFora[0] + ix * longe * VOLTA_DA_ORELHA, quinaDeFora[1] + iy * longe * VOLTA_DA_ORELHA]
  const cor = misturar(q.cor, LUZ_DO_VERSO, 0.75)
  const inclina = claridade(luz, ix * INCLINACAO_DA_ORELHA, iy * INCLINACAO_DA_ORELHA)
  const daOrelha = inclina > LUZ_DO_PAPEL ? LUZ_DO_PAPEL : inclina * 0.6
  cena.partes.push(c.peca(levada(poligono([de, ponta, ate]), q), liso(cor), {
    tabua: 0,
    bisel: 0,
    contorno: 0.1,
    semente: q.sem + 1,
    projeta: { dist: 1.2, forca: 0.46, suave: 0.7 },
    textura: noLugar(q, (px, py, s, escala) => {
      const d = (px - de[0]) * ix + (py - de[1]) * iy
      s[3] += daOrelha + ruido(px * 0.5 + q.sem, py * 0.5) * 0.04
      tingir(s, VERSO, 0.7 * traco(d - 0.3, 0.42, escala) + 0.3 * Math.max(0, 1 - d / 1.8))
    }),
  }))
}

// ---------- o que está escrito ----------

export type Escrito = 'carta' | 'lista' | 'pagina' | 'contas' | 'esboco' | 'verso' | 'lacrada'

/** O recuo da escrita, das duas beiras (px). */
const MARGEM = 1.6

/** A folha escrita, sem giro. `sem` muda as palavras; o assunto é que muda o desenho da mancha. */
export function escritoNaFolha(o: Escrito, a: number, b: number, sem: number): readonly Risco[] {
  const [esq, dir] = [-a + MARGEM, a - MARGEM]
  switch (o) {
    case 'carta': {
      const linhas = Math.max(2, Math.floor((2 * b - 7) / 2.15))
      return [
        escrita({ x0: a * 0.16, y0: -b + 2, x1: dir, linhas: 1, passo: 2, sem: sem + 1, ultima: 1, aMao: true, cor: ESCRITA }),
        escrita({ x0: esq, y0: -b + 4.6, x1: dir, linhas, passo: 2.15, sem, aMao: true, ultima: 0.5, cor: ESCRITA }),
        rubrica(a * 0.02, b - 2, a * 0.85),
      ]
    }
    case 'lista': {
      const linhas = Math.max(3, Math.floor((2 * b - 2.6) / 2.35))
      return Array.from({ length: linhas }, (_, j) => {
        const y = -b + 2.2 + j * 2.35
        const larga = (dir - esq - 2) * (0.42 + 0.56 * hash(j, sem, 541))
        const linha = escrita({ x0: esq + 2, y0: y, x1: esq + 2 + larga, linhas: 1, passo: 2, sem: sem + j, ultima: 1, aMao: true, cor: ESCRITA })
        return (px, py, s, escala) => {
          linha(px, py, s, escala)
          tingir(s, ESCRITA, 0.8 * traco(Math.max(Math.abs(px - esq - 0.2), Math.abs(py - y)), 0.5, escala))
        }
      })
    }
    case 'pagina': {
      const linhas = Math.max(4, Math.floor((2 * b - 4.4) / 1.9))
      const [cx, cy] = [esq + 1.3, -b + 5]
      return [
        escrita({ x0: -a * 0.42, y0: -b + 2, x1: a * 0.42, linhas: 1, passo: 2, sem: sem + 1, ultima: 1, m: 0.5, cor: IMPRESSA }),
        escrita({ x0: esq, y0: -b + 4.4, x1: dir, linhas, passo: 1.9, sem, ultima: 0.6, m: 0.36, forca: 0.74, cor: IMPRESSA }),
        (px, py, s, escala) => {
          const d = Math.max(Math.abs(px - cx), Math.abs(py - cy))
          tingir(s, PAPEIS.novo, traco(d, 1.75, escala))
          tingir(s, VERMELHO, 0.85 * traco(d, 1.25, escala))
        },
      ]
    }
    case 'contas': {
      const linhas = Math.max(3, Math.floor((2 * b - 4) / 2.3))
      const pe = -b + 2.2 + linhas * 2.3
      return [
        escrita({ x0: esq, y0: -b + 2.2, x1: a * 0.12, linhas, passo: 2.3, sem, aMao: true, ultima: 0.8, cor: ESCRITA }),
        escrita({ x0: a * 0.46, y0: -b + 2.2, x1: dir, linhas, passo: 2.3, sem: sem + 5, ultima: 1, cor: ESCRITA }),
        risco([[a * 0.3, -b + 1.2], [a * 0.3, pe - 0.6]], 0.26, ESCRITA, 0.6),
        risco([[a * 0.16, pe - 0.9], [dir, pe - 0.9]], 0.3, ESCRITA, 0.7),
      ]
    }
    case 'esboco': return esboco(a, b, sem)
    case 'verso': return [escrita({ x0: esq, y0: -b + 3, x1: dir, linhas: Math.floor((2 * b - 5) / 2.2), passo: 2.2, sem, aMao: true, forca: 0.13, m: 0.6, cor: ESCRITA })]
    case 'lacrada': {
      const linhas = Math.max(2, Math.floor((2 * b - 7.4) / 2.1))
      return [
        escrita({ x0: -a * 0.5, y0: -b + 2, x1: a * 0.5, linhas: 1, passo: 2, sem: sem + 1, ultima: 1, m: 0.46, cor: IMPRESSA }),
        escrita({ x0: esq, y0: -b + 4.6, x1: dir, linhas, passo: 2.1, sem, ultima: 0.7, aMao: true, cor: ESCRITA }),
        rubrica(a * 0.2, b - 2.6, a * 0.66),
        lacreNaFolha(-a * 0.38, b - 3.1, 1.75, sem),
      ]
    }
  }
}

/** A rubrica: um tremido baixo que acaba num risco comprido. Em bicos altos, ela lia como um W. */
function rubrica(x: number, y: number, largo: number): Risco {
  const k = largo / 5
  const tremido: readonly Ponto[] = [[0, 0.2], [0.35, -0.4], [0.75, 0.4], [1.15, -0.3], [1.55, 0.35], [2, -0.15], [2.6, 0.12], [5, -0.1]]
  return risco(tremido.map(([px, py]): Ponto => [x + px * k, y + py]), 0.34, ESCRITA, 0.8)
}

/** O pingo de lacre: beira torta e o sinete afundado no meio. Com três lobos na beira, lia como coração. */
function lacreNaFolha(x: number, y: number, r: number, sem: number): Risco {
  return (px, py, s, escala) => {
    const [dx, dy] = [px - x, py - y]
    const longe = Math.hypot(dx, dy)
    if (longe > r * 1.5) return
    const giro = Math.atan2(dy, dx)
    const beira = r * (1 + 0.05 * Math.sin(5 * giro + sem) + 0.05 * Math.sin(2 * giro + sem * 1.7))
    const k = traco(longe, beira, escala)
    if (k <= 0) return
    tingir(s, VERMELHO, k * 0.95)
    s[3] += k * (-0.12 * traco(longe - beira + 0.35, 0.35, escala) - 0.2 * traco(longe - r * 0.5, 0.28, escala))
  }
}

/** O desenho a tinta: a planta de uma casa, o sol de raios ou o ramo, com duas linhas de nota embaixo. No bilhete, a planta não cabe: virava letra. */
function esboco(a: number, b: number, sem: number): readonly Risco[] {
  const meio = -b * 0.24
  const nota = escrita({ x0: -a * 0.62, y0: b - 4, x1: a * 0.62, linhas: 2, passo: 2, sem, aMao: true, ultima: 0.6, cor: ESCRITA })
  const qual = a < 5 ? 1 + (sem % 2) : sem % 3
  if (qual === 0) {
    const [w, h] = [a * 0.66, b * 0.42]
    // As paredes: a de fora com a porta embaixo, a que divide a casa ao comprido e a do quarto.
    return [
      nota,
      risco([[w * 0.1, meio + h], [-w, meio + h], [-w, meio - h], [w, meio - h], [w, meio + h], [w * 0.55, meio + h]], 0.4, ESCRITA, 0.85),
      risco([[-w * 0.1, meio - h], [-w * 0.1, meio + h * 0.3]], 0.3, ESCRITA, 0.8),
      risco([[-w, meio + h * 0.05], [-w * 0.5, meio + h * 0.05]], 0.3, ESCRITA, 0.8),
      risco([[w * 0.35, meio - h * 0.1], [w, meio - h * 0.1]], 0.3, ESCRITA, 0.8),
    ]
  }
  if (qual === 1) {
    const r = a * 0.34
    return [nota, (px, py, s, escala) => {
      const [x, y] = [px, py - meio]
      const longe = Math.hypot(x, y)
      if (longe > r * 2.2) return
      const passo = Math.PI / 4
      const q = Math.atan2(y, x) / passo
      const doRaio = Math.abs(q - Math.round(q)) * passo * longe
      const tinta = Math.max(traco(longe - r, 0.36, escala), longe > r * 1.4 && longe < r * 2.1 ? traco(doRaio, 0.32, escala) : 0)
      tingir(s, ESCRITA, 0.85 * tinta)
    }]
  }
  const folha = (x: number, y: number, giro: number): Risco => (px, py, s, escala) => {
    const [dx, dy] = [px - x, py - meio - y]
    const [co, si] = [Math.cos(giro), Math.sin(giro)]
    const oval = (Math.hypot((dx * co + dy * si) / 1.5, (-dx * si + dy * co) / 0.75) - 1) * 0.75
    tingir(s, ESCRITA, 0.7 * traco(oval + 0.4, 0.4 + Math.max(0, -oval), escala))
  }
  return [
    nota,
    risco([[0.3, meio + b * 0.42], [-0.2, meio + 1], [0.2, meio - b * 0.42]], 0.32, ESCRITA, 0.85),
    folha(-1.5, 1.2, -0.6), folha(1.6, 0.3, 0.6), folha(-1.3, -1.2, -0.7), folha(1.1, -2.2, 0.8),
  ]
}

// ---------- o papel amassado ----------

/** Uma face do amassado: a semente dela, a inclinação, e o pedaço da folha que ficou ali (de onde ele veio e o giro). */
interface Face {
  readonly x: number
  readonly y: number
  readonly gx: number
  readonly gy: number
  readonly deX: number
  readonly deY: number
  readonly torce: number
}

/** As faces chapadas do papel amassado: cada ponto é da semente mais perto, e onde duas se encontram fica o vinco. */
function amassado(faces: readonly Face[], luz: Ponto, riscos: readonly Risco[], sem: number): Risco {
  const prontas = faces.map((f) => ({ ...f, claro: claridade(luz, f.gx, f.gy) + TOM_DEITADO * 0.5, co: Math.cos(f.torce), si: Math.sin(f.torce) }))
  return (px, py, s, escala) => {
    let [perto, segundo] = [Infinity, Infinity]
    let f = prontas[0]
    let g = f
    for (const k of prontas) {
      const dx = px - k.x
      const dy = py - k.y
      const d = dx * dx + dy * dy
      if (d < perto) {
        segundo = perto
        g = f
        perto = d
        f = k
      } else if (d < segundo) {
        segundo = d
        g = k
      }
    }
    // A distância até o encontro das duas faces (a mediatriz das sementes).
    const ate = (segundo - perto) / (2 * Math.hypot(f.x - g.x, f.y - g.y) || 1)
    // Vale: as duas faces sobem a partir do encontro. Crista: descem.
    const vale = (g.gx - f.gx) * (g.x - f.x) + (g.gy - f.gy) * (g.y - f.y) > 0
    iluminar(s, f.claro + ruido(px * 0.8 + sem, py * 0.8) * 0.04)
    s[3] += (vale ? -0.13 : 0.03) * traco(ate, 0.24, escala)
    const [dx, dy] = [px - f.x, py - f.y]
    for (const r of riscos) r(f.deX + dx * f.co + dy * f.si, f.deY - dx * f.si + dy * f.co, s, escala)
  }
}

export interface Amassada extends Lugar {
  readonly a: number
  readonly b: number
  readonly cor: Rgb
  readonly sem: number
  readonly riscos: readonly Risco[]
}

/** A folha que foi amassada e largada meio aberta: o contorno puxado para dentro em quinas, e as faces quebradas. */
export function porAmassada(c: ContextoDoCarimbo, cena: Cena, q: Amassada): void {
  const { a, b, sem } = q
  const contorno: Ponto[] = []
  for (let i = 0; i < 4; i += 1) {
    const [sx, sy] = QUINAS[i]
    const [tx, ty] = QUINAS[(i + 1) % 4]
    for (let j = 0; j < 3; j += 1) {
      const t = (j + (j === 0 ? 0 : (hash(i * 3 + j, sem, 551) - 0.5) * 0.7)) / 3
      const puxa = 1 - (j === 0 ? 0.02 + 0.16 * hash(i, sem, 552) : 0.04 + 0.2 * hash(i * 3 + j, sem, 553))
      contorno.push([a * (sx + (tx - sx) * t) * puxa, b * (sy + (ty - sy) * t) * puxa])
    }
  }
  const [colunas, linhas] = [3, 4]
  const faces = Array.from({ length: colunas * linhas }, (_, k): Face => {
    const x = (((k % colunas) + 0.5 + (hash(k, sem, 554) - 0.5) * 0.9) / colunas) * 2 * a - a
    const y = ((Math.floor(k / colunas) + 0.5 + (hash(k, sem, 555) - 0.5) * 0.9) / linhas) * 2 * b - b
    const [deX, deY] = [x + (hash(k, sem, 558) - 0.5) * 1.1, y + (hash(k, sem, 559) - 0.5) * 1.2]
    return { x, y, gx: (hash(k, sem, 556) - 0.5) * 1.1, gy: (hash(k, sem, 557) - 0.5) * 1.1, deX, deY, torce: (hash(k, sem, 550) - 0.5) * 0.3 }
  })
  const forma = levada(poligono(contorno), q)
  const longe = poligono(contorno.map(([x, y], k): Ponto => {
    const [X, Y] = paraOMundo(q, x, y)
    const d = 1.1 + 2.1 * hash(k, sem, 560)
    return [X - LUZ_X * d, Y - LUZ_Y * d]
  }))
  cena.sombras.push(contato(forma, 0.32), { forma: longe, z: 0, forca: 0.3, suave: 1 })
  cena.partes.push(c.peca(forma, liso(q.cor), { tabua: 0, bisel: 0, contorno: 0.14, semente: sem, projeta: { dist: 1.7, forca: 0.36, suave: 1 }, textura: noLugar(q, amassado(faces, luzNaCoisa(0, q.ang), q.riscos, sem)) }))
}

const FACES_DA_BOLA = 11
const QUINAS_DA_BOLA = 11

/**
 * A bola de papel. Só com as faces, lia como pedra: o que diz papel são as ABAS que se dobram por cima, cada uma com a
 * sombra dela, o canto da folha que escapa e a escrita, partida e virada em cada face.
 */
export function porBola(c: ContextoDoCarimbo, cena: Cena, lugar: Lugar, r: number, cor: Rgb, sem: number): void {
  const luz = luzNaCoisa(0, lugar.ang)
  const [a, b] = [r * 1.6, r * 2.1]
  const carta = [escrita({ x0: -a, y0: -b, x1: a, linhas: Math.floor((2 * b) / 1.9), passo: 1.9, sem, ultima: 1, m: 0.3, forca: 0.62, cor: ESCRITA })]
  const escapa = Math.floor(hash(3, sem, 561) * QUINAS_DA_BOLA)
  const contorno = Array.from({ length: QUINAS_DA_BOLA }, (_, i): Ponto => {
    const g = ((i + (hash(i, sem, 562) - 0.5) * 0.75) / QUINAS_DA_BOLA) * VOLTA
    const longe = r * (i === escapa ? 1.26 : 0.86 + 0.2 * hash(i, sem, 563))
    return [Math.cos(g) * longe, Math.sin(g) * longe]
  })
  const pedaco = (k: number) => ({ deX: (hash(k, sem, 567) - 0.5) * a, deY: (hash(k, sem, 568) - 0.5) * 1.4 * b, torce: hash(k, sem, 569) * VOLTA })
  const faces = Array.from({ length: FACES_DA_BOLA }, (_, k): Face => {
    const g = k * 2.4 + hash(k, sem, 564)
    const longe = r * Math.sqrt((k + 0.3) / FACES_DA_BOLA) * 0.94
    const [x, y] = [Math.cos(g) * longe, Math.sin(g) * longe]
    return { x, y, gx: -(x / r) * 0.62 + (hash(k, sem, 565) - 0.5) * 0.8, gy: -(y / r) * 0.62 + (hash(k, sem, 566) - 0.5) * 0.8, ...pedaco(k) }
  })
  const forma = levada(poligono(contorno), lugar)
  cena.sombras.push(contato(forma, 0.34), { forma, z: r * 1.9, forca: 0.3 })
  cena.partes.push(c.peca(forma, liso(cor), { tabua: 0, bisel: 0, contorno: 0.14, semente: sem, projeta: { dist: r * 0.6, forca: 0.38, suave: 1 }, textura: noLugar(lugar, amassado(faces, luz, carta, sem)) }))
  for (let k = 0; k < 3; k += 1) {
    const g = (k / 3 + 0.2 * hash(k, sem, 572)) * VOLTA + hash(9, sem, 572) * VOLTA
    const em = (giro: number, longe: number): Ponto => [Math.cos(g + giro) * r * longe, Math.sin(g + giro) * r * longe]
    const [abre, fundo] = [0.42 + 0.3 * hash(k, sem, 573), 0.12 + 0.34 * hash(k, sem, 574)]
    const [mx, my] = em(0, 0.62)
    const sobe = 0.3 + 0.3 * hash(k, sem, 575)
    const daAba: Face = { x: mx, y: my, gx: -Math.cos(g) * sobe, gy: -Math.sin(g) * sobe, ...pedaco(k + 20) }
    cena.partes.push(c.peca(levada(poligono([em(-abre, 0.9), em(0.08, 1), em(abre * 0.9, 0.88), em(abre * 0.55, fundo + 0.1), em(-abre * 0.7, fundo)]), lugar), liso(cor), {
      tabua: 0,
      bisel: 0,
      contorno: 0.12,
      semente: sem + 1 + k,
      projeta: { dist: 0.8, forca: 0.36, suave: 0.5 },
      textura: noLugar(lugar, amassado([daAba], luz, carta, sem + k)),
    }))
  }
}

// ---------- o papel molhado ----------

export interface Molhada extends Lugar {
  readonly a: number
  readonly b: number
  readonly cor: Rgb
  readonly sem: number
  readonly riscos: readonly Risco[]
}

const PAPEL_ENSOPADO: Rgb = [0xa6, 0x99, 0x7c]
const MARE: Rgb = [0x86, 0x76, 0x5a]
const TINTA_BORRADA: Rgb = [0x5c, 0x5c, 0x64]
/** O quanto o papel molhado tampa do piso. */
const OPACO = 0.9

/** A mancha de umidade em volta das folhas molhadas: escurece o piso, de beira torta e mole. */
export function porUmidade(c: ContextoDoCarimbo, cena: Cena, folhas: readonly Molhada[], sem: number): void {
  const pocas = folhas.map((q) => elipseGirada(q.x, q.y, q.a + 2.6, q.b + 2.2, q.ang))
  const caixa = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min(...pocas.map((f) => f.b[i])) - 2 : Math.max(...pocas.map((f) => f.b[i])) + 2))
  const torta: Forma = {
    b: [caixa[0], caixa[1], caixa[2], caixa[3]],
    d: (x, y) => Math.min(...pocas.map((f) => f.d(x, y))) + ruido(x * 0.24 + sem * 1.7, y * 0.24) * 4,
  }
  cena.partes.push(c.peca(torta, liso([0x3a, 0x38, 0x38]), { tabua: 0, bisel: 0, contorno: 0, suave: 2.4, alfa: 0.27, semente: sem + 60 }))
}

/** A escrita depois da água: a linha apaga e a tinta sangra para os lados. */
export function escritaBorrada(a: number, b: number, sem: number): readonly Risco[] {
  const linhas = Math.max(2, Math.floor((2 * b - 3.4) / 2.5))
  const linha = (m: number, forca: number): Risco => escrita({ x0: -a + MARGEM + 0.4, y0: -b + 2.8, x1: a - MARGEM - 0.4, linhas, passo: 2.5, sem, aMao: true, m, forca, cor: TINTA_BORRADA })
  return [linha(0.95, 0.16), linha(0.36, 0.46)]
}

/** Até onde a água entrou pela beira e, no lado por onde ela veio, quanto mais (px). */
const MARE_NA_BEIRA = 1.1
const MARE_DO_LADO = 5.5

/** A folha molhada: colada no piso, sem sombra nem orelha; a maré desenhada em volta, uma ruga e a tinta sangrada. */
export function porMolhada(c: ContextoDoCarimbo, cena: Cena, q: Molhada): void {
  const { a, b, sem } = q
  const contorno = contornoDaFolha({ a, b, sem, rasgado: hash(4, sem, 571) < 0.5 ? [Math.floor(hash(5, sem, 571) * 4) as Quina] : [] })
  const luz = luzNaCoisa(0, q.ang)
  const daRuga = 0.5 + hash(1, sem, 576) * 2.2
  const ruga = { d: (hash(1, sem, 577) - 0.5) * a, nx: -Math.sin(daRuga), ny: Math.cos(daRuga) }
  const deOnde = hash(6, sem, 571) * VOLTA
  const [vx, vy] = [Math.cos(deOnde) / a, Math.sin(deOnde) / b]
  cena.partes.push(c.peca(levada(poligono(contorno), q), liso(q.cor), {
    tabua: 0,
    bisel: 0,
    contorno: 0.24,
    alfa: OPACO,
    semente: sem,
    textura: noLugar(q, (px, py, s, escala) => {
      const d = px * ruga.nx + py * ruga.ny - ruga.d + 0.7 * Math.sin((px * ruga.ny - py * ruga.nx) * 0.45 + sem)
      const sobe = -0.7 * d * Math.exp(-d * d * 0.8)
      // A água entra pela beira, e por um lado mais: a linha da maré é onde ela parou.
      const doLado = Math.max(0, px * vx + py * vy - 0.1)
      const mare = MARE_NA_BEIRA + MARE_DO_LADO * doLado * doLado + ruido(px * 0.36 + sem * 2, py * 0.36) * 2.2 - Math.min(a - Math.abs(px), b - Math.abs(py))
      tingir(s, PAPEL_ENSOPADO, mare > 0.4 ? 0.6 : mare > -0.4 ? 0.75 * (mare + 0.4) : 0)
      tingir(s, MARE, 0.55 * traco(mare, 0.3, escala))
      s[3] += Math.max(-0.22, Math.min(0.08, claridade(luz, ruga.nx * sobe, ruga.ny * sobe))) + ruido(px * 0.2 + sem, py * 0.2) * 0.08 - 0.04
      for (const r of q.riscos) r(px, py, s, escala)
    }),
  }))
}
