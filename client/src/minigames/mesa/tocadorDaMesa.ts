import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'

/** O mesmo som não repete antes disto: duas jogadas coladas não viram matraca. */
const INTERVALO_MS = 60

/** Quem toca as receitas de um jogo de mesa (cartas ou tabuleiro), no volume e no mudo do canal "Efeitos". */
export function tocadorDaMesa<Id extends string>(receitas: Readonly<Record<Id, readonly Voz[]>>): (id: Id) => void {
  const ultimoToque = new Map<Id, number>()
  return (id) => {
    const preferencia = preferenciaDoCanal('efeitos')
    if (estaCalado(preferencia)) return
    const agora = performance.now()
    if (agora - (ultimoToque.get(id) ?? Number.NEGATIVE_INFINITY) < INTERVALO_MS) return
    const saida = obterSaidaDeSom()
    if (saida === null || saida.ctx.state !== 'running') return
    if (tocarReceita(saida, receitas[id], preferencia.volume)) ultimoToque.set(id, agora)
  }
}
