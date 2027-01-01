/**
 * O LUGAR INTEIRO (01/01/2027): o lugar pronto, a cena pronta, a base da Marinha e a megaestrutura vistos do mesmo jeito, para a mão do mestre pegar
 * qualquer um de uma vez. Aqui se acha de quem é uma peça, e o que o mestre pôs nele: o que está dentro das salas vai sempre junto, e o que só está em
 * cima do terreno (a ficha, o pino, a árvore dele no pátio) espera a resposta do mestre. Puro.
 */
import { pecaDoItem, type PecaDeFora } from '../../lib/foraDoMapa/fora'
import { pecasSemSelecao, type ItemDeFora } from '../../lib/foraDoMapa/semSelecao'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { pointInPolygonInclusive } from '../../lib/roomNesting'
import type { SelectionItem } from '../../lib/selectionModel'
import { ehOMarDaCidade } from '../../lib/terrenoNaSelecao'
import { comCadaTipo, TIPOS_DO_EDITOR, TODOS_OS_TIPOS, type TipoDoEditor } from '../../lib/tiposDoEditor'
import type { MapData, PinceladaDeTextura, RegionPoint } from '../../types/map'
import type { LugarNoMapa, TipoDePecaDoLugar } from '../../types/mapa/lugares'
import type { BaseNoMapa, TipoDePecaDaBase } from '../../types/mapa/marinha'
import type { MegaNoMapa, TipoDePecaDaMega } from '../../types/mapa/megaestruturas'
import type { SelectionKind } from '../../types/tools'
import { nomeDaBase } from '../marinha/escolhas'
import { semABase } from '../marinha/tirar'
import { nomeDaMega } from '../megaestruturas/escolhas'
import { semAMega } from '../megaestruturas/tirar'
import { nomeNaPlaca } from './montar'
import { NOME_DO_TIPO } from './nomes'
import { semOsLugares } from './tirar'
import { lugaresDeDentro } from './vivos'

/** Um pedaço do mapa, em px de mundo. */
export type CaixaNoMapa = PecaDeFora['caixa']

/** Em que lista do mapa ele mora: `lugares` (os lugares e as cenas prontas), `basesDaMarinha` ou `megaestruturas`. */
export type QualInteiro = 'lugar' | 'base' | 'mega'
export interface RefDoInteiro {
  readonly qual: QualInteiro
  readonly id: string
}
export const mesmoInteiro = (a: RefDoInteiro | null, b: RefDoInteiro | null): boolean => a?.qual === b?.qual && a?.id === b?.id

export type TipoDePeca = TipoDePecaDoLugar | TipoDePecaDaBase | TipoDePecaDaMega
export interface PecaDoInteiro {
  readonly tipo: TipoDePeca
  readonly id: string
  readonly piso?: number
}

/** O que o editor chama cada peça; `null` = o editor não a escolhe, e ela anda por conta própria (`levar.ts`). */
export const NO_EDITOR: Readonly<Record<TipoDePeca, SelectionKind | null>> = {
  chao: 'floor', sala: 'region', parede: 'wall', objeto: 'prop', arvore: 'carimbo', agua: 'agua', escada: 'stair', trilho: 'trilho', risco: 'barranco', abismo: 'abismo', ficha: 'token', gente: null, plataforma: null, trem: null, relevo: null,
}

export type Inteiro = {
  readonly nome: string
  readonly piso: number
  /** O terreno dele, em px de mundo. */
  readonly caixa: CaixaNoMapa
  /** As peças dele e as dos lugares que nasceram dentro dele. */
  readonly pecas: readonly PecaDoInteiro[]
} & (
  | { readonly qual: 'lugar'; readonly registro: LugarNoMapa; readonly dentro: readonly LugarNoMapa[] }
  | { readonly qual: 'base'; readonly registro: BaseNoMapa }
  | { readonly qual: 'mega'; readonly registro: MegaNoMapa }
)

const caixaDe = ({ x, y, largura, altura }: LugarNoMapa | BaseNoMapa | MegaNoMapa): CaixaNoMapa => ({ minX: x, minY: y, maxX: x + largura, maxY: y + altura })

export function acharInteiro(map: MapData, { qual, id }: RefDoInteiro): Inteiro | null {
  if (qual === 'base') {
    const base = map.basesDaMarinha?.find((b) => b.id === id)
    return base === undefined ? null : { qual, registro: base, nome: base.nome.trim() === '' ? nomeDaBase(base) : base.nome, piso: pisoDe(base), caixa: caixaDe(base), pecas: base.pecas }
  }
  if (qual === 'mega') {
    const mega = map.megaestruturas?.find((m) => m.id === id)
    return mega === undefined ? null : { qual, registro: mega, nome: mega.nome.trim() === '' ? nomeDaMega(mega) : mega.nome, piso: pisoDe(mega), caixa: caixaDe(mega), pecas: mega.pecas }
  }
  const lugar = map.lugares?.find((l) => l.id === id)
  if (lugar === undefined) return null
  const dentro = lugaresDeDentro(map, lugar)
  const escrito = nomeNaPlaca(map, lugar)
  return { qual, registro: lugar, dentro, nome: escrito.trim() === '' ? NOME_DO_TIPO[lugar.tipo] : escrito, piso: pisoDe(lugar), caixa: caixaDe(lugar), pecas: [lugar, ...dentro].flatMap((l) => l.pecas) }
}

/** As peças que o editor escolhe, no formato da seleção dele. */
export const pecasNoEditor = ({ pecas }: Pick<Inteiro, 'pecas'>): SelectionItem[] =>
  pecas.flatMap(({ tipo, id }) => {
    const kind = NO_EDITOR[tipo]
    return kind === null ? [] : [{ kind, id }]
  })

// ---------------------------------------------------------------- de quem é esta peça

type Registros = readonly { readonly id: string; readonly pecas: readonly PecaDoInteiro[] }[]
const indices = new WeakMap<Registros, ReadonlyMap<string, string>>()
/** De que registro é cada peça. O número da forma do relevo só vale no andar dela, e por isso ela fica de fora. */
function donos(registros: Registros | undefined): ReadonlyMap<string, string> {
  if (registros === undefined) return new Map()
  const pronto = indices.get(registros)
  if (pronto !== undefined) return pronto
  const feito = new Map(registros.flatMap(({ id, pecas }) => pecas.filter((p) => p.tipo !== 'relevo').map((p) => [p.id, id] as const))) // as const: um par, e não uma lista
  indices.set(registros, feito)
  return feito
}

/** Os lugares inteiros de que a peça faz parte: o dela e, se ele nasceu numa cena pronta, a cena. Nenhum: a peça é do mestre. */
export function inteirosDaPeca(map: MapData, { kind, id }: SelectionItem): RefDoInteiro[] {
  // A porta que o mestre abriu depois partiu a parede: os pedaços novos são da sala deles.
  const sala = kind === 'wall' ? map.walls.find((w) => w.id === id)?.regionId : undefined
  const dono = (registros: Registros | undefined): string | undefined => donos(registros).get(id) ?? (sala === undefined ? undefined : donos(registros).get(sala))
  const [lugar, base, mega] = [dono(map.lugares), dono(map.basesDaMarinha), dono(map.megaestruturas)]
  const cena = lugar === undefined ? undefined : map.lugares?.find((l) => l.dentro?.includes(lugar) === true)
  return [
    ...(lugar === undefined ? [] : [{ qual: 'lugar' as const, id: lugar }]), ...(cena === undefined ? [] : [{ qual: 'lugar' as const, id: cena.id }]), // as const: nomes da lista
    ...(base === undefined ? [] : [{ qual: 'base' as const, id: base }]), ...(mega === undefined ? [] : [{ qual: 'mega' as const, id: mega }]), // as const: nomes da lista
  ]
}

// ---------------------------------------------------------------- o que o mestre pôs nele

/** O que tem lugar no mapa e não está na seleção do editor nem na lista do que fica fora do mapa. */
export interface ExtraNele {
  readonly tipo: 'gente' | 'plataforma' | 'pintura'
  readonly id: string
}
export interface CoisasNele {
  readonly itens: readonly ItemDeFora[]
  readonly extras: readonly ExtraNele[]
}
export interface OQueEstaNele {
  /** Nas salas dele: é mobília do lugar, e vai sempre junto. */
  readonly dentro: CoisasNele
  /** No terreno dele, fora das salas, e toda ficha e todo pino: o mestre diz se vai. */
  readonly soltas: CoisasNele
}

/** Quanto a zona oculta pode passar da beira e ainda ser a deste lugar, em casas: deixada para trás, ela mostraria o que escondia. */
const FOLGA_DA_ZONA = 2

interface Candidata {
  readonly piso: number
  readonly caixa: CaixaNoMapa
  readonly item?: ItemDeFora
  readonly extra?: ExtraNele
}

/** Os pontos que o pincel ou o balde guardam com o lugar deles; `null` = ele segue a sala ou o desenho pelo número. */
export const pontosDaPintura = (passo: PinceladaDeTextura): readonly RegionPoint[] | null =>
  'pontos' in passo ? passo.pontos : 'alvo' in passo && passo.alvo.tipo === 'area' && !('planta' in passo && passo.planta !== undefined) ? passo.alvo.pontos : null

const caixaDosPontos = (pontos: readonly RegionPoint[]): CaixaNoMapa => ({
  minX: pontos.reduce((m, p) => Math.min(m, p.x), Infinity), minY: pontos.reduce((m, p) => Math.min(m, p.y), Infinity), maxX: pontos.reduce((m, p) => Math.max(m, p.x), -Infinity), maxY: pontos.reduce((m, p) => Math.max(m, p.y), -Infinity),
})

function doTipo<K extends SelectionKind>(map: MapData, tipo: K, ficam: ReadonlySet<string>): PecaDeFora[] {
  const linha: TipoDoEditor<K> = TIPOS_DO_EDITOR[tipo]
  return linha.lista(map).flatMap((item) => (ficam.has(item.id) ? [] : (pecaDoItem(tipo, item, map.grid) ?? [])))
}

/** Tudo no mapa que tem lugar próprio, menos o que é de algum lugar pronto, da cidade ou o chão que fica embaixo de tudo. */
function candidatas(map: MapData): Candidata[] {
  const ficam = new Set([
    ...[map.lugares, map.basesDaMarinha, map.megaestruturas].flatMap((registros: Registros | undefined) => [...donos(registros).keys()]),
    ...map.floor.filter((p) => p.noFundo === true || p.rua === true).map((p) => p.id), ...(map.aguas ?? []).filter((a) => ehOMarDaCidade(map, a.id)).map((a) => a.id),
  ])
  return [
    ...TODOS_OS_TIPOS.flatMap((tipo) => doTipo(map, tipo, ficam)), ...pecasSemSelecao(map),
    ...(map.gente ?? []).flatMap(({ id, mancha }): Candidata[] => {
      if (mancha === undefined || ficam.has(id)) return []
      const { casa, coluna, linha, colunas, linhas } = mancha
      return [{ extra: { tipo: 'gente', id }, piso: pisoDe(mancha), caixa: { minX: coluna * casa, minY: linha * casa, maxX: (coluna + colunas) * casa, maxY: (linha + linhas) * casa } }]
    }),
    ...(map.plataformas ?? []).filter((p) => !ficam.has(p.id)).map(({ id, x, y, largura, altura, atual }): Candidata => ({ extra: { tipo: 'plataforma', id }, piso: atual, caixa: { minX: x, minY: y, maxX: x + largura, maxY: y + altura } })),
    ...(map.texturas ?? []).flatMap((passo): Candidata[] => {
      const pontos = pontosDaPintura(passo)
      return pontos === null || pontos.length === 0 ? [] : [{ extra: { tipo: 'pintura', id: passo.id }, piso: pisoDe(passo), caixa: caixaDosPontos(pontos) }]
    }),
  ]
}

const SAI_ANDANDO: ReadonlySet<string> = new Set(['token', 'pin'])
/** Estes estão onde o meio deles está: a mesa encostada na beira ainda é do lugar. */
const PELO_MEIO: ReadonlySet<string> = new Set(['token', 'pin', 'prop', 'carimbo', 'light', 'poca', 'papel', 'selo'])

const juntar = (coisas: readonly Candidata[]): CoisasNele => ({ itens: coisas.flatMap((c) => c.item ?? []), extras: coisas.flatMap((c) => c.extra ?? []) })

export function oQueEstaNele(map: MapData, { caixa, pecas, piso }: Inteiro): OQueEstaNele {
  const dele = new Set(pecas.map((p) => p.id))
  const salas = map.regions.filter((r) => dele.has(r.id))
  const pisos = pisosDoInteiro(map, { pecas, piso })
  const cabe = (c: CaixaNoMapa, folga = 0): boolean => c.minX >= caixa.minX - folga && c.minY >= caixa.minY - folga && c.maxX <= caixa.maxX + folga && c.maxY <= caixa.maxY + folga
  const [dentro, soltas]: [Candidata[], Candidata[]] = [[], []]
  for (const coisa of candidatas(map)) {
    if (!pisos.has(coisa.piso)) continue
    const { caixa: c, item } = coisa
    const meio = { x: (c.minX + c.maxX) / 2, y: (c.minY + c.maxY) / 2 }
    if (item?.kind === 'zone') {
      if (cabe(c, FOLGA_DA_ZONA * map.grid)) dentro.push(coisa)
      continue
    }
    if (!cabe(item !== undefined && PELO_MEIO.has(item.kind) ? { minX: meio.x, minY: meio.y, maxX: meio.x, maxY: meio.y } : c)) continue
    const naSala = salas.some((r) => pisoDe(r) === coisa.piso && pointInPolygonInclusive(meio, r.points))
    if (naSala && (item === undefined || !SAI_ANDANDO.has(item.kind))) dentro.push(coisa)
    else soltas.push(coisa)
  }
  return { dentro: juntar(dentro), soltas: juntar(soltas) }
}

/** Os andares em que ele tem peça. */
export function pisosDoInteiro(map: MapData, { pecas, piso }: Pick<Inteiro, 'pecas' | 'piso'>): ReadonlySet<number> {
  const dele = new Set(pecas.map((p) => p.id))
  return new Set([piso, ...pecas.flatMap((p) => p.piso ?? []), ...[map.regions, map.floor, map.props].flatMap((lista) => lista.filter((p) => dele.has(p.id)).map((p) => pisoDe(p)))])
}

const quantas = (n: number, uma: string, varias: string): string[] => (n === 0 ? [] : [n === 1 ? uma : varias.replace('#', String(n))])
const emLista = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

/** "Levar também as 2 fichas que estão nele?" `null` = não há nada a perguntar. */
export function perguntaDasSoltas({ itens, extras }: CoisasNele): string | null {
  const [fichas, pinos] = [itens.filter((i) => i.kind === 'token').length, itens.filter((i) => i.kind === 'pin').length]
  const coisas = itens.length - fichas - pinos + extras.length
  const quais = [...quantas(fichas, 'a ficha', 'as # fichas'), ...quantas(pinos, 'o pino', 'os # pinos'), ...quantas(coisas, '1 coisa sua', '# coisas suas')]
  return quais.length === 0 ? null : `Levar também ${emLista.format(quais)} que ${fichas + pinos + coisas === 1 ? 'está' : 'estão'} nele?`
}

/** O mapa sem ele e sem o que o mestre pôs nele: quem só muda de canto não esbarra em si mesmo. As casas que abriram espaço continuam fora, e o mapa não encolhe. */
export function semOInteiro(map: MapData, ref: RefDoInteiro): MapData {
  const inteiro = acharInteiro(map, ref)
  if (inteiro === null) return map
  const { dentro, soltas } = oQueEstaNele(map, inteiro)
  const saem = new Set([...dentro.itens, ...soltas.itens].map((i) => i.id))
  const sem = comCadaTipo(map, (lista) => (lista.some((p) => saem.has(p.id)) ? lista.filter((p) => !saem.has(p.id)) : lista))
  if (inteiro.qual === 'lugar') return semOsLugares(sem, [inteiro.registro, ...inteiro.dentro])
  if (inteiro.qual === 'base') return semABase(sem, { ...inteiro.registro, cresceu: undefined })
  return semAMega(sem, { ...inteiro.registro, cresceu: undefined })
}
