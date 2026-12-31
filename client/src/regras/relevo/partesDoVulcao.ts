/** O QUE NASCEU COM O VULCÃO (a cinza, os rios e o lago de lava) e anda e sai junto dele. Puro. */
import type { AlturasDoPiso, FormaDoRelevo, MontanhaDoRelevo } from '../../types/mapa/relevo'

/** As formas dele que ainda estão no andar: o mestre pode ter apagado um rio à mão. */
export function partesNoAndar({ formas }: Pick<AlturasDoPiso, 'formas'>, { vulcao }: Pick<MontanhaDoRelevo, 'vulcao'>): FormaDoRelevo[] {
  return vulcao === undefined ? [] : formas.filter((f) => vulcao.partes.includes(f.id))
}

/** As águas do mapa que são a lava dele. */
export const aguasDoVulcao = (piso: Pick<AlturasDoPiso, 'formas'>, m: Pick<MontanhaDoRelevo, 'vulcao'>): string[] =>
  partesNoAndar(piso, m).flatMap((f) => (f.tipo === 'rio' || f.tipo === 'lago' ? [f.agua] : []))

/** As manchas são de meio em meio quadrado: o vulcão anda nesse passo, para a lava não sair do lugar dela. */
export const passoDoVulcao = (v: number): number => Math.round(v * 2) / 2
