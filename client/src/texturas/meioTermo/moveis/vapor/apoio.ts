/**
 * O QUE AS MÁQUINAS A VAPOR TÊM EM COMUM (29/12/2026, o céu steampunk): o ferro quase preto com o friso de latão, o cano de cobre, o rebite,
 * a boca da fornalha, o registro de volante e a roda dentada pequena, na obra em fatias de `../apoioDaLoja.ts`. Px do protótipo (56 por
 * casa), a origem no meio da peça e o y para baixo.
 *
 * O TUBO e o DOMO são pintados com a luz do cilindro e da cúpula (a conta de `../cano.ts`), e não com o chanfro do motor, que só arredonda
 * a beira.
 *
 * A PEÇA QUE ANDA: `versao` monta de uma vez a imagem inteira, a parte parada e as peças de cima (`../pecasQueMexem.ts`). A sombra de quem
 * gira fica sempre na parte parada, e a tampa (o cilindro que esconde a haste) é uma peça que não anda.
 */
import { noPercurso, type AnimacaoDoMovel } from '../../../../lib/mobilia/animadores'
import { misturar, type Rgb } from '../../../ruido'
import { naPegada } from '../apoioDaCasaEDoHospital'
import { naRepeticao, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, enferrujado, LATAO, porMostrador, puxar } from '../apoioDaTransmissao'
import { G, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { formaDaRoda } from '../engrenagem'
import { anel, barra, cadeia, caixa, elipse, elipseGirada, menos, uniao, type Forma, type Ponto } from '../formas'
import type { MaterialDaPeca } from '../motor'
import type { MovelQueMexe, PecaQueMexe, VaporDoMovel } from '../pecasQueMexem'

export const BRASA: Rgb = [0xa6, 0x56, 0x34]
export const BRASA_CLARA: Rgb = [0xe2, 0x94, 0x4e]
export const AGUA_VIVA: Rgb = [0x5c, 0xbc, 0xce]
export const VIDRO_AMBAR: Rgb = [0xd6, 0xa4, 0x5e]
export const FULIGEM: Rgb = [0x3a, 0x36, 0x36]
export const VERMELHO_DO_REGISTRO: Rgb = [0x9a, 0x4c, 0x40]
export const CARVAO: Rgb = [0x42, 0x40, 0x44]
export const PAPEL_AZUL: Rgb = [0x5a, 0x7a, 0x9a]
/** O vapor de água, claro, e a fumaça do carvão, parda. */
export const COR_DO_VAPOR = 0xe2e0da
export const COR_DA_FUMACA = 0x8f8780

type Cor = Rgb | MaterialDaPeca
export type Desenho = (o: Obra, a: number, b: number, c: ContextoDoMovel) => void

// ---------- a luz do que é redondo ----------

const LUZ_X = -0.62
const LUZ_Y = -0.48
const LUZ_Z = 0.62
const preso = (v: number): number => Math.max(-1, Math.min(1, v))

function clarear(s: Float32Array, quanto: number): void {
  s[0] += quanto
  s[1] += quanto
  s[2] += quanto * 0.86
}

/** A luz de través num tubo: `q` de -1 a 1 (0 no lombo) e `k`, quanto a luz atravessa aquele rumo. */
function luzDoTubo(s: Float32Array, q: number, k: number, forca: number, reflexo: number): void {
  s[3] += forca * (k * q + LUZ_Z * (Math.sqrt(1 - q * q) - 1))
  const lugar = (0.62 * k) / Math.hypot(k, LUZ_Z)
  const polido = (q - lugar) / 0.17
  clarear(s, reflexo * Math.exp(-polido * polido))
}

/** O pincel do tubo que passa pelos pontos, de raio `r`: o trecho mais perto manda. `mais` pinta por cima da luz. */
export function noTubo(pontos: readonly Ponto[], r: number, mais?: Pincel, forca = 0.6, reflexo = 38): Pincel {
  const comprimentos = pontos.map((p, i) => (i === 0 ? 0 : Math.hypot(p[0] - pontos[i - 1][0], p[1] - pontos[i - 1][1]) || 1))
  return (x, y, s, z, topo) => {
    if (topo) {
      // Uma conta por trecho em cada ponto: sem lista nova nem comprimento refeito.
      let perto = Infinity
      let q = 0
      let k = 0
      for (let i = 1; i < pontos.length; i += 1) {
        const l = comprimentos[i]
        const ax = pontos[i - 1][0]
        const ay = pontos[i - 1][1]
        const dx = pontos[i][0] - ax
        const dy = pontos[i][1] - ay
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (l * l)))
        const px = x - ax - t * dx
        const py = y - ay - t * dy
        const longe = Math.hypot(px, py)
        if (longe >= perto) continue
        perto = longe
        q = preso((py * dx - px * dy) / l / r)
        k = (LUZ_Y * dx - LUZ_X * dy) / l
      }
      luzDoTubo(s, q, k, forca, reflexo)
    }
    mais?.(x, y, s, z, topo)
  }
}

/** O pincel da cúpula de raios `rx` e `ry`. */
export function naCupula(cx: number, cy: number, rx: number, ry: number, mais?: Pincel, forca = 0.6, reflexo = 40): Pincel {
  return (x, y, s, z, topo) => {
    if (topo) {
      const [qx, qy] = [(x - cx) / rx, (y - cy) / ry]
      const d = Math.min(1, qx * qx + qy * qy)
      s[3] += forca * (LUZ_X * qx + LUZ_Y * qy + LUZ_Z * (Math.sqrt(1 - d) - 1))
      const [bx, by] = [(qx + 0.36) / 0.24, (qy + 0.3) / 0.24]
      clarear(s, reflexo * Math.exp(-bx * bx - by * by))
    }
    mais?.(x, y, s, z, topo)
  }
}

// ---------- os rebites, numa forma só ----------

/** Uma volta de `quantos` rebites no raio `raio`: a conta é a do mais perto, e não a soma de todos. */
export function rebitesEmRoda(cx: number, cy: number, raio: number, quantos: number, r = 1.2, giro = 0): Forma {
  const passo = (2 * Math.PI) / quantos
  return {
    b: [cx - raio - r, cy - raio - r, cx + raio + r, cy + raio + r],
    d: (x, y) => {
      const a = Math.atan2(y - cy, x - cx) - giro
      const perto = Math.round(a / passo) * passo + giro
      return Math.hypot(x - cx - Math.cos(perto) * raio, y - cy - Math.sin(perto) * raio) - r
    },
  }
}

/** Uma fila de `quantos` rebites de `a` a `b`, contando as duas pontas. */
export function rebitesNaReta([ax, ay]: Ponto, [bx, by]: Ponto, quantos: number, r = 1.2): Forma {
  const [dx, dy] = [bx - ax, by - ay]
  const ultimo = Math.max(1, quantos - 1)
  return {
    b: [Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r],
    d: (x, y) => {
      const t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)
      const i = Math.max(0, Math.min(ultimo, Math.round(t * ultimo))) / ultimo
      return Math.hypot(x - ax - dx * i, y - ay - dy * i) - r
    },
  }
}

/** Como a peça está: a nova brilha, a gasta tem ferrugem e verdete, e a quebrada tem os dois e o estrago dela. */
export type Estado = 'nova' | 'gasta' | 'quebrada'

/** O desgaste por cima da cor da chapa; `null` = a nova não tem. */
export function usoDe(estado: Estado, semente: number): Pincel | undefined {
  return estado === 'nova' ? undefined : enferrujado(estado === 'gasta' ? 0.62 : 0.48, semente)
}

/** Dois pincéis um depois do outro. */
export const juntos = (...pinceis: readonly (Pincel | undefined)[]): Pincel => (x, y, s, z, topo) => { for (const pincel of pinceis) pincel?.(x, y, s, z, topo) }

export function porRebites(o: Obra, forma: Forma, z: number, cor: Cor, n: number, camada = 4): void {
  o.chapa(forma, z + 0.4, cor, n, { camada, bisel: 0.9, contorno: 0.4, metal: 0.4 })
}

/** Os rebites na beira de uma chapa retangular, com `folga` para dentro. */
export function rebitarCaixa(o: Obra, [x0, y0, x1, y1]: readonly [number, number, number, number], z: number, passo: number, cor: Cor, n: number, camada = 3): void {
  const [nx, ny] = [Math.max(2, Math.round((x1 - x0) / passo) + 1), Math.max(2, Math.round((y1 - y0) / passo) + 1)]
  porRebites(o, uniao(rebitesNaReta([x0, y0], [x1, y0], nx), rebitesNaReta([x0, y1], [x1, y1], nx)), z, cor, n, camada)
  porRebites(o, uniao(rebitesNaReta([x0, y0], [x0, y1], ny), rebitesNaReta([x1, y0], [x1, y1], ny)), z, cor, n + 1, camada)
}

// ---------- as peças que se repetem ----------

/** O estrado de chapa: a base da máquina, com a beira erguida e os rebites. */
export function porEstrado(o: Obra, a: number, b: number, cor: Cor, n: number, alto = 5, folga = 2): void {
  const [x, y] = [a - folga, b - folga]
  o.sombra(caixa(-x, -y, x, y, 3), alto)
  o.bloco(caixa(-x, -y, x, y, 3), 0, alto, cor, n, {
    camada: 1, bisel: 1.6, contorno: 0.46, metal: 0.2,
    pincel: (px, py, s, _z, topo) => {
      if (!topo) return
      const naBeira = Math.min(x - Math.abs(px), y - Math.abs(py))
      s[3] -= 0.12 * dentro(5 - naBeira, 1.2)
      // O xadrez da chapa antiderrapante, em traços curtos que se cruzam.
      if (naBeira > 6) {
        const [u, v] = [naRepeticao(px + py, 7) - 3.5, naRepeticao(px - py, 7) - 3.5]
        const lado = (Math.floor((px + py) / 7) + Math.floor((px - py) / 7)) % 2 === 0
        s[3] += 0.09 * dentro(lado ? Math.max(Math.abs(u) - 0.5, Math.abs(v) - 2.2) : Math.max(Math.abs(v) - 0.5, Math.abs(u) - 2.2), 0.8)
      }
    },
  })
  rebitarCaixa(o, [-x + 3.4, -y + 3.4, x - 3.4, y - 3.4], alto, 16, cor, n + 1, 2)
}

interface DoTubulao {
  readonly camada?: number
  readonly mais?: Pincel
  /** A ponta em cúpula, com este tanto do raio para fora. 0 = reta. */
  readonly bojo?: number
}

/** O corpo deitado de um tanque ou cilindro, de um ponto a outro. */
export function porCorpoDeitado(o: Obra, a: Ponto, b: Ponto, r: number, [z0, z1]: Ponto, cor: Cor, n: number, { camada = 3, mais, bojo = 0 }: DoTubulao = {}): void {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0])
  const [co, si, longo] = [Math.cos(ang), Math.sin(ang), Math.hypot(b[0] - a[0], b[1] - a[1])]
  const reto = barra(a[0], a[1], b[0], b[1], 2 * r)
  const forma = bojo === 0 ? reto : uniao(uniao(reto, elipseGirada(a[0], a[1], r * bojo, r, ang)), elipseGirada(b[0], b[1], r * bojo, r, ang))
  o.bloco(forma, z0, z1, cor, n, {
    camada, bisel: 0.8, contorno: 0.44, metal: 0.16, eixo: ang,
    pincel: noTubo([a, b], r, (x, y, s, z, topo) => {
      const u = (x - a[0]) * co + (y - a[1]) * si
      const fora = Math.max(-u, u - longo) / (r * Math.max(0.1, bojo))
      if (topo && bojo > 0 && fora > 0) s[3] -= 0.34 * fora * fora
      mais?.(x, y, s, z, topo)
    }),
  })
}

/** A cinta de um corpo deitado no ponto `u` (0 a 1) do eixo: o anel mais largo, com os rebites. */
export function porCinta(o: Obra, a: Ponto, b: Ponto, u: number, r: number, z: number, cor: Cor, n: number, largura = 5, camada = 4): void {
  const [x, y] = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0])
  const q = o.em(x, y, ang)
  q.bloco(caixa(-largura / 2, -r - 1, largura / 2, r + 1, 0.8), z, z + 1.2, cor, n, { camada, bisel: 0.8, contorno: 0.44, metal: 0.3, pincel: noTubo([[-9, 0], [9, 0]], r + 1, undefined, 0.52, 46) })
  porRebites(q, rebitesNaReta([0, -r * 0.78], [0, r * 0.78], Math.max(3, Math.round(r / 5)), 1), z + 1.2, cor, n + 1, camada)
}

/** O tubo cortado reto nas duas pontas: a cadeia termina em meia bola, e ela apareceria por fora do flange. */
function cortadoReto(pontos: readonly Ponto[], r: number): Forma {
  const tubo = cadeia(pontos, r)
  const ultimo = pontos.length - 1
  const pontas = ([[0, 1], [ultimo, ultimo - 1]] as const).map(([de, para]) => {
    const [[x, y], [px, py]] = [pontos[de], pontos[para]]
    const l = Math.hypot(px - x, py - y) || 1
    return { x, y, dx: (px - x) / l, dy: (py - y) / l }
  })
  return {
    b: tubo.b,
    d: (x, y) => pontas.reduce((d, p) => {
      const [qx, qy] = [x - p.x, y - p.y]
      return Math.hypot(qx, qy) > r * 1.6 ? d : Math.max(d, -(qx * p.dx + qy * p.dy))
    }, tubo.d(x, y)),
  }
}

/** O cano por uma fila de pontos, com o flange em cada ponta. */
export function porCanoFino(o: Obra, pontos: readonly Ponto[], r: number, z: number, cor: Cor, n: number, { camada = 4, flanges = true }: { camada?: number; flanges?: boolean } = {}): void {
  o.bloco(flanges ? cortadoReto(pontos, r) : cadeia(pontos, r), z, z + r * 1.4, cor, n, { camada, bisel: 0.6, contorno: 0.42, pincel: noTubo(pontos, r, undefined, 0.58, 44) })
  if (!flanges) return
  const ultimo = pontos.length - 1
  for (const [i, [de, para]] of ([[0, 1], [ultimo, ultimo - 1]] as const).entries()) {
    const ang = Math.atan2(pontos[para][1] - pontos[de][1], pontos[para][0] - pontos[de][0])
    o.em(pontos[de][0], pontos[de][1], ang).bloco(caixa(-1.6, -r - 2, 2, r + 2, 0.8), z, z + r * 1.4 + 1, cor, n + 1 + i, { camada, bisel: 0.7, contorno: 0.44, pincel: noTubo([[-5, 0], [5, 0]], r + 2, undefined, 0.5, 44) })
  }
}

/** O registro: o volante de aro gasto, com os raios e o cubo, em cima do que houver. */
export function porRegistro(o: Obra, x: number, y: number, r: number, z: number, n: number, { cor = VERMELHO_DO_REGISTRO, camada = 6, giro = 0.35 }: { cor?: Cor; camada?: number; giro?: number } = {}): void {
  const q = o.em(x, y, giro)
  q.bloco(elipse(0, 0, 2.6, 2.6), z - 4, z, LATAO, n, { camada, contorno: 0.4 })
  const raios = uniao(barra(-r + 1, 0, r - 1, 0, 2), barra(0, -r + 1, 0, r - 1, 2))
  q.chapa(raios, z, cor, n + 1, { camada, bisel: 0.7, contorno: 0.42 })
  q.bloco(anel(0, 0, r, r, r - 2.6, r - 2.6), z, z + 1.8, cor, n + 2, { camada, bisel: 1, contorno: 0.46 })
  q.bloco(elipse(0, 0, 2.2, 2.2), z, z + 2.6, LATAO, n + 3, { camada, bisel: 1, contorno: 0.44 })
}

export function porManometro(o: Obra, x: number, y: number, r: number, z: number, n: number, rumo = -1, camada = 6): void {
  o.em(x, y).bloco(elipse(0, 0, r + 1.4, r + 1.4), z - 2, z, LATAO, n, { camada, contorno: 0.4 })
  porMostrador(o, x, y, r, z, n + 1, { rumo, camada })
}

/** A boca da fornalha vista de cima e de frente: a moldura de ferro, a brasa funda e as três barras da grelha. */
export function porFornalha(o: Obra, x: number, y: number, [mx, my]: Ponto, z: number, cor: Cor, n: number, { acesa = true, camada = 5 }: { acesa?: boolean; camada?: number } = {}): void {
  const q = o.em(x, y)
  q.bloco(caixa(-mx - 4, -my - 4, mx + 4, my + 4, 4), z, z + 3, cor, n, { camada, bisel: 1.4, contorno: 0.48, metal: 0.24 })
  q.chapa(caixa(-mx, -my, mx, my, 2.4), z + 3.2, acesa ? BRASA : FULIGEM, n + 1, {
    camada, contorno: 0.5, bisel: 0.2,
    pincel: (px, py, s) => {
      const d = Math.hypot(px / mx, py / my)
      if (acesa) puxar(s, BRASA_CLARA, Math.max(0, 1 - d * 1.05))
      s[3] -= 0.1 + 0.16 * Math.max(0, d - 0.5)
    },
  })
  for (const [i, t] of [-0.5, 0, 0.5].entries()) q.bloco(caixa(t * mx - 1.1, -my, t * mx + 1.1, my, 0.6), z + 3.2, z + 4.4, cor, n + 2 + i, { camada, bisel: 0.6, contorno: 0.4 })
}

/** A janela âmbar: o vidro redondo aceso por dentro, com o aro de latão parafusado. */
export function porVigia(o: Obra, x: number, y: number, r: number, z: number, n: number, { camada = 6, vidro = VIDRO_AMBAR }: { camada?: number; vidro?: Rgb } = {}): void {
  const q = o.em(x, y)
  q.bloco(elipse(0, 0, r, r), z, z + 1.6, LATAO, n, { camada, bisel: 1, contorno: 0.46, metal: 0.4 })
  q.chapa(elipse(0, 0, r - 2.4, r - 2.4), z + 1.8, vidro, n + 1, { camada, contorno: 0.4, pincel: naCupula(0, 0, r - 2.4, r - 2.4, undefined, 0.3, 44) })
  porRebites(q, rebitesEmRoda(0, 0, r - 1.2, 8, 0.7), z + 1.6, LATAO, n + 2, camada)
}

/** Uma roda dentada de enfeite, deitada na peça. */
export function porRodinha(o: Obra, x: number, y: number, dentes: number, modulo: number, z: number, cor: Cor, n: number, { camada = 5, fase = 0, raios = 5 }: { camada?: number; fase?: number; raios?: number } = {}): void {
  const [fora, dentroDoAro] = [(modulo * dentes) / 2 - 2.6 * modulo, 0.24 * modulo * dentes]
  let vazado: Forma | null = null
  for (let i = 0; i < raios && fora - dentroDoAro > 1.6; i += 1) {
    const a = fase + ((i + 0.5) * 2 * Math.PI) / raios
    const meio = (fora + dentroDoAro) / 2
    const furo = elipseGirada(Math.cos(a) * meio, Math.sin(a) * meio, (fora - dentroDoAro) / 2, Math.min((fora - dentroDoAro) / 2, (meio * Math.PI) / raios * 0.66), a)
    vazado = vazado === null ? furo : uniao(vazado, furo)
  }
  const roda = formaDaRoda({ cx: 0, cy: 0, dentes, modulo, fase, perfil: 'reto' }, 1)
  const q = o.em(x, y)
  q.bloco(vazado === null ? roda : menos(roda, vazado), z, z + 2.4, cor, n, { camada, bisel: 1, contorno: 0.46, metal: 0.36, pincel: (px, py, s, _z, topo) => { if (topo) s[3] += 0.1 * dentro((modulo * dentes) / 2 - Math.hypot(px, py), 2) } })
  const cubo = Math.max(2.2, dentroDoAro * 0.7)
  q.bloco(elipse(0, 0, cubo, cubo), z + 2.4, z + 4, cor, n + 1, { camada, bisel: 1, contorno: 0.42, metal: 0.4 })
  q.chapa(elipse(0, 0, cubo * 0.4, cubo * 0.4), z + 4.2, FULIGEM, n + 2, { camada, contorno: 0.3 })
}

/** O estrago: a rachadura por uma fila de pontos, escura no fundo e clara na beira da chapa aberta. */
export function porRachadura(o: Obra, pontos: readonly Ponto[], z: number, n: number, { camada = 6, r = 1.5, fundo = FULIGEM }: { camada?: number; r?: number; fundo?: Rgb } = {}): void {
  o.chapa(cadeia(pontos, r + 1), z + 0.2, misturar(fundo, [0xb0, 0xa8, 0x9c], 0.62), n, { camada, contorno: 0.3 })
  o.chapa(cadeia(pontos, r), z + 0.4, fundo, n + 1, { camada, contorno: 0.5 })
}

/** A sombra de uma peça alta por cima de outra, pintada: a do chão não aparece em cima da máquina. */
export function porSombraEmCima(o: Obra, forma: Forma, z: number, n: number, camada: number, forca = 0.34): void {
  o.chapa(forma, z + 0.2, [0x1a, 0x1c, 0x22], n, { camada, alfa: forca, contorno: 0, bisel: 0, suave: 2.6 })
}

/** O óleo escorrido no chão, ralo e sem borda. */
export function porOleo(o: Obra, x: number, y: number, r: number, n: number): void {
  o.chapa(uniao(elipse(x, y, r, r * 0.7), elipse(x + r * 0.7, y + r * 0.34, r * 0.5, r * 0.36)), 0.2, [0x34, 0x30, 0x2e], n, { camada: 1, alfa: 0.3, contorno: 0, suave: 2.4 })
}

// ---------- a máquina que anda ----------

export interface PecaDaVersao {
  readonly desenhar: Desenho
  readonly animacao: AnimacaoDoMovel
  readonly sentido?: 1 | -1
  readonly efeito?: PecaQueMexe['efeito']
}

/** Uma versão da máquina: a imagem inteira e, se ela anda ou solta vapor, as peças e a nuvem. */
export interface VersaoDaMaquina {
  readonly inteira: MontarMovel
  readonly mexe: MovelQueMexe | null
  readonly vapor: VaporDoMovel | null
}
/** As versões de uma máquina pelo id gravado; a primeira é a de fábrica. */
export type VersoesDaMaquina = Readonly<Record<string, VersaoDaMaquina>>

interface DaVersao {
  readonly pecas?: readonly PecaDaVersao[]
  /** De onde sai a nuvem, em px do desenho; `fumaca` = a da chaminé, parda e mais lenta, ou `'escura'`, a do que queima. */
  readonly vapor?: { readonly x: number; readonly y: number; readonly fumaca?: true | 'escura'; /** O vapor grosso, que sobe em coluna. */ readonly coluna?: true }
}

/** A fumaça de pano, óleo e madeira queimando: a parda some na grama. */
const COR_DA_FUMACA_ESCURA = 0x3f3a37
const DENSA_DA_ESCURA = 1.5
const VOLTA_DO_VAPOR_MS = 3600
const VOLTA_DA_FUMACA_MS = 5200

/** A pegada de fábrica e um jeito de dizer "gira em volta deste ponto" na régua dela. */
export function naMedida(largura: number, altura: number) {
  const pivo = (x: number, y: number): { x: number; y: number } => ({ x: 0.5 + x / (largura * G), y: 0.5 + y / (altura * G) })
  const escala = { largura, altura }
  return {
    gira: (x: number, y: number, segundos: number): AnimacaoDoMovel => ({ animador: 'girar', pivo: pivo(x, y), periodoMs: segundos * 1000 }),
    tremula: (x: number, y: number, segundos: number, graus: number): AnimacaoDoMovel => ({ animador: 'oscilar', pivo: pivo(x, y), periodoMs: segundos * 1000, amplitudeGraus: graus }),
    anda: (x: number, y: number, segundos: number, parte = 0): AnimacaoDoMovel => ({ animador: 'vaiEVem', pivo: { x: 0.5, y: 0.5 }, periodoMs: segundos * 1000, curso: { x: x / (largura * G), y: y / (altura * G), parte } }),
    /** A volta fechada pelos pontos (px do desenho, à mesma distância um do outro): a peça é desenhada no ponto `parte` (0 a 1) dela. */
    percorre: (pontos: readonly Ponto[], segundos: number, parte: number, vira: boolean): AnimacaoDoMovel => {
      const daVolta = pontos.map(([x, y]) => pivo(x, y))
      const { x, y } = noPercurso(daVolta, parte)
      return { animador: 'percurso', pivo: { x, y }, periodoMs: segundos * 1000, percurso: { pontos: daVolta, parte, vira } }
    },
    /** A haste do motor: o eixo da roda, o raio do pino e o comprimento dela. */
    biela: (eixo: Ponto, raio: number, haste: number, segundos: number, peca: 'haste' | 'cruzeta'): AnimacaoDoMovel => ({
      animador: 'biela', pivo: pivo(eixo[0] + raio + (peca === 'haste' ? 0 : haste), eixo[1]), periodoMs: segundos * 1000, biela: { raio: raio / (largura * G), haste: haste / (largura * G), peca },
    }),
    versao(parada: Desenho, { pecas = [], vapor }: DaVersao = {}): VersaoDaMaquina {
      return {
        inteira: naPegada(largura, altura, (o, a, b, c) => { parada(o, a, b, c); for (const peca of pecas) peca.desenhar(o, a, b, c) }),
        mexe: pecas.length === 0 ? null : { parada: naPegada(largura, altura, parada), pecas: pecas.map(({ desenhar, animacao, sentido = 1, efeito }) => ({ montar: naPegada(largura, altura, desenhar), animacao, sentido, escala, ...(efeito === undefined ? {} : { efeito }) })) },
        vapor: vapor === undefined ? null : {
          animacao: { animador: 'vapor', pivo: pivo(vapor.x, vapor.y), periodoMs: vapor.fumaca === undefined ? VOLTA_DO_VAPOR_MS : VOLTA_DA_FUMACA_MS },
          escala, cor: vapor.fumaca === undefined ? COR_DO_VAPOR : vapor.fumaca === 'escura' ? COR_DA_FUMACA_ESCURA : COR_DA_FUMACA, efeito: vapor.fumaca === undefined ? 'vapor' : 'fumaca', ...(vapor.fumaca === 'escura' ? { densa: DENSA_DA_ESCURA, coluna: true as const } : vapor.coluna === true ? { densa: DENSA_DA_ESCURA, coluna: true as const, clara: true as const } : {}),
        },
      }
    },
  }
}
