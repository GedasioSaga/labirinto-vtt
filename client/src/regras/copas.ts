/**
 * A COPA DA ÁRVORE (22/12/2026, item 20): quais carimbos cobrem o que está embaixo, onde fica a copa de cada um e o
 * pedaço dela que abre em volta da ficha. Pura: a mesma no editor e na tela do jogador (`pixi/copas/`).
 */
import { ehTipoImportado } from '../lib/carimbos'
import type { Carimbo, RegionPoint } from '../types/map'
import { cortarPelaJanela } from './olharParaBaixo'

/** A copa em frações do tamanho do carimbo, a partir do ponto dele. */
export interface FormaDaCopa {
  readonly cx: number
  readonly cy: number
  readonly raio: number
}

/** A árvore desenhada de lado: o ponto é o pé do tronco e a copa fica acima dele. */
const DE_LADO: FormaDaCopa = { cx: 0, cy: -0.5, raio: 0.5 }
/** A vista de cima: o ponto é o meio. A fechada enche o quadro; a aberta tem braços e vãos, e quase encosta na beira. */
const FECHADA: FormaDaCopa = { cx: 0, cy: 0, raio: 0.48 }
const ABERTA: FormaDaCopa = { cx: 0, cy: 0, raio: 0.44 }
const DO_IMPORTADO: FormaDaCopa = { cx: 0, cy: 0, raio: 0.5 }

const todas = (forma: FormaDaCopa, tipos: readonly string[]): Record<string, FormaDaCopa> => Object.fromEntries(tipos.map((tipo) => [tipo, forma]))

/**
 * As espécies que são copa sem o mestre dizer nada. Árvore nova entra aqui com a forma dela; sem linha, é carimbo de
 * chão. De fora de propósito: `arvore-morta` e `arvore-de-ossos` (sem folha, não cobrem nada), arbusto e capim.
 */
export const ESPECIES_DE_COPA: Readonly<Record<string, FormaDaCopa>> = {
  ...todas(DE_LADO, [
    'pinheiro', 'pinheiro-nevado', 'arvore', 'arvore-redonda', 'palmeira', 'betula', 'cerejeira', 'mangue', 'palmeira-de-selva', 'carvalho', 'bananeira',
    'bambuzal', 'tamareira', 'macieira', 'arvore-de-outono', 'arvore-de-doces', 'arvore-congelada', 'salgueiro', 'cogumelo-gigante', 'araucaria',
    'ipe-roxo', 'ipe-amarelo',
  ]),
  ...todas(FECHADA, [
    'copa-redonda', 'copa-redonda-oliva', 'copa-redonda-aneis', 'copa-redonda-meia-luz', 'copa-redonda-outono', 'copa-redonda-outono-mostarda',
    'copa-redonda-outono-vermelha', 'copa-redonda-nevada', 'copa-redonda-nevada-pouca', 'copa-redonda-geada',
  ]),
  ...todas(ABERTA, [
    'copa-aberta', 'copa-aberta-oliva', 'copa-aberta-outono', 'copa-aberta-outono-mostarda', 'copa-aberta-outono-vermelha', 'copa-aberta-outono-rala',
    'copa-aberta-nevada', 'copa-aberta-nevada-pouca', 'copa-aberta-nevada-coberta',
  ]),
}

const daEspecie = (tipo: string): FormaDaCopa | undefined => (Object.hasOwn(ESPECIES_DE_COPA, tipo) ? ESPECIES_DE_COPA[tipo] : undefined)

/** Este carimbo cobre o que está embaixo? A escolha do mestre vence o que a espécie diz. */
export function ehCopa(c: Pick<Carimbo, 'tipo' | 'copa'>): boolean {
  return c.copa ?? daEspecie(c.tipo) !== undefined
}

/** O círculo que a copa cobre, em px do mapa; `null` no carimbo que não é copa. */
export function areaDaCopa(c: Pick<Carimbo, 'tipo' | 'x' | 'y' | 'tamanho' | 'copa'>): { x: number; y: number; raio: number } | null {
  if (!ehCopa(c)) return null
  const forma = daEspecie(c.tipo) ?? (ehTipoImportado(c.tipo) ? DO_IMPORTADO : DE_LADO)
  return { x: c.x + forma.cx * c.tamanho, y: c.y + forma.cy * c.tamanho, raio: forma.raio * c.tamanho }
}

/** As fichas debaixo de alguma copa. `folga` (px): o corpo da ficha que já encosta na copa conta como debaixo dela. */
export function fichasSobAsCopas<F extends { readonly x: number; readonly y: number }>(fichas: readonly F[], copas: readonly Carimbo[], folga = 0): F[] {
  if (fichas.length === 0) return []
  const areas = copas.flatMap((c) => areaDaCopa(c) ?? [])
  return fichas.filter((f) => areas.some((a) => (f.x - a.x) ** 2 + (f.y - a.y) ** 2 <= (a.raio + folga) ** 2))
}

/** Lados do círculo da clareira: com 32, a corda fica a menos de 0,5% do raio, e a beira macia do desenho a esconde. */
const LADOS_DO_CIRCULO = 32

/**
 * A CLAREIRA: o círculo de `raioPx` em volta da ficha, cortado pelo que ela enxerga (um pedaço por polígono da visão).
 * Fora da visão nada abre. Sem `visao` (o editor, onde o mestre vê tudo), o círculo inteiro.
 */
export function clareiraDaCopa(centro: RegionPoint, raioPx: number, visao?: readonly (readonly RegionPoint[])[]): RegionPoint[][] {
  if (!(raioPx > 0)) return []
  const circulo = Array.from({ length: LADOS_DO_CIRCULO }, (_, i) => {
    const a = (i / LADOS_DO_CIRCULO) * Math.PI * 2
    return { x: centro.x + Math.cos(a) * raioPx, y: centro.y + Math.sin(a) * raioPx }
  })
  if (visao === undefined) return [circulo]
  return visao.filter((anel) => anel.length >= 3).map((anel) => cortarPelaJanela(anel, circulo)).filter((pedaco) => pedaco.length >= 3)
}
