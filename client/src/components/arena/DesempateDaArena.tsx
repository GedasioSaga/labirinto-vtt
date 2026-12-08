/**
 * DADOS 3D, C1 (docs/design/dados-3d/PLANO.md): o desempate de iniciativa da Arena de testes rola na mesa 3D, com o
 * mesmo componente do mapa do mestre (E9, `DesempateNaMesa`). Só na tela de quem está na Arena: a batalha da Arena é
 * local, sem efeito novo e sem fio. Os números são os que o motor gravou ao ligar (`desempate: 'd20'`); a mesa só encena.
 * - Montado na `PaginaArena`, FORA da `TelaDaArena`: o "Começar o teste" liga a batalha já com os d20 gravados no mesmo
 *   render em que a tela da luta nasce; montado nela, veria os números como "já estavam lá" e nunca rolaria.
 * - Num portal no body, por cima da tela da luta (outro portal no body, z 29); o lugar está em dados3d.css (C1).
 */
import { createPortal } from 'react-dom'
import { CENA_DA_ARENA } from '../../lib/arena/tipos'
import type { CartaDaOrdem } from '../../lib/batalha/turnos'
import { batalhaDaArena, useArenaStore } from '../../stores/arenaStore'
import { DesempateNaMesa, nomeDaCartaNaFaixa } from '../dados3d/DesempateDoMestre'

/** O nome na faixa da Arena: as fichas e as cópias da luta (as mesmas que a `TelaDaArena` dá à faixa). Arena fechada = sem fichas. */
function nomeNaArena(carta: CartaDaOrdem): string {
  const sessao = useArenaStore.getState().sessao
  return sessao === null ? nomeDaCartaNaFaixa(carta, [], []) : nomeDaCartaNaFaixa(carta, sessao.tokens, sessao.copias)
}

export function DesempateDaArena() {
  return createPortal(<DesempateNaMesa loja={batalhaDaArena} sceneKey={CENA_DA_ARENA} nomeDaCarta={nomeNaArena} lugar="arena" />, document.body)
}
