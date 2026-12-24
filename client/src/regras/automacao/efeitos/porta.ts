/**
 * EFEITO 5, PORTA (fatia b): a parede-porta `alvo` abre, fecha, tranca ou destranca, no `door` de sempre (como o
 * `pullLever` de `lib/lever.ts`). Os verbos:
 * - abrir: aberta, destrancada e, se era secreta, revelada (`regras/passagemQueAbre.ts`; a volta que a reabre, igual) (o mestre ligou "abrir", então a trancada também abre; o pino Alavanca de hoje não
 *   abre a trancada, mas lá não há escolha do mestre);
 * - fechar: fechada; a trancada fica trancada (já está fechada);
 * - trancar: fechada e trancada (aberta e trancada não existe, `lib/collision.ts`);
 * - destrancar: só tira a tranca; ela segue fechada.
 *
 * O `antes` é o efeito de agora do estado do mundo ('aberta', 'fechada', 'trancada', `efeitoDaPorta`); a volta o
 * devolve. Parede apagada, ou sem porta: nada muda.
 */
import { efeitoDaPorta, isEfeitoNaPorta } from '../../../lib/estadoDoMundo'
import type { DoorState, EfeitoNaPorta, MapData } from '../../../types/map'
import { comPassagensReveladas } from '../../passagemQueAbre'
import type { AplicadorDeEfeitos } from '../aplicador'
import { comMapa, type MundoDaAutomacao } from '../mundo'

type VerboDaPorta = 'abrir' | 'fechar' | 'trancar' | 'destrancar'

function depoisDoVerbo(door: DoorState, verbo: VerboDaPorta): DoorState {
  switch (verbo) {
    case 'abrir':
      return { ...door, open: true, locked: false }
    case 'fechar':
      return { ...door, open: false }
    case 'trancar':
      return { ...door, open: false, locked: true }
    case 'destrancar':
      return { ...door, locked: false }
  }
}

function noEfeito(door: DoorState, efeito: EfeitoNaPorta): DoorState {
  return { ...door, open: efeito === 'aberta', locked: efeito === 'trancada' }
}

function portaDe(mapa: MapData, id: string): DoorState | null {
  return mapa.walls.find((w) => w.id === id)?.door ?? null
}

/** O mapa com a porta trocada; o MESMO mapa quando ela já estava assim. */
function comPorta(mapa: MapData, id: string, antes: DoorState, door: DoorState): MapData {
  if (door.open === antes.open && door.locked === antes.locked) return mapa
  return comPassagensReveladas(mapa, { ...mapa, walls: mapa.walls.map((w) => (w.id === id ? { ...w, door } : w)) })
}

export const efeitoDePorta: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'porta') return null
    const door = portaDe(mundo.mapa, efeito.alvo)
    return door === null ? null : efeitoDaPorta(door)
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'porta') return mundo
    const door = portaDe(mundo.mapa, efeito.alvo)
    if (door === null) return mundo
    if (passo.sentido === 'ida') return comMapa(mundo, comPorta(mundo.mapa, efeito.alvo, door, depoisDoVerbo(door, efeito.valor)))
    return isEfeitoNaPorta(passo.antes) ? comMapa(mundo, comPorta(mundo.mapa, efeito.alvo, door, noEfeito(door, passo.antes))) : mundo
  },
}
