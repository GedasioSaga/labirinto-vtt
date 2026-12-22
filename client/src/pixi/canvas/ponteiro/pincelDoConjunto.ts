import type { RegionPoint } from '../../../types/map'
import type { ContextoDoPonteiro } from './contexto'

/**
 * O PINCEL DE CONJUNTO no mapa do mestre (22/12/2026, item 18; `stores/ferramentaDoConjunto.ts`): o clique põe um conjunto
 * salvo e o arrasto põe vários, tudo num passo só do Ctrl+Z. VAZIO até a frente D encher: o gesto começa e termina sem pôr
 * nada, e a ferramenta segue fora da barra (`components/labels.ts`).
 */
type ContextoDoPincel = Pick<ContextoDoPonteiro, 'gesto' | 'draftGraphics' | 'doPisoEmEdicao'>

/** `livre` (Alt) = fora da grade. */
export function comecarPincelDoConjunto(ctx: ContextoDoPincel, _ponto: RegionPoint, _livre: boolean): void {
  ctx.gesto.pinceladaDoConjunto = []
  ctx.gesto.mode = 'painting-conjunto'
}

export function moverPincelDoConjunto(_ctx: ContextoDoPincel, _ponto: RegionPoint, _livre: boolean): void {}

/** Aplica a pincelada. `ponto` `null` = soltou fora do palco. */
export function soltarPincelDoConjunto(ctx: ContextoDoPincel, _ponto: RegionPoint | null): void {
  ctx.gesto.pinceladaDoConjunto = null
  ctx.gesto.mode = 'idle'
}
