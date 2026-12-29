import type { Adventure } from '../../lib/adventure'
import type { PastaAberta } from '../../lib/pastasDeMapas'
import type { MapData } from '../../types/map'
import { raizDoMapa } from '../raizDoMapa'
import type { AdventureState } from './estado'

/**
 * ABRIR NÃO SUJA (24/12/2026). A leitura completa o mapa antigo: a ficha de NPC ganha lugar no acervo, o portal antigo
 * vira cena, o nome posto segue o verbete. Isso vai no próximo Salvar (`dirty`, `structureDirty`, `pastaSuja`), mas não é
 * mudança do mestre, e sozinho não pede para salvar: sem gravar, a próxima abertura refaz a mesma conta.
 *
 * Aqui fica cada parte COMO A LEITURA A DEIXOU. Enquanto ela é o mesmo objeto, ninguém mexeu; toda mudança faz objeto novo.
 * Na cena, o NPC que andou sozinho também não conta (29/12/2026): comparam-se as raízes (`stores/raizDoMapa.ts`).
 */
export interface DaLeitura {
  readonly adventure: Adventure | null
  readonly pasta: PastaAberta | null
  readonly cenas: Readonly<Record<string, MapData>>
}

export const NADA_DA_LEITURA: DaLeitura = { adventure: null, pasta: null, cenas: {} }

type Partes = Pick<AdventureState, 'adventure' | 'structureDirty' | 'pasta' | 'pastaSuja' | 'cache' | 'dirty' | 'activeSceneId' | 'daLeitura'>

/** A lista de cenas por salvar tem mudança do mestre? */
export function listaDoMestre({ structureDirty, adventure, daLeitura }: Pick<Partes, 'structureDirty' | 'adventure' | 'daLeitura'>): boolean {
  return structureDirty && adventure !== daLeitura.adventure
}

/** A cópia da pasta por salvar tem mudança do mestre? */
export function pastaDoMestre({ pastaSuja, pasta, daLeitura }: Pick<Partes, 'pastaSuja' | 'pasta' | 'daLeitura'>): boolean {
  return pastaSuja && pasta !== daLeitura.pasta
}

/** Esta cena por salvar tem mudança do mestre? A aberta que a leitura completou responde pelo `isDirty` do editor. */
function cenaDoMestre({ cache, dirty, activeSceneId, daLeitura }: Partes, id: string): boolean {
  if (dirty[id] !== true) return false
  const lida = daLeitura.cenas[id]
  if (lida === undefined) return true
  if (id === activeSceneId) return false
  const slot = cache[id]
  return slot === undefined || slot.status !== 'ok' || raizDoMapa(slot.map) !== raizDoMapa(lida)
}

/** Uma cena de fundo mudou de `antes` para `depois`: se foi só um NPC andando, e nada nela esperava pelo Salvar, ela segue sem pedir. */
export function aoMudarNoFundo(state: Partes, id: string, antes: MapData, depois: MapData): DaLeitura {
  const { daLeitura } = state
  if (raizDoMapa(antes) !== raizDoMapa(depois) || daLeitura.cenas[id] !== undefined || cenaDoMestre(state, id)) return daLeitura
  return { ...daLeitura, cenas: { ...daLeitura.cenas, [id]: depois } }
}

/** A cena que sai do editor com um NPC noutro lugar, e nada do mestre por salvar: vai no próximo Salvar, sem pedir. */
export function aoSairDaCena(state: Partes, id: string, map: MapData): DaLeitura {
  return cenaDoMestre(state, id) ? state.daLeitura : { ...state.daLeitura, cenas: { ...state.daLeitura.cenas, [id]: map } }
}

/** A cena que vai ao editor: aberta, quem diz se mudou é o `isDirty`; a que já tinha mudança do mestre segue por salvar. */
export function aoAbrirACena(antes: Partes, id: string, noEditor: MapData): DaLeitura {
  if (antes.daLeitura.cenas[id] === undefined) return antes.daLeitura
  const { [id]: _lida, ...outras } = antes.daLeitura.cenas
  return { ...antes.daLeitura, cenas: cenaDoMestre(antes, id) ? outras : { ...outras, [id]: noEditor } }
}

/**
 * As cenas de `gravadas` e a lista foram ao disco: como a leitura as deixou já não diz nada. Voltar àquele mapa pelo
 * Ctrl+Z desfaz o que está gravado, e isso é mudança do mestre. `antes`: a marca no começo da gravação; a lista que a
 * leitura completou no meio dela (cena nova que chegou) segue marcada. `deAgora`: o mapa de cada cena depois da gravação;
 * onde só um NPC andou enquanto o disco gravava, a cena não volta a pedir.
 */
export function depoisDeGravar(antes: DaLeitura, agora: DaLeitura, gravadas: ReadonlyMap<string, MapData>, deAgora: (id: string) => MapData | undefined = () => undefined): DaLeitura {
  const andaram = [...gravadas].flatMap(([id, gravado]): [string, MapData][] => {
    const map = deAgora(id)
    return map !== undefined && map !== gravado && raizDoMapa(map) === raizDoMapa(gravado) ? [[id, map]] : []
  })
  return {
    ...agora,
    adventure: agora.adventure === antes.adventure ? null : agora.adventure,
    cenas: Object.fromEntries([...Object.entries(agora.cenas).filter(([id]) => !gravadas.has(id)), ...andaram]),
  }
}

/**
 * A leitura completou a cena ABERTA, que não tinha nada por salvar no editor: ela vai no próximo Salvar mesmo se o mestre
 * trocar de cena antes. A que já estava por salvar por mudança dele (sem a marca) continua dele.
 */
export function abertaCompletada({ activeSceneId, dirty, daLeitura }: Partes, map: MapData): Partial<Partes> {
  if (activeSceneId === null || (dirty[activeSceneId] === true && daLeitura.cenas[activeSceneId] === undefined)) return {}
  return { dirty: { ...dirty, [activeSceneId]: true }, daLeitura: { ...daLeitura, cenas: { ...daLeitura.cenas, [activeSceneId]: map } } }
}

export function temMudancaDoMestre(state: Partes): boolean {
  return listaDoMestre(state) || pastaDoMestre(state) || Object.keys(state.dirty).some((id) => cenaDoMestre(state, id))
}

/** A leitura mexeu no estado: a parte que não tinha mudança do mestre segue sem ter; a que tinha, segue por salvar. */
export function depoisDaLeitura(antes: Partes, depois: Partes): DaLeitura {
  const cenas: Record<string, MapData> = { ...antes.daLeitura.cenas }
  for (const id of Object.keys(depois.dirty)) {
    const slot = depois.cache[id]
    if (id !== depois.activeSceneId && slot?.status === 'ok' && slot !== antes.cache[id] && !cenaDoMestre(antes, id)) cenas[id] = slot.map
  }
  return {
    adventure: depois.adventure === antes.adventure || listaDoMestre(antes) ? antes.daLeitura.adventure : depois.adventure,
    pasta: depois.pasta === antes.pasta || pastaDoMestre(antes) ? antes.daLeitura.pasta : depois.pasta,
    cenas,
  }
}
