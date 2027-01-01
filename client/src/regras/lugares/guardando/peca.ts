/**
 * UMA PEÇA DE LUGAR PRONTO, seja ela qual for: em que lista do mapa mora, onde está, o que conta como mexer nela e como ela anda. O lugar, a cena, a base
 * da Marinha e a megaestrutura passam todos por aqui. A forma do relevo fica de fora: o número dela só vale no andar (`relevo.ts`). Puro.
 */
import { isRecord } from '../../../lib/fio/validar'
import { caixaDaPeca } from '../../../lib/foraDoMapa/caixas'
import type { EntidadePorTipo } from '../../../lib/tiposDoEditor'
import type { MapData, RegionPoint, RiscoDeBarranco } from '../../../types/map'
import type { PecaGuardada } from '../../../types/mapa/guardada'
import type { ManchaDeGente } from '../../../types/mapa/manchaDeGente'
import type { SelectionKind } from '../../../types/tools'
import { pecaPelaConta } from '../../conjunto/transformar'
import { casasDaMancha, manchaDasCasas } from '../../populacao/rua/mancha'
import { NO_EDITOR, type CaixaNoMapa, type TipoDePeca } from '../inteiro'
import { mesmoValor } from '../montar'

/** O que toda peça tem; os outros campos dependem do tipo dela. */
export interface Peca {
  readonly id: string
}
type Campos = Readonly<Record<string, unknown>>
// as: só se leem os campos, sem saber de que tipo é a peça.
export const camposDe = (peca: object): Campos => peca as Campos

/** O tipo que mora numa lista do mapa. O risco do barranco mora dentro dele. */
export type TipoEmLista = Exclude<TipoDePeca, 'relevo'>
const CAMPO = {
  chao: 'floor', sala: 'regions', parede: 'walls', objeto: 'props', arvore: 'carimbos', agua: 'aguas', gente: 'gente', escada: 'stairs', plataforma: 'plataformas', trilho: 'trilhos', trem: 'trens', abismo: 'abismos', ficha: 'tokens',
} as const satisfies Record<Exclude<TipoEmLista, 'risco'>, keyof MapData>
export const TIPOS_EM_LISTA: readonly TipoEmLista[] = ['chao', 'sala', 'parede', 'objeto', 'arvore', 'agua', 'gente', 'escada', 'plataforma', 'trilho', 'trem', 'risco', 'abismo', 'ficha']
export const emLista = (tipo: TipoDePeca): tipo is TipoEmLista => tipo !== 'relevo'

export const listaDe = (map: MapData, tipo: TipoEmLista): readonly Peca[] => (tipo === 'risco' ? map.barranco?.riscos : map[CAMPO[tipo]]) ?? []

/** O mapa com outra lista naquele tipo. A lista que não existia e continua vazia não nasce. */
export function comLista(map: MapData, tipo: TipoEmLista, lista: readonly Peca[]): MapData {
  if (lista === listaDe(map, tipo) || (lista.length === 0 && listaDe(map, tipo).length === 0)) return map
  // as: as peças são as da lista, ou outras do mesmo tipo com campos trocados.
  if (tipo === 'risco') return { ...map, barranco: { quadrado: map.grid, origem: { x: 0, y: 0 }, quadrados: [], rampas: [], ...map.barranco, riscos: [...lista] as RiscoDeBarranco[] } }
  return { ...map, [CAMPO[tipo]]: [...lista] }
}

/** Acha a peça pelo tipo e pelo número. */
export function achador(map: MapData): (tipo: TipoDePeca, id: string) => Peca | undefined {
  const prontos = new Map<TipoDePeca, ReadonlyMap<string, Peca>>()
  return (tipo, id) => {
    if (!emLista(tipo)) return undefined
    const pronto = prontos.get(tipo) ?? new Map(listaDe(map, tipo).map((p) => [p.id, p]))
    prontos.set(tipo, pronto)
    return pronto.get(id)
  }
}

// ---------------------------------------------------------------- onde ela está

const caixaDaMancha = ({ casa, coluna, linha, colunas, linhas }: ManchaDeGente): CaixaNoMapa => ({ minX: coluna * casa, minY: linha * casa, maxX: (coluna + colunas) * casa, maxY: (linha + linhas) * casa })

/** `null` = ela não tem lugar próprio: a gente de uma sala, e o trem, que está onde a linha dele diz. */
export function caixaDela(tipo: TipoDePeca, peca: Peca, grid: number): CaixaNoMapa | null {
  const kind = NO_EDITOR[tipo]
  // as: o tipo da peça no editor é o da lista em que ela mora.
  if (kind !== null) return caixaDaPeca(kind, peca as EntidadePorTipo[typeof kind], grid)
  const { mancha, x, y, largura, altura } = camposDe(peca)
  if (tipo === 'gente') return isRecord(mancha) ? caixaDaMancha(mancha as unknown as ManchaDeGente) : null // as: a mancha de uma área de gente do mapa
  return tipo === 'plataforma' && typeof x === 'number' && typeof y === 'number' && typeof largura === 'number' && typeof altura === 'number' ? { minX: x, minY: y, maxX: x + largura, maxY: y + altura } : null
}
export const meioDa = ({ minX, minY, maxX, maxY }: CaixaNoMapa): RegionPoint => ({ x: (minX + maxX) / 2, y: (minY + maxY) / 2 })

// ---------------------------------------------------------------- o que conta como mexer

/** O que liga uma peça a outra, e o que muda jogando: nada disso é a mão do mestre. */
const NAO_CONTA: ReadonlySet<string> = new Set(['id', 'sala', 'regionId', 'regionEdgeIndex', 'parentId', 'objeto', 'avisoUsado', 'largadaNaZona'])
const DO_JOGO: Readonly<Partial<Record<TipoDePeca, readonly string[]>>> = { plataforma: ['atual', 'viagem'], trem: ['pos', 'sentido', 'trilho'], objeto: ['largada'], ficha: ['x', 'y', 'rotation'] }
const sem = (ficha: unknown, campo: string): unknown => (isRecord(ficha) ? Object.fromEntries(Object.entries(ficha).filter(([qual]) => qual !== campo)) : ficha)

function oQueConta(tipo: TipoDePeca, peca: object): object {
  const campos: Record<string, unknown> = Object.fromEntries(Object.entries(peca).filter(([campo]) => !NAO_CONTA.has(campo) && DO_JOGO[tipo]?.includes(campo) !== true))
  // A porta e o portão abertos ou fechados, a alavanca puxada e o sorteio da corrida mudam jogando.
  campos.door = sem(campos.door, 'open')
  campos.corrida = sem(campos.corrida, 'semente')
  if (campos.abreEFecha !== undefined || campos.cortaAgua !== undefined) delete campos.mobiliaVersao
  // A zona é a do Parque da cidade, que muda sem ninguém mexer no lugar.
  if (tipo === 'gente' && campos.fazer === 'passeia') delete campos.zona
  // O mar que vai até a borda do mapa muda com o tamanho dele.
  if (tipo === 'agua' && campos.reto === true) delete campos.pontos
  if (Array.isArray(campos.vagoes)) campos.vagoes = campos.vagoes.map((v: unknown) => sem(v, 'id'))
  if (isRecord(campos.automacao)) {
    const { puxada: _puxada, efeitos, ...resto } = campos.automacao
    campos.automacao = { ...resto, efeitos: Array.isArray(efeitos) ? efeitos.map((e: unknown) => (isRecord(e) ? { ...e, alvo: '', antes: undefined } : e)) : efeitos }
  }
  return campos
}
/** A peça está como o botão a fez? */
export const comoNasceu = (tipo: TipoDePeca, agora: object, era: object): boolean => mesmoValor(oQueConta(tipo, agora), oQueConta(tipo, era))

// ---------------------------------------------------------------- como ela anda

export interface Passo {
  /** Quartos de volta no sentido do relógio, em graus. */
  readonly graus: number
  readonly leva: (p: RegionPoint) => RegionPoint
  /** Não sai do lugar: a peça fica exatamente como está. */
  readonly parado: boolean
}

/** Gira `graus` em volta de `de`, que vai parar em `para`. */
export function passoDe(de: RegionPoint, para: RegionPoint, graus: number): Passo {
  const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][(((graus / 90) % 4) + 4) % 4]
  return { graus, parado: graus % 360 === 0 && Math.hypot(para.x - de.x, para.y - de.y) < 0.01, leva: ({ x, y }) => ({ x: para.x + (x - de.x) * c - (y - de.y) * s, y: para.y + (x - de.x) * s + (y - de.y) * c }) }
}

const manchaLevada = (m: ManchaDeGente, { leva }: Passo): ManchaDeGente | null =>
  manchaDasCasas(casasDaMancha(m).map(([c, l]) => {
    const { x, y } = leva({ x: (c + 0.5) * m.casa, y: (l + 0.5) * m.casa })
    return [Math.floor(x / m.casa), Math.floor(y / m.casa)]
  }), m)

/** O que o editor escolhe, noutro canto. A ficha, o pino e a escada andam sem virar. */
export function levadaNoEditor<K extends SelectionKind>(kind: K, peca: EntidadePorTipo[K], { leva, graus, parado }: Passo): EntidadePorTipo[K] {
  if (parado) return peca
  const campos = camposDe(peca)
  if (kind === 'token' || kind === 'pin') return typeof campos.x === 'number' && typeof campos.y === 'number' ? { ...peca, ...leva({ x: campos.x, y: campos.y }) } : peca
  if (kind !== 'stair') return pecaPelaConta(kind, peca, graus, leva)
  // as: a escada do mapa tem sempre os lances dela.
  const segments = (campos.segments as EntidadePorTipo['stair']['segments']).map((lance) => {
    const [a, b] = [leva({ x: lance.x1, y: lance.y1 }), leva({ x: lance.x2, y: lance.y2 })]
    return { ...lance, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
  })
  return { ...peca, segments }
}

/** A mesma peça noutro canto. O que segue outra peça (a gente da sala, o trem) volta igual. */
export function pecaLevada(tipo: TipoDePeca, peca: Peca, passo: Passo, grid: number): Peca {
  const { leva, graus } = passo
  if (passo.parado) return peca
  const campos = camposDe(peca)
  if (tipo === 'gente') {
    const mancha = isRecord(campos.mancha) ? manchaLevada(campos.mancha as unknown as ManchaDeGente, passo) : null // as: a mancha de uma área de gente do mapa
    return mancha === null ? peca : ({ ...peca, mancha } as Peca) // as: a mesma área, com a mancha noutro canto
  }
  if (tipo === 'plataforma') {
    const caixa = caixaDela(tipo, peca, grid)
    if (caixa === null) return peca
    const { x, y } = leva(meioDa(caixa))
    const [w, h] = [caixa.maxX - caixa.minX, caixa.maxY - caixa.minY]
    const [largura, altura] = graus % 180 === 0 ? [w, h] : [h, w]
    return { ...peca, x: x - largura / 2, y: y - altura / 2, largura, altura } as Peca // as: o mesmo elevador, noutro canto
  }
  const kind = NO_EDITOR[tipo]
  return kind === null ? peca : levadaNoEditor(kind, peca as EntidadePorTipo[typeof kind], passo) // as: o tipo da peça no editor é o da lista em que ela mora
}

/** A peça da planta a esta distância do canto dela (`PecaGuardada.levada`). */
export const ondeSeguiu = (tipo: TipoDePeca, peca: Peca, levada: PecaGuardada['levada'], grid: number): Peca =>
  levada === undefined ? peca : pecaLevada(tipo, peca, passoDe({ x: 0, y: 0 }, { x: levada[0], y: levada[1] }, 0), grid)

/** A caixa de todas; `null` = nenhuma. */
export const caixaDeVarias = (caixas: readonly CaixaNoMapa[]): CaixaNoMapa | null =>
  caixas.length === 0 ? null : caixas.reduce((a, b) => ({ minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) }))
