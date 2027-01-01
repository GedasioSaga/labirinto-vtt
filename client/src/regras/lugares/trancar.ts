/**
 * TRANCAR O LUGAR INTEIRO e SOLTAR AS PEÇAS (01/01/2027). Trancado = toda peça dele que tem cadeado está com ele fechado: é o mesmo cadeado da ficha de
 * cada peça, e o arquivo não ganha campo novo. Soltar tira o lugar da lista, e as peças ficam onde estão, como mapa comum. Puro.
 */
import type { SelectionKind } from '../../types/tools'
import type { MapData } from '../../types/map'
import type { FormaDoRelevo } from '../../types/mapa/relevo'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { comCadaTipo, TIPOS_DO_EDITOR, TODOS_OS_TIPOS, type ItemDoEditor } from '../../lib/tiposDoEditor'
import type { Inteiro } from './inteiro'

/** A água, o risco, o abismo e o trilho não têm cadeado próprio: quem os segura é a camada. */
const SEM_CADEADO: ReadonlySet<SelectionKind> = new Set<SelectionKind>(['agua', 'barranco', 'abismo', 'trilho', 'zone', 'poca', 'plataforma', 'gente'])
const fechada = (p: object): boolean => 'locked' in p && p.locked === true

export function estaTrancado(map: MapData, { pecas }: Pick<Inteiro, 'pecas'>): boolean {
  const ids = new Set(pecas.map((p) => p.id))
  let tem = false
  for (const tipo of TODOS_OS_TIPOS) {
    if (SEM_CADEADO.has(tipo)) continue
    const lista: readonly ItemDoEditor[] = TIPOS_DO_EDITOR[tipo].lista(map)
    for (const p of lista) {
      if (!ids.has(p.id)) continue
      if (!fechada(p)) return false
      tem = true
    }
  }
  return tem
}

/** O mapa com o lugar inteiro trancado ou solto. */
export function comTranca(map: MapData, { pecas, piso }: Pick<Inteiro, 'pecas' | 'piso'>, trancar: boolean): MapData {
  const ids = new Set(pecas.map((p) => p.id))
  const depois = comCadaTipo(map, (lista, tipo) => {
    if (SEM_CADEADO.has(tipo) || !lista.some((p) => ids.has(p.id))) return lista
    return lista.map((p) => (!ids.has(p.id) || fechada(p) === trancar ? p : { ...p, locked: trancar ? true : undefined }))
  })
  const formas = new Set(pecas.filter((p) => p.tipo === 'relevo').map((p) => `${p.piso ?? piso}:${p.id}`))
  if (formas.size === 0) return depois
  return { ...depois, alturas: depois.alturas?.map((andar) => ({ ...andar, formas: andar.formas.map((f): FormaDoRelevo => (formas.has(`${pisoDe(andar)}:${f.id}`) ? { ...f, trancada: trancar ? true : undefined } : f)) })) }
}

/** O mapa sem o registro do lugar: nenhuma peça sai nem muda. O lugar que nasceu numa cena pronta também deixa de ser dela. */
export function semRegistro(map: MapData, inteiro: Inteiro): MapData {
  const { id } = inteiro.registro
  if (inteiro.qual === 'base') {
    const { basesDaMarinha = [], ...resto } = map
    const ficam = basesDaMarinha.filter((b) => b.id !== id)
    return ficam.length === 0 ? resto : { ...resto, basesDaMarinha: ficam }
  }
  if (inteiro.qual === 'mega') {
    const { megaestruturas = [], ...resto } = map
    const ficam = megaestruturas.filter((m) => m.id !== id)
    return ficam.length === 0 ? resto : { ...resto, megaestruturas: ficam }
  }
  const { lugares = [], ...resto } = map
  const ficam = lugares.filter((l) => l.id !== id).map((l) => {
    if (l.dentro?.includes(id) !== true) return l
    const { dentro, ...cena } = l
    const nela = dentro.filter((d) => d !== id)
    return nela.length === 0 ? cena : { ...cena, dentro: nela }
  })
  return ficam.length === 0 ? resto : { ...resto, lugares: ficam }
}
