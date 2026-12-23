import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'
import { RECEITA_DO_TRINCO, receitaDaVolta, receitaDoPino, type EscalaDaCaixaDeMusica } from './musica'

/**
 * OS SONS DA CAIXA DE MÚSICA NA TELA (29/11), com as receitas de `musica.ts`
 * (as mesmas do .wav medido em `docs/design/puzzles/caixa-de-musica/`):
 *
 *   pino    o pino entra ou sai do furo: um tique de metal miúdo
 *   passo   um passo da volta: a catraca e as lâminas dos pinos dali
 *   trinco  a gaveta secreta destrava
 *
 * A volta não sai de uma vez: a tela agenda passo a passo, um pouco antes da
 * hora (`atrasoS`), para poder parar no meio e para o pente vibrar junto com o
 * som. Respeita o mudo e o volume gerais da mesa (`somStore`), não toca antes
 * de um gesto destravar o áudio, e o tique do pino não repete em rajada.
 */

/** O mesmo som curto não repete antes disto (o arrasto que marca vários furos, a rede repetindo a vista). */
const INTERVALO_MS = 45
const ultimoToque = new Map<string, number>()

function tocar(id: string, vozes: readonly Voz[], emRajada: boolean): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(id)
  if (!emRajada && anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, vozes, preferencia.volume)
  if (tocou) ultimoToque.set(id, agora)
  return tocou
}

function atrasadas(vozes: readonly Voz[], atrasoS: number): Voz[] {
  return vozes.map((voz) => ({ ...voz, inicio: voz.inicio + Math.max(0, atrasoS) }))
}

/** O pino entrou (`ligado`) ou saiu do furo. */
export function tocarPino(ligado: boolean): boolean {
  return tocar(ligado ? 'pino-entra' : 'pino-sai', receitaDoPino(ligado), false)
}

/** Um passo da volta daqui a `atrasoS` segundos: a catraca e as lâminas (vazio = só a catraca). */
export function tocarPasso(laminas: readonly number[], escala: EscalaDaCaixaDeMusica, atrasoS: number): boolean {
  return tocar('passo', atrasadas(receitaDaVolta([laminas], escala), atrasoS), true)
}

/** A melodia inteira de uma vez (o "Ouvir" da ficha do editor): uma nota ou pausa por passo, no tempo da manivela. */
export function tocarMelodiaInteira(melodia: readonly number[], escala: EscalaDaCaixaDeMusica): boolean {
  const vozes = receitaDaVolta(
    melodia.map((nota) => (nota < 0 ? [] : [nota])),
    escala,
  )
  return tocar('melodia', vozes, true)
}

/** A gaveta secreta destrava (a melodia certa acabou de tocar). */
export function tocarTrinco(): boolean {
  return tocar('trinco', RECEITA_DO_TRINCO, false)
}
