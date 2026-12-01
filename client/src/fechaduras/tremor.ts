/**
 * O TREMOR DAS FECHADURAS (docs/design/fechaduras/PLANO.md): o "não" do painel
 * da Senha, o estalo e o escorregão do Lock pick. Um vai e volta de lado pelo
 * WAAPI (interrompível, não refaz o React). Cada trecho tem a curva de um
 * pêndulo (seno) e a mesma fatia do tempo; no todo, linear. Um ease-out no
 * todo espremia o vai e volta nos primeiros milissegundos (medido na Senha, F3,
 * e no Lock pick, G2: `tremor.test.ts`). Movimento reduzido: nada treme.
 */
export const CURVA_DO_PENDULO = 'cubic-bezier(0.37, 0, 0.63, 1)'

export interface AnimacaoDoTremor {
  quadros: Keyframe[]
  opcoes: KeyframeAnimationOptions & { duration: number; easing: string }
}

/** Os quadros de um tremor que sai do 0, passa por cada deslocamento (px) e volta ao 0. */
export function animacaoDoTremor(deslocamentos: readonly number[], duracaoMs: number): AnimacaoDoTremor {
  const pontos = [0, ...deslocamentos, 0]
  const quadros: Keyframe[] = pontos.map((px, i) => (i < pontos.length - 1 ? { transform: `translateX(${px}px)`, easing: CURVA_DO_PENDULO } : { transform: `translateX(${px}px)` }))
  return { quadros, opcoes: { duration: duracaoMs, easing: 'linear' } }
}

export function tremer(alvo: Element | null, reduzido: boolean, deslocamentos: readonly number[], duracaoMs: number): void {
  if (alvo === null || reduzido || typeof alvo.animate !== 'function') return
  const { quadros, opcoes } = animacaoDoTremor(deslocamentos, duracaoMs)
  alvo.animate(quadros, opcoes)
}
