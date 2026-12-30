/** O QUE NASCEU COM O VULCÃO (a cinza, os rios e o lago de lava) e anda e sai junto dele. Puro. */
import type { AlturasDoPiso, FormaDoRelevo, ManchaDeCelulas, MontanhaDoRelevo } from '../../types/mapa/relevo'
import type { MedidaDaMalha } from '../caverna/malha'
import { curto, type Ponto } from '../cidade/contas'
import { celula, colunaDe, gravarMancha, lerMancha, linhaDe } from './celulas'

/** As formas dele que ainda estão no andar: o mestre pode ter apagado um rio à mão. */
export function partesNoAndar({ formas }: Pick<AlturasDoPiso, 'formas'>, { vulcao }: Pick<MontanhaDoRelevo, 'vulcao'>): FormaDoRelevo[] {
  return vulcao === undefined ? [] : formas.filter((f) => vulcao.partes.includes(f.id))
}

/** As águas do mapa que são a lava dele. */
export const aguasDoVulcao = (piso: Pick<AlturasDoPiso, 'formas'>, m: Pick<MontanhaDoRelevo, 'vulcao'>): string[] =>
  partesNoAndar(piso, m).flatMap((f) => (f.tipo === 'rio' || f.tipo === 'lago' ? [f.agua] : []))

/** As manchas são de meio em meio quadrado: o vulcão anda nesse passo, para a lava não sair do lugar dela. */
export const passoDoVulcao = (v: number): number => Math.round(v * 2) / 2

/** A mancha noutro lugar, sem o que passou da borda do mapa; `null` = saiu inteira. */
function levarMancha(mancha: ManchaDeCelulas, dx: number, dy: number, { L, A }: MedidaDaMalha): ManchaDeCelulas | null {
  const [di, dj] = [dx * 2, dy * 2]
  return gravarMancha((lerMancha(mancha) ?? []).flatMap((c) => {
    const [i, j] = [colunaDe(c) + di, linhaDe(c) + dj]
    return i < 0 || j < 0 || i >= L || j >= A ? [] : [celula(i, j)]
  }))
}

function levar(f: FormaDoRelevo, dx: number, dy: number, medida: MedidaDaMalha): FormaDoRelevo[] {
  if (f.tipo === 'montanha') return [{ ...f, x: curto(f.x + dx), y: curto(f.y + dy) }]
  if (f.tipo === 'rio') return [{ ...f, linha: f.linha.map(([x, y]): Ponto => [curto(x + dx), curto(y + dy)]) }]
  if (f.tipo !== 'tinta' && f.tipo !== 'lago') return [f]
  const inteiro = f.tipo === 'lago' ? f.pintado ?? f.celulas : f.celulas
  const celulas = levarMancha(inteiro, dx, dy, medida)
  if (celulas === null) return []
  if (f.tipo === 'tinta') return [{ ...f, celulas }]
  // O lago volta inteiro: quem corta de novo o que uma Sala cobre é a conta do mapa.
  const { pintado: _antes, ...lago } = f
  return [{ ...lago, celulas }]
}

/** O andar com o vulcão e as partes dele `dx, dy` quadrados para o lado. */
export function levarVulcao(piso: AlturasDoPiso, medida: MedidaDaMalha, m: MontanhaDoRelevo, dx: number, dy: number): AlturasDoPiso {
  const vao = new Set([m, ...partesNoAndar(piso, m)])
  return { ...piso, formas: piso.formas.flatMap((f) => (vao.has(f) ? levar(f, passoDoVulcao(dx), passoDoVulcao(dy), medida) : [f])) }
}
