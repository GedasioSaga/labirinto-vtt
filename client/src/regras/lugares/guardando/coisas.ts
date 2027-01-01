/**
 * O QUE O MESTRE PÔS NUM LUGAR, enquanto ele é refeito: sai para não tomar o terreno do lugar novo, e volta por cima das peças dele, cada coisa no canto
 * que é dela (a mesa dentro da barraca vai com a barraca). O que já estava no canto certo volta exatamente como era. Puro.
 */
import { caixaDaPeca } from '../../../lib/foraDoMapa/caixas'
import { chaveDeFora, doEditor, levarSemSelecao, pecasSemSelecao, type ItemDeFora } from '../../../lib/foraDoMapa/semSelecao'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import { comCadaTipo, TIPOS_DO_EDITOR, type EntidadePorTipo } from '../../../lib/tiposDoEditor'
import { pedacoComASala } from '../../../lib/vida/gente/pedaco'
import type { MapData, PinceladaDeTextura } from '../../../types/map'
import type { SelectionKind } from '../../../types/tools'
import { oQueEstaNele, pontosDaPintura, type CoisasNele, type Inteiro } from '../inteiro'
import type { Guardado } from './guardar'
import { achador, caixaDela, levadaNoEditor, meioDa, passoDe, pecaLevada, type Passo } from './peca'

/** Tudo o que é do mestre e está no lugar, nas salas ou no terreno. */
export function suasCoisas(map: MapData, inteiro: Inteiro): CoisasNele {
  const { dentro, soltas } = oQueEstaNele(map, inteiro)
  const salas = new Set(inteiro.pecas.filter((p) => p.tipo === 'sala').map((p) => p.id))
  // A porta que ele abriu partiu a parede: os pedaços são da sala do lugar, e quem os guarda é a conta das peças.
  const daSala = new Set(map.walls.filter((w) => w.regionId !== undefined && salas.has(w.regionId)).map((w) => w.id))
  return { itens: [...dentro.itens, ...soltas.itens].filter((i) => i.kind !== 'wall' || !daSala.has(i.id)), extras: [...dentro.extras, ...soltas.extras] }
}

function porTipo(itens: readonly ItemDeFora[]): ReadonlyMap<SelectionKind, ReadonlySet<string>> {
  const tipos = new Map<SelectionKind, Set<string>>()
  for (const { kind, id } of doEditor(itens)) tipos.set(kind, (tipos.get(kind) ?? new Set<string>()).add(id))
  return tipos
}

export function semAsCoisas(map: MapData, { itens }: CoisasNele): MapData {
  const saem = porTipo(itens)
  return comCadaTipo(map, (lista, tipo) => { const ids = saem.get(tipo); return ids === undefined ? lista : lista.filter((p) => !ids.has(p.id)) })
}

/** Estas cabem num canto: se ali é parede, vão para o lado. A sala, o desenho e o chão dele só andam. */
const PROCURAM: ReadonlySet<SelectionKind> = new Set<SelectionKind>(['prop', 'carimbo', 'token', 'pin', 'light', 'stair'])

/** O passo de cada peça do editor. A parede de uma sala dele anda com a sala. */
function passosDe(antes: MapData, itens: readonly ItemDeFora[], passoPara: Guardado['passoPara']): ReadonlyMap<string, Passo> {
  const passos = new Map<string, Passo>()
  const medir = <K extends SelectionKind>(tipo: K, ids: ReadonlySet<string>): void => {
    const lista: readonly EntidadePorTipo[K][] = TIPOS_DO_EDITOR[tipo].lista(antes)
    for (const p of lista) {
      if (!ids.has(p.id)) continue
      const caixa = caixaDaPeca(tipo, p, antes.grid)
      if (caixa !== null) passos.set(chaveDeFora({ kind: tipo, id: p.id }), passoPara(meioDa(caixa), pisoDe(p), PROCURAM.has(tipo)))
    }
  }
  porTipo(itens).forEach((ids, tipo) => medir(tipo, ids))
  for (const { id, regionId } of antes.walls) {
    const daSala = regionId === undefined ? undefined : passos.get(chaveDeFora({ kind: 'region', id: regionId }))
    if (daSala !== undefined && passos.has(chaveDeFora({ kind: 'wall', id }))) passos.set(chaveDeFora({ kind: 'wall', id }), daSala)
  }
  return passos
}

/** A lista que ficou vazia saiu do mapa com o lugar: volta, para as coisas dele terem onde entrar. */
const comAsListas = (map: MapData, tipos: ReadonlyMap<SelectionKind, unknown>): MapData => ({
  ...map,
  ...(tipos.has('carimbo') ? { carimbos: map.carimbos ?? [] } : {}), ...(tipos.has('agua') ? { aguas: map.aguas ?? [] } : {}), ...(tipos.has('trilho') ? { trilhos: map.trilhos ?? [] } : {}), ...(tipos.has('abismo') ? { abismos: map.abismos ?? [] } : {}),
  ...(tipos.has('barranco') ? { barranco: map.barranco ?? { quadrado: map.grid, origem: { x: 0, y: 0 }, quadrados: [], rampas: [], riscos: [] } } : {}),
})

function pinturaLevada(passo: PinceladaDeTextura, { leva }: Passo): PinceladaDeTextura {
  const pontos = pontosDaPintura(passo)?.map(leva)
  if (pontos === undefined) return passo
  return 'pontos' in passo ? { ...passo, pontos } : 'alvo' in passo ? { ...passo, alvo: { tipo: 'area', pontos } } : passo
}

/** A gente na rua, o elevador e a pintura que ele pôs, e a gente das salas dele. */
function comOsExtras(antes: MapData, map: MapData, { extras }: CoisasNele, passos: ReadonlyMap<string, Passo>, passoPara: Guardado['passoPara']): MapData {
  const ids = new Set(extras.map((e) => e.id))
  const [achar, salasDeAntes, salas] = [achador(antes), new Map(antes.regions.map((r) => [r.id, r])), new Map(map.regions.map((r) => [r.id, r]))]
  const levar = <T extends { readonly id: string }>(tipo: 'gente' | 'plataforma', lista: readonly T[], piso: (p: T) => number): T[] => lista.map((p) => {
    const caixa = ids.has(p.id) && achar(tipo, p.id) !== undefined ? caixaDela(tipo, p, map.grid) : null
    return caixa === null ? p : (pecaLevada(tipo, p, passoPara(meioDa(caixa), piso(p), false), map.grid) as T) // as: a mesma peça, noutro canto
  })
  return {
    ...map,
    ...(map.gente === undefined ? {} : {
      gente: levar('gente', map.gente, (a) => (a.mancha === undefined ? 0 : pisoDe(a.mancha))).map((area) => {
        const [passo, era, ficou] = [passos.get(chaveDeFora({ kind: 'region', id: area.sala })), salasDeAntes.get(area.sala), salas.get(area.sala)]
        return area.pedaco === undefined || passo === undefined || passo.parado || era === undefined || ficou === undefined ? area : { ...area, pedaco: pedacoComASala(area.pedaco, era, ficou) }
      }),
    }),
    ...(map.plataformas === undefined ? {} : { plataformas: levar('plataforma', map.plataformas, (p) => p.atual) }),
    ...(map.texturas === undefined ? {} : {
      texturas: map.texturas.map((t) => {
        const pontos = ids.has(t.id) ? pontosDaPintura(t) : null
        if (pontos === null || pontos.length === 0) return t
        const xs = pontos.map((p) => p.x).sort((a, b) => a - b)
        const ys = pontos.map((p) => p.y).sort((a, b) => a - b)
        const passo = passoPara({ x: (xs[0] + xs[xs.length - 1]) / 2, y: (ys[0] + ys[ys.length - 1]) / 2 }, pisoDe(t), false)
        return passo.parado ? t : pinturaLevada(t, passo)
      }),
    }),
  }
}

/** `depois` com as coisas dele de volta, cada uma no canto dela no lugar novo. */
export function comAsCoisas(antes: MapData, depois: MapData, coisas: CoisasNele, passoPara: Guardado['passoPara']): MapData {
  const meus = porTipo(coisas.itens)
  const passos = passosDe(antes, coisas.itens, passoPara)
  const comElas = comCadaTipo(comAsListas(depois, meus), <K extends SelectionKind>(lista: EntidadePorTipo[K][], tipo: K): EntidadePorTipo[K][] => {
    const ids = meus.get(tipo)
    if (ids === undefined) return lista
    const eram: readonly EntidadePorTipo[K][] = TIPOS_DO_EDITOR[tipo].lista(antes)
    const voltam = eram.map((p) => { const passo = ids.has(p.id) ? passos.get(chaveDeFora({ kind: tipo, id: p.id })) : undefined; return passo === undefined ? p : levadaNoEditor(tipo, p, passo) })
    const resto = lista.filter((p) => !ids.has(p.id))
    const alheias = voltam.filter((p) => !ids.has(p.id))
    const deAgora = new Map(resto.map((p) => [p.id, p]))
    // As mesmas de antes: a ordem da lista não muda, e as do lugar entram como estão agora.
    return alheias.length === resto.length && alheias.every((p, i) => p.id === resto[i].id) ? voltam.map((p) => deAgora.get(p.id) ?? p) : [...resto, ...voltam.filter((p) => ids.has(p.id))]
  })
  const semEscolha = new Map(pecasSemSelecao(antes).map((p) => [chaveDeFora(p.item), p]))
  const comTudo = coisas.itens.reduce((atual, item) => {
    const peca = semEscolha.get(chaveDeFora(item))
    if (peca === undefined) return atual
    const meio = meioDa(peca.caixa)
    const passo = passoPara(meio, peca.piso, false)
    const la = passo.leva(meio)
    return passo.parado ? atual : levarSemSelecao(atual, [item], { dx: la.x - meio.x, dy: la.y - meio.y }).map
  }, comElas)
  return comOsExtras(antes, comTudo, coisas, passos, passoPara)
}

/** O passo das coisas de um lugar que não muda de canto nem de arranjo. */
export const NADA_ANDA: Guardado['passoPara'] = (meio) => passoDe(meio, meio, 0)
