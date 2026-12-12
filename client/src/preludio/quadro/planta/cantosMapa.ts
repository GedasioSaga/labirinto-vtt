// Copiado do Grimório: src/lib/cantosMapa.ts
/**
 * Canto das peças de desenho do mapa: `reto` ou `arredondado`. Lib pura — sem tldraw, sem
 * React — só traduz a escolha em atributos de SVG.
 *
 * Pedido do usuário: "quero poder fazer linhas e retângulos, e escolher se fica arredondado
 * ou reto". As duas peças compartilham a MESMA escolha e o mesmo vocabulário, por isso ela
 * mora aqui e não dentro de cada shape — o retângulo aplica no `rx`/`ry` do `<rect>`, a
 * linha aplica no `stroke-linecap`/`stroke-linejoin` do traço. É a mesma decisão visual
 * ("essa peça tem quina ou não"), então é o mesmo controle na barra.
 *
 * A linha nativa do tldraw sempre desenhou com ponta redonda (o `PathBuilder` não passa
 * `stroke-linecap`, e o default do SVG só vira `round` porque a folha do tldraw manda) —
 * era o que aparecia na captura do usuário: um traço de ponta bolha, sem opção de quina.
 */

export const CANTOS_MAPA = ['reto', 'arredondado'] as const
export type CantoMapa = (typeof CANTOS_MAPA)[number]

/**
 * Canto de nascença. `arredondado` porque é EXATAMENTE o que a linha do tldraw já fazia
 * antes desta opção existir: quem nunca tocar no controle não vê nada mudar no mapa dele.
 */
export const CANTO_PADRAO: CantoMapa = 'arredondado'

/** Raio do canto arredondado, em px de página. */
export const RAIO_CANTO_ARREDONDADO = 12

/**
 * Raio do canto para o RETÂNGULO, já limitado à metade do lado menor: sem esse limite, um
 * retângulo de 10px de altura com raio 12 vira uma cápsula deformada (o SVG aceita `rx`
 * maior que a metade e simplesmente satura, mas o traço fica com aparência de erro).
 */
export function raioDoCanto(canto: CantoMapa, largura: number, altura: number): number {
  if (canto === 'reto') return 0
  return Math.max(0, Math.min(RAIO_CANTO_ARREDONDADO, largura / 2, altura / 2))
}
