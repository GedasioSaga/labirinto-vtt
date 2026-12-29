/** As copas e moitas do quintal e do campo em volta (P30, P45): o nome da peça pintada e o tamanho dela. Puro. */
import type { NomeDaPecaDoQuintal, PecaDoQuintal } from './blocoDoQuintal'
import { curto, mistura } from './contas'

const COPAS: readonly NomeDaPecaDoQuintal[] = ['copa0', 'copa1', 'copa2', 'copa3']
const COPAS_GRANDES: readonly NomeDaPecaDoQuintal[] = ['copa4', 'copa5', 'copa6']
const MOITAS: readonly NomeDaPecaDoQuintal[] = ['moita0', 'moita0', 'moita1', 'moita2']
/** Diâmetro pintado de cada copa, em casas. */
const DIAMETRO: Partial<Record<NomeDaPecaDoQuintal, number>> = { copa0: 3.1, copa1: 3.1, copa2: 3.1, copa3: 3.2, copa4: 5.5, copa5: 5.5, copa6: 4.7 }

const objeto = (peca: NomeDaPecaDoQuintal, x: number, y: number, tam: number): PecaDoQuintal => ({ tipo: 'objeto', peca, x: curto(x), y: curto(y), giro: 0, tam: curto(tam) })

/** A copa de `raio` casas que a sorte `h` escolhe. */
export function copaDoTamanho(x: number, y: number, raio: number, h: number): PecaDoQuintal {
  const nome = raio > 1.9 ? COPAS_GRANDES[Math.floor(h * 3)] : COPAS[Math.floor(h * 4)]
  return objeto(nome, x, y, Math.min(1.15, (raio * 2) / (DIAMETRO[nome] ?? 3)))
}

export const moitaDaSorte = (x: number, y: number, qual: number, tamanho: number): PecaDoQuintal => objeto(MOITAS[Math.floor(qual * MOITAS.length)], x, y, mistura(0.65, 1, tamanho))
