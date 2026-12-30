/** ONDE CABE O BOTE (P46): encostado na ponte, no píer ou na rampa da balsa, com o casco inteiro na água. Pura. */
import { pontoNaAgua } from '../../../lib/agua/forma'
import type { Agua, Prop } from '../../../types/map'
import type { ObraDaRua } from '../../../types/mapa/cidadeDoMar'
import { comprimento, medirLinha, type Ponto } from '../contas'

/** O casco do bote e a folga até a obra, em casas. */
const CASCO = { comprimento: 3, largura: 1.5 }
const FOLGA_DA_OBRA = 0.35
const PROVAS_DO_CASCO: readonly Ponto[] = [[0, 0], [0.5, 0], [-0.5, 0], [0.5, 0.5], [0.5, -0.5], [-0.5, 0.5], [-0.5, -0.5]]

/** `linha` e `largura` em casas da `grade`. `null` = nenhum lado tem água livre para ele. */
export function lugarDoBote(agua: Agua, { linha, largura, obra }: { readonly linha: readonly Ponto[]; readonly largura: number; readonly obra?: ObraDaRua }, grade: number): Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation'> | null {
  const { em } = medirLinha(linha)
  for (const [, de, ate] of obra?.trechos ?? []) {
    for (let s = de / grade + CASCO.comprimento / 2; s <= ate / grade - CASCO.comprimento / 2; s += 1) {
      const [[x, y], [ax, ay], [bx, by]] = [em(s), em(s - 0.5), em(s + 0.5)]
      const l = comprimento(bx - ax, by - ay) || 1
      const [dx, dy] = [(bx - ax) / l, (by - ay) / l]
      for (const lado of [1, -1]) {
        const longe = (largura / 2 + FOLGA_DA_OBRA + CASCO.largura / 2) * lado
        const [cx, cy] = [x - dy * longe, y + dx * longe]
        const cabe = PROVAS_DO_CASCO.every(([a, b]) => {
          const [ao, atraves] = [a * CASCO.comprimento, b * CASCO.largura]
          return pontoNaAgua(agua, grade, (cx + dx * ao - dy * atraves) * grade, (cy + dy * ao + dx * atraves) * grade)
        })
        if (cabe) return { x: cx * grade, y: cy * grade, width: CASCO.comprimento * grade, height: CASCO.largura * grade, rotation: Math.round((Math.atan2(dy, dx) * 180) / Math.PI) }
      }
    }
  }
  return null
}
