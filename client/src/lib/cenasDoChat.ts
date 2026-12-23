import type { HostWorld, PlayerInfo } from '../net/hostSession'

/** Uma cena em que o mestre pode falar, e quem lê nela agora. */
export interface CenaDoChat {
  /** A chave da conversa na sessão (`sceneKey`): o id do mapa. */
  key: string
  name: string
  /** Quem está nela, já com o aviso de quem está fora do ar (`nomeDeQuemLe`). Vazio = ninguém lê agora. */
  quem: readonly string[]
}

/** ONDE O MESTRE FALA (23/12/2026): o Global e qualquer cena da aventura, aberta no mapa ou não. */
export interface OndeFalar {
  /** Quem lê o Global: quem joga com ficha, em qualquer cena. */
  todos: readonly string[]
  /** Todas as cenas, na ordem da aventura: a pastilha não anda quando o mestre abre outro mapa. */
  cenas: readonly CenaDoChat[]
  /** FALAR COMO: os personagens da cena `key`; `null` (o Global) = os da cena aberta. Só se lê a do canal na tela. */
  nomes: (key: string | null) => readonly string[]
}

type QuemLe = Pick<PlayerInfo, 'name' | 'status' | 'connected' | 'sceneId'>

/** Quem caiu recebe a conversa ao voltar: o mestre sabe disso antes de mandar. */
const nomeDeQuemLe = (player: QuemLe): string => (player.connected ? player.name : `${player.name} (fora, lê quando voltar)`)

/**
 * As cenas do chat e quem está em cada uma. O lugar de cada jogador é o que a sessão diz (`PlayerInfo.sceneId`, o mesmo do
 * Grupo): é por ele que ela escolhe quem recebe. `ordem` = os ids das cenas na aventura; vazia no mapa solto, onde todo
 * mundo que joga está na única cena.
 */
export function cenasDoChat(world: HostWorld, players: readonly QuemLe[], ordem: readonly string[]): Pick<OndeFalar, 'todos' | 'cenas'> {
  const jogando = players.filter((player) => player.status === 'playing')
  const lugar = (sceneId: string | null): number => (sceneId === null ? 0 : ordem.indexOf(sceneId))
  return {
    todos: jogando.map(nomeDeQuemLe),
    cenas: [world.open, ...world.background]
      .sort((a, b) => lugar(a.sceneId) - lugar(b.sceneId))
      .map(({ sceneId, name, map }) => ({
        key: map.id,
        name,
        quem: jogando.filter((player) => sceneId === null || player.sceneId === sceneId).map(nomeDeQuemLe),
      })),
  }
}
