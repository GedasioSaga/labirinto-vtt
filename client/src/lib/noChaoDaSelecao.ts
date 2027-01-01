/**
 * POÇA, PLATAFORMA (elevador) E GENTE DA RUA na seleção do editor (01/01/2027): o clique, o laço, o mover, a cópia e a caixa, no molde de
 * `trilhosNaSelecao.ts`. As três são do chão: a camada Chão as esconde e as tranca. Puro.
 *
 * A gente anda em casas inteiras, porque a mancha dela é por casa. A gente de uma Sala é da ficha da Sala, e a das ruas de um bairro do
 * Construtor é da ficha do bairro: esta se escolhe, para a ficha dizer isso, mas não anda, não copia e não se apaga.
 */
import type { MapData, RegionPoint } from '../types/map'
import type { CamadaId } from '../types/mapa/camadas'
import type { Plataforma } from '../types/mapa/plataformas'
import type { Poca } from '../types/mapa/pocas'
import type { AreaDeGente } from '../types/mapa/vida'
import type { Selection } from '../types/tools'
import { pontoNaPlataforma, TETO_DE_PLATAFORMAS } from '../regras/plataforma'
import { limitarRaioDaPoca, pocaEm, raioEmPx, TETO_DE_POCAS } from '../regras/pocas'
import { ehGenteDoBairro } from '../regras/populacao/rua/doBairro'
import { casasDaMancha, ehRua, manchaDasCasas, pontoNaPintura } from '../regras/populacao/rua/mancha'
import { contextoDeCamadas } from './camadas/consulta'
import { PISO_MAX, PISO_MIN, pisoDe } from './pisoDaEntidade'

export const CAMADA_DO_QUE_ESTA_NO_CHAO: CamadaId = 'chao'

interface Caixa {
  readonly minX: number
  readonly minY: number
  readonly maxX: number
  readonly maxY: number
}

/** Os três campos delas na seleção por área (`AreaSelection`). */
export interface IdsNoChao {
  pocas?: string[]
  plataformas?: string[]
  gente?: string[]
}

export type NoChao = Selection & { kind: 'poca' | 'plataforma' }

const mexivel = (map: MapData): boolean => !contextoDeCamadas(map).travada(CAMADA_DO_QUE_ESTA_NO_CHAO)
/** O mestre vê o Chão e pode mexer nele. Com ele trancado, o clique passa para quem está por baixo. */
const alcancavel = (map: MapData): boolean => mexivel(map) && contextoDeCamadas(map).mestreVe(CAMADA_DO_QUE_ESTA_NO_CHAO)

/** A plataforma é de todos os andares em que para: no que ela não está, o poço dela aparece. */
export const plataformasNoPiso = (map: MapData, piso: number): readonly Plataforma[] => (map.plataformas ?? []).filter((p) => p.paradas.includes(piso))

type GenteDaRua = AreaDeGente & { mancha: NonNullable<AreaDeGente['mancha']> }
export const genteNoPiso = (map: MapData, piso: number): readonly GenteDaRua[] => (map.gente ?? []).filter(ehRua).filter((a) => pisoDe(a.mancha) === piso)

/** As poças e as plataformas debaixo do dedo, de cima para baixo. */
export function noChaoNoPonto(map: MapData, piso: number, p: RegionPoint): readonly NoChao[] {
  if ((map.pocas === undefined && map.plataformas === undefined) || !alcancavel(map)) return []
  const plataformas = plataformasNoPiso(map, piso).filter((x) => pontoNaPlataforma(x, p))
  const pocas = (map.pocas ?? []).filter((x) => pocaEm([x], p, map.grid, piso) !== null)
  return [...[...plataformas].reverse().map(({ id }): NoChao => ({ kind: 'plataforma', id })), ...[...pocas].reverse().map(({ id }): NoChao => ({ kind: 'poca', id }))]
}

/** A gente da rua debaixo do dedo, a do bairro também. */
export function genteNoPonto(map: MapData, piso: number, p: RegionPoint): AreaDeGente | null {
  if (map.gente === undefined || !alcancavel(map)) return null
  return [...genteNoPiso(map, piso)].reverse().find((a) => pontoNaPintura(a.mancha, p)) ?? null
}

export function caixaDaPoca(poca: Poca, grid: number): Caixa {
  const r = raioEmPx(poca, grid)
  return { minX: poca.x - r, minY: poca.y - r, maxX: poca.x + r, maxY: poca.y + r }
}
export const caixaDaPlataforma = ({ x, y, largura, altura }: Plataforma): Caixa => ({ minX: x, minY: y, maxX: x + largura, maxY: y + altura })
export function caixaDaGente({ mancha }: AreaDeGente): Caixa | null {
  if (mancha === undefined) return null
  const { casa, coluna, linha, colunas, linhas } = mancha
  return { minX: coluna * casa, minY: linha * casa, maxX: (coluna + colunas) * casa, maxY: (linha + linhas) * casa }
}

/** O que o laço pega. A gente do bairro fica de fora: ela não anda com o conjunto. */
export function idsNoChaoNaArea(map: MapData, piso: number, naArea: (forma: { kind: 'rect' } & Caixa) => boolean): IdsNoChao {
  if (!alcancavel(map)) return {}
  const pocas = (map.pocas ?? []).filter((p) => pisoDe(p) === piso && naArea({ kind: 'rect', ...caixaDaPoca(p, map.grid) })).map((p) => p.id)
  const plataformas = plataformasNoPiso(map, piso).filter((p) => naArea({ kind: 'rect', ...caixaDaPlataforma(p) })).map((p) => p.id)
  const gente = genteNoPiso(map, piso).filter((a) => {
    const caixa = caixaDaGente(a)
    if (ehGenteDoBairro(a) || caixa === null || !naArea({ kind: 'rect', ...caixa })) return false
    // A rua em L: encostar na caixa dela não basta, o laço tem de encostar numa casa.
    const { casa } = a.mancha
    return casasDaMancha(a.mancha).some(([c, l]) => naArea({ kind: 'rect', minX: c * casa, minY: l * casa, maxX: (c + 1) * casa, maxY: (l + 1) * casa }))
  }).map((a) => a.id)
  return { ...(pocas.length > 0 ? { pocas } : {}), ...(plataformas.length > 0 ? { plataformas } : {}), ...(gente.length > 0 ? { gente } : {}) }
}

const escolhidos = <T extends { readonly id: string }>(lista: readonly T[] | undefined, ids: readonly string[] | undefined): readonly T[] => {
  if (ids === undefined || ids.length === 0 || lista === undefined) return []
  const quais = new Set(ids)
  return lista.filter((x) => quais.has(x.id))
}

export const caixasNoChao = (map: MapData, { pocas, plataformas, gente }: IdsNoChao): readonly Caixa[] => [
  ...escolhidos(map.pocas, pocas).map((p) => caixaDaPoca(p, map.grid)),
  ...escolhidos(map.plataformas, plataformas).map(caixaDaPlataforma),
  ...escolhidos(map.gente, gente).flatMap((a) => caixaDaGente(a) ?? []),
]

/** Para o anel de quem passa o mouse: a roda da poça, e o quadro da plataforma e da gente. */
export function contornoNoChao(map: MapData, { kind, id }: Selection): RegionPoint[] | null {
  const poca = kind === 'poca' ? map.pocas?.find((p) => p.id === id) : undefined
  if (poca !== undefined) {
    const r = raioEmPx(poca, map.grid)
    return Array.from({ length: 24 }, (_, i) => ({ x: poca.x + r * Math.cos((i * Math.PI) / 12), y: poca.y + r * Math.sin((i * Math.PI) / 12) }))
  }
  const [caixa] = caixasNoChao(map, kind === 'plataforma' ? { plataformas: [id] } : kind === 'gente' ? { gente: [id] } : {})
  return caixa === undefined ? null : [{ x: caixa.minX, y: caixa.minY }, { x: caixa.maxX, y: caixa.minY }, { x: caixa.maxX, y: caixa.maxY }, { x: caixa.minX, y: caixa.maxY }]
}

/** A gente escolhida andando em casas inteiras: `casas` diz quantas, pelo tamanho da casa da mancha. */
function comAGenteAndando(map: MapData, ids: readonly string[] | undefined, casas: (casa: number) => readonly [number, number]): MapData {
  const quais = new Set(escolhidos(map.gente, ids).filter((a) => !ehGenteDoBairro(a)).map((a) => a.id))
  if (quais.size === 0) return map
  let andou = false
  const gente = map.gente?.map((a) => {
    if (!quais.has(a.id) || a.mancha === undefined) return a
    const [dc, dl] = casas(a.mancha.casa)
    if (dc === 0 && dl === 0) return a
    andou = true
    return { ...a, mancha: { ...a.mancha, coluna: a.mancha.coluna + dc, linha: a.mancha.linha + dl } }
  })
  return andou ? { ...map, gente } : map
}

export function comNoChaoMovido(map: MapData, { pocas, plataformas, gente }: IdsNoChao, dx: number, dy: number): MapData {
  if ((dx === 0 && dy === 0) || !mexivel(map)) return map
  const anda = <T extends { readonly id: string; readonly x: number; readonly y: number }>(lista: readonly T[], ids: readonly string[]): T[] => {
    const quais = new Set(ids)
    return lista.map((p) => (quais.has(p.id) ? { ...p, x: p.x + dx, y: p.y + dy } : p))
  }
  let next = map
  if (next.pocas !== undefined && pocas !== undefined && pocas.length > 0) next = { ...next, pocas: anda(next.pocas, pocas) }
  if (next.plataformas !== undefined && plataformas !== undefined && plataformas.length > 0) next = { ...next, plataformas: anda(next.plataformas, plataformas) }
  return comAGenteAndando(next, gente, (casa) => [Math.round(dx / casa), Math.round(dy / casa)])
}

/** No arrasto ao vivo, a conta é pelo TOTAL do arrasto: quadro a quadro, menos de meia casa nunca viraria uma. */
export const comAGenteNoArrasto = (map: MapData, ids: readonly string[], antes: RegionPoint, depois: RegionPoint): MapData =>
  mexivel(map) ? comAGenteAndando(map, ids, (casa) => [Math.round(depois.x / casa) - Math.round(antes.x / casa), Math.round(depois.y / casa) - Math.round(antes.y / casa)]) : map

/** Quantas amostras por lado de casa: o bastante para a mancha girada, e mais quando ela cresce. */
const AMOSTRAS = 3

/** A mancha girada ou crescida: fica a casa coberta ao menos pela metade. A do bairro não muda. */
export function genteNaConta(area: AreaDeGente, leva: (p: RegionPoint) => RegionPoint, k: number): AreaDeGente {
  if (area.mancha === undefined || ehGenteDoBairro(area)) return area
  const { casa } = area.mancha
  const n = Math.max(AMOSTRAS, Math.ceil(AMOSTRAS * k))
  const votos = new Map<string, { readonly casa: readonly [number, number]; vezes: number }>()
  for (const [c, l] of casasDaMancha(area.mancha)) {
    for (let i = 0; i < n * n; i += 1) {
      const foi = leva({ x: (c + ((i % n) + 0.5) / n) * casa, y: (l + (Math.floor(i / n) + 0.5) / n) * casa })
      const nova = [Math.floor(foi.x / casa), Math.floor(foi.y / casa)] as const
      const chave = nova.join(',')
      const voto = votos.get(chave)
      if (voto === undefined) votos.set(chave, { casa: nova, vezes: 1 })
      else voto.vezes += 1
    }
  }
  const metade = (n * n) / (2 * k * k)
  const mancha = manchaDasCasas([...votos.values()].filter((v) => v.vezes >= metade).map((v): [number, number] => [v.casa[0], v.casa[1]]), area.mancha)
  return mancha === null ? area : { ...area, mancha }
}

export const pocaNaConta = (poca: Poca, leva: (p: RegionPoint) => RegionPoint, k: number): Poca => ({ ...poca, ...leva(poca), raio: limitarRaioDaPoca(poca.raio * k) })

export const clonePoca = (poca: Poca, dx: number, dy: number): Poca => ({ ...poca, id: crypto.randomUUID(), x: poca.x + dx, y: poca.y + dy })

/** A cópia nasce parada e sem a sala da outra: a ficha da sala acha a plataforma que passa por ela. */
export function clonePlataforma({ sala: _sala, viagem: _viagem, ...p }: Plataforma, dx: number, dy: number): Plataforma {
  return { ...p, id: crypto.randomUUID(), x: p.x + dx, y: p.y + dy }
}

/** Na rua, a `sala` da área é o id dela mesma. */
export function cloneGente(area: AreaDeGente, dx: number, dy: number): AreaDeGente {
  const id = `rua-${crypto.randomUUID()}`
  const { mancha } = area
  return { ...area, id, sala: id, ...(mancha === undefined ? {} : { mancha: { ...mancha, coluna: mancha.coluna + Math.round(dx / mancha.casa), linha: mancha.linha + Math.round(dy / mancha.casa) } }) }
}

/** A cópia no mapa. Acima do teto da cena, ela não entra. */
export const comPocaNova = (map: MapData, poca: Poca): MapData => ((map.pocas ?? []).length >= TETO_DE_POCAS ? map : { ...map, pocas: [...(map.pocas ?? []), poca] })
export const comPlataformaNova = (map: MapData, p: Plataforma): MapData => ((map.plataformas ?? []).length >= TETO_DE_PLATAFORMAS ? map : { ...map, plataformas: [...(map.plataformas ?? []), p] })
export const comGenteNova = (map: MapData, area: AreaDeGente): MapData => ({ ...map, gente: [...(map.gente ?? []), area] })

/**
 * O que acabou de nascer neste mapa (`antes` não o tem) passa a ser do piso. A poça tem campo de piso e vai por `nascemNoPiso`; a gente o guarda
 * na mancha, e a plataforma leva as paradas junto.
 */
export function comNoChaoNoPiso(antes: MapData, depois: MapData, piso: number): MapData {
  let next = depois
  if (next.gente !== undefined && next.gente !== antes.gente) {
    const eram = new Set((antes.gente ?? []).map((a) => a.id))
    next = { ...next, gente: next.gente.map((a) => (a.mancha === undefined || eram.has(a.id) || pisoDe(a.mancha) === piso ? a : { ...a, mancha: manchaNoPiso(a.mancha, piso) })) }
  }
  if (next.plataformas !== undefined && next.plataformas !== antes.plataformas) {
    const eram = new Set((antes.plataformas ?? []).map((p) => p.id))
    next = { ...next, plataformas: next.plataformas.map((p) => (eram.has(p.id) || p.paradas.includes(piso) ? p : comParadasNoPiso(p, piso))) }
  }
  return next
}

function manchaNoPiso({ piso: _antes, ...m }: NonNullable<AreaDeGente['mancha']>, piso: number): NonNullable<AreaDeGente['mancha']> {
  return piso === 0 ? m : { ...m, piso }
}

function comParadasNoPiso(p: Plataforma, piso: number): Plataforma {
  const sobe = piso - p.atual
  const paradas = [...new Set(p.paradas.map((x) => Math.max(PISO_MIN, Math.min(PISO_MAX, x + sobe))))]
  return paradas.length < 2 ? p : { ...p, atual: piso, paradas }
}

const sem = <T extends { readonly id: string }>(lista: readonly T[] | undefined, ids: ReadonlySet<string>): T[] => (lista ?? []).filter((x) => !ids.has(x.id))

/** Sem estas. A lista que esvazia some do arquivo, e a gente do bairro fica. */
export function semNoChao(map: MapData, ids: ReadonlySet<string>): MapData {
  if (ids.size === 0) return map
  const { pocas, plataformas, gente, ...resto } = map
  const daRua = new Set((gente ?? []).filter((a) => ids.has(a.id) && ehRua(a) && !ehGenteDoBairro(a)).map((a) => a.id))
  const ficam = { pocas: sem(pocas, ids), plataformas: sem(plataformas, ids), gente: sem(gente, daRua) }
  if (ficam.pocas.length === (pocas ?? []).length && ficam.plataformas.length === (plataformas ?? []).length && daRua.size === 0) return map
  return {
    ...resto,
    ...(ficam.pocas.length > 0 ? { pocas: ficam.pocas } : {}),
    ...(ficam.plataformas.length > 0 ? { plataformas: ficam.plataformas } : {}),
    ...(ficam.gente.length > 0 ? { gente: ficam.gente } : {}),
  }
}
