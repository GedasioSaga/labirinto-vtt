/**
 * A NEVE DA COPA REDONDA (não é carimbo): a calota que assenta no alto da copa nevada.
 *
 * A beira dela é o recorte das próprias folhas que ela cobre, fundidas umas nas outras, e não um contorno sorteado: só
 * assim a neve parece deitada na folhagem. Com lobos sorteados por ângulo ela lia como crisântemo, e com flocos soltos,
 * como ovos. A luz sai do relevo da copa, gomo por gomo, medido numa grade de 1 px.
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { formaDaFolha, LUZ_X, LUZ_Y, type Folha } from './_folha'
import type { FolhaDaCopa, Gomo } from './_copasRedondas'

/** Do branco do lado da luz ao azulado do vinco entre dois gomos. */
const BRILHO = rgb('#eff3f5')
export const NEVE = rgb('#e4ecf2')
const MEIA = rgb('#cedae5')
export const SOMBRA_DA_NEVE = rgb('#b2c3d3')
const FUNDA = rgb('#93aabf')

// ---------- onde a neve segura ----------

/** Uma medida em cada ponto da copa. */
export type Campo = (x: number, y: number) => number

/** Quanto os gomos de fora são mais baixos que o do meio, e em que faixa o vinco entre dois deles arredonda. */
const DE_FORA = 0.8
const VINCO = 0.08

/** A altura da copa: 1 no alto do gomo do meio, 0 na beira dos gomos, abaixo de 0 fora deles. */
export function alturaDaCopa(gomos: readonly Gomo[]): Campo {
  const montes = gomos.map((g, i) => {
    const raio = g.raio * 1.06
    return { x: g.x + LUZ_X * g.raio * 0.1, y: g.y + LUZ_Y * g.raio * 0.1, inverso: 1 / (raio * raio), alto: i === gomos.length - 1 ? 1 : DE_FORA }
  })
  return (x, y) => {
    let maior = -9
    let segundo = -9
    for (const m of montes) {
      const dx = x - m.x
      const dy = y - m.y
      const h = m.alto * (1 - (dx * dx + dy * dy) * m.inverso)
      if (h > maior) {
        segundo = maior
        maior = h
      } else if (h > segundo) segundo = h
    }
    const perto = Math.max(VINCO - (maior - segundo), 0) / VINCO
    return maior + (perto * perto * VINCO) / 4
  }
}

export interface Calota {
  /** A altura da copa em que a neve começa a segurar. */
  readonly corte: number
  /** Quanto essa altura sobe do meio até a beira: quanto mais, menor a calota. */
  readonly doLonge: number
}

/** Quanto cada ponto passa da altura em que a neve segura: positivo é neve. */
export function ondeSegura(altura: Campo, raio: number, calota: Calota): Campo {
  const cx = LUZ_X * raio * 0.08
  const cy = LUZ_Y * raio * 0.08
  return (x, y) => altura(x, y) - calota.corte - (calota.doLonge * ((x - cx) ** 2 + (y - cy) ** 2)) / (raio * raio)
}

// ---------- a grade ----------

const LADO = 176
const MEIO = LADO / 2

function lerDaGrade(grade: Float32Array, x: number, y: number): number {
  const gx = x + MEIO - 0.5
  const gy = y + MEIO - 0.5
  const i = Math.min(LADO - 2, Math.max(0, Math.floor(gx)))
  const j = Math.min(LADO - 2, Math.max(0, Math.floor(gy)))
  const fx = gx - i
  const o = j * LADO + i
  const emCima = grade[o] * (1 - fx) + grade[o + 1] * fx
  const embaixo = grade[o + LADO] * (1 - fx) + grade[o + LADO + 1] * fx
  return emCima + (embaixo - emCima) * (gy - j)
}

// ---------- a calota ----------

/** A neve não chega à ponta da folha: sobra um fio da folha de baixo em volta. */
const ENCOLHE = 0.9
/** A faixa em que duas folhas vizinhas fundem (px). */
const FUNDE = 3
/** Quanto do relevo da copa a neve mostra, o quanto a copa inteira é redonda, e a altura do rolo da beira (px). */
const DO_RELEVO = 20
const DO_DOMO = 14
const ROLO = 4
/** Uma parte das folhas cobertas ainda marca a neve por cima, com esta altura (px). */
const MARCAM = 0.35
const DA_MARCA = 1.6

const naGrade = (v: number): number => Math.min(LADO - 1, Math.max(0, Math.round(v + MEIO)))

/** Passa por cada célula da grade a até 4 px da caixa da forma. */
function emVolta(forma: Forma, fazer: (celula: number, d: number) => void): void {
  for (let j = naGrade(forma.b[1] - 4); j <= naGrade(forma.b[3] + 4); j += 1) {
    for (let i = naGrade(forma.b[0] - 4); i <= naGrade(forma.b[2] + 4); i += 1) fazer(j * LADO + i, forma.d(i + 0.5 - MEIO, j + 0.5 - MEIO))
  }
}

/**
 * Quanta neve tem de sobrar em volta de um rasgo (px): perto da beira ele deixava uma argola fina. Sem essa sobra a neve
 * não abre, só cede: fica um vinco em forma de folha, com a parede desta largura (px).
 */
const SOBRA = 3.8
const PAREDE = 1.8

function temNeveEmVolta(distancia: Float32Array, f: Folha): boolean {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  // As duas pontas e os dois lados, em frações do comprimento.
  const cantos: readonly Ponto[] = [[0, 0], [1, 0], [0.45, 0.3], [0.45, -0.3]]
  return cantos.every(([t, v]) => lerDaGrade(distancia, f.x + (co * t - si * v) * f.comprimento, f.y + (si * t + co * v) * f.comprimento) < -SOBRA)
}

/** A distância até a beira da neve e a marca das folhas, na grade. */
function assentar(cobertas: readonly FolhaDaCopa[], marca: (f: FolhaDaCopa) => boolean): { distancia: Float32Array; marcas: Float32Array } {
  const distancia = new Float32Array(LADO * LADO).fill(FUNDE + 2)
  const marcas = new Float32Array(LADO * LADO)
  for (const f of cobertas) {
    const puxa = f.folha.comprimento * (1 - ENCOLHE) * 0.3
    const forma = formaDaFolha({
      ...f.folha,
      x: f.folha.x + Math.cos(f.folha.rumo) * puxa,
      y: f.folha.y + Math.sin(f.folha.rumo) * puxa,
      comprimento: f.folha.comprimento * ENCOLHE,
      largura: f.folha.largura * ENCOLHE,
      cheia: 0.5,
    })
    const marcada = marca(f)
    emVolta(forma, (o, d) => {
      if (marcada) marcas[o] = Math.max(marcas[o], Math.min(1, Math.max(0, -d / 2.6)))
      const perto = Math.max(FUNDE - Math.abs(d - distancia[o]), 0) / FUNDE
      distancia[o] = Math.min(d, distancia[o]) - (perto * perto * FUNDE) / 4
    })
  }
  return { distancia, marcas }
}

/**
 * A calota sobre as folhas cobertas: a forma, e a luz do relevo dela em cinco tons. O rasgo tem forma de folha e beira
 * redonda como a de fora, e quem aparece nele é o que foi pintado debaixo; `rasgados` são os que abriram.
 */
export function calotaDeNeve(cobertas: readonly FolhaDaCopa[], rasgos: readonly Folha[], altura: Campo, segura: Campo, raio: number, sorte: (i: number, k: number) => number): { forma: Forma; textura: Textura; rasgados: readonly Folha[] } {
  const { distancia, marcas } = assentar(cobertas, (f) => sorte(f.semente, 6) < MARCAM)
  const cadaCelula = (fazer: (celula: number, x: number, y: number) => void): void => {
    for (let o = 0; o < LADO * LADO; o += 1) fazer(o, (o % LADO) + 0.5 - MEIO, Math.floor(o / LADO) + 0.5 - MEIO)
  }
  // No meio a neve é inteira: fecha os vãos que sobram entre as folhas.
  cadaCelula((o, x, y) => {
    const passa = segura(x, y) - 0.1
    if (passa > 0) distancia[o] = Math.min(distancia[o], -passa / 0.03)
  })
  const rasgados = rasgos.filter((f) => temNeveEmVolta(distancia, f))
  for (const rasgo of rasgos) {
    const abre = rasgados.includes(rasgo)
    emVolta(formaDaFolha(rasgo), (o, d) => {
      if (abre) distancia[o] = Math.max(distancia[o], -d)
      else marcas[o] = Math.min(marcas[o], Math.max(-1, d / PAREDE))
    })
  }
  const relevo = new Float32Array(LADO * LADO)
  cadaCelula((o, x, y) => {
    const daBeira = Math.min(1, Math.max(0, -distancia[o] / ROLO))
    relevo[o] = altura(x, y) * DO_RELEVO - (DO_DOMO * (x * x + y * y)) / (raio * raio) + marcas[o] * DA_MARCA + ROLO * 0.8 * Math.sqrt(1 - (1 - daBeira) ** 2)
  })
  const luzes = new Float32Array(LADO * LADO)
  for (let j = 1; j < LADO - 1; j += 1) {
    for (let i = 1; i < LADO - 1; i += 1) {
      const o = j * LADO + i
      const dx = (relevo[o + 1] - relevo[o - 1]) / 2
      const dy = (relevo[o + LADO] - relevo[o - LADO]) / 2
      luzes[o] = (dx * 0.62 + dy * 0.48 + 0.62) / Math.sqrt(dx * dx + dy * dy + 1)
    }
  }
  return {
    rasgados,
    forma: { b: [-raio, -raio, raio, raio], d: (x, y) => lerDaGrade(distancia, x, y) },
    textura: (_u, _v, x, y, p, s) => {
      const cor = tomDaNeve(lerDaGrade(luzes, x, y) + ruido(x * 0.2 + p.su, y * 0.2 + p.sv) * 0.1)
      for (let i = 0; i < 3; i += 1) s[i] = cor[i]
    },
  }
}

/** Os cinco tons, um degrau de cada vez, com a passagem curta. */
function tomDaNeve(luz: number): Rgb {
  if (luz < 0.26) return misturar(FUNDA, SOMBRA_DA_NEVE, passoSuave(0.1, 0.16, luz))
  if (luz < 0.48) return misturar(SOMBRA_DA_NEVE, MEIA, passoSuave(0.36, 0.42, luz))
  if (luz < 0.67) return misturar(MEIA, NEVE, passoSuave(0.54, 0.6, luz))
  return misturar(NEVE, BRILHO, passoSuave(0.74, 0.8, luz))
}

export const TONS_DA_NEVE: readonly Rgb[] = [BRILHO, NEVE, MEIA, SOMBRA_DA_NEVE, FUNDA]
