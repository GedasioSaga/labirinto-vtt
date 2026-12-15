/**
 * O QUE AS PARTES DO MASTRO DE SINAIS TÊM EM COMUM (14/12/2026): as medidas, os tons e as três formas que só ele usa.
 *
 * O mastro é dito no ESPAÇO (x e y na planta, z para cima, em px do protótipo: 56 px = 1 casa) e as duas vistas saem dele:
 * de cima vale (x, y); na 3/4, (x, y - z). `k` estica tudo junto com a pegada; `kd` (a raiz dele) estica o que é FINO, para
 * o cabo e o rebite de uma peça maior não virarem corda e botão.
 *
 * AS CORES saem dos dois materiais do mestre: o ferro envelhece como o dos canos (`doTubulao/chapa.ts`) e a pintura do
 * mirante, que vem de um tecido, envelhece menos, para continuar vinho e não virar ferro.
 */
import type { Rgb } from '../../../ruido'
import { materialDaPeca, type ContextoDoMovel } from '../contexto'
import { poligono, type Forma, type Ponto } from '../formas'
import { ruido, SOMBRA_X, SOMBRA_Y, type MaterialDaPeca, type Textura } from '../motor'
import { LUZ, naTela, sementeDoObjeto, type Olhar } from '../tubosEmDuasVistas'
import { assentar, enferrujar, degrau, mistura, pintarTom, puxar, tonsDoMetalVelho, vezes, type TonsDoMetal } from '../doTubulao/chapa'
import { casco } from '../daTrelica/ferro'
import { noOlhar, type Ponto3 } from '../doCorpoEmPe/corpo'

/** Meia pegada do protótipo (4 casas de lado). */
const MEIA_PEGADA = 112

/** As alturas, do chão para cima (px do protótipo). */
export const Z = {
  pe: 8,
  colar: 66,
  braco: 106,
  aba: 112,
  piso: 119,
  corrimao: 140,
  telhado: 137,
  cume: 143,
  antena: 156,
  topo: 168,
} as const

/** Os raios, do eixo para fora. */
export const R = { aba: 50.6, piso: 47.4, corrimao: 45, casinha: 16.4, beiral: 19, braco: 100 } as const

/** A cruz gira um pouco, para o braço da frente não tapar a coluna na 3/4. */
export const GIRO_DA_CRUZ = 0.38

export interface TonsDoMastro {
  readonly ferro: TonsDoMetal
  /** A coluna e a sapata: o ferro mais escuro, que é o que dá peso embaixo. */
  readonly coluna: TonsDoMetal
  /** O ferro fino que fica por cima do piso vinho: um tom mais claro, para não sumir nele. */
  readonly ferroFino: TonsDoMetal
  readonly cabo: TonsDoMetal
  /** A antena, de cobre velho: o anel dela não se confunde com o do corrimão, que é do ferro do mestre. */
  readonly antena: TonsDoMetal
  readonly tinta: TonsDoMetal
  readonly tintaClara: TonsDoMetal
}

export interface Obra {
  readonly k: number
  readonly kd: number
  readonly quartos: number
  readonly semente: number
  readonly mastro: MaterialDaPeca
  readonly mirante: MaterialDaPeca
  readonly tons: TonsDoMastro
  /** Um ponto do protótipo, já na escala da pegada e girado com a peça. */
  readonly em: (x: number, y: number, z: number) => Ponto3
  /** O mesmo, dito por ângulo e distância do eixo. */
  readonly noRaio: (a: number, r: number, z: number) => Ponto3
  /** Escreve em `AQUI` o ponto da planta do protótipo que está em (dx, dy) px do eixo na tela. */
  readonly ler: (dx: number, dy: number) => void
}

/** O que `ler` achou (um só, reescrito a cada ponto). */
export const AQUI = { x: 0, y: 0 }

const VELHICE_DA_TINTA: Rgb = [0x3e, 0x32, 0x46]
const VIOLETA_DA_SOMBRA: Rgb = [0x40, 0x34, 0x4c]
const ROSA_DA_LUZ: Rgb = [0xd2, 0xb0, 0xac]

/** A tinta velha, em quatro tons. Ela desbota para o rosa na luz e para o violeta na sombra. */
function tonsDaTinta(mat: MaterialDaPeca, claro: number): TonsDoMetal {
  const meio = vezes(mistura(mat.rgb, VELHICE_DA_TINTA, 0.5), claro)
  return {
    sombra: mistura(vezes(meio, 0.66), VIOLETA_DA_SOMBRA, 0.34),
    meio,
    luz: mistura(vezes(meio, 1.36), ROSA_DA_LUZ, 0.08),
    faixa: mistura(vezes(meio, 1.8), ROSA_DA_LUZ, 0.42),
  }
}

export function novaObra(c: ContextoDoMovel, quartos: number): Obra {
  const k = Math.min(c.hw, c.hh) / MEIA_PEGADA
  const [ax, ay] = naTela(quartos, 1, 0)
  const [bx, by] = naTela(quartos, 0, 1)
  const em = (x: number, y: number, z: number): Ponto3 => [(x * ax + y * bx) * k, (x * ay + y * by) * k, z * k]
  return {
    k,
    kd: Math.sqrt(k),
    quartos,
    semente: sementeDoObjeto(c),
    mastro: c.m.mastro,
    mirante: c.m.mirante,
    tons: {
      ferro: tonsDoMetalVelho(c.m.mastro, 0.9),
      coluna: tonsDoMetalVelho(c.m.mastro, 0.82),
      ferroFino: tonsDoMetalVelho(c.m.mastro, 1.2),
      cabo: tonsDoMetalVelho(c.m.mastro, 1.04),
      antena: tonsDoMetalVelho(materialDaPeca('cobre'), 1.12),
      tinta: tonsDaTinta(c.m.mirante, 0.74),
      tintaClara: tonsDaTinta(c.m.mirante, 0.84),
    },
    em,
    noRaio: (a, r, z) => em(Math.cos(a) * r, Math.sin(a) * r, z),
    ler: (dx, dy) => {
      AQUI.x = (dx * ax + dy * ay) / k
      AQUI.y = (dx * bx + dy * by) / k
    },
  }
}

/** Quanto a sombra de uma coisa anda de lado para cada px que ela está acima da de baixo. */
const ANDA_A_SOMBRA = Math.hypot(SOMBRA_X, SOMBRA_Y)

/** A sombra que uma peça faz na de baixo, pela altura entre as duas (px do protótipo). */
export function sobre(o: Obra, altura: number, forca: number, suave: number): { dist: number; forca: number; suave: number } {
  return { dist: ANDA_A_SOMBRA * altura * o.k, forca, suave: suave * o.k }
}

/** Onde a sombra de um ponto do ar cai no chão. */
export function sombraDe(p: Ponto3): Ponto {
  return [p[0] + SOMBRA_X * p[2], p[1] + SOMBRA_Y * p[2]]
}

/** O contorno na tela de um prisma: o que a tampa e os lados dele cobrem juntos. */
export function silhuetaDoPrisma(planta: readonly Ponto3[], alto: number, olhar: Olhar): Forma {
  return poligono(casco(planta.flatMap((p) => [noOlhar(p, olhar), noOlhar([p[0], p[1], p[2] + alto], olhar)])))
}

export function faceDeitada(planta: readonly Ponto3[], olhar: Olhar): Forma {
  return poligono(planta.map((p) => noOlhar(p, olhar)))
}

/** Um pedaço de aro, de `a0` a `a1` (radianos, `a1` maior), com as pontas redondas. */
export function arco(cx: number, cy: number, raio: number, meia: number, a0: number, a1: number): Forma {
  const meio = (a0 + a1) / 2
  const aberto = (a1 - a0) / 2
  const [mx, my] = [Math.cos(meio), Math.sin(meio)]
  const corte = Math.cos(Math.min(Math.PI, aberto))
  const [x0, y0, x1, y1] = [cx + Math.cos(a0) * raio, cy + Math.sin(a0) * raio, cx + Math.cos(a1) * raio, cy + Math.sin(a1) * raio]
  const R0 = raio + meia
  return {
    b: [cx - R0, cy - R0, cx + R0, cy + R0],
    d(x, y) {
      const [dx, dy] = [x - cx, y - cy]
      const r = Math.sqrt(dx * dx + dy * dy)
      if (dx * mx + dy * my >= corte * r) return Math.abs(r - raio) - meia
      const p = Math.min((x - x0) * (x - x0) + (y - y0) * (y - y0), (x - x1) * (x - x1) + (y - y1) * (y - y1))
      return Math.sqrt(p) - meia
    },
  }
}

/** A pele de um aro de cano deitado: clara no lombo virado para a luz, ferrugem onde a água para. */
export function peleDoAro(cx: number, cy: number, raio: number, meia: number, tons: TonsDoMetal, ferrugem: number): Textura {
  return (_u, _v, X, Y, peca, s) => {
    const [dx, dy] = [X - cx, Y - cy]
    const r = Math.sqrt(dx * dx + dy * dy) || 1
    const de = Math.max(-1, Math.min(1, (r - raio) / meia))
    const alto = Math.sqrt(1 - de * de)
    const direta = de * ((dx * LUZ[0] + dy * LUZ[1]) / r) + alto * LUZ[2]
    pintarTom(tons, direta, s)
    puxar(s, tons.faixa, 0.62 * degrau(0.62, 0.98, direta))
    const velha = degrau(0.02, 0.34, ruido((dx / r) * 4.1 + peca.su, (dy / r) * 4.1 + peca.sv)) * ferrugem
    if (velha > 0.02) enferrujar(s, velha, 0.5, direta)
    assentar(s)
  }
}
