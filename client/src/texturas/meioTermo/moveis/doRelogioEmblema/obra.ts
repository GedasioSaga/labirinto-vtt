/**
 * A OBRA do relógio de fachada (`../relogioEmblema.ts`): as medidas, as cores e a prancheta em que as partes dele são
 * montadas (`fachada.ts`, `mostrador.ts`, `ponteiros.ts`, `avesso.ts`). Não é um objeto.
 *
 * Todas as medidas são em casas do desenho de 6 x 5, contadas a partir do EIXO DOS PONTEIROS, que é o meio da pegada em
 * qualquer tamanho: é dele que a luz do objeto nasce e é nele que os ponteiros giram. O y cresce para baixo.
 */
import type { Rgb } from '../../../ruido'
import { tonsDe, type EscalaDeTons } from '../canhaoColossal'
import { materialDaPeca, type ContextoDoMovel } from '../contexto'
import type { Caixa, Forma, Ponto } from '../formas'
import type { Cena, MaterialDaPeca, OpcoesDaPeca, Peca } from '../motor'
import { corNoMaterial, pisoDaCor, tomNoMaterial, type TomDaPedra } from '../pedraDeMuralha'

// ---------- as medidas ----------

export const LARGURA = 6
export const ALTURA = 5
export const GRAUS = Math.PI / 180

/** O mostrador: o raio de fora do aro (2,8 casas de ponta a ponta) e o do vidro. */
export const ARO = 1.4
export const VIDRO = 1.22
// O vidro não tem mais chumbos (15/12/2026): o aceso e o avesso saíram inteiros na segunda crítica, e o apagado na
// terceira (as retas e o anel liam como mira de luneta).

/** De onde a luz vem, na tela (para a esquerda e para cima). */
export const LUZ_X = -0.79
export const LUZ_Y = -0.61

/** O ângulo do ponteiro das horas e o do ponteiro dos minutos, em graus (0 = três horas, para a direita). */
export const anguloDasHoras = (hora: number, minuto: number): number => (hora + minuto / 60) * 30 - 90
export const anguloDosMinutos = (minuto: number): number => minuto * 6 - 90

// ---------- as cores (no mármore) ----------

/** O creme das pilastras e do arco, um degrau mais escuro que o da pintura: a pedra é velha e a hora é de fim de tarde. */
const CREME: TomDaPedra = { meio: [0x9a, 0x89, 0x86], claro: [0xc2, 0xb1, 0xa8], escuro: [0x6f, 0x5e, 0x68] }
/** O mesmo creme onde a luz não chega: a face de lado das pilastras, a barriga das molduras. */
const CREME_NA_SOMBRA: TomDaPedra = { meio: [0x6c, 0x5c, 0x67], claro: [0x7e, 0x6d, 0x75], escuro: [0x56, 0x48, 0x56] }
/** A parede malva atrás das pilastras. */
const MALVA: TomDaPedra = { meio: [0x5f, 0x52, 0x60], claro: [0x77, 0x68, 0x74], escuro: [0x4b, 0x3f, 0x4e] }
/** O fundo do arco, marrom de vinho quase sem luz. */
const FUNDO: TomDaPedra = { meio: [0x4a, 0x38, 0x42], claro: [0x61, 0x4a, 0x54], escuro: [0x3f, 0x2f, 0x3a] }
/** O encardido que desce das molduras. */
const SUJO: Rgb = [0x5d, 0x4d, 0x58]
const ESCURO: Rgb = [0x42, 0x33, 0x3f]

export interface TonsDoRelogio {
  readonly creme: TomDaPedra
  readonly sombra: TomDaPedra
  readonly malva: TomDaPedra
  readonly fundo: TomDaPedra
  readonly sujo: Rgb
  readonly escuro: Rgb
  /** O aro, a tampa do eixo e os parafusos (a ferragem escolhida). */
  readonly ferragem: EscalaDeTons
  /** Os ponteiros, os traços das horas e os chumbos: ferro em qualquer ferragem, para a hora ser lida contra o vidro. */
  readonly ferro: EscalaDeTons
}

// ---------- a prancheta ----------

export type Pintar = (x: number, y: number, s: Float32Array, p: Peca) => void

export interface Obra {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  /** Px por casa do desenho: o mostrador cresce com o objeto e continua redondo. */
  readonly g: number
  /** Quanto a pincelada, a junta e a mancha crescem: a raiz do tamanho. A fachada maior não vira maquete aumentada. */
  readonly q: number
  /** Meia largura e meia altura da pegada, em casas do desenho (3 e 2,5 no tamanho de partida). */
  readonly meiaLargura: number
  readonly meiaAltura: number
  readonly tons: TonsDoRelogio
  readonly por: (forma: Forma, pintar: Pintar, opcoes?: OpcoesDaPeca) => void
}

const TELA: MaterialDaPeca = { classe: 'liso', rgb: ESCURO }

/** A prancheta com `g` px por casa do desenho. */
export function novaObra(c: ContextoDoMovel, cena: Cena, g: number): Obra {
  const padrao = materialDaPeca('marmore').rgb
  const { pedra, ferragem } = c.m
  const tons: TonsDoRelogio = {
    creme: tomNoMaterial(CREME, pedra, padrao),
    sombra: tomNoMaterial(CREME_NA_SOMBRA, pedra, padrao),
    malva: tomNoMaterial(MALVA, pedra, padrao),
    fundo: tomNoMaterial(FUNDO, pedra, padrao),
    sujo: corNoMaterial(SUJO, pedra, padrao),
    escuro: pisoDaCor(corNoMaterial(ESCURO, pedra, padrao)),
    ferragem: tonsDe(ferragem.rgb),
    ferro: tonsDe(materialDaPeca('ferro').rgb),
  }
  cena.corDoPiso = tons.escuro
  return {
    c, cena, g, tons,
    q: Math.sqrt(g / c.g),
    meiaLargura: c.hw / g,
    meiaAltura: c.hh / g,
    por(forma, pintar, opcoes = {}) {
      cena.partes.push(c.peca(forma, TELA, { tabua: 0, bisel: 0, contorno: 0.24, semente: 900 + cena.partes.length, ...opcoes, textura: (_u, _v, x, y, p, s) => pintar(x, y, s, p) }))
    },
  }
}

// ---------- as contas baratas (15/12/2026: o parado em 12 x 8 passava do teto de tempo) ----------

/** Quanto (x, y) está fora da caixa `b`, em px (0 dentro dela): nenhuma forma dentro da caixa fica mais perto que isto. */
export function foraDaCaixa(b: Caixa, x: number, y: number): number {
  const dx = x < b[0] ? b[0] - x : x > b[2] ? x - b[2] : 0
  const dy = y < b[1] ? b[1] - y : y > b[3] ? y - b[3] : 0
  return dx === 0 ? dy : dy === 0 ? dx : Math.sqrt(dx * dx + dy * dy)
}

/**
 * O `menos` de `formas.ts` que só mede a forma tirada (`b`) perto dela. Fora da caixa de `b`, a distância até `b` é pelo
 * menos `k` vezes a distância até a caixa, então o máximo das duas contas já é o de `a` e sai o MESMO número, sem medir
 * `b`. `k` = 1 para as formas de distância exata (polígono); menos para as que encolhem a conta (a pedrada, 0,8).
 */
export function menosPerto(a: Forma, b: Forma, k = 1): Forma {
  return {
    b: a.b,
    d(x, y) {
      const da = a.d(x, y)
      const fora = foraDaCaixa(b.b, x, y) * k
      return fora > 0 && da >= -fora ? da : Math.max(da, -b.d(x, y))
    },
  }
}

/**
 * O `poligono` de `formas.ts`, com a mesma conta e o mesmo número, mas cada lado só é medido quando a caixa dele fica
 * mais perto que o lado mais perto já achado (o sinal, dentro ou fora, continua contado em todos). Os polígonos grandes
 * do relógio (as pilastras, os ombros e a capa curva deles, de 10 e 18 pontas) eram a conta mais cara da fachada.
 */
export function poligonoBarato(pontos: readonly Ponto[]): Forma {
  const n = pontos.length
  const X = new Float64Array(n)
  const Y = new Float64Array(n)
  // A caixa de cada lado (do ponto j = i - 1 ao ponto i): x0, y0, x1, y1.
  const C = new Float64Array(n * 4)
  for (let i = 0; i < n; i += 1) {
    X[i] = pontos[i][0]
    Y[i] = pontos[i][1]
  }
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    C[i * 4] = Math.min(X[i], X[j])
    C[i * 4 + 1] = Math.min(Y[i], Y[j])
    C[i * 4 + 2] = Math.max(X[i], X[j])
    C[i * 4 + 3] = Math.max(Y[i], Y[j])
  }
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i < n; i += 1) {
    x0 = Math.min(x0, X[i])
    y0 = Math.min(y0, Y[i])
    x1 = Math.max(x1, X[i])
    y1 = Math.max(y1, Y[i])
  }
  return {
    b: [x0, y0, x1, y1],
    d(x, y) {
      let d = (x - X[0]) * (x - X[0]) + (y - Y[0]) * (y - Y[0])
      let s = 1
      for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
        const ex = X[j] - X[i]
        const ey = Y[j] - Y[i]
        const wx = x - X[i]
        const wy = y - Y[i]
        const k = i * 4
        const cx = x < C[k] ? C[k] - x : x > C[k + 2] ? x - C[k + 2] : 0
        const cy = y < C[k + 1] ? C[k + 1] - y : y > C[k + 3] ? y - C[k + 3] : 0
        if (cx * cx + cy * cy < d) {
          let h = (wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-12)
          h = h < 0 ? 0 : h > 1 ? 1 : h
          const bx = wx - ex * h
          const by = wy - ey * h
          const dd = bx * bx + by * by
          if (dd < d) d = dd
        }
        const c1 = y >= Y[i]
        const c2 = y < Y[j]
        const c3 = ex * wy > ey * wx
        if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s
      }
      return s * Math.sqrt(d)
    },
  }
}

/** Px por casa da fachada inteira: o arco e as pilastras cabem de pé na pegada, sem achatar. */
export function reguaDaFachada(c: ContextoDoMovel): number {
  return Math.min(c.w / LARGURA, c.h / ALTURA)
}
