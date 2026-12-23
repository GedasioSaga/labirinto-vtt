import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'
import { tocarTrinco } from '../caixaDeMusica/somDaCaixaDeMusica'
import { TECLAS, receitaDaMelodiaDoPiano, vozesDaTecla } from './piano'

/**
 * OS SONS DO PIANO NA TELA (29/11), com as receitas de `piano.ts` (as mesmas
 * do .wav medido em `docs/design/puzzles/piano/`):
 *
 *   tecla    a nota de uma tecla, na hora do toque (sem esperar o host)
 *   melodia  a melodia inteira, no "Ouvir a melodia" do editor
 *   trinco   o mecanismo destrava quando a melodia bate (o da caixa de música)
 *
 * Respeita o mudo e o volume gerais da mesa (`somStore`) e não toca antes de
 * um gesto destravar o áudio. A tecla pode repetir rápido (é música): só o
 * mesmo toque chegando duas vezes no mesmo instante não soa duas vezes.
 */

const INTERVALO_MS = 25
const ultimoToque = new Map<string, number>()

function tocar(id: string, vozes: readonly Voz[]): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(id)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, vozes, preferencia.volume)
  if (tocou) ultimoToque.set(id, agora)
  return tocou
}

/** A nota da tecla `tecla` (0 = Dó, 12 = Dó agudo). */
export function tocarTecla(tecla: number): boolean {
  const nota = TECLAS[tecla]
  return nota === undefined ? false : tocar(`tecla-${tecla}`, vozesDaTecla(nota.hz, 0))
}

/** A melodia inteira de uma vez (o "Ouvir a melodia" da ficha). */
export function tocarMelodiaDoPiano(melodia: readonly number[]): boolean {
  return melodia.length > 0 && tocar('melodia', receitaDaMelodiaDoPiano(melodia))
}

/** O mecanismo do piano destrava. */
export function tocarDestrave(): boolean {
  return tocarTrinco()
}
