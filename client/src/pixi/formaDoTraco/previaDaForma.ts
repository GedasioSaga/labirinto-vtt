/**
 * A PRÉVIA DE QUALQUER FORMA, em px de mundo: o véu e a linha de latão do que nasce ao soltar, mais escuros quando o gesto tira em vez de pôr, e os
 * cantos já postos do polígono. Serve a toda ferramenta do `pixi/canvas/ponteiro/porForma.ts`.
 */
import type { Graphics } from 'pixi.js'
import type { AreaDoTraco } from '../../regras/formaDoTraco/formaDoTraco'
import { caixaDosPontos, type Ponto } from '../../regras/cidade/contas'
import { LATAO } from '../bairro/riscos'
import { dizerTamanho } from '../relevo/edicao/riscosDaEdicao'

const RAIO_DO_CANTO_PX = 4
const LINHA_PX = 2
const VEU = 0.22
const VEU_DO_PINCEL = 0.4
const CLARO = 0xfffaee
/** O gesto que tira: a mesma linha, em tinta escura. */
const ESCURO = 0x3a1f16

export interface PreviaDaForma {
  readonly area: AreaDoTraco | null
  /** O polígono aberto, com o canto do dedo por último. */
  readonly cantos: readonly Ponto[]
  readonly tira: boolean
}

/** Redesenha a prévia. `px`: o tamanho de um px da tela em px de mundo. */
export function riscarPreviaDaForma(g: Graphics, { area, cantos, tira }: PreviaDaForma, grid: number, px: number): void {
  g.clear()
  const cor = tira ? ESCURO : LATAO
  const naTela = (volta: readonly Ponto[]): number[] => volta.flatMap(([x, y]) => [x * grid, y * grid])
  if (area?.tipo === 'contorno') {
    const pontos = naTela(area.voltas[0] ?? [])
    g.poly(pontos).fill({ color: cor, alpha: VEU })
    g.poly(pontos).stroke({ width: LINHA_PX * px, color: cor, join: 'round' })
  } else if (area !== null) {
    const [x, y] = area.traco[0]
    if (area.traco.length === 1) g.circle(x * grid, y * grid, (area.tamanho / 2) * grid).fill({ color: cor, alpha: VEU_DO_PINCEL })
    else g.poly(naTela(area.traco), false).stroke({ width: area.tamanho * grid, color: cor, alpha: VEU_DO_PINCEL, cap: 'round', join: 'round' })
  } else if (cantos.length > 1) g.poly(naTela(cantos), false).stroke({ width: LINHA_PX * px, color: cor, cap: 'round', join: 'round' })
  for (const [x, y] of cantos.slice(0, -1)) g.circle(x * grid, y * grid, RAIO_DO_CANTO_PX * px).fill({ color: CLARO }).stroke({ width: px, color: cor })
}

/** "12 x 8 quadrados", para o retângulo e o círculo; `null` = esta forma não diz tamanho. */
export function tamanhoDaArea(area: AreaDoTraco | null): string | null {
  if (area?.tipo !== 'contorno') return null
  const [x0, y0, x1, y1] = caixaDosPontos(area.voltas[0] ?? [[0, 0]])
  return dizerTamanho(x1 - x0, y1 - y0)
}
