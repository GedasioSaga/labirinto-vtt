/**
 * A COPA DA ÁRVORE (22/12/2026, item 20): quais carimbos cobrem o que está embaixo, onde fica a copa de cada um e o
 * pedaço dela que abre em volta da ficha. Pura: a mesma no editor e na tela do jogador (`pixi/copas/`).
 */
import { ehTipoImportado } from '../lib/carimbos'
import { pointInPolygonInclusive } from '../lib/roomNesting'
import type { Carimbo, RegionPoint } from '../types/map'
import type { CoberturasDoMapa } from '../types/mapa/coberturas'
import { ANDAR_DO_CARIMBO, andarDoCarimbo, carimboDeCima, estaNoAr } from './carimbosDeCima'
import { cortarPelaJanela } from './olharParaBaixo'

/** A copa em frações do tamanho do carimbo, a partir do ponto dele. */
export interface FormaDaCopa {
  readonly cx: number
  readonly cy: number
  readonly raio: number
}

/**
 * O carimbo desenhado de lado que o mestre marcou como copa: o ponto é o pé, e a folhagem fica acima dele. A grama ao lado
 * do pé fica de fora. As árvores da casa têm a forma medida, em `ARVORES_DE_LADO`.
 */
const DE_LADO: FormaDaCopa = { cx: 0, cy: -0.5, raio: 0.4 }
/** A vista de cima: o ponto é o meio, e a folhagem quase encosta na beira do quadro. */
const DE_CIMA: FormaDaCopa = { cx: 0, cy: 0, raio: 0.46 }
const DO_IMPORTADO: FormaDaCopa = { cx: 0, cy: 0, raio: 0.5 }

const folhagem = (cy: number, raio: number, cx = 0): FormaDaCopa => ({ cx, cy, raio })

/**
 * As árvores desenhadas de lado que são copa sem o mestre dizer nada, com o círculo que mais cobre folha e menos grama,
 * medido no desenho nos 8 giros: 80% ou mais dele é folha, menos no bambuzal e nas copas ralas (as palmeiras, a tamareira
 * e a araucária). Um círculo só, do pé ao alto, sumia com quem estava na grama ao lado do tronco. De fora de propósito:
 * `arvore-morta` e `arvore-de-ossos` (sem folha, não cobrem nada), arbusto e capim. As vistas de cima já dizem que são copa
 * na tabela delas (`andar: 'copa'`, `carimbos/pintados/tabela.ts`): espécie nova de lá entra aqui sozinha.
 */
const ARVORES_DE_LADO: ReadonlyMap<string, FormaDaCopa> = new Map([
  ['pinheiro', folhagem(-0.3, 0.26)],
  ['pinheiro-nevado', folhagem(-0.3, 0.26)],
  ['arvore', folhagem(-0.64, 0.4)],
  ['arvore-redonda', folhagem(-0.46, 0.42)],
  ['palmeira', folhagem(-0.76, 0.16, 0.06)],
  ['betula', folhagem(-0.68, 0.34)],
  ['cerejeira', folhagem(-0.68, 0.36)],
  ['mangue', folhagem(-0.7, 0.36)],
  ['palmeira-de-selva', folhagem(-0.66, 0.24)],
  ['carvalho', folhagem(-0.6, 0.5)],
  ['bananeira', folhagem(-0.54, 0.42)],
  ['bambuzal', folhagem(-0.48, 0.36)],
  ['tamareira', folhagem(-0.64, 0.16)],
  ['macieira', folhagem(-0.58, 0.4)],
  ['arvore-de-outono', folhagem(-0.68, 0.42)],
  ['arvore-de-doces', folhagem(-0.7, 0.4)],
  ['arvore-congelada', folhagem(-0.64, 0.4)],
  ['salgueiro', folhagem(-0.54, 0.44)],
  ['cogumelo-gigante', folhagem(-0.54, 0.42)],
  ['araucaria', folhagem(-0.88, 0.26, -0.06)],
  ['ipe-roxo', folhagem(-0.64, 0.34)],
  ['ipe-amarelo', folhagem(-0.64, 0.34)],
])

function daEspecie(tipo: string): FormaDaCopa | undefined {
  const deLado = ARVORES_DE_LADO.get(tipo)
  if (deLado !== undefined) return deLado
  return andarDoCarimbo(tipo) === ANDAR_DO_CARIMBO.copa ? DE_CIMA : undefined
}

/** Este carimbo cobre o que está embaixo? A escolha do mestre vence o que a espécie diz. */
export function ehCopa(c: Pick<Carimbo, 'tipo' | 'copa'>): boolean {
  return c.copa ?? daEspecie(c.tipo) !== undefined
}

/** O círculo que a copa cobre, em px do mapa; `null` no carimbo que não é copa. */
export function areaDaCopa(c: Pick<Carimbo, 'tipo' | 'x' | 'y' | 'tamanho' | 'copa'>): { x: number; y: number; raio: number } | null {
  if (!ehCopa(c)) return null
  // O que virou copa pela mão do mestre: a imagem importada e a peça vista de cima têm o ponto no meio; o resto, no pé.
  const forma = daEspecie(c.tipo) ?? (ehTipoImportado(c.tipo) ? DO_IMPORTADO : carimboDeCima(c.tipo) !== undefined ? DE_CIMA : DE_LADO)
  return { x: c.x + forma.cx * c.tamanho, y: c.y + forma.cy * c.tamanho, raio: forma.raio * c.tamanho }
}

/** As fichas debaixo de alguma copa. `folga` (px): o corpo da ficha que já encosta na copa conta como debaixo dela. */
export function fichasSobAsCopas<F extends { readonly x: number; readonly y: number }>(fichas: readonly F[], copas: readonly Carimbo[], folga = 0): F[] {
  if (fichas.length === 0) return []
  const areas = copas.flatMap((c) => areaDaCopa(c) ?? [])
  return fichas.filter((f) => areas.some((a) => (f.x - a.x) ** 2 + (f.y - a.y) ** 2 <= (a.raio + folga) ** 2))
}

/** Em casas, do lado da casa: o corpo da ficha que já encosta na folhagem abre a copa antes de o meio dela entrar. */
export const FOLGA_DA_FICHA = 0.3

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

interface CopaNoMapa {
  readonly carimbo: Carimbo
  readonly x: number
  readonly y: number
  readonly raio: number
}

/** As copas de cada lista, guardadas pela própria lista (imutável): o recorte pergunta a cada passo de cada jogadora. */
const copasPorLista = new WeakMap<readonly Carimbo[], readonly CopaNoMapa[]>()

function copasDaLista(carimbos: readonly Carimbo[]): readonly CopaNoMapa[] {
  let copas = copasPorLista.get(carimbos)
  if (copas === undefined) {
    copas = carimbos.flatMap((carimbo) => {
      // A nuvem e o facho passam por cima de tudo e não abrem: não são folhagem (`pixi/copas/carimbosComCopas.ts`).
      const area = estaNoAr(carimbo.tipo) ? null : areaDaCopa(carimbo)
      return area === null ? [] : [{ carimbo, ...area }]
    })
    copasPorLista.set(carimbos, copas)
  }
  return copas
}

export interface OlharSobACopa {
  readonly copa: CoberturasDoMapa['copa']
  readonly carimbos: readonly Carimbo[] | undefined
  readonly grid: number
  /** As fichas de quem olha: só elas abrem a copa. */
  readonly fichas: readonly RegionPoint[]
  /** O que elas enxergam, como em `clareiraDaCopa`. Ausente = a clareira conta inteira. */
  readonly visao?: readonly (readonly RegionPoint[])[]
  /** A copa chega a quem olha? A que não chega não é desenhada na tela dela, então não esconde nada. Ausente = chegam todas. */
  readonly chega?: (copa: Carimbo) => boolean
}

/**
 * O ponto está debaixo de FOLHAGEM FECHADA para quem olha? É a mesma copa e a mesma clareira do desenho
 * (`fichasSobAsCopas`, `clareiraDaCopa`), feitas pergunta por ponto. Vale com as copas ligadas, esconda ela as fichas ou
 * não: o que a folha cobre no chão (baú, item, porta) não responde ao toque nem ganha selo
 * (`player/vista/copasNaCena.ts`). `null` = nesta cena não há copa por cima de nada.
 */
export function folhagemFechadaPara(olhar: OlharSobACopa): ((ponto: RegionPoint) => boolean) | null {
  const { copa, carimbos, grid, fichas, visao } = olhar
  if (copa?.ligada !== true || carimbos === undefined) return null
  const todas = copasDaLista(carimbos)
  if (todas.length === 0) return null
  const chegam = new Map<Carimbo, boolean>()
  const chega = (c: Carimbo): boolean => {
    let resposta = chegam.get(c)
    if (resposta === undefined) chegam.set(c, (resposta = olhar.chega?.(c) ?? true))
    return resposta
  }
  const sobCopa = (p: RegionPoint, folga: number): boolean => todas.some((c) => (p.x - c.x) ** 2 + (p.y - c.y) ** 2 <= (c.raio + folga) ** 2 && chega(c.carimbo))
  const folga = FOLGA_DA_FICHA * grid
  const raio = copa.clareira * grid
  // Só na primeira copa de verdade: quase todo ponto perguntado está fora de todas.
  let abrem: readonly RegionPoint[] | null = null
  const aberta = (p: RegionPoint): boolean => {
    abrem ??= fichas.filter((f) => sobCopa(f, folga))
    return abrem.some((f) => {
      const longe = Math.hypot(p.x - f.x, p.y - f.y)
      if (longe > raio) return false
      if (visao === undefined || longe <= folga) return true
      // O que encosta na parede fica na borda da visão: vale também um pouco antes, na direção da ficha.
      const antes = { x: p.x + ((f.x - p.x) * folga) / longe, y: p.y + ((f.y - p.y) * folga) / longe }
      return visao.some((anel) => anel.length >= 3 && (pointInPolygonInclusive(p, anel) || pointInPolygonInclusive(antes, anel)))
    })
  }
  return (p) => sobCopa(p, 0) && !aberta(p)
}

/**
 * A COPA QUE ESCONDE (22/12/2026, `coberturas.copa.esconde`): a mesma pergunta, para quem está embaixo. O recorte tira com
 * ela a ficha do mestre (`lib/nevoa/faseDasFichasELuzes.ts`), as pegadas e o grito (`lib/nevoa/vidaParaJogador.ts`).
 * `null` = a copa não esconde ninguém nesta cena.
 */
export function copaFechadaPara(olhar: OlharSobACopa): ((ponto: RegionPoint) => boolean) | null {
  return olhar.copa?.esconde === true ? folhagemFechadaPara(olhar) : null
}
