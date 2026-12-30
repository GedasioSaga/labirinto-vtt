import { sementeDoTexto } from '../../lib/dados3d/acaso'
import type { MapData, Periodo } from '../../types/map'
import type { Cidade, EnfeitesDaFesta, PopulacaoDaCampanha } from '../../types/populacao'
import { moradiaDaCena } from '../moradia/quemMoraOnde'
import { enfeitesLigados, eventoLigado, filaDaFeira, horaDoToque, ondeDaFesta, populacaoNaHora, USO_SEM_TOQUE } from './eventos'
import { cidadeDaCena, serveACena, zonaDasCasas } from './quemE'

/*
 * OS EVENTOS NUMA CENA (Cidade viva, parte 2, B8): de que cidade a cena é e o que a feira, a festa e o toque de recolher fazem agora com
 * os moradores, as lojas e as fichas dela. A gente de fundo recebe os eventos pela zona (`efetivo.ts`). Calculado na hora de ler; puro.
 */

type MapaDaCena = Pick<MapData, 'id' | 'gente' | 'epoca'>

/** As zonas pintadas na cena, sem repetir. */
function zonasPintadas(map: MapaDaCena): ReadonlySet<string> {
  return new Set((map.gente ?? []).flatMap((a) => (a.zona === undefined ? [] : [a.zona])))
}

/**
 * A cidade cujos eventos valem na cena: a que tem os moradores das casas daqui, senão a que lista a cena, senão a da zona pintada, senão a
 * única da campanha, se ela serve à cena (`serveACena`). `null` = não se sabe de quem é (várias cidades, e a cena não é de nenhuma): evento
 * nenhum mexe nela. Diferente de `cidadeDaCena`, que entre várias escolhe uma, porque lá é só para dar nome a quem mora.
 */
export function cidadeDosEventos(populacao: PopulacaoDaCampanha | undefined, sceneId: string, map: MapaDaCena): Cidade | null {
  const cidades = populacao?.cidades ?? []
  const casas = zonaDasCasas(map.id)
  const pintadas = zonasPintadas(map)
  return (
    cidades.find((c) => c.zonas.some((z) => z.id === casas)) ??
    cidades.find((c) => c.cenas.includes(sceneId)) ??
    cidades.find((c) => c.zonas.some((z) => pintadas.has(z.id))) ??
    (cidades.length === 1 ? (cidades.find((c) => serveACena(c, map)) ?? null) : null)
  )
}

/**
 * A outra cidade em que os moradores das casas daqui ainda são contados (`cidadeDaCena`, a dos nomes e a da lista "Onde cada um está"), quando os
 * eventos da cena já são de `cidade` pela zona pintada; `null` = as duas contas dão a mesma, ou ninguém mora aqui. Os nomes não mudam
 * sozinhos: quem junta as duas é o mestre, pondo a cena na cidade (`trazerACena`).
 */
export function cidadeQueAindaConta(populacao: PopulacaoDaCampanha | undefined, sceneId: string, map: MapaDaCena & Pick<MapData, 'moradia'>, cidade: Cidade): Cidade | null {
  if ((map.moradia?.casas ?? []).length === 0 || cidadeDosEventos(populacao, sceneId, map)?.id !== cidade.id) return null
  const dosNomes = cidadeDaCena(populacao, sceneId, map)
  return dosNomes?.id === cidade.id ? null : dosNomes
}

/** Os ids das Salas em que alguém mora: ninguém faz festa nem feira na casa dos outros. A loja com casa em cima conta como casa. */
export function salasDeCasa(map: MapData): ReadonlySet<string> {
  return new Set(moradiaDaCena(map).casas.flatMap(({ lugar }) => (lugar?.partes ?? []).flatMap((p) => (p.tipo === 'sala' ? p.salas.map((s) => s.id) : []))))
}

/** A festa nesta cena. */
export interface FestaNaCena {
  /** As Salas da zona da festa, fora as casas. */
  readonly salas: readonly string[]
  /** A zona da festa. */
  readonly zona: string
  /** A força: a % dos que não trabalham agora que vai à festa. */
  readonly valor: number
}

/** O que os eventos fazem com os moradores, as lojas e as fichas de uma cena da cidade. */
export interface EventosNasCasas {
  /** Quantos, no mínimo, esperam em cada loja aberta por causa da feira; 0 = só a fila que a loja tem. */
  readonly filaDaFeira: number
  /** Toque de recolher nesta hora: ninguém sai de casa e as lojas estão fechadas. */
  readonly todosEmCasa: boolean
  /** `null` = sem festa, ou ela é numa zona que não está nesta cena. */
  readonly festa: FestaNaCena | null
  /** As zonas Militares da cidade: a ficha que mora nelas não obedece ao toque nem vai à festa. */
  readonly militares: readonly string[]
}

function festaNaCena(cidade: Cidade, map: MapData): FestaNaCena | null {
  const festa = eventoLigado(cidade, 'festa')
  if (festa === null) return null
  const zona = ondeDaFesta(cidade)
  const casas = salasDeCasa(map)
  const salas = (map.gente ?? []).filter((a) => a.zona !== undefined && a.zona === zona && !casas.has(a.sala) && (a.mancha !== undefined || map.regions.some((r) => r.id === a.sala && r.room !== undefined))).map((a) => a.sala)
  return salas.length === 0 || zona === undefined ? null : { salas: [...new Set(salas)], zona, valor: festa.valor }
}

/** Os eventos da cidade nesta cena agora; `null` = nenhum mexe com quem mora ou trabalha nela (tudo como a cena é). */
export function eventosNasCasas(cidade: Cidade | null, map: MapData, periodo: Periodo): EventosNasCasas | null {
  if (cidade === null) return null
  const feira = eventoLigado(cidade, 'feira')
  const todosEmCasa = horaDoToque(periodo) && eventoLigado(cidade, 'recolher') !== null
  const festa = festaNaCena(cidade, map)
  if (feira === null && !todosEmCasa && festa === null) return null
  return { filaDaFeira: feira === null ? 0 : filaDaFeira(feira.valor), todosEmCasa, festa, militares: cidade.zonas.filter((z) => z.uso === USO_SEM_TOQUE).map((z) => z.id) }
}

const guardados = new WeakMap<MapData, { populacao: PopulacaoDaCampanha; sceneId: string; periodo: Periodo; eventos: EventosNasCasas | null }>()

/** O mesmo, a partir da campanha. Guardado por mapa: o passo pergunta a cada tique, e o mapa quase nunca mudou. */
export function eventosDaCena(populacao: PopulacaoDaCampanha | undefined, sceneId: string, map: MapData, periodo: Periodo): EventosNasCasas | null {
  if (populacao === undefined) return null
  const antes = guardados.get(map)
  if (antes !== undefined && antes.populacao === populacao && antes.sceneId === sceneId && antes.periodo === periodo) return antes.eventos
  const eventos = eventosNasCasas(cidadeDosEventos(populacaoNaHora(populacao, periodo), sceneId, map), map, periodo)
  guardados.set(map, { populacao, sceneId, periodo, eventos })
  return eventos
}

/** Os enfeites que a festa quer nesta cena agora. */
export interface EnfeitesNaCena {
  readonly enfeites: EnfeitesDaFesta
  /** A zona da festa. */
  readonly zona: string
  /** Os lugares dela, fora as casas. */
  readonly salas: readonly string[]
}

/** O que a festa quer pôr nesta cena agora; `null` = nada (sem festa, fora da hora dela, sem a chave, ou a zona não está aqui). */
export function enfeitesDaCena(deSempre: PopulacaoDaCampanha | undefined, sceneId: string, map: MapData, periodo: Periodo): EnfeitesNaCena | null {
  const populacao = deSempre === undefined ? undefined : populacaoNaHora(deSempre, periodo)
  const cidade = cidadeDosEventos(populacao, sceneId, map)
  const enfeites = cidade === null ? null : enfeitesLigados(eventoLigado(cidade, 'festa'))
  if (cidade === null || enfeites === null) return null
  const festa = eventosDaCena(deSempre, sceneId, map, periodo)?.festa ?? null
  return festa === null ? null : { enfeites, zona: festa.zona, salas: festa.salas }
}

/** Quem vai à festa entre os que podem: `valor`% deles, sempre os mesmos enquanto a lista é a mesma (o sorteio sai da chave de cada um). */
export function quemVaiAFesta(podem: readonly string[], valor: number): ReadonlySet<string> {
  const sorteados = podem.map((chave) => ({ chave, sorte: sementeDoTexto(`festa|${chave}`) })).sort((a, b) => a.sorte - b.sorte || (a.chave < b.chave ? -1 : 1))
  return new Set(sorteados.slice(0, Math.round((podem.length * valor) / 100)).map((s) => s.chave))
}
