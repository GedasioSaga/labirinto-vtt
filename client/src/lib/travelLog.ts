import type { AppliedTransfer, HostWorld, LugarDeAntes, VoltaDaViagem } from '../net/hostSession'

/**
 * DIÁRIO DE VIAGENS (G15): uma linha por viagem de ficha entre cenas, só do
 * MESTRE — nada disto vai ao jogador (nomes de cena são do mestre). Guarda a
 * casa de onde a ficha saiu: é para lá que o "Desfazer" a devolve.
 */
export interface TravelLogEntry {
  id: string
  /** Quando a ficha trocou de cena (ms, relógio do mestre). */
  at: number
  playerId: string
  tokenId: string
  /** Nome da ficha no momento da viagem: é o que o mestre procura no mapa. */
  tokenName: string
  fromSceneId: string
  fromSceneName: string
  /** A casa de partida, na cena de origem. */
  fromX: number
  fromY: number
  /**
   * O lado (em casas) da ficha na partida: o "Desfazer" a devolve com ele, não
   * com o padrão da cena (`tamanhoDaFichaAoEntrar`). Ausente (linha montada à
   * mão, testes) = volta como entra lá.
   */
  fromSize?: number
  /** O piso de partida. Ausente = o térreo. */
  fromPiso?: number
  /** As outras fichas que foram junto (o séquito, o ajudante, a levada) e onde cada uma estava: elas voltam ao lugar exato. */
  juntas?: LugarDeAntes[]
  toSceneId: string
  toSceneName: string
}

/**
 * Quantas viagens o diário guarda. Uma sessão longa com grupo grande passa
 * de cem viagens raramente, e o painel não precisa de rolagem infinita.
 */
export const TRAVEL_LOG_MAX = 100

/**
 * A linha da transferência, lida do mundo ANTES de a ficha sair (depois, a
 * casa de partida já não existe). `null` quando a cena de origem ou a ficha
 * não estão no mundo: a transferência também não daria.
 */
export function travelLogEntry(transfer: AppliedTransfer, world: HostWorld, at: number, id: string): TravelLogEntry | null {
  const from = [world.open, ...world.background].find((scene) => scene.sceneId === transfer.fromSceneId)
  const token = from?.map.tokens.find((t) => t.id === transfer.tokenId)
  if (from === undefined || token === undefined) return null
  // VEÍCULO: quem atravessou é o veículo (o "Desfazer" devolve ele, com quem
  // vai a bordo), mas quem viajou foi a motorista: "Gui (no veículo Cesto)".
  const foramJunto = new Set([...(transfer.entourage ?? []), ...(transfer.companions ?? []), ...(transfer.junto ?? [])].map((junta) => junta.tokenId))
  const juntas = from.map.tokens.filter((t) => foramJunto.has(t.id)).map((t): LugarDeAntes => ({ tokenId: t.id, x: t.x, y: t.y, ...(t.piso === undefined ? {} : { piso: t.piso }), size: t.size }))
  const motorista = transfer.veiculo === undefined ? undefined : from.map.tokens.find((t) => t.id === transfer.veiculo?.motoristaId)
  return {
    id,
    at,
    playerId: transfer.playerId,
    tokenId: transfer.tokenId,
    tokenName: motorista === undefined ? token.name : nomeNoVeiculo(motorista.name, token.name),
    fromSceneId: transfer.fromSceneId,
    fromSceneName: from.name,
    fromX: token.x,
    fromY: token.y,
    fromSize: token.size,
    ...(token.piso === undefined ? {} : { fromPiso: token.piso }),
    ...(juntas.length === 0 ? {} : { juntas }),
    toSceneId: transfer.toSceneId,
    toSceneName: transfer.toSceneName,
  }
}

/**
 * De volta à partida: o lugar, o piso e o tamanho que a ficha tinha, e os de quem foi junto. `outras`: as outras fichas dela na mesma
 * ida, cada uma com a própria linha (`outrasDaMesmaIda`); a que ainda estiver ao lado volta também, para o lugar dela.
 */
export function voltaDaLinha(entry: TravelLogEntry, outras: readonly TravelLogEntry[]): VoltaDaViagem {
  const sePerto = outras.flatMap((outra): LugarDeAntes[] => [{ tokenId: outra.tokenId, x: outra.fromX, y: outra.fromY, piso: outra.fromPiso, size: outra.fromSize }, ...(outra.juntas ?? [])])
  return { sceneId: entry.fromSceneId, x: entry.fromX, y: entry.fromY, piso: entry.fromPiso, size: entry.fromSize, juntas: entry.juntas, sePerto }
}

/** As linhas das outras fichas do jogador na mesma ida de `entry`: as viagens dele logo antes, da mesma cena para a mesma. */
export function outrasDaMesmaIda(log: readonly TravelLogEntry[], entry: TravelLogEntry): TravelLogEntry[] {
  const dele = log.filter((outra) => outra.playerId === entry.playerId)
  const antes = dele.slice(dele.indexOf(entry) + 1)
  const fim = antes.findIndex((outra) => outra.fromSceneId !== entry.fromSceneId || outra.toSceneId !== entry.toSceneId || outra.tokenId === entry.tokenId)
  return fim === -1 ? antes : antes.slice(0, fim)
}

/**
 * As linhas da ida que a volta de `tokenIds` à cena `fromSceneId` desfaz: a última viagem de cada uma, enquanto as últimas do jogador
 * forem esta ida. Uma viagem velha das mesmas fichas não sai do diário.
 */
export function linhasDaIda(log: readonly TravelLogEntry[], playerId: string, tokenIds: readonly string[], fromSceneId: string): TravelLogEntry[] {
  const faltam = new Set(tokenIds)
  const linhas: TravelLogEntry[] = []
  for (const entry of log) {
    if (entry.playerId !== playerId) continue
    if (entry.fromSceneId !== fromSceneId || !faltam.delete(entry.tokenId)) break
    linhas.push(entry)
  }
  return linhas
}

/**
 * VEÍCULO: "Gui (no veículo Cesto)" — quem viajou e, entre parênteses, em
 * quê. "no veículo" e não "no Cesto": o artigo do nome que o mestre deu
 * ("na Carroça") a tela não sabe. Veículo sem nome: "Gui (no veículo)".
 */
export function nomeNoVeiculo(nome: string, veiculo: string): string {
  const qual = veiculo.trim()
  return qual === '' ? `${nome} (no veículo)` : `${nome} (no veículo ${qual})`
}

/** A viagem nova entra em cima; passou do teto, a mais velha sai. */
export function addTravel(log: TravelLogEntry[], entry: TravelLogEntry): TravelLogEntry[] {
  return [entry, ...log].slice(0, TRAVEL_LOG_MAX)
}

export function withoutTravel(log: TravelLogEntry[], ...ids: string[]): TravelLogEntry[] {
  return log.filter((entry) => !ids.includes(entry.id))
}

/** A última viagem de cada jogador: a primeira dele no diário (a mais nova em cima). */
export function undoableTravelIds(log: TravelLogEntry[]): Set<string> {
  const seen = new Set<string>()
  const ids = new Set<string>()
  for (const entry of log) {
    if (seen.has(entry.playerId)) continue
    seen.add(entry.playerId)
    ids.add(entry.id)
  }
  return ids
}

/** "HH:MM" na hora local do mestre. */
export function travelClock(at: number): string {
  const date = new Date(at)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** "Ana: Salão → Cripta" (a hora vai à parte, no `<time>`). */
export function travelLine(entry: TravelLogEntry): string {
  return `${entry.tokenName}: ${entry.fromSceneName} → ${entry.toSceneName}`
}
