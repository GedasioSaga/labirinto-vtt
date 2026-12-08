import type { RegionPoint } from '../../types/map'
import { naBordaDoMapa, type RetanguloDoMapa } from './pincel'

/**
 * CÍRCULO DE ÁGUA E RIO RETO (pedidos de 08/12/2026, `docs/design/agua-niveis/PLANO.md` §9b):
 * as contas puras dos gestos novos da ferramenta Água (`pixi/aguaNoEditor.ts`).
 *
 * - LAGO REDONDO (lago e mar, forma "Círculo"): arrastar de um canto ao outro
 *   nasce a água oval que cabe na caixa; com Shift, redonda perfeita (o lado
 *   maior manda), como o retângulo dos programas de desenho.
 * - ANEL DE RIO (rio, forma "Círculo"): arrastar do centro para fora nasce o
 *   rio fechado em volta, no raio do arrasto. O último ponto repete o
 *   primeiro (`Agua.anel`), para a regra, o recorte e o app antigo verem o
 *   anel inteiro.
 * - RIO RETO (Ctrl no traço à mão): do ponto onde o Ctrl foi apertado até o
 *   cursor, o traço sai reto, com um ponto a cada passo (a curva suave pelos
 *   pontos não encurva uma reta cheia de pontos alinhados).
 */

/** Pontos de controle da água redonda: a curva suave por eles fica redonda sem bolinha demais. */
export const PONTOS_DO_CIRCULO = 24

function elipse(cx: number, cy: number, rx: number, ry: number, n: number): RegionPoint[] {
  const pontos: RegionPoint[] = []
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2
    pontos.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry })
  }
  return pontos
}

/**
 * A caixa do arrasto do lago redondo: de `de` a `ate`, e com `redonda` o lado
 * maior vale para os dois (no rumo do arrasto). `null` = fina demais
 * (`minimo` px de mundo), que vale como clique.
 */
export function caixaDoCirculo(de: RegionPoint, ate: RegionPoint, redonda: boolean, minimo: number): { cx: number; cy: number; rx: number; ry: number } | null {
  let dx = ate.x - de.x
  let dy = ate.y - de.y
  if (redonda) {
    const lado = Math.max(Math.abs(dx), Math.abs(dy))
    dx = Math.sign(dx || 1) * lado
    dy = Math.sign(dy || 1) * lado
  }
  if (Math.abs(dx) < minimo || Math.abs(dy) < minimo) return null
  return { cx: de.x + dx / 2, cy: de.y + dy / 2, rx: Math.abs(dx) / 2, ry: Math.abs(dy) / 2 }
}

/** O contorno do lago (ou mar) redondo do arrasto, cada ponto preso à borda do mapa; `null` = fino demais. */
export function aguaRedonda(de: RegionPoint, ate: RegionPoint, redonda: boolean, minimo: number, borda: RetanguloDoMapa | null): RegionPoint[] | null {
  const caixa = caixaDoCirculo(de, ate, redonda, minimo)
  if (caixa === null) return null
  return elipse(caixa.cx, caixa.cy, caixa.rx, caixa.ry, PONTOS_DO_CIRCULO).map((p) => naBordaDoMapa(p, borda))
}

/**
 * O menor raio do anel (px de mundo): o miolo de terra tem de sobrar dentro
 * do rio (metade da largura de cada lado, mais meia casa de ilha).
 */
export function raioMinimoDoAnel(larguraEmPx: number, grid: number): number {
  return larguraEmPx / 2 + grid / 2
}

/**
 * O traço do ANEL de rio: centro em `centro`, raio até `ate`, no sentido do
 * relógio da tela (a correnteza dá a volta por aí), fechado (o último repete o
 * primeiro). `null` = raio menor que `minimo`.
 */
export function anelDoRio(centro: RegionPoint, ate: RegionPoint, minimo: number, borda: RetanguloDoMapa | null): RegionPoint[] | null {
  const raio = Math.hypot(ate.x - centro.x, ate.y - centro.y)
  if (raio < minimo) return null
  const volta = elipse(centro.x, centro.y, raio, raio, PONTOS_DO_CIRCULO).map((p) => naBordaDoMapa(p, borda))
  return [...volta, { ...volta[0] }]
}

/**
 * RIO RETO COM CTRL: o traço da mão até o ponto `ancora` (onde o Ctrl foi
 * apertado) e, dali, a reta até `ate`, com um ponto a cada `passo` px.
 */
export function tracoComReta(bruto: readonly RegionPoint[], ancora: number, ate: RegionPoint, passo: number): RegionPoint[] {
  const ate0 = Math.min(Math.max(0, ancora), bruto.length - 1)
  const base = bruto.slice(0, ate0 + 1)
  const de = base[base.length - 1]
  if (de === undefined) return [{ x: ate.x, y: ate.y }]
  const comprimento = Math.hypot(ate.x - de.x, ate.y - de.y)
  const passos = passo > 0 ? Math.max(1, Math.ceil(comprimento / passo)) : 1
  const reta: RegionPoint[] = []
  for (let i = 1; i <= passos; i += 1) {
    const t = i / passos
    reta.push({ x: de.x + (ate.x - de.x) * t, y: de.y + (ate.y - de.y) * t })
  }
  return [...base, ...reta]
}
