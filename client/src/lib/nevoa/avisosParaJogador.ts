/**
 * AVISOS PARA O JOGADOR: alarme, nome da cena, dado rolado, seta do abalo, fichas esperando e o ruído, como cada jogador os recebe.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import { cleanPublicSceneName } from '../adventure'
import type { DiceRollEntry, HostDiceRoll } from '../dice'
import type { MapData, RegionPoint, Token } from '../../types/map'
import { type AbaloSeta, setaDoAbalo } from '../abalo'
import { fichasNaCamadaDoJogador } from './escondidoDosJogadores'
import type { PlayerMapView } from './tiposDaVista'
import { noiseDirection, type NoiseDirection } from '../noise'

/** ALARME PARA VÁRIAS CENAS como o host o guarda: o texto e as cenas escolhidas pelo mestre. */
export interface SceneAlarm {
  id: string
  text: string
  sceneIds: readonly string[]
}

/**
 * O alarme como o jogador pode recebê-lo: só quem está AGORA numa das cenas
 * escolhidas (`sceneId` é a cena da ficha dele), e só `id` e `text` — nunca a
 * lista de cenas, que diria ao jogador que as outras existem. Sem cena
 * (`null`), outra cena ou sem alarme: `null`, e nada sai.
 */
export function alarmForPlayer(alarm: SceneAlarm | null, sceneId: string | null): { id: string; text: string } | null {
  if (alarm === null || sceneId === null || !alarm.sceneIds.includes(sceneId)) return null
  return { id: alarm.id, text: alarm.text }
}

/**
 * "ONDE ESTOU": o nome da cena como o jogador pode recebê-lo. Só o nome
 * PÚBLICO que o mestre escreveu para os jogadores, limpo e no teto; sem ele,
 * `undefined` e o snapshot sai sem o campo. Recebe só o `publicName` de
 * propósito: o nome interno da cena (`name`) nem entra aqui, então não tem
 * como sair.
 *
 * Quem chama responde por ser a cena ONDE O JOGADOR ESTÁ (`sceneFor` do host).
 */
export function sceneNameForPlayer(scene: { readonly publicName?: string }): string | undefined {
  return scene.publicName === undefined ? undefined : cleanPublicSceneName(scene.publicName)
}

/**
 * DADO ROLADO NA SALA: o que da rolagem o jogador recebe. A rolagem ESCONDIDA
 * do mestre não existe para ele (`null`). A aberta vai inteira, mas só com os
 * campos que a mesa lê: montada campo a campo, e não por cópia, para que nada
 * que o host viesse a pendurar nela (cena, id de jogador) vá junto ao fio.
 * A RESERVADA (`soMestre`, 22/12/2026) só existe para quem rolou: aos outros, `null` como a escondida.
 */
export function diceRollForPlayer(roll: HostDiceRoll, para: 'mesa' | 'quemRolou' = 'mesa'): DiceRollEntry | null {
  if (roll.hidden === true || (roll.soMestre === true && para === 'mesa')) return null
  const entry: DiceRollEntry = {
    id: roll.id,
    from: roll.from,
    count: roll.count,
    sides: roll.sides,
    modifier: roll.modifier,
    results: [...roll.results],
    total: roll.total,
    at: roll.at,
    ...(roll.mais === undefined ? {} : { mais: roll.mais.map((termo) => ({ ...termo })) }),
    ...(roll.soMestre === true ? { soMestre: true } : {}),
  }
  return roll.master === true ? { ...entry, master: true } : entry
}

/**
 * ABALO POR DISTÂNCIA — o que do ponto de origem vai ao jogador que está na
 * cena dele: só o RUMO de 8 pontas (`lib/abalo.ts`), nunca o ponto. É visto da
 * PRÓPRIA ficha do jogador, e só da ficha que o recorte dele leva (mesma
 * camada e mesmo "escondido" de `filterMapForPlayer`): ficha que o mestre
 * escondeu não dá seta, e a ficha de outro jogador nunca serve de referência.
 * Até uma casa de distância, `aqui`. Sem ficha no recorte: `null` (sem seta).
 *
 * Quem chama responde por o jogador ESTAR na cena de `map` e por o mestre ter
 * escolhido a origem: o abalo é um som que ele decidiu fazer ouvir, então a
 * seta vale mesmo com a origem no escuro — é o rumo, e não o lugar.
 */
export function abaloSetaForPlayer(map: MapData, playerId: string, ownership: Record<string, string[]>, origem: RegionPoint): AbaloSeta | null {
  const owned = new Set(ownership[playerId] ?? [])
  const ficha = fichasNaCamadaDoJogador(map).find((t) => owned.has(t.id) && !t.hidden)
  if (ficha === undefined) return null
  return setaDoAbalo({ x: ficha.x, y: ficha.y }, origem, map.grid)
}

/**
 * ENCONTRO MARCADO — a marca "esperando" que este jogador pode receber: só as
 * fichas que JÁ saíram no recorte dele (`view.map.tokens`, depois de névoa,
 * zona oculta, ficha secreta ou escondida e outra cena). Ficha que espera no
 * escuro não ganha marca: a marca diria que ela existe e onde. Vulto e ficha
 * com outro nome também não: só jogador marca encontro, e a marca diria que a
 * ficha é de um.
 *
 * Só o id vai. Quem ela espera e onde combinou ficam no host: são do dono da
 * ficha e do mestre, não da mesa.
 */
export function waitingTokensForPlayer(view: Pick<PlayerMapView, 'map' | 'fichasSemDono'>, waitingTokenIds: ReadonlySet<string>): string[] {
  return view.map.tokens.filter((t) => waitingTokenIds.has(t.id) && view.fichasSemDono?.has(t.id) !== true).map((t) => t.id)
}

/**
 * RUÍDO NO MAPA, o recorte do jogador: o que ele ouve de um ruído em `point`.
 * Só a DIREÇÃO (`lib/noise.ts`), a partir da ficha DELE mais perto do ruído,
 * e só se ela estiver a até `rangePx`. Nunca a posição nem o que o fez — isso
 * nem entra no valor devolvido. As fichas que ouvem são as mesmas que dão
 * visão em `filterMapForPlayer`: dele, não escondidas, com a camada de fichas
 * à mostra. `null` = não ouve (sem ficha, longe, ou ponto/alcance inválido).
 */
export function noiseCueForPlayer(
  map: MapData,
  playerId: string,
  ownership: Record<string, string[]>,
  point: RegionPoint,
  rangePx: number,
): NoiseDirection | null {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null
  if (!Number.isFinite(rangePx) || rangePx <= 0) return null
  const owned = new Set(ownership[playerId] ?? [])
  let nearest: Token | null = null
  let nearestDistance = Number.POSITIVE_INFINITY
  for (const token of fichasNaCamadaDoJogador(map)) {
    if (!owned.has(token.id) || token.hidden) continue
    const distance = Math.hypot(token.x - point.x, token.y - point.y)
    if (distance > rangePx || distance >= nearestDistance) continue
    nearest = token
    nearestDistance = distance
  }
  return nearest === null ? null : noiseDirection(nearest, point, map.grid)
}
