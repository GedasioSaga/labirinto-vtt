/**
 * Arrasto da PRÓPRIA ficha na tela do jogador, lógica pura: onde a ficha
 * aparece sob o dedo e o que o rótulo diz. O desenho é do `PlayerView`.
 *
 * As duas perguntas usam as funções que o host usa para decidir
 * (`regras/movimento/custo.ts`) e a régua do Medir (`regras/movimento/rota.ts` →
 * `measureCells`): a ficha para na tela exatamente onde o host vai aceitar, e
 * "6 quadrados" aqui é o mesmo 6 que o Medir diria.
 */
import type { Exploration } from '../lib/exploration'
import type { KnownArea } from '../lib/knownPath'
import type { MapData, RegionPoint } from '../types/map'
import type { Point } from '../pixi/world'
import { maxStepOf, passoMaximoDaFicha } from '../lib/movementRules'
import { ateOndeOCustoDeixa } from '../regras/movimento/custo'
import { medirRota, rotuloDaRota } from '../regras/movimento/rota'
import { TERRENO_NEUTRO, type TerrenoDaCena } from '../regras/movimento/terreno'
import { ateOndeOFolegoDeixa } from '../regras/vida/folego'

export interface TokenDragPreview {
  /** Onde a ficha fica: o dedo, ou o último ponto do alcance quando a cena tem passo máximo. */
  at: Point
  /** "6 casas", "6 casas · custo 9", ou `null` enquanto a ficha não saiu da casa. */
  label: string | null
}

/** O que a tela dela conhece, do jeito que o host confere: fora disto o terreno não pesa, nem aqui nem lá. */
export function conhecidoDaJogadora(tela: { readonly explored?: Exploration; readonly vision?: readonly RegionPoint[][]; readonly concealed?: readonly RegionPoint[][] }): KnownArea {
  return { explored: tela.explored, vision: tela.vision ?? [], concealed: tela.concealed ?? [] }
}

type DragMap = Pick<MapData, 'grid' | 'gridShape' | 'measurementMode' | 'movement'>

/**
 * `ficha`: a ficha arrastada, como a tela a recebeu. Com a pastilha "Lento"
 * (Fase 3), o alcance é a METADE do passo da cena (`passoMaximoDaFicha`), o
 * mesmo corte que o host faz ao soltar. Ausente = o passo da cena.
 * `terreno` (22/12/2026, item 22): o que cada casa custa na tela DELA, a mesma conta do host.
 */
export function previewTokenDrag(map: DragMap, origin: Point, wanted: Point, ficha?: { conditions?: unknown }, terreno: TerrenoDaCena = TERRENO_NEUTRO): TokenDragPreview {
  const at = ateOndeOCustoDeixa(map, terreno, origin, wanted, ficha === undefined ? maxStepOf(map) : passoMaximoDaFicha(map, ficha))
  return { at, label: rotuloDaRota(medirRota(map, terreno, [origin, at])) }
}

/**
 * O FÔLEGO DA FURTIVIDADE (23/12/2026) por cima da prévia: a ficha para onde as casas que restam acabam, medidas do lugar
 * dela no mapa (`ficha`), que é de onde o mestre mede. `resta` infinito = a mesma prévia.
 */
export function previaComFolego(map: DragMap, previa: TokenDragPreview, origin: Point, ficha: Point, resta: number, terreno: TerrenoDaCena = TERRENO_NEUTRO): TokenDragPreview {
  const at = ateOndeOFolegoDeixa(ficha, previa.at, resta, map.grid)
  if (at === previa.at) return previa
  const andou = rotuloDaRota(medirRota(map, terreno, [origin, at]))
  return { at, label: andou === null ? 'Sem fôlego' : `${andou} · fim do fôlego` }
}

/** Pontas do círculo do fôlego. */
const PONTAS_DO_CIRCULO = 48

/** Até onde o fôlego leva a ficha, em volta dela; `null` = anda livre. */
export function contornoDoFolego(ficha: Point, resta: number, grid: number): Point[] | null {
  if (!Number.isFinite(resta)) return null
  return Array.from({ length: PONTAS_DO_CIRCULO }, (_, i) => {
    const angulo = (i / PONTAS_DO_CIRCULO) * 2 * Math.PI
    return { x: ficha.x + Math.cos(angulo) * resta * grid, y: ficha.y + Math.sin(angulo) * resta * grid }
  })
}
