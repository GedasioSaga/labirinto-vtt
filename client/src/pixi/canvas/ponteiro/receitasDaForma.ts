/**
 * O QUE CADA FERRAMENTA FAZ COM A ÁREA (31/12/2026): uma receita curta por ferramenta, para o gesto único de `porForma.ts`. O que nasce é o mesmo
 * dado de sempre daquela ferramenta (contorno, parede, pincelada, casas), e cada gesto é um Ctrl+Z.
 */
import type { AreaDoTraco } from '../../../regras/formaDoTraco/formaDoTraco'
import { contornoDaArea, seCruza } from '../../../regras/formaDoTraco/contorno'
import { formaNaMao, useFormaDasFerramentas, type FormaDaFerramenta } from '../../../stores/formaDasFerramentas'
import { useMapStore } from '../../../stores/mapStore'
import type { DrawingTool } from '../../../types/tools'
import type { Point } from '../../world'
import type { ReceitaDaForma } from './porForma'

export interface ContextoDasReceitas {
  /** Sala livre pronta; `ficaNaMao`: a ferramenta continua, como nas Salas de arrasto. */
  readonly commitFreeRoom: (pontos: Point[], ficaNaMao: boolean) => void
  /** O contorno fechado vira paredes soltas, num passo só. */
  readonly commitFreeWalls: (pontos: Point[]) => void
  readonly commitRegion: (pontos: Point[]) => void
  readonly commitFormaLivre: (pontos: Point[]) => void
  readonly avisar: (texto: string) => void
}

export const CONTORNO_CRUZADO = 'O traço passou por cima dele mesmo. Faça o contorno sem cruzar.'

/** O contorno em px de mundo. O círculo sai com um lado a cada 10 graus: cada canto é uma alça, e numa sala é uma parede. */
function contorno(area: AreaDoTraco, forma: FormaDaFerramenta): Point[] {
  const anel = contornoDaArea(area, useMapStore.getState().map.grid)
  return forma === 'circulo' ? anel.filter((_, k) => k % 2 === 0) : anel
}

const tamanhoComum = (): number => useFormaDasFerramentas.getState().tamanho

export function receitaDaForma(tool: DrawingTool, ctx: ContextoDasReceitas): ReceitaDaForma | null {
  const forma = (): FormaDaFerramenta | null => formaNaMao(tool)
  /** As que guardam um contorno: o torcido não entra, porque não dá para dizer o que é dentro dele. */
  const deContorno = (fazer: (pontos: Point[]) => void, mais: Partial<ReceitaDaForma> = {}): ReceitaDaForma => ({
    forma,
    tamanho: tamanhoComum,
    encaixa: true,
    fazer(area, feito) {
      const pontos = contorno(area, feito.forma)
      if (pontos.length < 3) return
      if (seCruza(pontos)) ctx.avisar(CONTORNO_CRUZADO)
      else fazer(pontos)
    },
    ...mais,
  })

  switch (tool) {
    case 'roomFree':
      return deContorno((pontos) => (useMapStore.getState().roomFreeKind === 'parede' ? ctx.commitFreeWalls(pontos) : ctx.commitFreeRoom(pontos, true)))
    case 'wall':
      return deContorno(ctx.commitFreeWalls)
    case 'region':
      return deContorno(ctx.commitRegion)
    case 'floor':
      return deContorno(ctx.commitFormaLivre, { tira: () => useMapStore.getState().floorOp === 'subtract' })
    default:
      return null
  }
}
