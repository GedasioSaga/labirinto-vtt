import type { MapData, Periodo } from '../../types/map'
import type { Cidade, PopulacaoDaCampanha } from '../../types/populacao'
import { moradiaDaCena } from '../moradia/quemMoraOnde'
import { eventoLigado, filaDaFeira, horaDoToque, ondeDaFesta } from './eventos'
import { zonaDasCasas } from './quemE'

/*
 * OS EVENTOS NUMA CENA (Cidade viva, parte 2, B8): de que cidade a cena é e o que a feira, a festa e o toque de recolher fazem agora com
 * os moradores, as lojas e as fichas dela. A gente de fundo recebe os eventos pela zona (`efetivo.ts`). Calculado na hora de ler; puro.
 */

type MapaDaCena = Pick<MapData, 'id' | 'gente'>

/** As zonas pintadas na cena, sem repetir. */
function zonasPintadas(map: MapaDaCena): ReadonlySet<string> {
  return new Set((map.gente ?? []).flatMap((a) => (a.zona === undefined ? [] : [a.zona])))
}

/**
 * A cidade cujos eventos valem na cena: a que tem os moradores das casas daqui, senão a que lista a cena, senão a da zona pintada, senão a
 * única da campanha. `null` = não se sabe de quem é (várias cidades, e a cena não é de nenhuma): evento nenhum mexe nela. Diferente de
 * `cidadeDaCena`, que sempre escolhe uma, porque lá é só para dar nome a quem mora.
 */
export function cidadeDosEventos(populacao: PopulacaoDaCampanha | undefined, sceneId: string, map: MapaDaCena): Cidade | null {
  const cidades = populacao?.cidades ?? []
  const casas = zonaDasCasas(map.id)
  const pintadas = zonasPintadas(map)
  return (
    cidades.find((c) => c.zonas.some((z) => z.id === casas)) ??
    cidades.find((c) => c.cenas.includes(sceneId)) ??
    cidades.find((c) => c.zonas.some((z) => pintadas.has(z.id))) ??
    (cidades.length === 1 ? (cidades[0] ?? null) : null)
  )
}

/** Os ids das Salas em que alguém mora: ninguém faz festa nem feira na casa dos outros. A loja com casa em cima conta como casa. */
export function salasDeCasa(map: MapData): ReadonlySet<string> {
  return new Set(moradiaDaCena(map).casas.flatMap(({ lugar }) => (lugar?.partes ?? []).flatMap((p) => (p.tipo === 'sala' ? p.salas.map((s) => s.id) : []))))
}

/** A festa nesta cena. */
export interface FestaNaCena {
  /** As Salas da zona da festa, fora as casas. */
  readonly salas: readonly string[]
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
}

function festaNaCena(cidade: Cidade, map: MapData): FestaNaCena | null {
  const festa = eventoLigado(cidade, 'festa')
  if (festa === null) return null
  const zona = ondeDaFesta(cidade)
  const casas = salasDeCasa(map)
  const salas = (map.gente ?? []).filter((a) => a.zona !== undefined && a.zona === zona && !casas.has(a.sala) && map.regions.some((r) => r.id === a.sala && r.room !== undefined)).map((a) => a.sala)
  return salas.length === 0 ? null : { salas: [...new Set(salas)], valor: festa.valor }
}

/** Os eventos da cidade nesta cena agora; `null` = nenhum mexe com quem mora ou trabalha nela (tudo como a cena é). */
export function eventosNasCasas(cidade: Cidade | null, map: MapData, periodo: Periodo): EventosNasCasas | null {
  if (cidade === null) return null
  const feira = eventoLigado(cidade, 'feira')
  const todosEmCasa = horaDoToque(periodo) && eventoLigado(cidade, 'recolher') !== null
  const festa = festaNaCena(cidade, map)
  return feira === null && !todosEmCasa && festa === null ? null : { filaDaFeira: feira === null ? 0 : filaDaFeira(feira.valor), todosEmCasa, festa }
}

/** O mesmo, a partir da campanha. */
export function eventosDaCena(populacao: PopulacaoDaCampanha | undefined, sceneId: string, map: MapData, periodo: Periodo): EventosNasCasas | null {
  return eventosNasCasas(cidadeDosEventos(populacao, sceneId, map), map, periodo)
}
