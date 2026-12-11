/**
 * A VISTA DAS PEÇAS DE PEDRA DO TEMPLO (lote L08 de 24/11/2026), tirada de `piramideEmDegraus.ts` na Fase 3 da
 * arrumação (11/12/2026) sem mudar nada: o giro e a altura, do objeto para a tela (`pontoNaTela`, `polNaTela`,
 * `frenteNaTela`), a entrega da cena desenhada na tela e a textura lida no referencial do objeto. A pirâmide, o topo
 * do templo, a cabeça colossal, o ídolo, a cascata e a ponte sobre pilares usam; `piramideEmDegraus.ts` reexporta.
 */
import { caixa, poligono, type Caixa, type Forma, type Ponto } from '../formas'
import type { Cena, Peca, Textura } from '../motor'
import { desgirarCena } from '../pipaDeitada'
import type { ContextoDoMovel } from '../contexto'

// ---------- a vista: o giro e a altura, do objeto para a tela ----------

/** Os quartos de volta do giro que as duas vistas pintam (`girarCena`). */
export function quartosDoGiroDoTemplo(giro: number): number {
  return ((Math.round(giro / 90) % 4) + 4) % 4
}

/** Para onde a direção (dx, dy) do objeto aponta NA TELA depois de `q` quartos de volta. */
export function naTelaDoTemplo(dx: number, dy: number, q: number): Ponto {
  return q === 1 ? [-dy, dx] : q === 2 ? [-dx, -dy] : q === 3 ? [dy, -dx] : [dx, dy]
}

/** A direção do objeto que cai em (dx, dy) NA TELA (a conta contrária). */
export function doObjetoDoTemplo(dx: number, dy: number, q: number): Ponto {
  return q === 1 ? [dy, -dx] : q === 2 ? [-dx, -dy] : q === 3 ? [-dy, dx] : [dx, dy]
}

/**
 * A VISTA de quem desenha as duas vistas do mesmo jeito: os quartos do giro e o quanto a altura sobe na tela (0 de
 * cima, 1 na 3/4). Tudo é montado NA TELA e devolvido ao objeto por `entregarNaTela` (o motor gira de volta).
 */
export interface VistaDoTemplo {
  readonly q: number
  readonly sobe: number
}

export function vistaDoTemplo(c: Pick<ContextoDoMovel, 'giro' | 'vista'>): VistaDoTemplo {
  return { q: quartosDoGiroDoTemplo(c.giro), sobe: c.vista === 'tres-quartos' ? 1 : 0 }
}

/** O ponto (x, y) do objeto, à altura `z`, NA TELA. */
export function pontoNaTela(v: VistaDoTemplo, x: number, y: number, z = 0): Ponto {
  const [sx, sy] = naTelaDoTemplo(x, y, v.q)
  return [sx, sy - v.sobe * z]
}

/** A caixa (x0, y0)-(x1, y1) do objeto, à altura `z`, NA TELA. */
export function caixaNaTela(v: VistaDoTemplo, x0: number, y0: number, x1: number, y1: number, z = 0): Caixa {
  const [ax, ay] = pontoNaTela(v, x0, y0, z)
  const [bx, by] = pontoNaTela(v, x1, y1, z)
  return [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)]
}

/** O retângulo deitado (x0, y0)-(x1, y1) do objeto, à altura `z`, NA TELA. */
export function retNaTela(v: VistaDoTemplo, x0: number, y0: number, x1: number, y1: number, z = 0, raio = 0): Forma {
  const b = caixaNaTela(v, x0, y0, x1, y1, z)
  return caixa(b[0], b[1], b[2], b[3], raio)
}

export type Ponto3 = readonly [number, number, number]

/** O polígono de cantos (x, y, z) do objeto NA TELA. */
export function polNaTela(v: VistaDoTemplo, pontos: readonly Ponto3[]): Forma {
  return poligono(pontos.map(([x, y, z]) => pontoNaTela(v, x, y, z)))
}

/**
 * A FACE DE PÉ virada para quem olha (a do sul NA TELA) do bloco (x0, y0)-(x1, y1) do objeto, de `z0` a `z1`. De
 * cima ela não tem altura: `null`.
 */
export function frenteNaTela(v: VistaDoTemplo, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number): Forma | null {
  if (!(v.sobe > 0) || !(z1 > z0)) return null
  const b = caixaNaTela(v, x0, y0, x1, y1, 0)
  return caixa(b[0], b[3] - v.sobe * z1, b[2], b[3] - v.sobe * z0)
}

/** Entrega a cena montada NA TELA: sem giro vai como está; girada, volta ao referencial do objeto (`desgirarCena`). */
export function entregarNaTela(v: VistaDoTemplo, tela: Cena, cena: Cena): void {
  if (v.q === 0) {
    cena.partes.push(...tela.partes)
    cena.sombras.push(...tela.sombras)
    if (tela.corDoPiso !== undefined) cena.corDoPiso = tela.corDoPiso
    return
  }
  desgirarCena(tela, v.q, cena)
}

/** O ponto do objeto que uma textura achou (escrito por `paraOObjeto`): sem criar lista a cada pixel. */
export const NO_OBJETO = new Float64Array(2)

/** O ponto (x, y) da tela, de um plano deitado à altura `z`, de volta no referencial do objeto (em `NO_OBJETO`). */
export function paraOObjeto(v: VistaDoTemplo, z: number, x: number, y: number): void {
  const yy = y + v.sobe * z
  if (v.q === 1) {
    NO_OBJETO[0] = yy
    NO_OBJETO[1] = -x
  } else if (v.q === 2) {
    NO_OBJETO[0] = -x
    NO_OBJETO[1] = -yy
  } else if (v.q === 3) {
    NO_OBJETO[0] = -yy
    NO_OBJETO[1] = x
  } else {
    NO_OBJETO[0] = x
    NO_OBJETO[1] = yy
  }
}

/**
 * Uma textura escrita no referencial do OBJETO, para um plano deitado à altura `z` (a água da cascata, o tabuleiro da
 * ponte): recebe o ponto do objeto (x, y) e, depois, o da tela. O desenho gira com o objeto; a luz fica na tela.
 */
export function texNoObjeto(v: VistaDoTemplo, z: number, tex: (x: number, y: number, p: Peca, s: Float32Array, escala: number, sx: number, sy: number) => void): Textura {
  return (_u, _v, sx, sy, p, s, escala) => {
    paraOObjeto(v, z, sx, sy)
    tex(NO_OBJETO[0], NO_OBJETO[1], p, s, escala, sx, sy)
  }
}

/**
 * A luz (o `luz` da peça) de uma face pela normal dela NA TELA, com a luz do app (LUZ_NO_PLANO -0,6, -0,8): a do
 * norte e a do oeste clareiam 12%, a do sul e a do leste escurecem 22%, as de quina ficam no meio.
 */
export function luzDaFaceNaTela(nx: number, ny: number): number {
  const d = -(nx * 0.6 + ny * 0.8) / (Math.hypot(nx, ny) || 1)
  const f = Math.min(1, Math.abs(d) / 0.6)
  return d >= 0 ? 0.12 * f : -0.22 * f
}

/** A direção da sombra do motor no chão, NA TELA. */
export const SOMBRA_NA_TELA: Ponto = [0.79, 0.61]
/** A luz da face de pé virada para quem olha na 3/4 (o espelho de um degrau, a frente de um muro): o `TOM_DA_FRENTE` do motor. */
export const LUZ_DA_FRENTE_DO_TEMPLO = -0.27

export function limitar01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t
}
